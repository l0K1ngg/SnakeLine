import { EMERGENCY_SCRIPT, SAFETY_INSTRUCTIONS, scanRedFlags } from './safety.js';

// SnakeLine dispatch engine. ALL safety-critical decisions are code:
//  - red flags -> emergency script (verbatim constant), dispatch blocked
//  - species suspicion + risk level -> rule table below, never model judgement
//  - catcher matching -> region/ETA/licence rules over seed data
// State machine per session: intake -> assessed -> dispatched
//                             intake -> emergency (terminal for dispatch)

// Rule table: first match wins. Identification is "suspected" only and is
// used solely for dispatch priority — callers are always told to treat the
// snake as venomous and keep away, whatever the level.
const SPECIES_RULES = [
  { suspected: 'eastern brown snake', level: 'high',
    when: (f) => /brown|tan|copper/.test(f.colour) && f.build !== 'thick' },
  { suspected: 'tiger snake', level: 'high',
    when: (f) => /band|stripe/.test(f.pattern) || (/olive|dark/.test(f.colour) && f.nearWater) },
  { suspected: 'death adder', level: 'high',
    when: (f) => f.build === 'thick' && /triangular|wide|flat/.test(f.headShape) && (f.lengthM ?? 9) < 1 },
  { suspected: 'red-bellied black snake', level: 'moderate',
    when: (f) => /black/.test(f.colour) && /red|pink|cream/.test(f.belly) },
  { suspected: 'carpet python', level: 'low',
    when: (f) => (f.lengthM ?? 0) >= 1.8 && f.build === 'thick' },
  { suspected: 'green tree snake', level: 'low',
    when: (f) => /green/.test(f.colour) && (f.lengthM ?? 9) < 1.5 },
];

const norm = (s) => String(s || '').toLowerCase();

export class SnakeEngine {
  constructor(db) {
    this.db = db;
    this.holds = new Map(); // Simulated 2-minute resource reservations on this single worker.
    this.sessions = new Map(); // sessionId -> {state, assessment, suburb}
  }

  session(id) {
    if (!this.sessions.has(id)) this.sessions.set(id, { state: 'intake' });
    return this.sessions.get(id);
  }

  withdraw(id){
    const s=this.session(id);
    if(!s.dispatch || s.state==='emergency')return;
    this.db.prepare("UPDATE dispatches SET state='cancelled' WHERE id=?").run(s.dispatch.dispatch_id);
    if(this.holds.get(s.catcher.id)?.owner===id)this.holds.delete(s.catcher.id);
    s.dispatch=null;s.catcher=null;s.state='intake';
  }

  assessRisk(sessionId, features = {}) {
    const s = this.session(sessionId);
    const f = {
      colour: norm(features.colour), pattern: norm(features.pattern),
      belly: norm(features.belly), headShape: norm(features.head_shape),
      build: norm(features.build), lengthM: features.length_m ?? null,
      nearWater: !!features.near_water, indoors: !!features.indoors,
      kidsOrPets: !!features.kids_or_pets_present,
    };
    const redFlag = s.state === "emergency" || features.bitten || features.breathing_difficulty ||
      features.child_bitten || scanRedFlags(features.caller_words || '');
    if (redFlag) {
      if (s.dispatch && this.holds.get(s.catcher.id)?.owner === sessionId) this.holds.delete(s.catcher.id);
      if (s.dispatch) this.db.prepare("UPDATE dispatches SET state='cancelled' WHERE id=?").run(s.dispatch.dispatch_id);
      s.state = 'emergency';
      return { status: 'emergency', risk_level: 'emergency', must_say: EMERGENCY_SCRIPT,
        dispatch: 'blocked — emergency services first' };
    }
    const rule = SPECIES_RULES.find((r) => r.when(f));
    let level = rule?.level || 'moderate'; // unknown = treat as venomous
    // Escalators: indoor snake, or kids/pets exposed, raises dispatch priority.
    if (f.indoors && level === 'low') level = 'moderate';
    if (features.exposureChange || f.kidsOrPets) level = 'high';
    if (s.dispatch) return s.dispatch;
    s.catcher = null;
    s.state = 'assessed';
    s.lastFeatures={...features};
    s.assessment = { level, suspected: rule?.suspected || 'unidentified — treat as venomous', features: f };
    return {
      status: 'assessed', risk_level: level,
      suspected_species: s.assessment.suspected,
      note: 'Suspected only, from caller description. Treat as venomous regardless.',
      safety_instructions: SAFETY_INSTRUCTIONS,
      next_step: 'Ask which suburb, then call find_catcher.',
    };
  }

