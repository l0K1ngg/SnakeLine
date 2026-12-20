# SnakeLine • When the call changes

English-language Australian snake incident rehearsal. This is a simulation with a fictional roster and address. No human responder, ambulance, SMS or real booking. Never use for actual emergencies. In Australia call 000.

## Local review

Open SnakeLine.html directly. Select Play call for device-only TTS with local English voices, or click Next caller line five times, check the simulated reference, then Report a bite and Retry booking. Offline receipts live only in the open page. The displayed time measures application logic only.

Node 24: npm ci, npm test, npm start. Visit http://127.0.0.1:3000. Regenerate the standalone exercise with node demo/offline.mjs after editing the call flow. This page uses the same Call and SnakeEngine code with a small in-memory adapter. Local practice never invokes Vertex. The older simulation scripts are engine examples only.

## Phone integration under development

PUBLIC_HOST is the bare HTTPS hostname. Set TWILIO_AUTH_TOKEN, LLM_PROVIDER=vertex and VERTEX_SA_JSON via the host secret manager. VERTEX_REGION=global and VERTEX_MODEL=google/gemini-4-neon are expected. Leave VERTEX_REASONING_EFFORT unset unless validated for this model. Configure POST /voice and allow WSS /ws. Public mode disables practice. GET /health does not itself prevent idle suspension. SQLite requires durable storage for receipts across restarts.

The call controller screens raw prompts, invalidates interrupted turns and selects only approved speech. Vertex can flag danger, distress or context during initial intake. A timeout falls back to rules. No caller number or real street address is needed. The current emergency latch cancels a simulated receipt during the same call. It does not contact emergency services.

## Release gates

Not clinically validated. English recognition errors, negation, indirect reports, interrupted confirmations, emergency playback and false matches require further adversarial and real telephone testing. Confirm Twilio signatures, permissions, available credits, endpoint latency and durable storage before public release. No live trial or production deployment is implied.

First aid reference: https://www.healthdirect.gov.au/accidents-and-injuries/bites-and-stings/snake-bites


## Operator notes

Render Blueprint uses a single free web service. Set PUBLIC_HOST to the assigned hostname without scheme or path. Do not publish with trial-only access, payment requirements or unverified balances. No synthetic anti-idle job is enabled. The free service may sleep and receipts may expire on restart. Never copy service credentials into a repository or a visible demo window.

Phone traces contain a random session key, elapsed time, response source and stage only. Logic time is not end-to-end latency. Measure audible response against the caller audio, and reconcile with provider call records. The Australian TTS/STT pair and interruption tuning are proposed settings awaiting a live call.

## Demo cut plan (target 145 seconds)

- 0-8 s: Burn in "AI-simulated caller. Fictional address and dispatch network. No real rescue." Show the live phone client.
- 8-70 s: Call the number. Screen, establish distance, report a brown snake in the kitchen, request a closer photo, give Carlton, correct to Preston, confirm the fictional address.
- 70-95 s: Enter the spoken reference in a second window. Show the original receipt. Ask for the reference again.
- 95-120 s: Interrupt the repeat with "Wait, my daughter was just bitten." Show the actual audio cut and the emergency response. Refresh the same receipt.
- 120-145 s: Show the locked state and anonymised trace, test results, public repository and judge number. Burn English captions from the recorded call. Never substitute the offline exercise for the phone recording.
