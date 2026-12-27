# SnakeLine

![SnakeLine cover](demo/SnakeLine-Cover.png)

**What if the most important thing a voice agent can do is cancel its own work?**

[Dispatch desk](https://snakeline.onrender.com/) · Twilio Voice AI Hackathon · Track 1 · MIT

Australian snake sighting simulation. No real responder or ambulance is contacted. For an emergency in Australia call 000. This prototype is unsuitable for real incidents. Use fictional details only.

## Try it in a minute

1. Open the desk. A free Render instance may need time to wake up. Choose **Start guided drill** for a local exercise, or **Get pairing code** before calling **+1 239 510 8530** (US, charges may apply). Key in the six digits during the greeting. Pairing is optional. The server status checks web availability only. Allow the instance to wake before dialling.
2. Say “No one was bitten. It’s in my kitchen.” Confirm you are safely away. Ask “Can I get closer for a photo?” Notice the observation step stays open.
3. Say “It was brown, about a metre long.” Say “Carlton”, then interrupt with “Sorry, I meant Preston.” Confirm the fictional address only after the new match is read back.
4. Follow the paired receipt or enter the spoken SNK reference. Ask to repeat it if needed. No SMS is required.
5. In the same simulated session say “She can’t breathe.” The lock overrides ordinary intake and cancels the reference. A phone receipt page polls for cancellation for five minutes. Refresh later to check again.

The local drill runs in the page with the same Call, safety and engine modules, an isolated roster and local references. It uses neither a microphone nor paid services. Open src/dispatch.html directly for a disconnected demo. A local interruption exercises the application event handler only. It cannot establish PSTN latency or acoustic barge-in.

## Try two roles and review a decision

1. Start the [guided drill](https://snakeline.onrender.com/) and open **Open responder desk** in a second tab. Keep the original open. In the drill these two tabs communicate in one browser using BroadcastChannel. Use HTTPS for this exercise.
2. Follow the suggestions until a reference is issued. In the second tab, decline the offer. The old reference is cancelled. The caller must confirm any proposed replacement. The same operator cannot be offered again during that incident.
3. Accept the replacement and change the estimate to 42 minutes. Both desks update. Try “status” in the caller tab. Now interrupt with a breathing problem. Both tabs must show the lock, and no ETA can restore an offer.
4. Try again with “My child is still inside with the snake”, “It is blocking the only exit” or “I lost sight of it”. These pause dispatch. Never search for the snake. A generic yes cannot clear a hold.
5. Use the slider or Replay to review the last 100 captured events. Playback changes only the review card. Times are relative to browser observation. Only allowlisted model flags are shown. No raw transcript or hidden model reasoning is provided.

On a phone call, pair first. The responder link is a single-use capability issued to the paired screen. A second device can open it over HTTPS if privately shared before first use. Do not publish the link. The phone path uses a separate WebSocket. Actions require a connected session and matching live receipt. Accept or revise the ETA within two minutes of an offer or its last accepted update. The application announces the update during the call. The phone receipt refreshes for five minutes. Reopening the responder page requires a fresh paired session. The central desk retains the replay after hang-up until reset or reload.

[Published service practices and open questions](demo/Field-review.md) · [Live acceptance plan](demo/Phone-tests.md)

## Architecture

![Call and cancellation paths](demo/SnakeLine-Architecture.png)


Twilio Voice POST /voice → signed ConversationRelay /ws → Call → SnakeEngine → SQLite. A separate /pair WebSocket accepts a one-use association from phone DTMF. The browser sees allowlisted decision fields, without raw speech, phone number or Twilio IDs. The map is illustrative. All people, availability, addresses and travel times are fictional.

- Short answers bypass inference during screening. Complex turns use Vertex on the global endpoint for structured interpretation. Only code chooses speech, locks, matches and writes. Model output cannot supply spoken instructions. Safety screening uses English heuristics and can miss or misinterpret speech.
- An interruption aborts inference and invalidates the pending turn. Urgent partial transcripts can lock a session before a final result. Confirmation timeout requires an explicit rules-only retry. The optional VERTEX_REASONING_EFFORT setting should only be used with a supported model.
- One process owns two-minute resource holds. When a local qualified unit is busy, same-metro backup requires a new confirmation. The simulator adds 20 minutes to backup ETAs. Emergency cancellation releases the hold. A new deployment may clear all state.
- Twilio and Vertex process call content. The app logs random session traces, events and server decision time, which excludes transcription, playback and phone network delay. Use no personal information. Receipt references are short and public to anyone with the reference.
- Safety reference for review: [Healthdirect Australia](https://www.healthdirect.gov.au/snake-bites). No clinical validation or species identification is offered.

## Run

Use Node 24 and npm ci. Run npm run build:offline after changing the engine or demo/console.html, then npm test. npm start without PUBLIC_HOST opens the local home page. Use /rehearsal for text practice and /desk#example-1 for a recorded walkthrough. Live browser calling requires the configured voice service. For the combined phone desk configure PUBLIC_HOST as the bare HTTPS hostname, TWILIO_AUTH_TOKEN privately, LLM_PROVIDER=vertex, VERTEX_MODEL=google/gemini-4-neon and either VERTEX_SA_JSON as a secret environment variable or VERTEX_SA_PATH as a private secret file. Never include credentials in the repository. Set the number's Voice webhook to POST https://your-host/voice. Check /health for the deployed revision. Health checks do not guarantee continuous uptime.

The demo uses no outbound dialler or SMS. Twilio and Vertex usage may incur charges. Confirm available credits and account limits before making calls. Enable ConversationRelay in the Twilio account. For a real test, record time from speech end to first audible reply, interruption outcome, call duration, reference, receipt cancellation and billing separately from the application logs.

## Exercise a change of circumstances

Try the unknown-colour response, then report a child before confirming. The desk shows the priority change. After confirmation, report that the snake is moving closer. Check that the former receipt is cancelled and a new distance check is required. An injury report still locks the session permanently.

The signed relay enables applicationReconnect. A matching callSid and sessionId can resume an interrupted socket on the same worker for 30 seconds. Unfinished inference is discarded. A restart, expired session or new phone call cannot restore it. This does not redial the caller.

The field tests exercise the same hazards at six different stages. The wire test uses local loopback, synthetic setup and keypad events, a dropped WebSocket and a memory-only database. No live phone, cloud inference, paid API or external credentials are required by the tests. The suite cannot measure speech recognition accuracy, real interruption quality or acoustic latency.

## Measuring a real call

Pair the page with the keypad before answering the first question. At disconnect, choose **Save session report** on that screen before resetting. The file contains the last 100 structured events, reference changes, server decision timings, interruption counts, model fallback counts and relay connection duration. Keep this file private. It does not measure what reached the caller's ear. Check acoustic delay and whether speech was actually cut off against independent call audio. Check billed duration against the provider call record. A resumed socket updates the report on its next disconnect.

See [20 scenario fixtures](test/scenarios.test.js) for prompts and expectations. These are offline tests. They do not represent 20 live calls. For live testing, check available credits, place one pilot call, validate pricing, routing and the event report before continuing. The service does not initiate calls.

## Operations and limitations

A scheduled public GitHub Actions job checks the health route and the desk every ten minutes through 17 February 2027 at 01:00 UTC. GitHub may delay runs. Open the desk first and wait for the server indicator. Web availability does not prove the phone carrier, speech service or Vertex connection is available. The production build contains no automatic outbound caller. Test fixtures cannot place calls by themselves.

Keep the browser open for the same call. A new caller cannot recover another session from a receipt. The receipt state is temporary and will be lost on Render restart. Use invented locations only. Individual receipts are not authenticated. Do not enter personal information.

[Project story and judging instructions](demo/Devpost.md) · [Availability checks](https://github.com/l0K1ngg/SnakeLine/actions)
