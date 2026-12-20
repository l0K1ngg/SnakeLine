import {randomInt,randomUUID} from 'node:crypto';

// Only the socket that requested a code can observe its paired call.
export class PairDesk {
  waiting=new Map();
  invites=new Map();
  join(ws){
    const timer=setTimeout(()=>ws.close(1008),8000);timer.unref();
    ws.on('error',()=>ws.terminate());
    ws.once('message',raw=>{
      clearTimeout(timer);
      const key=String(raw),join=this.invites.get(key);
      if(!join)return ws.close(1008);
      this.invites.delete(key);join(ws);
    });
  }
  issue(ws){
    if(this.waiting.size>=100)return ws.close(1013);
    let pin;
    do pin=String(randomInt(100000,1000000));while(this.waiting.has(pin));
    const entry={ws};
    const clear=()=>{if(this.waiting.get(pin)===entry)this.waiting.delete(pin)};
    entry.timer=setTimeout(()=>{clear();ws.close(1000,'expired')},180000);
    entry.timer.unref();
    ws.once('close',()=>{clearTimeout(entry.timer);clear()});
    ws.on('error',()=>ws.terminate());
    this.waiting.set(pin,entry);
    ws.send(JSON.stringify({type:'pin',pin}));
  }
  channel(metrics,respond){
    let digits='',attempts=0,screen,closed=false,last,worker,invite;
    const publish=()=>{if(worker?.readyState===1&&last)worker.send(JSON.stringify(last))};
    const revoke=()=>{this.invites.delete(invite);worker?.close(1000);worker=null};
    const send=data=>{if(screen?.readyState===1)screen.send(JSON.stringify(data))};
    return {
      digit:key=>{
        if(closed||screen||attempts>=3)return;
        if(key==='*'){digits='';return}
        if(!/^[0-9]$/.test(key))return;
        digits+=key;
        if(digits.length!==6)return;
        attempts++;
        const pin=digits,entry=this.waiting.get(pin);
        digits='';
        if(!entry)return;
        clearTimeout(entry.timer);
        this.waiting.delete(pin);
        screen=entry.ws;
        if(respond){
          invite=randomUUID();
          this.invites.set(invite,ws=>{
            if(closed||screen.readyState!==1)return ws.close(1008);
            worker=ws;publish();
            ws.on('message',raw=>{
              if(closed||ws!==worker||screen.readyState!==1)return;
              let m;try{m=JSON.parse(raw)}catch{return}
              if(!m||typeof m!=='object'||!respond(m))ws.send(JSON.stringify({type:'refused'}));
            });
          });
          screen.once('close',revoke);
        }
        send({type:'paired',invite});if(last)send(last);
      },
      event:({stage,decision,source,ms,catcher,place,priority,eta,receipt,revoked,coverage,evidence,accepted,modelFacts})=>{
        if(!closed){last={type:'state',stage,decision,source,ms,catcher,place,priority,eta,receipt,revoked,coverage,evidence,accepted,modelFacts};send(last);publish()}
      },
      summary:()=>{if(metrics)send({type:'summary',report:metrics.report()})},
      interrupt:()=>send({type:'interrupt'}),
      close:()=>{closed=true;revoke();send({type:'ended'});screen?.close(1000);screen=null}
    }
  }
}
