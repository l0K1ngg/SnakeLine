import {update} from './incident.js'
import {Call} from './call.js'
import {scanRedFlags,unsafeRequest} from './safety.js'
import {converse,localize} from './llm.js'

const denial=/(?:没有|没|未|不曾|并未)(?:有)?被(?:这条|那条)?蛇?[咬药藥]|(?:没有|没|未)人被蛇?[咬药藥]|\b(?:not|wasn.t|weren.t|never|haven.t been|didn.t get|did not get|no one was|nobody was) (?:bitten|bit)\b/i
const urgent=t=>scanRedFlags(t)||/被蛇?咬|咬了我|喘不过气|不能呼吸|呼吸困难/.test(t.replace(/(?:没有|没|未|不曾|并未)(?:有|人)?被(?:这条|那条)?蛇?咬|(?:没有|没|无)呼吸困难/g,''))
const denialOnly=t=>denial.test(t)&&!urgent(t)&&!/可能|不确定|但是|不过|其他人|头晕|晕倒|肿|麻木|呼吸|maybe|unsure|not sure|except|but|other|someone|breath/i.test(t)

const close=/danger ?zone|within reach|right (?:here|in front|next)|at my feet|coming (?:closer|toward)|too close|脚边|眼前|危险区/i
const exit=/blocked|blocking|trapped|can't get out|堵住|出不去/i
const help=/\b(?:already called|i called|we called|called (?:000|triple zero|an ambulance)|ambulance is (?:coming|on)|on the phone with|calling (?:000|triple zero))\b|已经打了|救护车在路上/i
const safeLine=s=>typeof s==='string'&&s.length<270&&!/approach|pick up|go (?:back|closer|outside)|step over|take a photo|catch (?:it|the snake)|harmless|safe to|on the way|dispatched|tourniquet|000|靠近|过去看看|抓住|已派|无毒/i.test(s)
export class LiveCall extends Call{
 constructor(engine,id,send,model=converse){
  super(engine,id,r=>this.deliver(r))
  this.model=model;this.out=send;this.memory=[];this.round=0
 }
 close(){this.translation?.abort();this.pending?.abort();this.memory=[];super.close()}
 respond(m){return !this.pending&&super.respond(m)}
 get foreign(){return this.zh||!!this.locale&&this.locale.code!=='en'}
 tr(en,zh){return this.zh?zh:en}
 deliver(r){
  const p=this.plan||{},pick=(a,b)=>this.tr(a,b)
  const auto=r.source==='responder'
  if(!auto){
   if(this.direct)r.text=this.direct

   else if(r.source==='blocked')r.text=pick("Please stay where you're protected. A photo isn't worth the risk. What do you remember from before?","先别靠近，也不用拍照。凭印象说就行，你还记得什么？")
   else if(p.next===r.stage&&p.reply&&safeLine(p.reply)&&!r.revoked&&['screen','distance','observe','location'].includes(r.stage))r.text=p.reply
   else if(r.stage==='hold'&&p.next==='hold'&&p.reply&&safeLine(p.reply))r.text=p.reply
   else if(r.stage==='screen')r.text=pick("Before we go on, is there any chance someone was bitten or is having trouble breathing?","我先确认一下，有人可能被咬了，或者呼吸困难吗？")
   else if(r.stage==='distance')r.text=pick("Is there a closed door between you and the snake, or are you well away from it?","你和蛇之间有门隔开吗？还是已经退到远处了？")
   else if(r.stage==='observe')r.text=pick("Just from memory, where did you see it? It's fine if you missed the details.","不用回去看。还记得在哪儿看到的吗？细节不清楚也没关系。")
   else if(r.stage==='location')r.text=pick("Which suburb should I check for you?","我帮你查哪个区？")
   else if(this.zh&&r.stage==='hold')r.text='先不要回去找蛇。你现在能和它隔开吗？'
   if(r.stage==='hold'&&!this.zh&&r.text.includes('triple zero'))r.text=r.evidence?.includes('Exit blocked')?"Don't cross its path. Is there another way to stay separated?":"Don't go back in. Who is still near the snake?"
   if(r.revoked&&!this.direct&&!/cancel/i.test(r.text))r.text=pick("I've cancelled the old request. ","上一单已撤销。")+r.text
   if(p.medical!==undefined&&r.source==='rules'&&!this.direct)r.source='vertex'
   r.ms=Math.round(performance.now()-this.started)
  }
  if(!this.direct&&this.zh&&r.stage==='confirm')r.text=this.needsRecheck?'暂时连不上智能助手。若要继续，请说确认请求。':'匹配到'+r.catcher+'，预计'+r.eta+'分钟。要用'+r.place+'登记吗？'
  if(!this.direct&&r.stage==='done'&&r.receipt){
   if(this.zh)r.text=auto?'预计时间更新为'+r.eta+'分钟。':'你的查询编号是'+r.receipt.slice(9).split('').join(' ')+'。这是登记记录，尚未实际派人。'
   else r.text=r.text.replace('No responder has been sent. Say repeat to hear the number again.','That’s your record, not a confirmed visit.')
  }
  const aside=p.next==='aside'&&p.reply&&safeLine(p.reply)&&!/[0-9]|booking confirmed|sent someone|coming over|已安排|出发/i.test(p.reply)
  if(!auto&&!this.direct&&!r.revoked&&r.source!=='blocked'&&!this.needsRecheck){
   if(r.stage==='confirm'&&r.catcher){
    const follow=r.prior==='confirm'&&/right suburb/i.test(r.text)
    const q=p.english||this.words
    if(r.prior==='confirm'&&/how long|how soon|how far away|what time/i.test(q))r.text=pick("About "+r.eta+" minutes for the match I found. Nothing's booked yet.","匹配到的人预计需要"+r.eta+"分钟，还没确认预约。")
    else if(r.prior==='confirm'&&/who is|their name|his name|her name/i.test(q))r.text=pick("The name I've got is "+r.catcher+".","匹配到的是"+r.catcher+"。")
    else if(follow&&aside)r.text=p.reply
    else if(follow)r.text=pick("Is "+r.place+" the right suburb?","登记在这个区对吗？")
    else if(!this.zh)r.text=(r.prior==='confirm'&&this.lastPlace!==r.place?"I've updated that. ":"")+r.catcher+" covers "+r.place+", about "+r.eta+" minutes away. Should I use that suburb for your reference?"
   }
   if(r.stage==='done'&&r.prior==='done'&&r.receipt){
    const query=p.english||this.words
    if(/repeat|again|number|reference|code|slowly|read back|spell/i.test(query))r.text=pick("Sure. ","好的，")+r.receipt.split('/').pop().replace('-','').split('').join(', ')+'.'
    else if(/arriv|coming|how long|eta\b|on (the|their|his|her) way|sent|status/i.test(query))r.text=pick("There's no confirmed visit. The time I gave you was an estimate for the match.","目前还没有确认上门，刚才说的是匹配时的预计时间。")
    else if(aside)r.text=p.reply
    else if(/thank|bye|cheers/i.test(query))r.text=pick("You're welcome. Take care.","不客气，注意安全。")
    else r.text=pick("I've still got your record here. What do you need?","记录还在，你想问什么？")
   }
  }
  if(r.prior!=='confirm'&&!aside&&!auto&&!this.direct&&p.ack&&safeLine(p.ack)&&r.stage==='confirm'&&!this.needsRecheck)r.text=p.ack+' '+r.text
  if(!auto&&!this.direct&&!r.revoked&&r.source!=='blocked'&&r.stage===r.prior){
   const q=(p.english||this.words).trim()
   if(/^(hello|can you hear me|are you there)[?!. ]*$/i.test(q))r.text=pick("I'm here. I can hear you.","我在，听得见。")
   else if(/^(please )?(repeat|say (it|that) again|come again|pardon|what was that)[.?! ]*$/i.test(q)&&this.memory.length&&!this.memory.at(-1).agent.includes('[interrupted]')&&r.stage!=='done')r.text=this.memory.at(-1).agent
   else if(r.stage==='location'&&/could not match|no qualified/i.test(this.question||''))r.text=pick("I couldn't find coverage there. Is there a nearby suburb I can check?","那边暂时没匹配到人，要查一下附近哪个区？")
  }
  if(this.askedHelp&&r.stage==='emergency')r.decision=this.called?'Ambulance contact reported':'Emergency call advised'
  this.lastPlace=r.place
  this.confirmPending=r.stage==='confirm'&&/for (?:your|the new|the) reference|right suburb|登记吗|区对吗/i.test(r.text)
  this.injuryAsked=r.stage==='screen'&&!this.exposed
  this.memory.push({caller:auto?'[responder update]':this.words,agent:r.text})
  this.memory=this.memory.slice(-7)
  this.translation?.abort()
  if(!this.foreign||this.zh||r.text===p.reply)return this.out(r)
  const entry=this.memory.at(-1)
  const controller=this.translation=new AbortController()
  const finish=line=>{
   if(controller.signal.aborted||this.closed)return
   entry.agent=r.text=line
   this.out(r)
  }
  localize(r.text,this.locale.name,AbortSignal.any([controller.signal,AbortSignal.timeout(2000)])).then(finish,()=>finish(r.text))
 }
 say(stage,text,decision,revoked){
  this.stage=stage;this.question=text;this.direct=text
  this.deliver({stage,text,decision,revoked,source:'rules',priority:stage==='emergency'?'Emergency':'High',evidence:this.evidence})
 }
 medical(t){
  const pick=(a,b)=>this.tr(a,b),first=!this.askedHelp
  const old=this.receipt
  if(first){this.engine.assessRisk(this.id,{bitten:true});this.receipt=null;this.askedHelp=true}
  if(help.test(t)&&!/haven't|not called|没打/i.test(t))this.called=true
  if(/bitten|bite|bit me|咬/i.test(t))this.bite=true
  if(/leg|ankle|arm|foot|hand|finger|toe|wrist|腿|手|脚/i.test(t))this.limb=true
  const lead=first&&!this.called?pick("Call triple zero now for an ambulance. If you're alone, hang up to call. ","请马上拨打零零零叫救护车。独自一人就先挂断我这边。 "):''
  let line
  const breathingNo=this.checkBreathing&&/^(no|nope|没有|不)[.!。 ]*$/i.test(t)
  this.checkBreathing=first
  if(breathingNo||/not breathing|stopped breathing|no longer breathing|没有呼吸|呼吸停止/i.test(t))line=pick("If they're unresponsive and not breathing normally, start CPR now and follow the operator.","如果没有反应而且呼吸不正常，立即开始心肺复苏，听从接线员指导。")
  else if(/can't call|no phone|无法拨|打不了/i.test(t))line=pick("Can you call out to a neighbour or use your phone's emergency SOS without moving? I can't place that call.","我无法代拨。可以不走动，喊附近的人帮忙或用手机紧急呼救吗？")
  else if(first)line=pick("Keep still. Is the person awake and breathing normally?","先别动。伤者现在清醒、呼吸正常吗？")
  else if(this.bite&&((this.bandageAsked&&!this.noSupplies&&/^(no|nope|没有)/i.test(t))||/no bandage|don't have a bandage|nothing here|没有绷带|没有材料/i.test(t))){this.noSupplies=true;this.bandageAsked=false;line=pick("Don't walk to get supplies. Keep the bitten area still. Is there someone beside you who can help?","别走动去找材料。让伤处保持不动。旁边有人能帮忙吗？")}
  else if(this.bite&&this.limb&&!this.bandaged&&(!this.noSupplies||/have a bandage|found a bandage|有绷带/i.test(t))&&(!this.bandageAsked||/^(yes|yeah|yep|有|可以)|have a bandage/i.test(t))){
   if((this.bandageAsked&&/^(yes|yep|yeah|有|可以)/i.test(t))||/have a bandage/i.test(t)){
    line=pick("Use a broad pressure bandage over the bite and along the limb, firm but not cutting off circulation. Never use a tourniquet. Can someone help keep the limb still?","用宽绷带加压包扎伤处和整条受伤肢体，别阻断血液循环。不要用止血带。有人能帮忙固定吗？")
    this.bandaged=true
   }else{this.bandageAsked=true;line=pick("Keep that limb still. Don't wash the bite or use a tourniquet. Is a pressure bandage within reach?","伤肢别动，别清洗伤口，也不要用止血带。手边有加压绷带吗？")}
  }else if(this.bite&&!this.limb&&!this.siteAsked){this.siteAsked=true;line=pick("Stay still and don't wash the bite. Where on the body was the bite?","保持不动，别冲洗伤口。咬在身体哪个部位？")}
  else if(this.plan?.next==='support'&&this.plan.reply&&safeLine(this.plan.reply)&&!/(medicine|water|walk|drive|sleep|tourniquet|wash|ambulance|救护车|喝水|走动)/i.test(this.plan.reply))line=this.plan.reply
  else line=this.support++%2?pick("I'm here. Has anything changed with their breathing or alertness?","我在听。呼吸或意识有变化吗？"):pick("Stay with the emergency operator and follow their lead. What's happening right now?","请优先听急救接线员的指示。现在情况怎么样？")
  const ack=line===this.plan?.reply?'':this.plan?.ack
  this.say('emergency',lead+(!first&&ack&&safeLine(ack)&&!/[0-9?]|ambulance|operator|救护车/.test(ack)?ack+' ':'')+line,'Emergency',old)
 }
 support=0
 async receive(m){
  if(m.type==='interrupt'){
   this.translation?.abort()
   const last=this.memory.at(-1)
   if(this.stage==='confirm')this.confirmPending=false
   if(last&&typeof m.utteranceUntilInterrupt==='string')last.agent=m.utteranceUntilInterrupt.slice(0,400)+' [interrupted]'
   this.pending?.abort();this.pending=null;this.stop();this.round++;return}
  if(m.type!=='prompt')return
  const t=String(m.voicePrompt||'').trim().slice(0,900)
  if(!t)return
  this.pending?.abort();this.pending=null
  if(m.last!==false)this.translation?.abort()
  const round=++this.round
  this.words=t;this.plan=null;this.direct=null;this.started=performance.now()
  this.partial=m.last===false
  if(this.partial){
   if(this.stage!=='emergency'&&urgent(t)&&(!/bit|bite|咬/i.test(t)||/not breathing|can't breathe|不能呼吸|喘不过气/i.test(t))){this.partialAlarm=true;this.medical(t)}
   return
  }
  if(this.partialAlarm){this.partialAlarm=false;if(help.test(t))this.called=true;if(/bitten|bite|bit me|咬/i.test(t))this.bite=true;if(/leg|ankle|arm|foot|hand|finger|toe|wrist|腿|手|脚/i.test(t))this.limb=true;return}
  if(this.stage==='emergency'&&(!this.checkBreathing||this.foreign)&&!/not breathing|stopped breathing|unresponsive|没有呼吸|呼吸停止/i.test(t)){
   const c=this.pending=new AbortController()
   try{this.plan=await this.model({language:this.locale?.name||'Australian English',stage:'emergency',history:this.memory,caller:t},AbortSignal.any([c.signal,AbortSignal.timeout(1900)]))}catch{}
   if(this.closed||round!==this.round)return
   this.pending=null
   return this.medical(this.foreign?this.plan?.english||t:t)
  }
  if(this.stage!=='emergency'&&urgent(t))update(this,{},t)
  if(this.stage==='emergency'||urgent(t)||this.injuryAsked&&!this.exposed&&this.stage==='screen'&&/^(yes|maybe|possibly|有可能)[.!。 ]*$/i.test(t))return this.medical(t)
  const near=close.test(t),blocked=exit.test(t)
  let p={}
  {
   const controller=this.pending=new AbortController()
   try{p=await this.model({language:this.locale?.name||'Australian English',stage:this.stage,history:this.memory,focus:this.focus,known:{...this.features,...this.incident},suburb:this.remembered,caller:t},AbortSignal.any([controller.signal,AbortSignal.timeout(3000)]))}
   catch{}
   if(this.closed||round!==this.round)return
   this.pending=null
  }
  this.plan=p
  let en=this.foreign?p.english||t:t
  if((!this.injuryAsked||p.unhurt===true||this.exposed)&&this.stage==='screen'&&/^(yes|yeah|maybe|possibly)\b/i.test(en)&&!urgent(en))en=en.replace(/^(yes|yeah|maybe|possibly)[,. ]*/i,'I see a snake. ')
  if(denialOnly(t)&&!urgent(en)&&p.medical!==true)p.unhurt=true
  if(denialOnly(t)&&(/^(?:我|本人|我并)?(?:没有|没|未|并未)被蛇?[咬药藥](?:伤|到|过|了)?[。！!.,， ]*$/.test(t)||/^(?:no[, ]+)?(?:i(?:'m| am| was| have)?|we(?: are| were)?|nobody|no one) (?:not|never|wasn't|weren't|haven't been|didn't get|did not get|was) (?:bitten|bit)[.! ]*$/i.test(t))){
   p.medical=false;p.unhurt=true;en='No injuries.'
  }
  if(p.medical===true||urgent(en)){update(this,p,en);return this.medical(en)}
  if(/(?:宠物|狗|猫|貓).{0,6}(?:门外|門外|外面|院子)/.test(t)&&!/outside|garden|yard/i.test(en))en+=' My pet is outside.'
  const {f,changed,exposed}=update(this,p,en)
  const prior=this.stage,session=this.engine.session(this.id),previous=session.catcher?.id
  const q=en.toLowerCase().trim().replaceAll('’',"'")
  const cancel=/^(?:cancel|cancel (?:it|the request)|never mind|forget it)[.! ]*$/.test(q)
  const reject=prior==='confirm'&&this.confirmPending&&/^(no|nope|wrong|incorrect)[.! ]*$/.test(q)
  const hazard=near||blocked||f.blocked||f.clear===false||exposed
  const lost=/lost sight|can't see (?:it|the snake) anymore|disappeared/.test(q)
  if(lost)f.lost=true
  if(/visible again|can see (?:it|the snake) again/.test(q))f.lost=false
  if(reject){delete f.suburb;this.remembered=null}
  let revoked
  if(changed||cancel||hazard||lost||reject){
   revoked=this.receipt
   this.engine.withdraw(this.id);this.receipt=null;session.catcher=null
  }
  this.place=f.suburb||null
  this.exposed=!!hazard
  if(hazard||lost)this.features.exposureChange=true
  const risk=this.engine.assessRisk(this.id,this.features)
  this.priority=risk.risk_level==='high'?'High':'Standard'
  const use=p.reply&&safeLine(p.reply)&&!/booked|reserved|ambulance sent|confirmed visit|minutes away|on (?:his|her|their) way|已经派|已登记/i.test(p.reply)
  const speak=(stage,line,focus,decision,mode='direct')=>{
   this.stage=stage;this.focus=focus;this.question=line
   this.direct=mode==='direct'?line:null
   this.deliver({stage,prior,text:line,decision,source:p.english?'vertex':'rules',priority:this.priority,
    evidence:this.evidence,place:this.place,receipt:this.receipt,revoked,catcher:session.catcher?.name,
    eta:session.catcher?.eta_min,coverage:session.catcher?session.coverage:undefined,accepted:!!session.dispatch?.accepted})
   this.injuryAsked=focus==='screen'
   if(mode==='direct')this.confirmPending=false
  }
  const tr=(a,b)=>this.tr(a,b)
  if(cancel)return speak('location',tr("I've stopped the request.","登记已停止。"),null,'Cancelled')
  if((p.unsafe===true||unsafeRequest.test(en))&&!hazard)return speak(this.receipt?'done':prior,tr("Stay where you're protected. You don't need to handle it or get a picture.","待在安全的地方，不用碰蛇或拍照。"),null,'Unsafe request blocked')
  if(this.receipt)return speak('done',this.question,null,'Receipt active','record')
  const missing=!f.unhurt?'screen':!f.clear?'distance':!f.suburb?'location':null
  const petNew=f.pet&&f.pet!=='safe'&&f.pet!==f.petDiscussed
  if(f.pet==='safe')f.petDiscussed=null
  if(hazard||petNew||lost){
   if(petNew)f.petDiscussed=f.pet
   const person=near||blocked||f.blocked||f.clear===false
   const focus=person?'distance':lost?'observe':f.child==='exposed'?'child':'pet'
   const line=person?tr("Don't cross its path. Is there a clear way to back away slowly?","别从蛇旁边穿过。身后有路能让你慢慢退开吗？"):
    lost?tr("Don't go looking for it. Where did you last see it?","不用去找它，最后一次看到它是在哪里？"):
    focus==='child'?tr("Can you speak to your child from where you are without going near the snake?","能从原地提醒孩子，不靠近蛇吗？"):
    tr("I know you're worried. Don't go out after your pet. Is there a barrier between them, as far as you know?","我知道你担心它。先别出去找，你知道宠物和蛇之间有没有东西隔开吗？")
   return speak(person?'distance':'hold',use&&[focus,'hold'].includes(p.next)?p.reply:line,focus,'Checking separation')
  }
  if(use&&p.next==='aside'&&(missing||prior==='confirm'||/[?？]|^(what|how|can|why|should|is |do )/i.test(q))&&!/^(yes|yeah|yep|confirm|correct|no|nope)[.! ]*$/.test(q)&&!changed&&!/how long|how soon|who is|what time/.test(q))
   return speak(prior,p.reply,null,'Caller question')
  if(missing){
   const options={screen:tr("Has anyone been bitten or had trouble breathing?","有人被咬或呼吸困难吗？"),distance:tr("Are you somewhere the snake can't reach you?","你现在和蛇隔开了吗？"),location:tr("Which suburb should I check?","我帮你查哪个区？")}
   const valid=use&&(p.next===missing||p.next==='observe'&&f.clear&&f.unhurt&&!f.zone&&!f.colour&&!f.unknown&&this.focus!=='observe')
   const focus=valid?p.next:missing
   return speak(focus,valid?p.reply:options[missing],focus,'Intake')
  }
  if(this.focus==='confirm'&&this.confirmPending&&/^(?:yes|correct|confirm|yep)[.! ]*$/.test(q)&&!p.english){
   return speak('confirm',tr("I couldn't verify that just then. Shall I try again?", "刚才没能核实，要再试一次吗？"),'confirm','Verification unavailable')
  }
  const match=this.engine.findCatcher(this.id,f.suburb)
  if(match.error)return speak('location',tr("I couldn't find coverage there. Is there a nearby suburb I can check?","那里暂时没匹配到人，可以查一下附近哪个区？"),'location','No match')
  const consent=/^(?:yes|yep|yeah|correct|confirmed|confirm|that's right|that is correct|yes please|yes that's correct|yes that's right|go ahead|please do|yes go ahead)[.! ]*$/.test(q.replaceAll(',',''))
  if(prior==='confirm'&&this.confirmPending&&consent&&!changed&&previous===session.catcher.id&&p.english){
   const d=this.engine.createDispatch(this.id,'',this.place)
   if(d.receipt_path){
    this.receipt=d.receipt_path
    return speak('done','Your reference is S N K, '+d.dispatch_id.slice(4).split('').join(', ')+'. That’s your record, not a confirmed visit.',null,'Receipt active','record')
   }
  }
  return speak('confirm','Should I use '+this.place+' for the reference?','confirm','Awaiting confirmation','record')
 }
}
