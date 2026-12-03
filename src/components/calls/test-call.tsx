"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Room } from "livekit-client";

/**
 * "Talk to my assistant": a real call to the seller's own assistant, from the browser. It uses the same
 * voice server as phone calls, so what they hear is exactly what their customers will hear.
 */
type State = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "ended" | "error";
const LABEL: Record<State, string> = {
  idle: "Talk to your assistant",
  connecting: "Calling your assistant…",
  listening: "Listening. Talk like a customer would",
  thinking: "Thinking…",
  speaking: "Your assistant is talking",
  ended: "Call ended",
  error: "",
};

export function TestCall({ business }: { business: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const [secs, setSecs] = useState(0);
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLDivElement>(null);
  const live = state !== "idle" && state !== "ended" && state !== "error";

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [live]);
  useEffect(() => () => { void room.current?.disconnect(); }, []);

  const start = async () => {
    setError(""); setSecs(0); setState("connecting");
    try {
      const r = await fetch("/api/voice/token", { method: "POST" });
      const j = (await r.json()) as { url?: string; token?: string; error?: string };
      if (!r.ok || !j.url || !j.token) throw new Error(j.error || "Couldn't start the call.");
      const { Room, RoomEvent, Track } = await import("livekit-client");
      const rm = new Room({ adaptiveStream: true });
      room.current = rm;
      rm.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return;
        const el = track.attach();
        audio.current?.appendChild(el);
      });
      rm.on(RoomEvent.ParticipantAttributesChanged, (changed) => {
        const s = changed["lk.agent.state"];
        if (s === "listening" || s === "thinking" || s === "speaking") setState(s);
      });
      rm.on(RoomEvent.Disconnected, () => { setState((s) => (s === "error" ? s : "ended")); setTimeout(() => router.refresh(), 4000); });
      await rm.connect(j.url, j.token);
      await rm.localParticipant.setMicrophoneEnabled(true);
      // If the assistant hasn't joined in 25 seconds, the voice server is asleep or down.
      setTimeout(() => { if (rm.remoteParticipants.size === 0 && rm.state === "connected") { setError("Your assistant didn't pick up. Try again in a minute."); setState("error"); void rm.disconnect(); } }, 25000);
    } catch (e) {
      const m = (e as Error)?.message ?? "";
      setError(/permission|NotAllowed/i.test(m) ? "Allow the microphone so you can talk to your assistant, then try again." : m || "Couldn't start the call.");
      setState("error");
      void room.current?.disconnect();
    }
  };
  const end = () => { void room.current?.disconnect(); };

  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className="relative overflow-hidden rounded-[26px] bg-[#0b1a12] p-5 text-white shadow-[0_24px_60px_-28px_rgba(0,0,0,.6)]">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#1fd47e]/15 blur-3xl" />
      <div className="relative flex items-center gap-4">
        <div className="relative grid h-16 w-16 shrink-0 place-items-center">
          <span className={`absolute inset-0 rounded-full bg-[#5ee39a]/20 ${state === "speaking" ? "animate-ping" : ""}`} />
          <span className={`absolute inset-1.5 rounded-full bg-[#5ee39a]/25 transition-transform duration-500 ${state === "listening" ? "scale-110" : "scale-100"}`} />
          <span className="relative grid h-11 w-11 place-items-center rounded-full bg-[#5ee39a] text-[#0b1a12]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#5ee39a]">{live ? `On a call · ${mm}` : "Try it yourself"}</p>
          <p className="mt-0.5 text-[17px] font-semibold leading-snug">{state === "error" ? "That didn't work" : LABEL[state]}</p>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-white/65">{error || (live ? `Ask about a product or price, then give your name and number. It answers as ${business}.` : state === "ended" ? "The call is in your list below in a moment." : `Hear exactly what your customers will hear when you can't pick up.`)}</p>
        </div>
      </div>
      <div className="relative mt-4">
        {live
          ? <button type="button" onClick={end} className="h-12 w-full rounded-full bg-[#ff5a4f] text-[15px] font-semibold text-white">End call</button>
          : <button type="button" onClick={start} className="h-12 w-full rounded-full bg-white text-[15px] font-semibold text-[#0b1a12]">{state === "ended" || state === "error" ? "Call again" : "Start a test call"}</button>}
      </div>
      <div ref={audio} className="hidden" />
    </div>
  );
}
