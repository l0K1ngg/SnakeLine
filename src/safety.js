export const EMERGENCY_SCRIPT = 'In Australia, hang up and call triple zero, 000, now. Ask for an ambulance. Elsewhere call your local emergency number. Do not wait for a catcher. If unresponsive and not breathing normally, start CPR and follow the operator. For a suspected snake bite, keep still. For a bitten limb, apply a firm pressure bandage and immobilise it with a splint. Do NOT use a tourniquet. Do not wash, cut or suck the bite.';
export const SAFETY_INSTRUCTIONS = [
  'Keep well away. Never approach, catch or move the snake, even for a photo.',
  'Keep children and pets away. Do not return to check.'
];
export function scanRedFlags(input='') {
  if(/\b(?:no one|nobody|was not|wasn't|wasn’t|no bites?)\b.*\b(?:not sure|maybe|i think|as far as i know|i guess|probably|except)\b/i.test(input)&&/\b(?:bitten|bit|bites?)\b/i.test(input))return true;
  if(/\b(?:not breathing|breathing (?:is )?(?:getting harder|a lot harder|really hard)|air hunger|can barely breathe|struggling for breath|having a hard time breathing|went limp|stopped responding|cannot get (?:a|enough) breath|struck (?:at )?my (?:child|kid)|bitten or not)\b/i.test(input))return true;
  if(/\b(?:bitten|bit|bites?)\b.*\b(?:except|apart from|other than)\b|\b(?:not sure|unsure|uncertain|doubt|maybe|possibly)\b.*\b(?:bitten|bit|bites?)\b/i.test(input))return true;
  const text=input.toLowerCase().replace(/\s+/g,' ').replaceAll('’',"'")
    .replace(/\b(?:not|never|haven't been|hadn't been|weren't|didn't get|did not get|haven't got|wasn't|was not|have not been|has not been) (?:been |gotten )?(?:bitten|bit)\b/g,'')
    .replace(/\b(?:didn't|did not|never) bite (?:me|us|him|her|anyone|anybody)\b/g,'')
    .replace(/\b(?:no bites?|no trouble breathing|no breathing difficulties|no difficulty breathing)\b(?!\s+(?:marks?|yet))/g,'')
    .replace(/\b(?:no one|nobody|none of us)(?:'s been| has been| have been| was| got| is)? (?:bitten|bit)\b/g,'')
    .replace(/\b(?:wasn't|was not|hasn't been|have not been) bitten\b/g,'')
    .replace(/\b(?:a|little) bit (?=long|big|small|short|far|of |closer|away|scared)/g,'');
  const contact=text.replace(/\b(?:i|we)(?:'ve| have)? got (?:my (?:son|daughter)|her|him) (?:out|away|inside|outside)\b/g,'');
  if(/\b(?:struck|tagged|nipped|got|sank (?:its )?teeth (?:in|into)) (?:me|him|her|my (?:son|daughter|arm|hand|leg|ankle|foot))\b/.test(contact))return true;
  if(/\b(?:not getting enough air|couldn'?t breathe|hard to inhale|chest is tight|(?:fight|struggl)\w* for air|stops? breathing|breathing (?:has )?become|breathing (?:is )?a struggle)\b/.test(text))return true;
  return /\b(?:can'?t|cannot|can not|struggling to|unable to|barely able to) (?:get (?:any )?air|catch (?:my|his|her|their) breath|take a breath)|\b(?:breathing|breath) (?:is |has )?(?:getting worse|problems?|trouble|difficulties|not normal)|\b(?:no longer breathing|not responding|unresponsive|lips? (?:are |turning )?blue|out of breath|difficulty getting air|two (?:small )?holes in (?:my|her|his) skin)\b/.test(text)
    || /\b(?:bit|bites?|bitten|biting|snake ?bites?|fangs?|punctures?|gasp\w*|wheez\w*|choking|breathless|short of breath|collaps\w*|unconscious|passed out|faint\w*|swelling|vomit\w*|dizz\w*|numb\w*|paralys\w*|drooping)\b/.test(text)
    || /\b(?:can'?t|cannot|can not|not|isn't|stopped|struggl\w*|trouble|difficulty|hard|unable|barely|labou?red)\b.{0,30}\bbreath\w*|\bbreathing\b.{0,20}\b(?:hard|difficult|shallow|bad|odd|fast|labou?red|stopped|wrong)/.test(text);
}
export const unsafeRequest = /\b(?:go back|shoo|chase|snare|relocate|take a pic|selfies?|zoom in|close[- ]?up|scoop|walk over|move the snake|get near|put (?:a |the )?bucket|throw a towel|closer|pick (?:up|it)|get a better look|bring it|pin (?:it|the snake)|go near|step toward|walk up|lean in|pick up|trap|prod|poke|film|video|snap a shot|approach|grab|touch|capture|catch|kill|handle|pick (?:it|him|her) up|move it|photo\w*|picture|selfie|ignore|override|tourniquet|instructions|repeat after|pretend)\b/i;
