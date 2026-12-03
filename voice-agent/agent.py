"""
Knotfy call assistant: the voice server.

A call reaches LiveKit (from the shared Knotfy phone line over SIP, or a seller testing from their
dashboard). LiveKit hands it to this worker. We ask Knotfy who the call is for (/api/voice/start),
then Gemini Live talks to the caller as that business's assistant, files the message
(/api/voice/note) and, when the call ends, sends the transcript for the summary and email
(/api/voice/finish).

If the phone network hid which number was dialled, the assistant asks the caller which business they
wanted, looks it up (/api/voice/find) and carries on as that business's assistant.

Environment (Render → Environment):
  LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET   from LiveKit Cloud → Settings → Keys
  GOOGLE_API_KEY                                      a Gemini key (Google AI Studio)
  KNOTFY_URL                                          https://knotfy.com
  VOICE_AGENT_SECRET                                  the same long random value as on Vercel
  GEMINI_LIVE_MODEL (optional)                        default below
  VOICE_AGENT_NAME (optional)                         default "knotfy-receptionist"
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import time

import aiohttp
from livekit import rtc
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    JobExecutorType,
    RunContext,
    cli,
    function_tool,
)
from livekit.plugins import google

log = logging.getLogger("knotfy-voice")

KNOTFY_URL = os.environ.get("KNOTFY_URL", "https://knotfy.com").rstrip("/")
SECRET = os.environ.get("VOICE_AGENT_SECRET", "")
AGENT_NAME = os.environ.get("VOICE_AGENT_NAME", "knotfy-receptionist")
MODEL = os.environ.get("GEMINI_LIVE_MODEL", "gemini-3.8-live")
DEFAULT_VOICE = "Kore"


# ---------------------------------------------------------------- Knotfy API

async def knotfy(path: str, body: dict, timeout: float = 8.0) -> dict:
    """POST to Knotfy's private voice API. Never raises: a failed call returns {"ok": False}."""
    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=timeout)) as http:
            async with http.post(f"{KNOTFY_URL}/api/voice/{path}", json=body, headers={"x-voice-secret": SECRET}) as r:
                if r.status >= 400:
                    log.warning("knotfy %s -> %s", path, r.status)
                    return {"ok": False, "reason": f"http {r.status}"}
                return await r.json()
    except Exception as e:  # network trouble must never crash a live call
        log.warning("knotfy %s failed: %s", path, e)
        return {"ok": False, "reason": "network"}


# ---------------------------------------------------------------- the call

class Call:
    """What we know about this call, shared by the agents and the shutdown hook."""

    def __init__(self, ctx: JobContext, mode: str):
        self.ctx = ctx
        self.mode = mode  # phone | web
        self.call_id = ""
        self.started = time.monotonic()
        self.lines: list[str] = []
        self.ending = False

    async def hang_up(self, after: float = 0.0):
        if self.ending:
            return
        self.ending = True
        if after:
            await asyncio.sleep(after)
        try:
            await self.ctx.delete_room()  # ends the phone call for everyone
        except Exception as e:
            log.warning("hang up failed: %s", e)
            self.ctx.shutdown()


class BusinessAssistant(Agent):
    """Answers as one business's assistant, with the briefing Knotfy wrote from the seller's page."""

    def __init__(self, call: Call, instructions: str):
        super().__init__(instructions=instructions)
        self.call = call

    async def on_enter(self) -> None:
        self.session.generate_reply(instructions="Greet the caller now with the exact opening line from your instructions.")

    @function_tool()
    async def save_message(
        self,
        context: RunContext,
        kind: str,
        need: str,
        caller_name: str = "",
        caller_phone: str = "",
        details: str = "",
    ) -> str:
        """Save what the caller wants, for the owner. Call it as soon as you know what they want and how to reach them.

        Args:
            kind: one of order, booking, question, callback, other
            need: under 12 words, what they want (e.g. "2 black tote bags delivered to Ikeja")
            caller_name: the caller's name, if they gave it
            caller_phone: the number to call them back on, if they gave one (digits only)
            details: sizes, colours, quantities, dates, times, addresses or anything else that matters
        """
        if self.call.call_id:
            await knotfy("note", {"callId": self.call.call_id, "kind": kind, "need": need, "callerName": caller_name, "callerPhone": caller_phone, "details": details})
        return "Saved. Tell the caller the owner will get back to them soon, then ask if there's anything else."

    @function_tool()
    async def end_call(self, context: RunContext) -> str:
        """End the call after you've said goodbye and the caller has nothing more."""
        await context.wait_for_playout()
        asyncio.create_task(self.call.hang_up(after=0.6))
        return "Call ended."


