// Isolated pre-call input check. Never connected to the call device or an output.
const cancelMicCheck=(()=>{
 const box=document.getElementById('micCheck')
 const button=document.getElementById('testMic')
 const result=document.getElementById('testResult')
 const level=document.getElementById('micLevel')
 let run=null
 if(location.hash==='#audio-test'||!navigator.mediaDevices?.getUserMedia||!window.AudioContext)return ()=>{}
 box.hidden=false
 function release(stream){stream?.getTracks().forEach(track=>track.stop())}
 function finish(text=''){
  const item=run
  run=null
  if(item){
   clearTimeout(item.limit)
   cancelAnimationFrame(item.frame)
   release(item.stream)
   item.source?.disconnect()
   item.ctx?.close().catch(()=>{})
  }
  level.value=0
  button.textContent='Test mic'
  result.textContent=text
 }
 async function start(){
  if(run)return finish('Test stopped.')
  const item=run={}
  button.textContent='Stop test'
  result.textContent='Allow microphone access to begin.'
  item.limit=setTimeout(()=>finish('Permission timed out. Check your browser settings.'),20000)
  try{
   item.ctx=new AudioContext()
   await item.ctx.resume()
   if(item!==run)return
   const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false})
   if(item!==run){release(stream);return}
   item.stream=stream
   item.source=item.ctx.createMediaStreamSource(stream)
   const analyser=item.ctx.createAnalyser()
   analyser.fftSize=1024
   item.source.connect(analyser)
   const data=new Float32Array(analyser.fftSize)
   result.textContent='Say a few words now…'
   let audible=0
   clearTimeout(item.limit)
   item.limit=setTimeout(()=>finish(audible>=3?'Input detected. You’re ready to call.':'Very little input. Check your microphone and retry.'),5000)
   function sample(){
    if(item!==run)return
    analyser.getFloatTimeDomainData(data)
    let sum=0
    for(const x of data)sum+=x*x
    const rms=Math.sqrt(sum/data.length)
    if(rms>.005)audible++
    level.value=Math.max(level.value*.82,Math.min(1,rms*9))
    item.frame=requestAnimationFrame(sample)
   }
   sample()
  }catch(error){
   if(item===run)finish(error.name==='NotAllowedError'?'Microphone access blocked. Check your site permissions.':'No input available. Check your device and try again.')
  }
 }
 button.addEventListener('click',start)
 box.addEventListener('toggle',()=>{if(!box.open)finish()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&run)finish('Test paused. Start again when ready.')})
 window.addEventListener('pagehide',()=>finish())
 return ()=>{finish();box.open=false}
})()

