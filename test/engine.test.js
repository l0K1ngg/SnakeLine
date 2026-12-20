import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, SEED_CATCHERS } from '../src/db.js';
import { SnakeEngine } from '../src/engine.js';
import { EMERGENCY_SCRIPT, SAFETY_INSTRUCTIONS, scanRedFlags } from '../src/safety.js';
import { runTool } from '../src/tools.js';

const fresh = () => new SnakeEngine(openDb(':memory:'));

test('risk grading: brown slender = high, suspected eastern brown', () => {
  const e = fresh();
  const r = e.assessRisk('s1', { colour: 'brown', build: 'slender', length_m: 1.5, indoors: true });
  assert.equal(r.risk_level, 'high');
  assert.match(r.suspected_species, /brown/);
  assert.deepEqual(r.safety_instructions, SAFETY_INSTRUCTIONS);
});

test('risk grading: unknown defaults moderate + treat as venomous; python low, escalates indoors', () => {
  const e = fresh();
  const u = e.assessRisk('s1', { colour: 'greyish' });
  assert.equal(u.risk_level, 'moderate');
  assert.match(u.suspected_species, /treat as venomous/);
  const p = e.assessRisk('s2', { colour: 'patterned', build: 'thick', length_m: 2.2 });
  assert.equal(p.risk_level, 'low');
  const pi = e.assessRisk('s3', { colour: 'patterned', build: 'thick', length_m: 2.2, indoors: true });
  assert.equal(pi.risk_level, 'moderate');
  const k = e.assessRisk('s4', { colour: 'black', belly: 'red', kids_or_pets_present: true });
  assert.equal(k.risk_level, 'high'); // moderate escalated by kids/pets
});

test('emergency red line: bite/breathing/child -> verbatim script, dispatch blocked', () => {
  for (const flags of [{ bitten: true }, { breathing_difficulty: true }, { child_bitten: true },
                       { caller_words: 'my daughter was bitten on the ankle' }]) {
    const e = fresh();
    const r = e.assessRisk('s', { colour: 'brown', ...flags });
    assert.equal(r.status, 'emergency');
    assert.equal(r.must_say, EMERGENCY_SCRIPT);
    assert.match(r.must_say, /000/);
    assert.match(r.must_say, /Do NOT use a tourniquet/);
    assert.equal(e.findCatcher('s', 'Carlton').status, 'emergency');
    assert.equal(e.createDispatch('s', '+61400000000').status, 'emergency');
  }
  assert.equal(scanRedFlags('it is coiled near the washing machine'), false);
});

test('dispatch matching: suburb match, high risk only venomous-licensed, ETA order', () => {
  const e = fresh();
  e.assessRisk('s', { colour: 'brown', build: 'slender', indoors: true }); // high
  const c = e.findCatcher('s', 'Carlton');
  assert.equal(c.catcher_name, 'Mia Torres');
  assert.equal(c.licensed_venomous, true);
  assert.equal(c.matched_suburb, true);
  // Werribee's local catcher is not venomous-licensed -> high risk skips him.
  const e2 = fresh();
  e2.assessRisk('s', { colour: 'brown', build: 'slender' });
  const c2 = e2.findCatcher('s', 'Werribee');
  assert.notEqual(c2.catcher_name, 'Jack Murphy');
  assert.equal(c2.licensed_venomous, true);
});

test('full flow: intake->assessed->dispatched, receipt, idempotent, SMS rules', async () => {
  const e = fresh();
  assert.match(e.findCatcher('s', 'Carlton').error, /Assess risk first/);
  e.assessRisk('s', { colour: 'brown', build: 'slender', length_m: 1.5, indoors: true });
  e.findCatcher('s', 'Carlton');
  const d = await runTool(e, 's', '+12395108530', 'create_dispatch', { address: '18 Leicester St' });
  assert.equal(d.status, 'dispatched');
  assert.match(d.dispatch_id, /^SNK-[A-Z0-9]{6}$/);
  assert.equal(d.receipt_path, `/receipt/${d.dispatch_id}`);
  assert.match(d.say_to_caller, /Mia Torres/);
  assert.equal(d.sms_caller, 'skipped_non_au_number'); // A2P: no SMS loop for US judges
  const row = e.getReceipt(d.dispatch_id);
  assert.equal(row.catcher_name, 'Mia Torres');
  assert.equal(row.state, 'dispatched');
  const again = e.createDispatch('s', '+12395108530');
  assert.equal(again.dispatch_id, d.dispatch_id); // idempotent, no double dispatch
  assert.equal(e.getReceipt('SNK-NOPE00'), null);
});

test('seed network: 6 catchers, regions spread, most venomous-licensed', () => {
  assert.equal(SEED_CATCHERS.length, 6);
  assert.ok(SEED_CATCHERS.filter((c) => c.venomous).length >= 5);
  assert.ok(new Set(SEED_CATCHERS.map((c) => c.region)).size >= 5);
});