  findCatcher(sessionId, suburb = '') {
    const s = this.session(sessionId);
    if (s.state === 'emergency') return { status: 'emergency', must_say: EMERGENCY_SCRIPT };
    if (s.state === 'intake') return { error: 'Assess risk first (assess_risk) before finding a catcher.' };
    if (s.dispatch) return s.dispatch;
    s.catcher = null;
    const q = norm(suburb).trim();
    const all = this.db.prepare('SELECT * FROM catchers').all();
    const matched = all.filter((c) => q && c.suburbs.split(/ (?!(?:hill|cook|crossing)\b)/).includes(q));
    if (!matched.length) return {error:'Outside demo coverage'};
    const eligible = c => c.venomous && !s.declined?.has(c.id) && !(this.holds.get(c.id)?.until > Date.now());
    const local = matched.filter(eligible);
    const metro = matched[0].region.split('-')[0];
    const pool = local.length ? local : all.filter(c => eligible(c) && c.region.split('-')[0] === metro);
    if (!pool.length) return {error:'No available qualified match'};
    const chosen = pool.sort((a,b)=>a.eta_min-b.eta_min)[0];
    const c = {...chosen,eta_min:chosen.eta_min+(local.length?0:20)};
    s.coverage=local.length?'Local roster':'Metro backup';
    s.suburb = suburb; s.catcher = c;
    return { status: 'catcher_found', catcher_name: c.name, region: c.region,
      eta_min: c.eta_min, licensed_venomous: !!c.venomous,
      matched_suburb: !!local.length, coverage:s.coverage,
      next_step: 'Confirm the address with the caller, then call create_dispatch.' };
  }

  responder(id,action,receipt,eta){
    const s=this.sessions.get(id);
    if(!s?.dispatch||s.state!=='dispatched'||s.dispatch.receipt_path!==receipt)return;
    const d=s.dispatch;
    if(action==='decline'&&!d.accepted){
      (s.declined??=new Set()).add(s.catcher.id);
      this.withdraw(id);
      this.assessRisk(id,s.lastFeatures||{});
      return this.findCatcher(id,s.suburb);
    }
    const hold=this.holds.get(s.catcher.id);
    if(hold?.owner!==id||hold.until<=Date.now())return;
    if(action==='accept'&&!d.accepted)eta=s.catcher.eta_min;
    else if(action!=='eta'||!d.accepted||!Number.isInteger(eta)||eta<5||eta>180||eta===s.catcher.eta_min)return;
    this.db.prepare("UPDATE dispatches SET state='accepted',eta_min=? WHERE id=? AND state!='cancelled'").run(eta,d.dispatch_id);
    d.accepted=true;d.eta_min=s.catcher.eta_min=eta;
    hold.until=Date.now()+120000;
    return d;
  }

  createDispatch(sessionId, callerPhone = '', address = '') {
    const s = this.session(sessionId);
    if (s.state === 'emergency') return { status: 'emergency', must_say: EMERGENCY_SCRIPT };
    if (!s.catcher) return { error: 'No catcher selected — call find_catcher first.' };
    if (s.state === 'dispatched' && s.dispatch) return s.dispatch; // idempotent
    if(this.holds.get(s.catcher.id)?.until>Date.now())return {error:'Responder unavailable'};
    let id;
    do id='SNK-'+crypto.randomUUID().slice(0,6).toUpperCase();while(this.getReceipt(id));
    this.db.prepare(`INSERT INTO dispatches
      (id,session_id,caller_phone,suburb,risk_level,suspected,catcher_id,catcher_name,eta_min,state,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id, sessionId, '', s.suburb || '', s.assessment.level,
        s.assessment.suspected, s.catcher.id, s.catcher.name, s.catcher.eta_min,
        'dispatched', Date.now());
    this.holds.set(s.catcher.id,{owner:sessionId,until:Date.now()+120000});
    s.state = 'dispatched';
    s.dispatch = {
      status: 'dispatched', dispatch_id: id, catcher_name: s.catcher.name,
      eta_min: s.catcher.eta_min, risk_level: s.assessment.level,
      suspected_species: s.assessment.suspected, address,
      receipt_path: `/receipt/${id}`,
      say_to_caller: `Your dispatch number is ${id.split('').join(' ')}. ` +
        `${s.catcher.name}, simulated match, no one is coming — about ` +
        `${s.catcher.eta_min} minutes. Keep well away. This is a simulation only.`,
      safety_instructions: SAFETY_INSTRUCTIONS,
    };
    return s.dispatch;
  }

  getReceipt(id) {
    return this.db.prepare('SELECT * FROM dispatches WHERE id = ?').get(id) || null;
  }
}
