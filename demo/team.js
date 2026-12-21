// The responder capability is scoped to this call. Fragments never reach HTTP logs.
const historySteps=[];
let lastState,bridge,startedAt=Date.now(),playTimer;
const teamPage=/^#(live|local)-([0-9a-f-]{36})$/.exec(location.hash||'');
function setupTeam(fragment){
 if(!fragment||!el('crewLink').setAttribute)return;
 el('crewLink').href=location.pathname+'#'+fragment;
 el('crewLink').hidden=false;
}
function startTeam(){
 if(typeof BroadcastChannel==='undefined'||typeof window==='undefined')return;
 bridge?.postMessage({type:'ended'});bridge?.close();
 const key='local-'+crypto.randomUUID();
 bridge=new BroadcastChannel(key);
 bridge.onmessage=({data})=>{
   if(data?.type==='hello')bridge.postMessage(lastState);
   else if(!data||!active.respond(data))bridge.postMessage({type:'refused'});
 };
 setupTeam(key);
}
function teamClient(){
 const [fragment,kind,id]=teamPage;
 el('desk').hidden=el('timeline').hidden=true;
 el('crew').hidden=false;
 document.title='SnakeLine · Responder';
 let socket,send,current;
 const stop=()=>{
   el('actions').hidden=true;el('job').textContent='Session closed';
   el('message').textContent='Return to the paired desk for a new session.';
 };
 function update(r){
   if(!r||r.type==='ended')return stop();
   if(r.type==='refused'){el('message').textContent='Update refused. Check the latest offer and session status.';return}
   if(!r.stage)return;
   current=r;
   const open=r.stage==='done'&&!!r.receipt;
   el('actions').hidden=!open;
   el('take').hidden=el('decline').hidden=!!r.accepted;
   el('etaForm').hidden=!r.accepted;
   el('job').textContent=r.stage==='emergency'?'Emergency lock':r.revoked?'Offer withdrawn':open?(r.accepted?'Accepted':'New offer'):'Waiting for confirmation';
   el('unit').textContent=open?r.catcher+' · '+r.place+' · '+r.eta+' min':'No active offer';
   el('assignment').textContent=open?r.receipt.slice(9)+'  /  '+r.priority+' priority':r.revoked?r.revoked.slice(9)+'  /  Cancelled':'';
   el('message').textContent=open?'Review the offer below. Do not travel.':r.decision||'Waiting for the next update.';
   el('scene').textContent=r.evidence||'';
   if(open)el('etaValue').value=r.eta;
 }
 if(kind==='local'){
   socket=new BroadcastChannel(fragment.slice(1));send=m=>socket.postMessage(m);
   socket.onmessage=e=>update(e.data);send({type:'hello'});
 }else{
   socket=new WebSocket('wss://'+location.host+'/responder');
   socket.onopen=()=>socket.send(id);socket.onmessage=e=>update(JSON.parse(e.data));
   socket.onclose=stop;send=m=>{if(socket.readyState===1)socket.send(JSON.stringify(m))};
 }
 const command=action=>{if(current?.stage==='done')send({action,receipt:current.receipt,eta:Number(el('etaValue').value)})};
 el('take').onclick=()=>command('accept');el('decline').onclick=()=>command('decline');
 el('etaForm').onsubmit=e=>{e.preventDefault();command('eta')};
}
function review(i){
 const r=historySteps[i];if(!r)return;
 el('scrub').value=i;el('count').textContent=(i+1)+' / '+historySteps.length+'  ·  +'+r.at+'s';
 el('moment').textContent=r.decision==='Intake'?titles[r.stage]:r.decision;
 el('why').textContent=[r.priority,r.evidence,r.place,r.catcher,r.eta?r.eta+' min':'',r.revoked?'Cancelled '+r.revoked.slice(9):r.receipt?r.receipt.slice(9):''].filter(Boolean).join('  ·  ')||'Screening before dispatch';
 el('reason').textContent=r.source==='responder'?'Responder action':r.source==='blocked'?'Safety refusal':r.source==='fallback'?'Classifier unavailable · rules applied':r.source==='twilio'?'Twilio interruption':r.source==='vertex'?'Vertex → rules':'Rules';
 el('facts').textContent=Array.isArray(r.modelFacts)?'Classifier flags · '+(r.modelFacts.join(', ')||'none'):'';
}
function capture(r){
 if(!el('scrub').setAttribute)return;
 if(!historySteps.length)startedAt=Date.now();
 historySteps.push({...r,at:((Date.now()-startedAt)/1000).toFixed(1)});
 if(historySteps.length>100)historySteps.shift();
 el('timeline').hidden=false;
 el('scrub').max=historySteps.length-1;
 if(!playTimer)review(historySteps.length-1);
}
function pauseReplay(){clearInterval(playTimer);playTimer=null;el('play').textContent='Replay'}
el('scrub').oninput=e=>{pauseReplay();review(Number(e.target.value))};
el('play').onclick=()=>{
 if(playTimer)return pauseReplay();
 let i=0;review(i);el('play').textContent='Pause';
 playTimer=setInterval(()=>{if(++i>=historySteps.length)return pauseReplay();review(i)},1600)
};
if(teamPage)teamClient();
