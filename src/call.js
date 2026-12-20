import {scanRedFlags, unsafeRequest, EMERGENCY_SCRIPT, SAFETY_INSTRUCTIONS} from './safety.js';
export const greeting='SnakeLine. AI simulation only. Stay well away. Has anyone been bitten or had trouble breathing?';
const places='carlton fitzroy brunswick richmond collingwood northcote footscray melbourne cbd preston reservoir coburg thomastown epping lalor bundoora ringwood doncaster balwyn camberwell hawthorn kew sunshine werribee williamstown altona brisbane ipswich logan caboolture redcliffe strathpine sydney parramatta blacktown chatswood bondi manly hornsby'.split(' ').concat(['box hill','point cook','hoppers crossing']);
export class Call {
  constructor(engine,id,send,classify) {
    Object.assign(this,{engine,id,send,classify,stage:'screen',seq:0,features:{}});
  }
  stop(){ this.seq++; this.controller?.abort(); }
  close(){this.stop();this.engine.sessions.delete(this.id);}
  async receive(msg){
    if(msg.type==='interrupt'){this.stop();return;}
    if(msg.type!=='prompt')return;
    const t=String(msg.voicePrompt||'').trim().toLowerCase().replaceAll('\u2019',"'").replace(/\s+/g,' ');
    const start=performance.now();
    if(this.stage==='emergency' && (msg.last===false||this.partialAlarm)){
      if(msg.last!==false)this.partialAlarm=false;
      return;
    }
    const prior=this.stage;
    const emit=(stage,text,receipt)=>{
      this.stage=stage;
      const session=this.engine.session(this.id);
      const match=session.catcher;
      const coverage=match&&stage!=='emergency'?session.coverage:undefined;
      this.send({stage,text,receipt,prior,coverage,priority:stage==='emergency'?'Emergency':this.priority,place:this.place,
        evidence:this.features.indoors?'Indoors':this.features.kids_or_pets_present?'Children or pets':'Sighting',
        catcher:stage==='emergency'?null:match?.name,eta:stage==='emergency'?undefined:match?.eta_min,
        decision:stage==='emergency'?'Emergency lock':source==='blocked'?'Unsafe request blocked':stage==='done'?'Receipt active':stage==='confirm'?'Awaiting confirmation':'Intake',ms:Math.round(performance.now()-start),source});
    };
    let source='rules';
    const emergency=()=>{
      this.stop();
      this.partialAlarm=msg.last===false;
      this.engine.assessRisk(this.id,{bitten:true});
      emit('emergency',EMERGENCY_SCRIPT);
    };
    if(this.stage==='emergency'||scanRedFlags(t)||
      (this.stage==='screen' && /^(?:yes|yeah|yep|maybe|possibly|i think so|not sure|unsure|i don'?t know|i am not sure|i'?m not sure)\b/.test(t)))return emergency();
    if(msg.last===false){this.stop();return;}
    this.stop();
    const turn=this.seq;
    const block=()=>emit(this.stage,SAFETY_INSTRUCTIONS.join(' ')+' '+(this.question||greeting));
    if(unsafeRequest.test(t)&&!/^it(?:'s| is) coming closer[.! ]*$/.test(t)){source='blocked';return block();}
    const ask=(stage,q)=>{this.question=q;emit(stage,q);};
    if(/^(?:please )?(?:repeat|say (?:it|that) again|come again|pardon|sorry|what was that)[.?! ]*$/.test(t))
      return emit(this.stage,this.question||greeting,this.receipt);
    if(this.stage==='done'&&/^(?:thanks|thank you|bye|goodbye)[.! ]*$/.test(t))
      return emit('done','Keep well away. This was a simulation. No responder is coming.',this.receipt);
    let info={};
    const manualConfirm=this.needsRecheck&&this.stage==='confirm'&&/^confirm simulation[.! ]*$/.test(t);
    this.needsRecheck=false;
    const fastAnswer=/^(?:yes|yeah|yep|no|nope|correct|confirmed|yes please|that is correct|that's right|confirm|no one was bitten|nobody was bitten)[.! ]*$/.test(t);
    if(this.classify && !manualConfirm && (!fastAnswer||this.stage==='confirm') && ['screen','distance','observe','location','confirm','done'].includes(this.stage)){
      this.controller=new AbortController();
      const signal=AbortSignal.any([this.controller.signal,AbortSignal.timeout(this.stage==='confirm'?3200:1800)]);
      try{
        info=await Promise.race([this.classify(t,signal,this.stage),new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('stop')),{once:true}))])||{};
        source='vertex';
      }catch{source='fallback';}
      if(turn!==this.seq)return;
      if(info.emergency===true)return emergency();
      if(info.unsafe===true){source='blocked';return block();}
    }
    if(this.stage==='done')return emit('done',this.question,this.receipt);
    if(['observe','location','confirm'].includes(this.stage)&&/\b(?:next to me|beside me|coming towards? me|not safe|right here|right by me|at my feet|too close|coming closer)\b/.test(t)){
      this.engine.session(this.id).catcher=null;
      this.place=null;
      return ask('distance','Keep well away. If in immediate danger in Australia call triple zero. Are you safely away?');
    }
    if(!t)return ask(this.stage,this.question||greeting);
    
    const corrected=t.split(/\b(?:actually|i mean|make that|sorry|instead use)\b/).pop();
    const mentioned=places.filter(x=>new RegExp('\\b'+x+'\\b').test(t));
    if(mentioned.length===1)this.remembered=mentioned[0];
    if(mentioned.length>1)this.remembered=null;
    const colour=t.match(/\b(brown|tan|green|black|copper|grey|olive|dark|yellow)\b/)?.[0];
    if(colour)this.features.colour=colour;
    else if(typeof info.colour==='string'&&/^(brown|tan|green|black|copper|grey|olive|dark|yellow)$/.test(info.colour))this.features.colour=info.colour;
    if(/\b(?:pantry|kitchen|bathroom|bedroom|garage|hallway|laundry|outside|garden|yard|patio|shed|lounge)\b/.test(t))this.setting=true;
    if(/kitchen|room|inside|garage|house|indoors/.test(t)||info.indoors===true)this.features.indoors=true;
    if(/\b(?:child(?:ren)?|kids?|dogs?|cats?|daughter|son)\b/.test(t)||info.kids===true)this.features.kids_or_pets_present=true;
    if(/bands?|stripe/.test(t))this.features.pattern='striped';
    if(this.stage==='screen'){
      if(/^(yes|yeah|maybe|possibly|i think so|not sure|unsure)\b/.test(t))return emergency();
      if(!/^(?:no[,.! ]*$|no[,. ]+(?:we|i|they|he|she|nobody|no one|everyone|there|just|it|all)\b|nope\b|negative\b)|\b(?:nobody|no one|everyone is fine|everyone's okay|no injuries|no bites|not bitten|we're all fine)\b/.test(t))
        return ask('screen','First, is anyone possibly bitten or having trouble breathing? Please say yes or no.');
      return ask('distance',(info.distressed===true?'Take your time. ':'')+'Keep children and pets away. Are you safely away from the snake?');
    }
    if(this.stage==='distance'){
      if(!/^(yes|yeah|yep|correct|absolutely)\b|\b(?:i'm|we're|i am|we are) (?:safely away|outside|well away|behind a closed door|in another room|at a safe distance)\b/.test(t)||/\b(?:not|close|near|but|beside|next to|unsafe|unsure|within reach|can't|cannot)\b/.test(t))
        return ask('distance','Do not approach it. If in immediate danger call triple zero in Australia. Are you safely away?');
      if(!this.setting||!this.features.colour)
        return ask('observe',this.setting?'From memory, what colour was it? It is fine to say you do not know.':'From memory only, where was it and what did it look like? Please do not go back to check.');
    }
    let intro='';
    if(['distance','observe','location','confirm'].includes(this.stage)){
      const previous=this.engine.session(this.id).catcher?.id;
      const a=this.engine.assessRisk(this.id,this.features);
      this.priority=a.risk_level==='high'?'High':'Standard';
      if(this.stage==='observe'||this.stage==='distance'){
        intro=this.priority+' dispatch priority. Treat it as venomous. ';
        if(!this.remembered)return ask('location',intro+'Which suburb? Try Carlton or Preston.');
      }

      const revised=places.filter(x=>new RegExp('\\b'+x+'\\b').test(corrected));
      const p=revised.length===1?revised[0]:mentioned.length?null:this.stage==='location'?null:this.remembered;
      if(!p){
        this.engine.session(this.id).catcher=null;
        this.place=null;this.remembered=null;
        return ask('location',mentioned.length?'I heard more than one suburb. Which one should I use?':'I could not match that suburb. Try Carlton or Preston.');
      }
      const c=this.engine.findCatcher(this.id,p);
      if(c.error){this.place=this.remembered=null;return ask('location','No qualified responder is available there. No booking was made. Which other demo suburb should we try?');}
      const replacement=previous&&previous!==this.engine.session(this.id).catcher.id;
      const changed=this.place!==p;
      this.place=this.remembered=p;
      if(this.stage!=='confirm'||changed||replacement||mentioned.length){
        const lead=this.stage==='confirm'&&changed?'Updated to '+p+'. ':replacement?'Availability changed. ':intro;
        return ask('confirm',lead+(c.matched_suburb?'Demo match, ':'Metro backup, ')+c.catcher_name+', about '+c.eta_min+' minutes. Confirm the fictional address, twelve Wattlebird Lane, '+p+'?');
      }
    }
    if(!manualConfirm&&!/^(?:yes|yeah|yep|correct|confirmed|confirm|that is correct|that's right|yes please|yes that's correct|yes that is correct|yes that's right)[.! ]*$/.test(t.replace(/,/g,''))){
      if(!/^(?:no|nope|wrong|cancel|change|incorrect)\b/.test(t))
        return ask('confirm','I have not booked anything. Is twelve Wattlebird Lane in '+this.place+' correct? Please say yes or no.');
      this.place=this.remembered=null;this.engine.session(this.id).catcher=null;
      return ask('location','Nothing booked. Which demo suburb should I use?');}
    if(source==='fallback'){
      this.needsRecheck=true;
      return ask('confirm','The AI check timed out. No booking was made. Say confirm simulation to use the rules-only demo.');
    }
    const d=this.engine.createDispatch(this.id,'','12 Wattlebird Lane, '+this.place);
    if(!d.dispatch_id)return ask('location','No booking was made. Please repeat your suburb.');
    this.receipt=d.receipt_path;
    this.question='Simulation only. No one is coming. Your reference is S N K, '+d.dispatch_id.slice(4).split('').map(x=>({A:'Alpha',B:'Bravo',C:'Charlie',D:'Delta',E:'Echo',F:'Foxtrot'}[x]||x)).join(', ')+'. Enter it on the SnakeLine demo page. Say repeat to hear it again.';
    emit('done',this.question,this.receipt);
  }
}
