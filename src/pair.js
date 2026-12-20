import {randomInt} from 'node:crypto';

// Only the socket that requested a code can observe its paired call.
export class PairDesk {
  waiting=new Map();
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
  channel(metrics){
    let digits='',attempts=0,screen,closed=false,last;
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
        send({type:'paired'});if(last)send(last);
      },
      event:({stage,decision,source,ms,catcher,place,priority,eta,receipt,revoked,coverage,evidence})=>{
        if(!closed){last={type:'state',stage,decision,source,ms,catcher,place,priority,eta,receipt,revoked,coverage,evidence};send(last)}
      },
      summary:()=>{if(metrics)send({type:'summary',report:metrics.report()})},
      interrupt:()=>send({type:'interrupt'}),
      close:()=>{closed=true;send({type:'ended'});screen?.close(1000);screen=null}
    }
  }
}
