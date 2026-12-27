// Live browser captions are delivered only to the requesting tab.
// No text buffer, URL credentials, third-party analytics or replay.
export class CaptionChannel {
  #listeners = new Map();
  #connections = 0;
  constructor(limit=100){ this.limit=limit }
  listen(socket){
    if(this.#connections>=this.limit)return socket.close(1013);
    this.#connections++;
    let key;
    const deadline=setTimeout(()=>socket.close(1008),8000);
    deadline.unref();
    const expiry=setTimeout(()=>socket.close(1000),2*60*60*1000);
    expiry.unref();
    socket.on('error',()=>socket.terminate());
    socket.once('close',()=>{
      clearTimeout(deadline);
      clearTimeout(expiry);
      if(this.#listeners.get(key)===socket)this.#listeners.delete(key);
      this.#connections--;
    });
    socket.on('message',(bytes,binary)=>{
      if(key||binary||bytes.length!==32||socket.readyState!==1)return socket.close(1008);
      const id=String(bytes);
      if(!/^[0-9a-f]{32}$/.test(id)||this.#listeners.has(id))return socket.close(1008);
      clearTimeout(deadline);
      key=id;
      this.#listeners.set(key,socket);
      socket.send('{"type":"ready"}');
    });
  }
  #notify(key,payload){
    const socket=this.#listeners.get(key);
    if(socket?.readyState!==1||socket.bufferedAmount>32768)return;
    try{socket.send(JSON.stringify(payload))}catch{socket.terminate()}
  }
  prompt(key,msg){
    if(!key)return;
    if(msg.type==='interrupt')this.#notify(key,{type:'interrupt'});
    if(msg.type!=='prompt'||typeof msg.voicePrompt!=='string')return;
    const text=msg.voicePrompt.trim().slice(0,900);
    if(text)this.#notify(key,{type:'caller',text,partial:msg.last===false});
  }
  reply(key,text){
    if(key&&typeof text==='string'&&text.trim())
      this.#notify(key,{type:'assistant',text:text.trim().slice(0,1800)});
  }
}
