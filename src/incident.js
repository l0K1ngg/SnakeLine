// Keep facts separate from the last question. Only a new observation revises a fact.
const animal=/\b(?:dog|cat|puppy|kitten|pet)s?\b/
const child=/\b(?:child|children|kids?|daughter|son|baby|toddler)\b/
const colour=/\b(brown|black|green|grey|gray|copper|dark|tan|yellow|olive|red)\b/g
const zone=/\b(kitchen|garage|garden|backyard|yard|laundry|bedroom|lounge|hallway|porch|patio|shed|pool|bathroom|pantry|driveway)\b/g
const yes=/^(?:yes|yeah|yep|correct|that's right)[.,! ]*$/
const no=/^(?:no|nope|nah|negative)[.,! ]*$/
export function update(c,p,input){
 const f=c.incident??={},scene=c.scene??={},t=input.toLowerCase().replaceAll('’',"'")
 const delta=p.facts||{},before=f.suburb
 const latest=t.split(/\b(?:actually|i meant|instead|sorry|rather|correction|make that)\b/).at(-1)
 const position=t.match(/\b(?:i'm|i am|we're|we are|i'm now|we're now) (?:now |safely )?(?:in (?:the |my )?)?(upstairs|downstairs|outside|inside|bedroom|car|house|garage|kitchen|bathroom|lounge|hallway)\b/)
 if(position){
  f.callerPosition=position[1]
  if(/with (?:my |our |the )?(?:daughter|son|child|kids|children)/.test(t))f.childPosition=position[1]
 }
 const safe=/\b(?:well away|safely away|safely outside|behind a closed door|door (?:is )?(?:shut|closed)|at a safe distance)\b/.test(t)
 const danger=/\b(?:not safe|not away|too close|at my feet|right next to me|in front of me|coming toward[s]? me|danger zone|within reach)\b/.test(latest)
 const trapped=/\b(?:trapped|cornered|can't get out|exit is blocked|blocking (?:my |the )?(?:door|exit|path))\b/.test(latest)
 if(p.unhurt===true||/\b(?:no injuries|no bites|nobody(?:'s| has| was)? (?:been )?bitten|no one (?:was |has been )?bitten|everyone is fine)\b/.test(t)||c.focus==='screen'&&no.test(t))f.unhurt=true
 if(danger||trapped||delta.caller==='exposed'||p.blocked===true||p.close===true&&/beside|metre|meter|right by|next to me|on my foot|at my feet/.test(t)||c.focus==='distance'&&no.test(t)){
  f.clear=false; f.blocked=trapped||p.blocked===true
 }else if(p.clear===true||safe&&!/\b(?:not|never|isn't|aren't)\b/.test(t)||c.focus==='distance'&&yes.test(t)){
  f.clear=true;f.blocked=false
 }
 const area=typeof p.suburb==='string'?p.suburb.toLowerCase().trim():''
 if(/\b(?:wrong suburb|wrong address|not in)\b/.test(t)&&(!area||area===before))delete f.suburb
 if(/^[a-z ]{3,32}$/.test(area)&&t.includes(area)&&!t.includes('not in '+area)&&!t.includes('not '+area))f.suburb=area
 const names=latest.match(/\b(?:preston|carlton|fitzroy|brunswick|richmond|northcote|coburg|melbourne|sydney|brisbane)\b/g)
 if(names?.length===1&&!latest.includes('not '+names[0])&&!latest.includes('not in '+names[0])&&(!area||area===names[0]))f.suburb=names[0]
 const shade=latest.match(colour)?.at(-1)
 if(shade&&!latest.includes('not '+shade)&&(!animal.test(latest)||latest.includes('snake')||p.colour===shade))f.colour=shade
 if(f.colour&&latest.includes('not '+f.colour))delete f.colour
 const where=latest.match(zone)?.at(-1)
 const snakeZone=typeof delta.snakeZone==='string'?delta.snakeZone.toLowerCase():''
 if(snakeZone&&t.includes(snakeZone)&&snakeZone.match(zone)?.includes(snakeZone))f.zone=snakeZone
 else if(where&&where!==position?.[1]&&(!animal.test(latest)&&!child.test(latest)||new RegExp('snake[^,.]{0,35}\\b'+where+'\\b').test(latest)))f.zone=where
 if(f.zone)scene.zone=f.zone
 if(f.colour)c.features.colour=f.colour
 else delete c.features.colour
 if(f.zone)c.features.indoors=/kitchen|garage|bedroom|bathroom|laundry|lounge|hallway|pantry/.test(f.zone)
 else if(p.indoors===true)c.features.indoors=true
 if(/striped|bands|stripes/.test(t))c.features.pattern='striped'
 if(f.zone==='pool')c.features.near_water=true
 if(p.unknown===true||c.focus==='observe'&&/can't tell|don't know|no idea|not sure/.test(t))f.unknown=true
 for(const [key,re] of [['pet',animal],['child',child]]){
  const clause=t.split(/[,.;]|\b(?:but|while|and then)\b/).filter(x=>re.test(x)).at(-1)
  const v=delta[key]
  if(!clause&&!(c.focus===key&&(v||/^(?:he|she|it|they)(?:'s| is| are) (?:now )?safe/.test(t))))continue
  if(key==='child'&&clause&&!position&&/now|moved|went|ran/.test(clause))delete f.childPosition
  const words=clause?.slice(clause.search(re))||''
  if(/near (?:it|the snake)|with the snake|chasing|next to (?:it|the snake)|not safe|same room as/.test(words)||v==='exposed')f[key]='exposed'
  else if(/\b(?:is |are |now |'s )?(?:safe|well away|behind a closed door)\b/.test(words)&&!/not|unsure|if |maybe|think|\?/.test(clause||'')||!clause&&/^(?:he|she|it|they)(?:'s| is| are) (?:now )?(?:safe|well away)/.test(t))f[key]='safe'
  else if(/outside|out the door|backyard|garden|porch/.test(words)||v==='outside')f[key]='outside'
  else if(!f[key]||v==='unknown'||/don't know|lost sight/.test(words))f[key]='unknown'
 }
 const state=k=>({safe:'reported safe',outside:'outside - safety unknown',exposed:'exposed',unknown:'safety unknown'})[f[k]]
 if(f.pet)scene.pet='Pet '+state('pet')
 if(f.child)scene.people='Child '+(f.childPosition?'last '+f.childPosition+' - ':'')+state('child')
 if(f.pet||f.child)c.features.kids_or_pets_present=true
 c.evidence=[f.callerPosition&&'Caller '+f.callerPosition,scene.people,scene.pet,scene.zone,c.features.colour,c.features.pattern].filter(Boolean).join(' / ')||'Unconfirmed'
 c.remembered=f.suburb||null
 return {f,changed:!!before&&before!==f.suburb,exposed:f.pet==='exposed'||f.child==='exposed'}
}