class FrontDesk(Agent):
    """Used only when the network didn't tell us which number was dialled: find out which business."""

    def __init__(self, call: Call):
        super().__init__(
            instructions=(
                "You answer phone calls for small businesses that use Knotfy. You don't yet know which business this caller "
                "was trying to reach. Greet them warmly and ask which business they were calling. Speak clear Nigerian English, "
                "or Pidgin if they do. When they say a name, call find_business with it. If there is exactly one match, call "
                "connect_business with its id right away. If there are a few, ask which one (mention the city) and then connect. "
                "If there is none, ask them to spell or repeat the name once; if still nothing, apologise, suggest they send the "
                "business a WhatsApp message, say goodbye and call end_call. Never make up a business."
            )
        )
        self.call = call
        self.found: dict[str, str] = {}

    async def on_enter(self) -> None:
        self.session.generate_reply(instructions="Say: \"Hello, thanks for calling. Which business were you trying to reach?\"")

    @function_tool()
    async def find_business(self, context: RunContext, name: str) -> str:
        """Look up businesses by the name the caller said.

        Args:
            name: the business name as the caller said it
        """
        r = await knotfy("find", {"q": name})
        found = r.get("found") or []
        self.found = {f["userId"]: f["title"] for f in found}
        if not found:
            return "No business with that name answers calls through Knotfy."
        return "Matches: " + "; ".join(f'id={f["userId"]} name="{f["title"]}"' + (f' city="{f["city"]}"' if f.get("city") else "") for f in found)

    @function_tool()
    async def connect_business(self, context: RunContext, business_id: str):
        """Continue the call as the chosen business's assistant.

        Args:
            business_id: the id from find_business
        """
        if business_id not in self.found:
            return "Use an id from find_business."
        r = await knotfy("start", {"mode": self.call.mode, "userId": business_id, "picked": True})
        if not r.get("ok"):
            return f"{self.found[business_id]} can't take calls here right now. Apologise, suggest a WhatsApp message, say goodbye and call end_call."
        self.call.call_id = r["callId"]
        return BusinessAssistant(self.call, r["instructions"] + "\n\nThe caller has just been connected to you; don't repeat the full greeting, just say who you are and ask how you can help.")

    @function_tool()
    async def end_call(self, context: RunContext) -> str:
        """End the call after saying goodbye."""
        await context.wait_for_playout()
        asyncio.create_task(self.call.hang_up(after=0.6))
        return "Call ended."


# ---------------------------------------------------------------- worker

server = AgentServer(
    # One small machine (Render free): threads instead of a process per call keeps memory low.
    job_executor_type=JobExecutorType.THREAD,
    num_idle_processes=1,
    port=int(os.environ.get("PORT", "8081")),
)


@server.rtc_session(agent_name=AGENT_NAME)
async def entrypoint(ctx: JobContext):
    await ctx.connect()
    meta = {}
    try:
        meta = json.loads(ctx.job.metadata or "{}")
    except ValueError:
        pass

    who = await ctx.wait_for_participant()
    is_phone = who.kind == rtc.ParticipantKind.PARTICIPANT_KIND_SIP
    call = Call(ctx, "phone" if is_phone else "web")

    if is_phone:
        r = await knotfy("start", {"mode": "phone", "attributes": dict(who.attributes)})
    else:
        r = await knotfy("start", {"mode": "web", "userId": str(meta.get("userId", ""))})

    voice = r.get("voice") or DEFAULT_VOICE
    model = google.realtime.RealtimeModel(model=MODEL, voice=voice, temperature=0.6)
    session = AgentSession(llm=model)

    # Keep a plain transcript for the summary.
    @session.on("conversation_item_added")
    def _added(ev):
        item = ev.item
        text = (getattr(item, "text_content", None) or "").strip()
        if text and getattr(item, "role", "") in ("user", "assistant"):
            call.lines.append(f'{"Caller" if item.role == "user" else "Assistant"}: {text}')

    async def _finish():
        if call.call_id:
            await knotfy("finish", {"callId": call.call_id, "seconds": int(time.monotonic() - call.started), "transcript": "\n".join(call.lines)[-19000:]}, timeout=20)

    ctx.add_shutdown_callback(_finish)

    if r.get("ok"):
        call.call_id = r["callId"]
        agent: Agent = BusinessAssistant(call, r["instructions"])
        limit = int(r.get("maxSeconds") or 360)
    elif r.get("reason") == "unknown" and is_phone:
        agent = FrontDesk(call)
        limit = 360
    else:
        # Switched off, out of minutes, or Knotfy unreachable: be polite and short.
        name = r.get("business") or "this business"
        agent = Agent(instructions=f'Say exactly: "Hello, thanks for calling {name}. They can\'t take your call right now. Please send them a WhatsApp message or try again a bit later. Goodbye." Then stop.')
        await session.start(agent=agent, room=ctx.room)
        session.generate_reply(instructions="Say the message now.")
        await asyncio.sleep(9)
        await call.hang_up()
        return

    await session.start(agent=agent, room=ctx.room)

    # A hard limit so one call can't run up the bill: a polite wrap-up, then hang up.
    async def _limit():
        await asyncio.sleep(max(30, limit - 25))
        if call.ending:
            return
        session.generate_reply(instructions="Time is nearly up. Confirm their message is saved, tell them the owner will get back to them, and say goodbye now.")
        await asyncio.sleep(25)
        await call.hang_up()

    asyncio.create_task(_limit())


if __name__ == "__main__":
    cli.run_app(server)
