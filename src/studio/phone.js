const boothUI=(()=>{
 const get=id=>document.getElementById(id)
 const booth=get('booth'),cc=get('cc'),feed=get('words'),follow=get('follow')
 const muted=get('mute'),message=get('state'),tip=get('tip'),timer=get('duration')
 let current,stick=true
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const bars=Array.from({length:29},(_,i)=>{
  const b=document.createElement('b')
  b.style.setProperty('--h',Math.round(5+Math.abs(Math.sin(i*.51))**1.45*(1-Math.abs((i-14)/15))*90)+'%')
  get('levels').append(b);return b
 })
 const pad=n=>String(n).padStart(2,'0')
 const clock=s=>{const n=Math.floor((performance.now()-s.since)/1000);timer.textContent=pad(Math.floor(n/60))+':'+pad(n%60)}
 function volume(s,input,output){
  if(current!==s||reduce.matches||s.nextPaint>performance.now())return
  s.nextPaint=performance.now()+45
  const a=s.muted?0:Math.min(1,Number(input)||0),b=Math.min(1,Number(output)||0)
  const level=Math.sqrt(Math.max(a,b))
  s.peaks.unshift(level);s.peaks.length=15
  booth.classList.toggle('localVoice',a>b&&a>.012)
  bars.forEach((bar,i)=>{
   const j=Math.abs(i-14)
   const v=s.peaks[j]||0
   bar.style.height=(6+v*(90-j*4.3))+'%'
  })
 }
 function scrollDown(){feed.scrollTop=feed.scrollHeight;follow.hidden=true;stick=true}
 feed.onscroll=()=>{stick=feed.scrollHeight-feed.scrollTop-feed.clientHeight<32;follow.hidden=stick}
 follow.onclick=scrollDown
 function clearText(){feed.replaceChildren();get('spoken').textContent='';scrollDown()}
 function receive(m){
  if(m.type==='ready'){get('linkState').textContent='Connected';return}
  let last=feed.lastElementChild
  if(m.type==='interrupt'){
   const item=Array.from(feed.children).reverse().find(n=>n.className==='assistant')
   if(item)item.querySelector('small').textContent='SnakeLine · Interrupted'
   return
  }
  if(!['caller','assistant'].includes(m.type)||typeof m.text!=='string')return
  const who=m.type==='caller'?'You':'SnakeLine'
  let row=last?.dataset.partial==='true'&&last.className===m.type?last:null
  if(!row){
   row=document.createElement('article');row.className=m.type
   const label=document.createElement('small');label.textContent=who
   const p=document.createElement('p');p.dir='auto'
   row.append(label,p);feed.append(row)
   while(feed.childElementCount>16)feed.firstChild.remove()
  }
  row.dataset.partial=String(!!m.partial)
  row.lastChild.textContent=m.text
  if(!m.partial)get('spoken').textContent=who+' — '+m.text
  if(stick)scrollDown()
 }
 function endText(s){
  clearTimeout(s.retry)
  if(s.socket){const old=s.socket;s.socket=null;old.close()}
  clearText()
 }
 function openText(s){
  if(current!==s||!cc.checked||s.drill||!s.key||s.socket)return
  get('linkState').textContent='Connecting…'
  try{
   const sock=s.socket=new WebSocket('wss://'+location.host+'/captions')
   sock.onopen=()=>{if(current===s&&s.socket===sock)sock.send(s.key)}
   sock.onmessage=e=>{
    if(current===s&&s.socket===sock&&cc.checked){
     try{const m=JSON.parse(e.data);if(m.type==='ready')s.attempt=0;receive(m)}catch{}
    }
   }
   sock.onclose=()=>{
    if(s.socket!==sock||current!==s)return
    s.socket=null
    if(++s.attempt<=3){
     get('linkState').textContent='Retrying…';s.retry=setTimeout(()=>openText(s),900*s.attempt)
    }else get('linkState').textContent='Unavailable · Voice is separate'
   }
  }catch{get('linkState').textContent='Unavailable'}
 }
 function captions(){
  const active=!!(current&&cc.checked&&!current.drill)
  get('captionInfo').hidden=!cc.checked
  get('captions').hidden=!active
  booth.classList.toggle('withCC',active)
  if(!current)return
  if(active){openText(current);scrollDown()}else endText(current)
 }
 cc.onchange=captions
 function status(text){
  message.textContent=text
  const error=/failed|temporarily|unavailable|timed out|too many|six digits|permission|not found|blocked/i.test(text)
  booth.classList.toggle('error',error)
  get('helpCall').hidden=!error
  if(!current&&error)tip.textContent='You can listen to an example without a microphone.'
 }
 function begin(s,drill){
  booth.classList.remove('ended')
  current=s;s.drill=drill;s.peaks=[];s.attempt=0;s.muted=false
  clearText()
  get('captionOption').hidden=drill
  booth.classList.add('dialing')
  get('callSettings').open=true
  get('choices').hidden=true
  get('panelTitle').textContent='Connecting…'
  get('stop').textContent='Cancel call'
  timer.textContent='00:00'
  get('boothTitle').innerHTML='Getting <em>ready.</em>'
  tip.textContent=drill?'Test input only.':'Allow microphone access to continue.'
  get('network').textContent=''
  get('privacy').hidden=true
  captions()
  requestAnimationFrame(()=>{if(current===s)get('stop').focus({preventScroll:true})})
 }
 function connect(s,call){
  if(current!==s)return
  booth.classList.add('connected')
  get('during').hidden=s.drill
  get('stop').textContent='Hang up'
  tip.textContent='Speak naturally. You can interrupt at any time.'
  get('panelTitle').textContent='On the line'
  get('boothTitle').innerHTML='I’m <em>listening.</em>'
  s.since=performance.now()
  clock(s);s.tick=setInterval(()=>clock(s),500)
  function setMute(on){
   s.muted=on
   get('boothTitle').innerHTML=on?'Microphone <em>off.</em>':'I’m <em>listening.</em>'
   tip.textContent=on?'Unmute to speak again.':'Speak naturally. You can interrupt at any time.'
   muted.setAttribute('aria-pressed',String(on));muted.textContent=on?'Unmute':'Mute'
   get('microphone').textContent=on?'Microphone off':'Microphone on'
   get('participant').firstElementChild.innerHTML=window.icon(on?'muted':'mic')
  }
  setMute(false)
  muted.onclick=()=>{
   if(current!==s)return
   try{call.mute(!s.muted);setMute(!s.muted)}
   catch{get('network').textContent='Could not change microphone state.'}
  }
  call.on('volume',(a,b)=>volume(s,a,b))
  call.on('reconnecting',()=>{if(current===s)get('network').textContent='Audio interrupted. Reconnecting…'})
  call.on('reconnected',()=>{if(current===s)get('network').textContent='Audio restored.'})
 }
 function finish(s){
  current=null
  if(s.accepted&&!s.drill){
   get('code').value=''
   get('pairing').open=false
   booth.classList.add('ended')
   get('callSettings').open=false
  }
  clearInterval(s.tick)
  endText(s);muted.onclick=null
  get('choices').hidden=false
  get('during').hidden=true
  get('panelTitle').textContent=s.accepted?'Call ended':'Browser call'
  get('stop').textContent='Hang up'
  if(s.accepted&&!s.drill)get('start').textContent='Call again'
  booth.classList.remove('connected','dialing','localVoice')
  for(const b of bars)b.style.removeProperty('height')
  get('boothTitle').innerHTML=s.accepted?'Call <em>complete.</em>':'Start <em>anywhere.</em>'
  tip.textContent=s.accepted?(s.refState==='cancelled'?'The reference has been cancelled.':s.path?'Your reference is ready to view.':'Your microphone is off.'):'Tell us what happened in your own words.'
  get('privacy').hidden=false
  captions()
 }
 function failure(e){
  if([31208,31401].includes(Number(e?.code))||e?.name==='NotAllowedError')return 'Microphone blocked. Allow access in browser settings, then retry.'
  if(e?.name==='NotFoundError')return 'Microphone not found. Connect a microphone and retry.'
  return 'Connection failed. Check your microphone and network, then retry.'
 }
 function reference(state){
  const revoked=state==='cancelled'
  get('record').dataset.status=state||'unknown'
  get('refState').textContent=revoked?'Reference cancelled':state==='accepted'?'Responder accepted':'Your reference'
  get('record').querySelector('p').textContent=revoked?'The previous match is no longer active.':'A reference does not confirm a visit.'
  tip.textContent=revoked?'The reference has been cancelled.':'Your reference is ready to view.'
 }
 return {status,begin,prepare:openText,connect,finish,failure,reference}
})()
