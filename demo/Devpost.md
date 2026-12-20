# SnakeLine

## Elevator pitch

A voice dispatcher for Australian snake sightings that can undo a booking when the caller’s next words change the risk. A simulation with a fictional roster.

## Inspiration

“Can you get a better look?” sounds like a reasonable follow-up. For someone who has just spotted a snake in their kitchen, it can mean walking back into danger.

We designed SnakeLine around what a frightened caller can remember. They can keep their hands free, leave the camera alone and say “I don’t know.” A web dashboard is optional. The phone carries the whole conversation.

## What it does

Imagine you are outside, the snake is inside and nobody has been bitten. You say Carlton, then interrupt yourself. You meant Preston. SnakeLine checks the new area and reads back a fictional match before asking you to confirm.

Now imagine that, just after receiving a reference, you hear someone gasping. The usual goal of a dispatcher is to finish the booking. Here the right outcome is to cancel it. SnakeLine locks the session, revokes the reference and gives a fixed emergency message. It cannot call an ambulance or send a real responder.

A second participant can play the responder. Declining cancels the old reference. A replacement needs a fresh confirmation. Acceptance and revised travel estimates reach the caller and the desk. A review slider lets judges revisit the decision sequence without reissuing commands.

## Field context

Brimbank’s published summer FAQ identified an unknown snake location as a reason its local service could not send a catcher. Our simulator pauses when the caller loses sight of the snake. The team does not ask anyone to search. This choice is informed by published workflows and has not been validated through operator interviews. See the source review in the repository.

## How we built it

Twilio Programmable Voice sends the inbound call to a signed Node.js webhook. ConversationRelay carries speech prompts, keypad input and interruptions over a WebSocket. A short reply such as “no” can take a direct path. For complex turns, Gemini on Vertex AI returns structured observations. The application chooses the spoken wording and controls every state change.

A one-use keypad code pairs a browser with the call. It displays structured decisions instead of a transcript. SQLite stores the simulated receipt. Callers can hear a reference again without needing SMS.

## Challenges we ran into

Two different things can become stale. A model answer may arrive after an interruption, or a responder may become unavailable while the caller is deciding. We invalidate unfinished inference and recheck the match before committing. A changed match requires another confirmation.

## Accomplishments

During the hackathon we added live desk pairing, corrections, temporary resource reservations, cancellation after confirmation, and same-worker reconnection. A local WebSocket test drops a connection, restores the same session, confirms the booking and then verifies cancellation. The guided browser drill uses the same decision logic. Neither test measures telephone audio.

## What we learned

The most revealing test starts after the apparent success screen. We had to make a previously issued receipt reflect a later decision, and ensure another caller could use the released resource.

## What's next

Measure live speech timing and interruption quality across accents and noisy environments. Before any operational use, validate the safety policy with Australian clinicians and wildlife responders, integrate a real roster and design an accountable human handoff.

## AI use

AI coding assistants helped develop the implementation, test cases and presentation materials. Vertex AI interprets complex caller turns at runtime. No model-generated instruction is spoken verbatim.

## Testing access

Open https://snakeline.onrender.com/ before dialling +1 239 510 8530 (US). Use fictional details only. Select **Get pairing code** and key in the six digits during the greeting. Pairing is optional. Say “No one was bitten. It’s in my kitchen.” Confirm you are safely away. Ask about a photo, describe the snake from memory, then change Carlton to Preston. Confirm the fictional address. After the reference, say “She can’t breathe” in the simulation and check the cancellation.

For a local walkthrough, choose **Start guided drill**. It does not place a call. This is a training prototype. Never use it for a real emergency.

## Built with

Twilio Programmable Voice, ConversationRelay, Node.js, WebSocket, Vertex AI, Gemini, SQLite, JavaScript, Render.

## Links

- https://github.com/l0K1ngg/SnakeLine
- https://snakeline.onrender.com/
