import {languages} from './languages.js'
import {browser} from './browser.js';
import {createServer} from 'node:http';
import {createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {WebSocketServer} from 'ws';
import {config} from './config.js';
import {SnakeEngine} from './engine.js';
import {openDb} from './db.js';
import {Call,greeting} from './call.js';
import {LiveCall} from './live.js';
import {PairDesk} from './pair.js';
import {RelayMetrics} from './metrics.js';
import {RelaySessions} from './relay.js';
import {callerXml} from './caller.js';
const sessions=new RelaySessions();
const pairing=new PairDesk();
const host=config.publicHost;
// Twilio-managed Australian English voices. No external TTS credentials.
const speech=process.env.SNAKELINE_VOICE==='olivia'
  ? 'ttsProvider="Amazon" voice="Olivia-Neural"'
  : 'ttsProvider="ElevenLabs" voice="L4bD71zGAYHMT7a6MLwc-v4-0.55_0.8"';
if(host&&!/^[a-z0-9.-]+$/i.test(host))throw Error('Invalid PUBLIC_HOST');
const engine=new SnakeEngine(openDb(config.dbPath));
const page=readFileSync(new URL('./desk.html',import.meta.url));
const dispatchPage=readFileSync(new URL('./dispatch.html',import.meta.url));
const wss=new WebSocketServer({noServer:true,maxPayload:32768});
function signed(req,body={}){
  if(!host||!config.twilioAuthToken)return false;
  const suffix=Object.keys(body).sort().map(k=>k+body[k]).join('');
  const given=Buffer.from(req.headers['x-twilio-signature']||'');
  return (req.url==='/ws'?['wss','https']:['https']).some(scheme=>{
    const expected=Buffer.from(createHmac('sha1',config.twilioAuthToken).update(scheme+'://'+host+req.url+suffix).digest('base64'));
    return expected.length===given.length&&timingSafeEqual(expected,given);
  });
}
const browserReceipts=new Map()
setInterval(()=>{for(const [key,item] of browserReceipts)if(item.until<Date.now())browserReceipts.delete(key)},60000).unref()
const server=createServer(async(req,res)=>{
  const end=(status,data,type='text/plain')=>{
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(data);
  };
  if(req.url==='/call-reference'){
    const item=browserReceipts.get(req.headers['x-call-key'])
    return end(200,JSON.stringify({path:item&&item.until>Date.now()?item.path:null}),'application/json')
  }
  if(['/call','/browser-token','/voice-sdk.js'].includes(req.url))return browser(req,res,end,host);
  if(['/qa.html','/qa0.js','/qa1.js','/qa2.js'].includes(req.url))return end(200,readFileSync(new URL('.'+req.url,import.meta.url)),req.url.endsWith('.js')?'application/javascript':'text/html');
  if(req.url==='/health')return end(200,JSON.stringify({ok:true,release:process.env.RENDER_GIT_COMMIT?.slice(0,8)||'local'}),'application/json');
  if(req.url==='/')return end(200,host?dispatchPage:page,'text/html');
  if(/^\/receipt\/SNK-[A-Z0-9]{6}$/.test(req.url)){
    const d=engine.getReceipt(req.url.slice(9));
    if(!d)return end(404,'Reference not found or expired.');
    if(req.headers?.accept==='application/json')return end(200,JSON.stringify({state:d.state,eta:d.eta_min}),'application/json');
    const cancelled=d.state==='cancelled';
    const card=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>SnakeLine · Dispatch receipt</title>
    <style>body{background:#113e35;color:#153f36;font:17px/1.5 system-ui;margin:7vh auto;padding:18px;max-width:470px}main{background:#fffdf5;border-radius:22px;padding:8%}small{font:bold 13px monospace;letter-spacing:2px}h1{font:clamp(30px,8vw,50px) monospace;margin:24px 0;padding:18px 0;border-block:2px dashed #b7cbbc}b{color:${cancelled?'#982e16':'#154939'}}a{display:block;background:#cff584;padding:12px;text-align:center;text-decoration:none;color:inherit;border-radius:12px}</style>
    <main><small>SNAKELINE / REFERENCE</small><h1>${d.id}</h1><b>${cancelled?'Cancelled · Situation changed':(d.state==='accepted'?'Accepted · ':'Awaiting responder · ')+d.catcher_name}</b>
    ${cancelled?'':'<p>Estimated travel time · '+d.eta_min+' minutes</p>'}
    <p>Reference only · Not a confirmed field booking.</p><a href="/">Return to SnakeLine</a></main>`;
    return end(200,card+(d.state==='cancelled'?'':'<script>let checks=0;const timer=setInterval(async()=>{if(++checks>100)clearInterval(timer);try{const res=await fetch(location.href,{headers:{Accept:"application/json"}});if(res.ok){const r=await res.json();if(r.state!=="'+d.state+'"||r.eta!=='+d.eta_min+')location.reload()}}catch{}},3000)</script>'),'text/html');
  }
  const drill=req.url.match(/^\/caller\/(\d{1,2})\/(\d{6})$/);
  if(drill&&['GET','POST'].includes(req.method)){
    const xml=callerXml(Number(drill[1]),drill[2]);
    return xml?end(200,xml,'text/xml'):end(404,'Not found');
  }
  if(req.url==='/voice'&&req.method==='POST'){
    let raw='';
    try{for await(const part of req){raw+=part;if(raw.length>16384)return end(413,'');}}catch{return end(400,'');}
    const body=Object.fromEntries(new URLSearchParams(raw));
    if(!signed(req,body))return end(403,'Forbidden');
    const lang=(speech.includes('ElevenLabs')&&config.llmProvider==='vertex'&&languages.get(body.SpokenLanguage))||languages.get('en')
    const hello=config.llmProvider==='vertex'?lang.hello:greeting
    const audio=lang.code==='en'?'language="en-AU" transcriptionProvider="Deepgram" speechModel="nova-3"':'language="'+(lang.code==='zh'?'zh-CN':lang.code)+'" ttsLanguage="multi" transcriptionProvider="Deepgram" speechModel="'+(lang.code==='zh'?'nova-2':'nova-3')+'"'
    const key=/^[a-f0-9]{32}$/.test(body.CallKey||'')?'<Parameter name="key" value="'+body.CallKey+'"/>':''
    const param=/^[0-9]{6}$/.test(body.DeskCode||'')?'<Parameter name="desk" value="'+body.DeskCode+'"/>':'';
    return end(200,'<Response><Connect><ConversationRelay applicationReconnect="true" partialPrompts="true" hints="Carlton, Preston, snake, bitten, breathing" url="wss://'+host+'/ws" dtmfDetection="true" welcomeGreetingInterruptible="speech" reportInputDuringAgentSpeech="any" interruptible="speech" interruptSensitivity="high" preemptible="true" speechTimeout="650" '+audio+' '+speech+' welcomeGreeting="'+hello+'">'+(lang.code!=='en'?'<Parameter name="lang" value="'+lang.code+'"/>':'')+key+param+'</ConversationRelay></Connect></Response>','text/xml');
  }
  end(404,'Not found');
});
server.on('upgrade',(req,socket,head)=>{
  if(host&&req.url==='/responder'&&req.headers.origin==='https://'+host){
    return wss.handleUpgrade(req,socket,head,ws=>pairing.join(ws));
  }
  if(host&&req.url==='/pair'&&req.headers.origin==='https://'+host){
    return wss.handleUpgrade(req,socket,head,ws=>pairing.issue(ws));
  }
  const local=!host&&req.url==='/practice'&&req.headers.origin==='http://127.0.0.1:'+config.port;
  if(!local&&!(req.url==='/ws'&&signed(req)))return socket.destroy();
  wss.handleUpgrade(req,socket,head,ws=>{
    function create(){

      const metrics=new RelayMetrics(),channel=pairing.channel(metrics,m=>session.ws?.readyState===1&&session.call.respond(m)),trace=randomUUID(),began=performance.now();
      const log=(event,extra={})=>{
        if(!local)console.info(JSON.stringify({trace,event,elapsedMs:Math.round(performance.now()-began),...extra}));
      };
      const session={channel,log,ws,metrics};
      const Handler=local||config.llmProvider!=='vertex'?Call:LiveCall;
      session.call=new Handler(engine,trace,r=>{
        if(session.call.browserKey&&r.receipt)browserReceipts.set(session.call.browserKey,{path:r.receipt,until:Date.now()+1800000})
        metrics.output(r);
        channel.event(r);
        log('response',{stage:r.stage,source:r.source,logicMs:r.ms,...(r.stage==='emergency'?{contact:r.decision}:{})});
        if(session.ws?.readyState===1)session.ws.send(JSON.stringify(local?r:{type:'text',token:r.text,last:true,interruptible:true}));
      });
      return session;
    }
    let state=local?create():null;
    ws.on('message',raw=>{
      let m;try{m=JSON.parse(raw);}catch{return;}
      if(m?.type==='setup'){
        if(local)return ws.send(JSON.stringify({stage:'screen',text:greeting}));
        if(state)return;
        state=sessions.attach(m,ws,create);
        if(!state)return ws.close(1008);
        state.metrics.input(m);
        if(m.connectionType!=='reconnect'){
          if(/^[a-f0-9]{32}$/.test(m.customParameters?.key||''))state.call.browserKey=m.customParameters.key
          state.call.locale=languages.get(m.customParameters?.lang)||languages.get('en')
          state.call.zh=state.call.locale.code==='zh'
        }
        const code=m.customParameters?.desk;
        if(m.connectionType!=='reconnect'&&typeof code==='string'&&/^[0-9]{6}$/.test(code))
          for(const digit of code)state.channel.digit(digit);
        state.log(m.connectionType==='reconnect'?'reconnect':'setup');
        return;
      }
      if(!state||state.ws!==ws||!m)return;
      state.metrics.input(m);
      const {channel,log,call}=state;
      if(m.type==='dtmf'){channel.digit(m.digit);return}
      if(m.type==='interrupt')channel.interrupt();
      if(m.type==='interrupt'||m.type==='error')log(m.type);
      call.receive(m).catch(()=>ws.close(1011));
    });
    ws.on('close',()=>{
      if(state?.ws===ws){state.channel.summary();state.log('closed',{responses:state.metrics.turns,interrupts:state.metrics.interrupts})}
      if(local){state.channel.close();state.call.close()}
    });
    ws.on('error',()=>ws.terminate());
  });
});
export {server,engine};
if(process.env.NODE_ENV!=='test')server.listen(config.port,host?'0.0.0.0':'127.0.0.1');
if(process.env.NODE_ENV!=='test'&&process.env.VERTEX_PROBE==='once'){
 import('./vertex-check.js').then(m=>m.checkVertex()).catch(()=>console.warn('Vertex probe incomplete'))
}
