// Only used behind the signed Twilio upgrade. Never persist call identifiers.
export class RelaySessions {
  entries=new Map();
  constructor(ttl=30000){this.ttl=ttl}
  attach(m,ws,create){
    if(!/^CA[0-9a-f]{32}$/i.test(m.callSid)||!/^VX[0-9a-f]{32}$/i.test(m.sessionId))return;
    const key=m.callSid+':'+m.sessionId;
    let state=this.entries.get(key);
    if(m.connectionType==='reconnect'){
      if(!state)return;
      clearTimeout(state.expiry);
      state.call.stop();
      const old=state.ws;
      state.ws=ws;
      old?.close();
    }else{
      if(state)return;
      state=create();
      state.ws=ws;
      this.entries.set(key,state);
    }
    ws.once('close',()=>{
      if(state.ws!==ws)return;
      state.ws=null;
      state.call.stop();
      state.expiry=setTimeout(()=>{
        if(state.ws||this.entries.get(key)!==state)return;
        this.entries.delete(key);
        state.channel.close();state.call.close();
      },this.ttl);
      state.expiry.unref();
    });
    return state;
  }
}
