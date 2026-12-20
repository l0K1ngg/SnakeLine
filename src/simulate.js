// Local scripted-caller simulation — no Twilio, no API key, zero quota.
// Drives the engine exactly as the LLM's tool calls would.
import { openDb } from './db.js';
import { SnakeEngine } from './engine.js';
import { runTool } from './tools.js';

const engine = new SnakeEngine(openDb(':memory:'));
const S = 'sim-call-1';

console.log('☎  SnakeLine. How far are you from the snake? Back away, shut the door.');
console.log('🧑 "It\'s in the laundry. Brown, maybe a metre and a half, slender. I\'m in the hallway, door shut. Kids are upstairs."');
const a = engine.assessRisk(S, { colour: 'brown', length_m: 1.5, build: 'slender',
  indoors: true, kids_or_pets_present: true });
console.log('🐍 assess_risk ->', JSON.stringify(a, null, 1));

console.log('🧑 "We\'re in Carlton."');
console.log('🐍 find_catcher ->', engine.findCatcher(S, 'Carlton'));

console.log('🧑 "18 Leicester Street."');
const d = await runTool(engine, S, '+61400000000', 'create_dispatch', { address: '18 Leicester Street, Carlton' });
console.log('🐍 create_dispatch ->', JSON.stringify(d, null, 1));
console.log('🧾 receipt row ->', engine.getReceipt(d.dispatch_id));
