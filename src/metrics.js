// Capture application observations only. Never copy raw messages, transcripts or phone numbers.
export class RelayMetrics {
  constructor(clock=()=>performance.now()){
    this.clock=clock;this.start=clock();this.turns=0;this.interrupts=0;this.reconnects=0;
    this.models=0;this.fallbacks=0;this.actions=[];this.latencies=[];
  }
  elapsed(){return Math.round(this.clock()-this.start)}
  input(m){
    if(m.type==='interrupt'){
      this.interrupts++;this.waiting=true;this.add('interrupt');
    }
    if(m.type==='setup'&&m.connectionType==='reconnect'){
      this.reconnects++;this.add('reconnect');
    }
  }
  add(action,fields={}){
    if(this.actions.length===100)this.actions.shift();
    this.actions.push({atMs:this.elapsed(),action,...fields});
  }
  output(r){
    this.turns++;
    if(r.source==='vertex')this.models++;
    if(r.source==='fallback')this.fallbacks++;
    if(this.latencies.length===100)this.latencies.shift();
    this.latencies.push(r.ms);
    this.add(r.decision,{stage:r.stage,source:r.source,logicMs:r.ms,afterInterrupt:!!this.waiting,
      priority:r.priority,evidence:r.evidence,modelFacts:r.modelFacts,match:r.catcher,eta:r.eta,reference:r.receipt?.slice(9),cancelled:r.revoked?.slice(9)});
    this.waiting=false;
  }
  report(){
    const times=[...this.latencies].sort((a,b)=>a-b);
    return {relayElapsedMs:this.elapsed(),responses:this.turns,interruptEvents:this.interrupts,
      reconnects:this.reconnects,vertexResponses:this.models,fallbacks:this.fallbacks,
      p95LogicMs:times[Math.ceil(times.length*.95)-1]??null,
      actions:this.actions.slice(),scope:'Relay session only. Logic time excludes phone, transcription and playback. Last 100 events.'};
  }
}
