# SnakeLine — The call that can undo a dispatch

**Elevator pitch**

A caller spots a snake, changes the address and reports a possible injury. SnakeLine revises the match, then cancels it when a human emergency takes priority.

## Inspiration

When a caller is frightened, even a reasonable question like “Can you get a clearer picture?” can create a new risk. We wanted a voice interface that can work from memory, accept uncertainty and change course mid-sentence.

## What it does

SnakeLine is an Australian snake sighting simulation. A caller can describe what they remember, correct the suburb and confirm a fictional match. They hear a reference over the phone. An optional paired desk shows what changed, including a cancellation if the next words suggest a bite or breathing difficulty. No one is actually dispatched.

## How we built it

Twilio ConversationRelay connects speech, interruption events and keypad input to a Node.js session. Vertex AI interprets complex utterances into structured fields. Application code owns the safety script, priority, simulated roster and receipt lifecycle. A one-use keypad code links the call to a browser without broadcasting a transcript. The local exercise runs the same rules without a phone.

## The hardest part

An interruption can invalidate both a sentence and a decision. We discard stale inference, check responder availability again at confirmation and revoke previously issued references on emergency escalation. The test suite includes simultaneous callers competing for one responder and a partial emergency transcript arriving while a model response is pending.

## Try it

Open https://snakeline.onrender.com/ and start a guided drill. For the phone path, use +1 239 510 8530 with fictional information only. Request a close-up photo, change Carlton to Preston, then report trouble breathing after confirmation. Watch the reference change to cancelled.

Source: https://github.com/l0K1ngg/SnakeLine

## What's next

Test recognition across accents and noisy calls, measure end-to-end latency and validate escalation wording with qualified Australian clinicians and wildlife responders before considering any real-world use.
