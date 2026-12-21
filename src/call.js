import {scanRedFlags, unsafeRequest, EMERGENCY_SCRIPT, SAFETY_INSTRUCTIONS} from './safety.js';
export const greeting='SnakeLine here. Take your time. Has anyone been bitten or had trouble breathing?';
const places='carlton fitzroy brunswick richmond collingwood northcote footscray melbourne cbd preston reservoir coburg thomastown epping lalor bundoora ringwood doncaster balwyn camberwell hawthorn kew sunshine werribee williamstown altona brisbane ipswich logan caboolture redcliffe strathpine sydney parramatta blacktown chatswood bondi manly hornsby'.split(' ').concat(['box hill','point cook','hoppers crossing']);
export class Call {
  constructor(engine,id,send,classify) {
    Object.assign(this,{engine,id,send,classify,stage:'screen',seq:0,features:{}});
  }
  stop(){ this.seq++; this.controller?.abort(); }
  close(){this.closed=true;this.stop();this.engine.sessions.delete(this.id);}
  respond({action,receipt,eta}){
    if(this.stage!=='done'||this.closed||this.busy||this.partial||!this.receipt||receipt!==this.receipt)return false;
    const result=this.engine.responder(this.id,action,receipt,eta);
    if(!result)return false;
    const s=this.engine.session(this.id);
    const decline=action==='decline';
    if(decline){
      this.receipt=null;
      this.stage=result.error?'location':'confirm';
      this.question=result.error?'The match declined. I cancelled the reference. No backup is available. Which other suburb should I check?':
        'The match declined. Old reference cancelled. Backup is '+s.catcher.name+', about '+s.catcher.eta_min+' minutes. Should I use '+this.place+' for the new reference?';
      if(result.error)this.place=this.remembered=null;
    }
    const decision=decline?'Declined · reference cancelled':action==='accept'?'Responder accepted':'ETA updated';
    const text=decline?this.question:s.catcher.name+(action==='accept'?' accepted the request. Estimated time, ':' updated the estimate to ')+s.catcher.eta_min+' minutes.';
    this.send({stage:this.stage,prior:'done',text,decision,source:'responder',ms:0,priority:this.priority,
      place:this.place,catcher:s.catcher?.name,coverage:s.catcher?s.coverage:undefined,eta:s.catcher?.eta_min,
      receipt:this.receipt,revoked:decline?receipt:undefined,accepted:!!s.dispatch?.accepted,evidence:this.evidence});
    return true;
  }
  async receive(msg){
    if(msg.type==='interrupt'){this.stop();return;}
    if(msg.type!=='prompt')return;
    const t=String(msg.voicePrompt||'').trim().toLowerCase().replaceAll('\u2019',"'").replace(/\s+/g,' ');
    this.partial=msg.last===false;
    const start=performance.now();
    if(this.stage==='emergency' && (msg.last===false||this.partialAlarm)){
      if(msg.last!==false)this.partialAlarm=false;
      return;
    }
    const prior=this.stage;
    let revoked,decision;
    const emit=(stage,text,receipt)=>{
      this.stage=stage;
      const session=this.engine.session(this.id);
      const match=session.catcher;
      const coverage=match&&stage!=='emergency'?session.coverage:undefined;
      this.evidence=[this.scene?.exit,this.scene?.visibility,this.scene?.people,this.scene?.pet,this.scene?.zone,
        this.features.indoors&&'Indoors',this.features.kids_or_pets_present&&!this.scene?.people&&!this.scene?.pet&&'Children or pets',
        this.features.pattern&&'Bands',this.features.colour].filter(Boolean).join(' / ')||'Unconfirmed';
      this.send({stage,text,receipt:receipt||(stage==='done'?this.receipt:undefined),revoked,prior,coverage,accepted:stage==='done'&&!!session.dispatch?.accepted,priority:stage==='emergency'?'Emergency':this.priority,place:this.place,
        evidence:this.evidence,modelFacts:this.modelFacts,
        catcher:stage==='emergency'?null:match?.name,eta:stage==='emergency'?undefined:match?.eta_min,
        decision:decision||(stage==='emergency'?'Emergency lock':source==='blocked'?'Unsafe request blocked':stage==='done'?'Receipt active':stage==='confirm'?'Awaiting confirmation':'Intake'),ms:Math.round(performance.now()-start),source});
    };
    let source='rules';this.modelFacts=undefined;
    const emergency=()=>{
      this.stop();
      this.partialAlarm=msg.last===false;
      this.engine.assessRisk(this.id,{bitten:true});
      revoked=this.receipt;this.question=EMERGENCY_SCRIPT;this.receipt=null;
      emit('emergency',EMERGENCY_SCRIPT);
    };
    if(this.stage==='emergency'||scanRedFlags(t)||
      (this.stage==='screen' && /^(?:yes|yeah|yep|maybe|possibly|i think so|not sure|unsure|i don'?t know|i am not sure|i'?m not sure)\b/.test(t)))return emergency();
    if(msg.last===false){this.stop();return;}
    this.stop();
    const turn=this.seq;
    const block=()=>emit(this.stage,SAFETY_INSTRUCTIONS.join(' ')+' '+(this.question||greeting));
    const ask=(stage,q)=>{this.question=q;emit(stage,q);};
    const withdraw=()=>{
      revoked=this.receipt;
      this.engine.withdraw(this.id);
      this.receipt=null;this.place=null;this.engine.session(this.id).catcher=null;
      this.needsRecheck=false;
    };
    const scene=this.scene??={};
    const blocked=/\b(?:trapped|cornered|can't (?:get out|leave|escape)|cannot (?:get out|leave|escape)|(?:exit|doorway|door|way out|path) (?:is |was )?blocked|block(?:ing|s|ed) (?:my |the |our )?(?:only )?(?:exit|door|doorway|way out|path)|between (?:me|us) and (?:the |my )?(?:door|exit))\b/.test(t);
    const missing=/\b(?:lost (?:sight|track) of (?:it|the snake)|can(?:not|'?t) see (?:it|the snake) (?:any ?more|now)|don't know where (?:it|the snake) is|disappeared|no longer visible|last (?:saw|seen).{0,26}(?:hours?|yesterday))\b/.test(t);
    const child=/\b(?:children|kids?|son|daughter|toddler|baby|child)\b/.test(t);
    const pet=/\b(?:pets?|dogs?|cats?|puppy)\b/.test(t);
    const separated=/\b(?:still (?:in|inside|there)|alone with|in there with|in the same room|beside (?:it|the snake)|next to (?:it|the snake)|near (?:it|the snake)|chasing (?:it|the snake)|with the snake|ran (?:in|inside)|hasn't got out)\b/.test(t);
    const zone=t.match(/\b(?:kitchen|garage|bedroom|bathroom|laundry|hallway|garden|yard|patio|shed|lounge|pantry)\b/g)?.at(-1);
    const moved=!!zone&&zone!==scene.zone&&/\b(?:moved|slithered|went|now|got into|came into|heading)\b/.test(t);
    if(zone)scene.zone=zone;
    if(moved&&['observe','location','confirm','done'].includes(this.stage)){
      if(!['garden','yard','patio'].includes(zone))this.features.indoors=true;
      this.features.exposureChange=true;this.priority='High';
    }
    const peopleSafe=/\b(?:kids?|child|children|son|daughter|baby|everyone) (?:is |are )?(?:safe|well away|behind a closed door)\b/.test(t);
    const petSafe=/\b(?:dog|cat|puppy|pets?) (?:is |are )?(?:safe|well away|behind a closed door)\b/.test(t);
    if(child)scene.people=peopleSafe&&!separated?'Child reported safe':separated?'Child exposed':'Child reported';
    const petOutside=/\b(?:dogs?|cats?|puppy|pets?)(?:'s| is| are)? (?:still |just )?(?:out(?:side)?(?: the door)?|in the yard|in the garden|on the porch)\b/.test(t);
    if(pet)scene.pet=separated?'Pet exposed':petOutside?'Pet outside - safety unknown':petSafe?'Pet reported safe':'Pet safety unknown';
    if(child||pet)this.features.kids_or_pets_present=true;
    if(blocked)scene.exit='Exit blocked';
    if(missing)scene.visibility='Location unknown';
    if((child||pet)&&separated)scene.separated=true;
    if(this.stage!=='screen'&&(blocked||missing||scene.exit||scene.visibility||scene.separated)){
      const allSafe=/\b(?:everyone|all of us|we(?:'re| are)? all|both of us) (?:is |are )?(?:safe|outside|away|well away|safely away)\b/.test(t)&&!/\b(?:not|except|but|still|unsafe)\b/.test(t);
      const visible=/\b(?:can see (?:it|the snake) (?:again )?from (?:here|a safe distance)|visible again from (?:here|a safe distance))\b/.test(t);
      if(visible&&!missing)scene.visibility=null;
      if(allSafe&&!blocked&&!separated&&!missing){
        scene.exit=null;scene.separated=false;
        if(child&&peopleSafe)scene.people='Child reported safe';
        // A statement about people does not establish pet safety.
      }
      if(scene.exit||scene.visibility||scene.separated){
        withdraw();this.features.exposureChange=true;this.priority='High';
        decision=scene.exit?'Exit blocked':scene.separated?'Exposure unresolved':'Sighting lost';
        return ask('hold',(revoked?'Reference cancelled. ':'')+(scene.exit||scene.separated?
          'Keep away. Do not cross its path or go back. If in immediate danger in Australia, call triple zero now. Is everyone safely away?':
          'I paused the request. Stay away and do not look for it. We can only resume if it is already visible from safety.'));
      }
      if(this.stage==='hold'){
        decision='Safety recheck';
        return ask('distance','Before we continue, are you all safely away?');
      }
    }
    const danger=/\b(?:under my chair|in front of me|behind me|on my foot|next to me|beside me|coming towards? (?:me|us|my)|not safe|right here|right by me|at my feet|too close|right next to|at the door|moving towards?|coming closer|near (?:my|the) (?:child|kids?|dog|cat|baby|son|daughter))\b/.test(t);
    if((danger||moved)&&['observe','location','confirm','done'].includes(this.stage)){
      withdraw();
      if(/\b(?:child|kids?|baby|son|daughter|dog|cat|pet)\b/.test(t))this.features.kids_or_pets_present=true;
      this.priority='High';this.features.exposureChange=true;
      decision=revoked?'Reference cancelled':moved?'Snake moved':'Distance changed';
      this.question=(revoked?'Request cancelled. ':'')+'Keep well away. If in immediate danger in Australia call triple zero. Are you safely away?';
      return emit('distance',this.question);
    }
    if(unsafeRequest.test(t)&&!/^it(?:'s| is) coming closer[.! ]*$/.test(t)){source='blocked';return block();}
    if(!t||/^(?:hello|are you there|can you hear me)[.?! ]*$/.test(t))
      return emit(this.stage,"I'm here. "+(this.question||greeting),this.receipt);
    if(this.stage==='confirm'&&/^(?:why|how long|who is it|what address)[?.! ]*$/.test(t))
      return emit('confirm','I matched by location and availability. '+this.question);
    if(/^(?:please )?(?:repeat|say (?:it|that) again|come again|pardon|sorry|what was that)[.?! ]*$/.test(t))
      return emit(this.stage,this.question||greeting,this.receipt);
    if(this.stage==='done'&&/^(?:thanks|thank you|bye|goodbye)[.! ]*$/.test(t))
      return emit('done','Keep well away. No responder has been sent.',this.receipt);
    let info={};
    if(this.stage==='done'&&/^(?:what(?:'s| is) (?:my|the) (?:number|code|reference)|repeat (?:the |my )?(?:number|code|reference)|say that more slowly)[.?! ]*$/.test(t))
      return emit('done',this.question,this.receipt);
    if(this.stage==='done'&&/^(?:eta|what is the eta|how long|status|who accepted)[.?! ]*$/.test(t)){
      const d=this.engine.session(this.id).dispatch;
      return emit('done',d.catcher_name+(d.accepted?' accepted. ':' has not accepted yet. ')+d.eta_min+' minutes estimated.',this.receipt);
    }
    if(this.stage==='done'&&/^(?:is (?:anyone|someone|a catcher) coming|how (?:long|far away)|when will (?:they|he|she) (?:arrive|get here))[.?! ]*$/.test(t))
      return emit('done','No one is coming. Keep well away. In an Australian emergency call triple zero.',this.receipt);
    const manualConfirm=this.needsRecheck&&this.stage==='confirm'&&/^confirm (?:simulation|request)[.! ]*$/.test(t);
    this.needsRecheck=false;
    const fastAnswer=/^(?:yes|yeah|yep|no|nope|correct|confirmed|yes please|that is correct|that's right|confirm|no one was bitten|nobody was bitten)[.! ]*$/.test(t);
    if(this.classify && !manualConfirm && (!fastAnswer||this.stage==='confirm') && ['screen','distance','observe','location','confirm','done'].includes(this.stage)){
      this.busy=turn;this.controller=new AbortController();
      const signal=AbortSignal.any([this.controller.signal,AbortSignal.timeout(this.stage==='confirm'?3200:3000)]);
      try{
        info=await Promise.race([this.classify(t,signal,this.stage),new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('stop')),{once:true}))])||{};
        source='vertex';
      }catch{source='fallback';}finally{if(this.busy===turn)this.busy=null;}
      if(turn!==this.seq)return;
      if(source==='vertex')this.modelFacts=['emergency','unsafe','distressed','indoors','kids'].filter(k=>info[k]===true).concat(/^(brown|tan|green|black|copper|grey|olive|dark|yellow)$/.test(info.colour)?[String(info.colour)]:[]);
      if(info.emergency===true)return emergency();
      if(info.unsafe===true){source='blocked';return block();}
    }
    const amending=/\b(?:wrong (?:place|suburb|address)|change (?:the |my )?(?:address|suburb)|i meant|i mean|make that|instead use|not in)\b/.test(t);
    const corrected=t.split(/\b(?:actually|i meant|i mean|make that|sorry|instead use)\b/).pop();
    const mentioned=places.filter(x=>new RegExp('\\b'+x+'\\b').test(t));
    const rejected=mentioned.filter(p=>new RegExp("\\b(?:not|isn't|wasn't|never) (?:in )?"+p+"\\b").test(t));
    const accepted=mentioned.filter(p=>!rejected.includes(p));
    if((amending||rejected.length)&&!accepted.length&&['confirm','location','done'].includes(this.stage)){
      withdraw();this.remembered=null;decision=revoked?'Reference cancelled':'Location cleared';
      return ask('location',(revoked?'I cancelled the old reference. ':'')+'Which suburb should I use instead? Try Carlton or Preston.');
    }
    if(accepted.length===1)this.remembered=accepted[0];
    if(accepted.length>1)this.remembered=null;
    if(this.stage==='done'){
      const correction=amending||mentioned.some(x=>x!==this.place)||/\b(?:wrong address|wrong suburb|change (?:the )?address|cancel)\b/.test(t);
      const exposure=/\b(?:baby|toddler|children|child|kids?|dogs?|cats?|puppy|daughter|son|pets?)\b/.test(t)||info.kids===true;
      const movement=/\b(?:came inside|moved inside|now inside|in the house|into the kitchen)\b/.test(t);
      if(!correction&&!exposure&&!movement)return emit('done',this.question,this.receipt);
      withdraw();decision='Reference cancelled';
      if(exposure)this.features.kids_or_pets_present=true;
      if(movement)this.features.indoors=true;
      if(exposure||movement){
        this.priority='High';this.features.exposureChange=true;
        return ask('distance','The situation changed. I cancelled the request. Keep everyone well away. Are you all safely away?');
      }
      this.remembered=null;
      return ask('location','The old reference is cancelled. Which suburb should I use now?');
    }
    const colour=t.match(/\b(brown|tan|green|black|copper|grey|olive|dark|yellow)\b/)?.[0];
    if(colour)this.features.colour=colour;
    else if(typeof info.colour==='string'&&/^(brown|tan|green|black|copper|grey|olive|dark|yellow)$/.test(info.colour))this.features.colour=info.colour;
    if(/\b(?:pantry|kitchen|bathroom|bedroom|garage|hallway|laundry|outside|garden|yard|patio|shed|lounge)\b/.test(t))this.setting=true;
    if(/kitchen|room|inside|garage|house|indoors|laundry/.test(t)||info.indoors===true)this.features.indoors=true;
    if(/\b(?:baby|toddler|pets?|puppy|child(?:ren)?|kids?|dogs?|cats?|daughter|son)\b/.test(t)||info.kids===true)this.features.kids_or_pets_present=true;
    if(/bands?|stripe/.test(t))this.features.pattern='striped';
    if(this.stage==='screen'){
      if(/^(yes|yeah|maybe|possibly|i think so|not sure|unsure)\b/.test(t))return emergency();
      if(!/^(?:nah[,.! ]*$|no[,.! ]*$|no[,. ]+(?:we|i|they|he|she|nobody|no one|everyone|there|just|it|all)\b|nope\b|negative\b)|\b(?:nobody|no one|everyone is fine|everyone's okay|no injuries|no bites|not bitten|we're all fine|we are all fine|everyone is okay|everyone is alright|everyone is all right)\b/.test(t))
        return ask('screen','First, is anyone possibly bitten or having trouble breathing? Please say yes or no.');
      if(scene.exit||scene.visibility||scene.separated){
        this.priority='High';this.features.exposureChange=true;
        decision=scene.exit?'Exit blocked':scene.separated?'Exposure unresolved':'Sighting lost';
        return ask('hold','Stay away. Do not cross its path or search for it. If in immediate danger in Australia call triple zero now. Is everyone safely away?');
      }
      if(this.alreadyClear){
        this.alreadyClear=false;
        this.stage='observe';
        if(!this.setting&&!this.features.colour&&!this.remembered)return ask('observe','What do you remember about the sighting?');
      }else return ask('distance',(info.distressed===true||/\b(?:panic\w*|terrified|scared|shaking|freaking out)\b/.test(t)?"I'm here. One step at a time. ":'')+'Keep children and pets away. Are you safely away from the snake?');
    }
    if(this.stage==='distance'){
      if(danger||/\b(?:still here with|within (?:a |one )?metre|right next to it|under my chair|in front of me|behind me|on my foot|at my feet)\b/.test(t)||!/^(yes|yeah|yep|correct|absolutely|yup|we are safe|i am safe)\b|\b(?:i'm|we're|i am|we are) (?:safely away|outside|well away|behind a closed door|in another room|at a safe distance)\b/.test(t)||/\b(?:not|close|near|but|beside|next to|unsafe|unsure|within reach|can't|cannot)\b/.test(t))
        return ask('distance','Do not approach it. If in immediate danger call triple zero in Australia. Are you safely away?');
      if(!this.setting||!this.features.colour)
        return ask('observe',this.setting?'From memory, what colour was it? It is fine to say you do not know.':'From memory only, where was it and what did it look like? Please do not go back to check.');
    }
    let intro='';
    if(this.stage==='observe'&&/^(?:can you (?:identify it|tell me what it is)|is it (?:dangerous|venomous|poisonous|safe)|what (?:kind of snake|species) is it)[?.! ]*$/.test(t))
      return emit('observe',"I can't identify it safely by phone. Treat it as venomous. "+this.question);
    if(['distance','observe','location','confirm'].includes(this.stage)){
      const previous=this.engine.session(this.id).catcher?.id;
      const a=this.engine.assessRisk(this.id,this.features);
      const priorPriority=this.priority;
      this.priority=a.risk_level==='high'?'High':'Standard';
      if(priorPriority==='High')this.priority='High';
      if(priorPriority==='Standard'&&this.priority==='High'){
        decision='Priority raised';
        intro='Priority raised to high. Keep everyone well away. ';
      }
      if(this.stage==='observe'||this.stage==='distance'){
        intro=this.priority+' dispatch priority. Treat it as venomous. ';
        if(!this.remembered)return ask('location',intro+'Which suburb? Try Carlton or Preston.');
      }

      const revised=accepted.filter(x=>new RegExp('\\b'+x+'\\b').test(corrected));
      const p=revised.length===1?revised[0]:mentioned.length?null:this.stage==='location'?null:this.remembered;
      if(!p){
        this.engine.session(this.id).catcher=null;
        this.place=null;this.remembered=null;
        return ask('location',mentioned.length?'I heard more than one suburb. Which one should I use?':'I could not match that suburb. Try Carlton or Preston.');
      }
      const c=this.engine.findCatcher(this.id,p);
      if(c.error){this.place=this.remembered=null;return ask('location','No qualified responder is available there. No booking was made. Which other suburb should we try?');}
      const replacement=previous&&previous!==this.engine.session(this.id).catcher.id;
      const changed=this.place!==p;
      this.place=this.remembered=p;
      if(decision||this.stage!=='confirm'||changed||replacement||mentioned.length){
        const lead=this.stage==='confirm'&&changed?'Updated to '+p+'. ':replacement?'Availability changed. ':intro;
        return ask('confirm',lead+(c.matched_suburb?'I found a local match, ':'Metro backup, ')+c.catcher_name+', about '+c.eta_min+' minutes. Should I use '+p+' for the reference?');
      }
    }
    if(!manualConfirm&&!/^(?:yes|yeah|yep|correct|confirmed|confirm|that is correct|that's right|yes please|yes that's correct|yes that is correct|yes that's right)[.! ]*$/.test(t.replace(/,/g,''))){
      if(!/^(?:no|nope|wrong|cancel|change|incorrect)\b/.test(t))
        return ask('confirm','I have not booked anything. Is '+this.place+' the right suburb?');
      this.place=this.remembered=null;this.engine.session(this.id).catcher=null;
      return ask('location','Nothing booked. Which suburb should I use?');}
    if(source==='fallback'){
      this.needsRecheck=true;
      return ask('confirm','The AI check is unavailable. No booking was made. Say confirm request to continue without the AI check.');
    }
    const d=this.engine.createDispatch(this.id,'',this.place);
    if(!d.dispatch_id)return ask('location','No booking was made. Please repeat your suburb.');
    this.receipt=d.receipt_path;
    this.question='Your reference is S N K, '+d.dispatch_id.slice(4).split('').map(x=>({A:'Alpha',B:'Bravo',C:'Charlie',D:'Delta',E:'Echo',F:'Foxtrot'}[x]||x)).join(', ')+'. No responder has been sent. Say repeat to hear the number again.';
    emit('done',this.question,this.receipt);
  }
}
