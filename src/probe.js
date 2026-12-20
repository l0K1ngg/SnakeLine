import {setTimeout as wait} from 'node:timers/promises';
import {callerXml} from './caller.js';
const dest='+12395108530';
const [sid,from,limit,expires]=String(process.env.SNAKELINE_QA||'').split(':');
const enabled=/^AC[a-f0-9]{32}$/i.test(sid)&&/^\+1\d{10}$/.test(from)&&from!==dest&&
 ['1','20'].includes(limit)&&Date.now()<Number(expires)&&Number(expires)-Date.now()<3600000&&
 process.env.PUBLIC_HOST==='snakeline.onrender.com'&&!!process.env.TWILIO_AUTH_TOKEN;
export const isProbe=m=>!!enabled&&m?.from===from&&m?.to===dest;
const log=(event,x)=>console.log('QA_SESSION '+event+' '+JSON.stringify(x));
async function api(path,params){
 const res=await fetch('https://api.twilio.com/2010-04-01/Accounts/'+sid+'/'+path,{
   method:params?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(12000),
   headers:{Authorization:'Basic '+Buffer.from(sid+':'+process.env.TWILIO_AUTH_TOKEN).toString('base64')},
   body:params?new URLSearchParams(params):undefined});
 const data=await res.json();
 if(!res.ok){log('provider',{status:res.status,code:data.code});throw Error('provider')}
 return data;
}
let current;
export function probeResult(report){
 if(!current)return;
 current.report=report;
 log('trace',{n:current.n,ms:report.relayElapsedMs,interrupt:report.interruptEvents,
   path:report.actions.map(a=>[a.atMs,a.stage,a.action,a.reference,a.cancelled,a.logicMs])});
}
async function run(){
 await wait(20000);
 for(const num of [from,dest]){
  const data=await api('IncomingPhoneNumbers.json?PhoneNumber='+encodeURIComponent(num));
  if(!data.incoming_phone_numbers.some(x=>x.phone_number===num&&x.capabilities?.voice))return log('stop','ownership');
 }
 const history=async()=> (await api('Calls.json?From='+encodeURIComponent(from)+'&To='+encodeURIComponent(dest)+'&PageSize=30')).calls;
 const list=await history();
 const first=limit==='1'?1:2;
 if(list.length!==first-1||list.some(x=>x.status!=='completed'))return log('stop','previous attempts');
 for(let n=first;n<=Number(limit);n++){
  if(Date.now()>Number(expires))return log('stop','expired');
  const b=await api('Balance.json');
  log('balance',{n,usd:b.balance});
  if(b.currency!=='USD'||!(Number(b.balance)>=17.50)||Number(b.balance)>25)return log('stop','budget');
  if((await history()).length!==n-1)return log('stop','call count mismatch');
  const xml=callerXml(n,'000000').replace('<Play digits="000000"/>','<Pause length="2"/>');
  current={n};
  const c=await api('Calls.json',{From:from,To:dest,Twiml:xml,Timeout:'12',TimeLimit:'110'});
  log('initiated',{n,status:c.status});
  let done=false;
  for(let i=0;i<34;i++){
   await wait(4000);
   const x=await api('Calls/'+c.sid+'.json');
   if(['queued','ringing','in-progress','initiated'].includes(x.status))continue;
   log('result',{n,status:x.status,seconds:x.duration,price:x.price});
   if(x.status!=='completed'||Number(x.duration)<5)return;
   done=true;break;
  }
  await wait(2500);
  if(!done||!current.report?.responses)return log('stop','missing relay');
  if(n===1&&!current.report.actions.some(a=>a.stage==='emergency'))return log('stop','pilot failed');
 }
 log('finished',limit);
}
if(enabled)run().catch(e=>log('stopped',e.name));
