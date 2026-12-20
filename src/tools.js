import { sendSms } from './sms.js';

export const TOOL_DEFS = [
  { type: 'function', function: { name: 'assess_risk',
    description: 'Grade the risk from the caller\'s description. Call as soon as you have colour/length/where it is, and IMMEDIATELY if anyone may have been bitten or has trouble breathing. Returns the risk level and safety instructions you must relay. Never grade risk or identify species yourself.',
    parameters: { type: 'object', properties: {
      colour: { type: 'string', description: 'e.g. brown, black, green, olive' },
      pattern: { type: 'string', description: 'e.g. banded, plain, blotchy' },
      belly: { type: 'string', description: 'belly colour if seen from a safe distance' },
      head_shape: { type: 'string', description: 'triangular, rounded, hard to tell' },
      build: { type: 'string', description: 'slender or thick' },
      length_m: { type: 'number', description: 'estimated length in metres' },
      near_water: { type: 'boolean' },
      indoors: { type: 'boolean', description: 'snake is inside the house' },
      kids_or_pets_present: { type: 'boolean' },
      bitten: { type: 'boolean', description: 'anyone bitten or possibly bitten' },
      child_bitten: { type: 'boolean' },
      breathing_difficulty: { type: 'boolean' },
      caller_words: { type: 'string', description: 'caller\'s exact words about symptoms, if any' } } } } },
  { type: 'function', function: { name: 'find_catcher',
    description: 'Find the nearest licensed snake catcher for the caller\'s suburb. Call after assess_risk.',
    parameters: { type: 'object', required: ['suburb'], properties: {
      suburb: { type: 'string', description: 'e.g. Carlton, Preston, Brisbane' } } } } },
  { type: 'function', function: { name: 'create_dispatch',
    description: 'Create the dispatch job after find_catcher and address confirmation. Returns the dispatch number to read aloud slowly, catcher name, ETA, and a web receipt path.',
    parameters: { type: 'object', properties: {
      address: { type: 'string', description: 'street address as given by caller' } } } } },
];

export async function runTool(engine, sessionId, callerPhone, name, args) {
  if (name === 'assess_risk') return engine.assessRisk(sessionId, args);
  if (name === 'find_catcher') return engine.findCatcher(sessionId, args.suburb);
  if (name === 'create_dispatch') {
    const r = engine.createDispatch(sessionId, callerPhone, args.address || '');
    if (r.status === 'dispatched') {
      // SMS is OPTIONAL and only for Australian numbers: A2P 10DLC blocks
      // SMS to US judges, so the closed loop is the spoken dispatch number
      // + web receipt, never the text message.
      if ((callerPhone || '').startsWith('+61')) {
        r.sms_caller = await sendSms(callerPhone,
          `SnakeLine dispatch ${r.dispatch_id}: ${r.catcher_name} is on the way, ETA ~${r.eta_min} min. Stay out of the room, door shut.`);
      } else {
        r.sms_caller = 'skipped_non_au_number';
      }
    }
    return r;
  }
  return { error: `Unknown tool ${name}` };
}
