// This script runs after the inline desk controller and never receives captions.
const deskView=(()=>{
 const btn=el('pair'),link=el('dialNow'),note=el('note'),pin=el('pin')
 let tick,deadline,paired=false,copied,previous=''
 function resetPin(){
  clearInterval(tick)
  el('pinBox').hidden=true
  pin.textContent=''
  link.setAttribute('href','/call')
  link.lastChild.textContent='Open browser call ↗'
 }
 function countdown(){
  const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000))
  el('countdown').textContent='Valid for '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
  if(!seconds){
   resetPin()
   note.textContent='Code expired. Request a new one.'
   ws?.close()
  }
 }
 function issued(code){
  resetPin()
  el('pinBox').hidden=false
  pin.textContent=code
  el('pairTitle').textContent='Ready to pair'
  el('pairHint').textContent='Call below to use this code automatically, or enter it on another device.'
  link.href='/call#pair-'+code
  link.lastChild.textContent='Call with this code ↗'
  deadline=Date.now()+180000
  tick=setInterval(countdown,500);countdown()
  btn.disabled=false;btn.textContent='Cancel pairing';note.textContent=''
 }
 el('copyPin').onclick=async()=>{
  try{
   await navigator.clipboard.writeText(pin.textContent)
   el('copyPin').innerHTML=window.icon('check')
   clearTimeout(copied);copied=setTimeout(()=>el('copyPin').innerHTML=window.icon('copy'),1600)
  }catch{
   const range=document.createRange();range.selectNodeContents(pin)
   getSelection().removeAllRanges();getSelection().addRange(range)
   note.textContent='Code selected. Use Copy on your device.'
  }
 }
 function connected(){
  paired=true;resetPin();el('start').classList.add('linked')
  el('pairTitle').textContent='Call paired'
  el('pairHint').textContent='Follow the current incident here. Only structured events are shared with this desk.'
  el('mode').textContent='Paired call';btn.textContent='Disconnect desk'
  el('zone').textContent='Location pending'
  el('stage').textContent='Listening for details'
  note.textContent=''
 }
 function closed(){
  resetPin()
  el('crewLink').hidden=true;el('crewLink').removeAttribute('href')
  btn.disabled=false;btn.textContent=paired?'Start a new session':'Get a new code'
  el('pairTitle').textContent=paired?'Session closed':'Pair a call'
  el('pairHint').textContent=paired?'Review this session below before starting another.':'Generate a fresh code and keep this page open.'
  el('mode').textContent=el('summary').hidden?'Disconnected':'Call ended'
  if(!paired){ws=null;note.textContent='Pairing ended or expired. You can request another code.'}
  else note.textContent='Live updates stopped.'
 }
 function update(r){
  const emergency=r.stage==='emergency'
  const location=String(r.place||'').trim().toLowerCase()
  const points={carlton:[251,185],preston:[411,45],northcote:[411,148],brunswick:[224,107],coburg:[239,45],cbd:[225,230]}
  const point=Object.hasOwn(points,location)?points[location]:null
  const matched=!!(point&&r.catcher&&!emergency&&!r.revoked)
  const key=matched?location+r.catcher:''
  el('marker').style.display=matched?'':'none'
  el('basePin').style.display=matched?'':'none'
  el('labels').style.display=location&&!point?'none':''
  el('map').hidden=emergency
  el('zone').textContent=emergency?'Locked':location?location[0].toUpperCase()+location.slice(1):'Suburb pending'
  if(matched){
   el('marker').setAttribute('transform','translate('+point.join(' ')+')')
   el('route').setAttribute('d','M80 180L220 150L'+point.join(' '))
   if(key!==previous&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    el('route').animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:750,easing:'ease-out'})
   }
  }else el('route').removeAttribute('d')
  previous=key
  if(emergency)el('cover').textContent='Matching stopped'
  if(r.stage==='hold')el('match').textContent='Paused'
 }
 return {issued,connected,closed,update}
})()
