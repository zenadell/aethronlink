# Knotfy call assistant: voice server

Answers sellers' missed calls with Gemini Live, through LiveKit. See the header of `agent.py` for how a
call flows, and Admin → Call assistant on knotfy.com for the setup checklist.

## Run it on Render (free plan)

1. Render → New → Web Service → this repo.
2. Root directory: `voice-agent` · Language: Docker · Instance type: Free.
3. Environment variables:
   - `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (LiveKit Cloud → Settings → API keys)
   - `GOOGLE_API_KEY` (a Gemini key from Google AI Studio)
   - `KNOTFY_URL` = `https://knotfy.com`
   - `VOICE_AGENT_SECRET` (the same value as on Vercel)
4. Health check path: `/`. It answers 200 once the worker is connected to LiveKit.
5. Free plan sleeps after 15 minutes without visits: point cron-job.org at the service URL every 10 minutes.

The same Docker image also runs on LiveKit Cloud's own agent hosting, or any Docker host.

## Phone line

Knotfy's shared number (e.g. from STN) sends its calls over SIP to the LiveKit project's SIP URI.
Admin → Call assistant → "Connect the line" creates the LiveKit inbound trunk and dispatch rule.
