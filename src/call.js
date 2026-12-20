import {scanRedFlags, unsafeRequest, EMERGENCY_SCRIPT, SAFETY_INSTRUCTIONS} from './safety.js';
export const greeting='SnakeLine AI demo. No real rescue. Stay well away. Has anyone been bitten or had trouble breathing?';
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
    const t=String(msg.voicePrompt||'').trim().toLowerCase();
    const start=performance.now();
    if(this.stage==='emergency' && msg.last===false)return;
    const prior=this.stage;
    const emit=(stage,text,receipt)=>{
      this.stage=stage;
      const match=this.engine.session(this.id).catcher;
      this.send({stage,text,receipt,prior,priority:this.priority,place:this.place,
        catcher:stage==='emergency'?null:match?.name,eta:match?.eta_min,
        decision:stage==='emergency'?'Emergency lock':source==='blocked'?'Unsafe request blocked':stage==='done'?'Receipt active':stage==='confirm'?'Awaiting confirmation':'Intake',ms:Math.round(performance.now()-start),source});
    };
    let source='rules';
    const emergency=()=>{
      this.stop();
      this.engine.assessRisk(this.id,{bitten:true});
      emit('emergency',EMERGENCY_SCRIPT);
    };
    if(this.stage==='emergency'||scanRedFlags(t)||
      (this.stage==='screen' && /^(?:yes|yeah|yep|maybe|possibly|i think so|not sure|unsure|i don'?t know|i am not sure|i'?m not sure)\b/.test(t)))return emergency();
    if(msg.last===false)return;
    this.stop();
    const turn=this.seq;
    const block=()=>emit(this.stage,SAFETY_INSTRUCTIONS.join(' ')+' '+(this.question||greeting));
    if(unsafeRequest.test(t)){source='blocked';return block();}
    const ask=(stage,q)=>{this.question=q;emit(stage,q);};
    if(this.stage==='done')return emit('done',this.question,this.receipt);
    let info={};
    if(this.classify && ['screen','distance','observe','location','confirm'].includes(this.stage)){
      this.controller=new AbortController();
      const signal=AbortSignal.any([this.controller.signal,AbortSignal.timeout(1400)]);
      try{
        info=await Promise.race([this.classify(t,signal),new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('stop')),{once:true}))])||{};
        source='vertex';
      }catch{source='fallback';}
      if(turn!==this.seq)return;
      if(info.emergency===true)return emergency();
      if(info.unsafe===true){source='blocked';return block();}
    }
    if(!t)return ask(this.stage,this.question||greeting);
    if(this.stage==='confirm' && /^(repeat|say that again|sorry|what)\b/.test(t))return ask('confirm',this.question);
    const colour=t.match(/\b(brown|tan|green|black|copper|grey|olive|dark|yellow)\b/)?.[0];
    if(colour)this.features.colour=colour;
    if(/kitchen|room|inside|garage|house|indoors/.test(t)||info.indoors===true)this.features.indoors=true;
    if(/child|kids?|dog|cat|daughter|son/.test(t)||info.kids===true)this.features.kids_or_pets_present=true;
    if(/bands?|stripe/.test(t))this.features.pattern='striped';
    if(this.stage==='screen'){
      if(/^(yes|yeah|maybe|possibly|i think so|not sure|unsure)\b/.test(t))return emergency();
      if(!/\b(no|nobody|nope|negative|no one|not bitten)\b/.test(t))return ask('screen',greeting);
      return ask('distance',(info.distressed===true?'Take your time. ':'')+'Keep children and pets away. Are you safely away from the snake?');
    }
    if(this.stage==='distance'){
      if(!/^(yes|yeah|yep|i am safely away|i'm safely away|we are safely away)\b/.test(t)||/\b(not|close|near|but)\b/.test(t))
        return ask('distance','Do not approach it. If in immediate danger call triple zero in Australia. Are you safely away?');
      return ask('observe','From memory only, where was it and what did it look like? It is fine to say you don’t know.');
    }
    if(this.stage==='observe'){
      const a=this.engine.assessRisk(this.id,this.features);
      this.priority=a.risk_level==='high'?'High':'Standard';
      return ask('location',this.priority+' dispatch priority. Treat it as venomous. Which demo suburb? Try Carlton or Preston.');
    }
    if(this.stage==='location'||(this.stage==='confirm'&&places.some(x=>new RegExp('\\b'+x+'\\b').test(t)))){
      const found=places.filter(x=>new RegExp('\\b'+x+'\\b').test(t));
      const p=found.length===1?found[0]:null;
      if(!p){this.place=null;this.engine.session(this.id).catcher=null;}
      if(!p)return ask('location','No verified demo coverage there. Try Carlton or Preston.');
      const c=this.engine.findCatcher(this.id,p);
      if(c.error)return ask('location','No qualified match there. Try Carlton.');
      this.place=p;
      return ask('confirm','Demo match, '+c.catcher_name+', about '+c.eta_min+' minutes. Confirm the fictional address, twelve Wattlebird Lane, '+p+'?');
    }
    if(!/^(yes|correct|confirmed|confirm|that is correct|that's right|yes please|yes that's correct)[.! ]*$/.test(t)){
      this.place=null;this.engine.session(this.id).catcher=null;
      return ask('location','Nothing booked. Which demo suburb should I use?');}
    if(source==='fallback')return ask('confirm','I could not verify that response. Please confirm again, or hang up to cancel.');
    const d=this.engine.createDispatch(this.id,'','12 Wattlebird Lane, '+this.place);
    if(!d.dispatch_id)return ask('location','No booking was made. Please repeat your suburb.');
    this.receipt=d.receipt_path;
    this.question='Simulation only. No one is coming. Your reference is S N K, '+d.dispatch_id.slice(4).split('').map(x=>({A:'Alpha',B:'Bravo',C:'Charlie',D:'Delta',E:'Echo',F:'Foxtrot'}[x]||x)).join(', ')+'. Enter it on the SnakeLine demo page. Say repeat to hear it again.';
    emit('done',this.question,this.receipt);
  }
}
