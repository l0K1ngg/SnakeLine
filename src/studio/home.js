import {excerpts,envelopes} from './examples.js'
const $=s=>document.querySelector(s)
const audio=$('audio'),buttons=[...document.querySelectorAll('.stories button')]
const seek=$('.track input'),play=$('.play'),line=$('.line'),story=$('#transcript ol')
const speaker=$('.speaker'),time=$('#elapsed'),ctx=$('.track canvas').getContext('2d')
const format=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const lengths=[49.81,12.92,11.44,19.36]
const scenes=[
 [[0,'Answering the call','Not reported','Not started'],[6.66,'Checking safety','Carlton','Not started'],[17.12,'Checking coverage','Carlton','Mia Torres · 25 min'],[23.94,'Match paused','Rechecking','Paused'],[25.34,'Location corrected','Preston','Checking coverage'],[29.55,'New match','Preston','Dave Nguyen · 35 min'],[37.1,'Suburb confirmed','Preston','Creating reference'],[45.84,'Reference issued','Preston','SNK-015174']],
 [[0,'Blocked exit','Not reported','Safety check'],[9.91,'Checking alternatives','Not reported','Safety check']],
 [[0,'Pet nearby','Not reported','Safety check'],[6.1,'Checking separation','Not reported','Safety check']],
 [[0,'Answering the call','Not reported','Not started'],[1.82,'Bite reported','Not required','Matching stopped'],[2.68,'Emergency guidance','Not required','Matching stopped']]
]
let selected=0,index=-1,frame,rate=1,revision=0
function wave(t){
 const w=ctx.canvas.width,h=ctx.canvas.height,levels=envelopes[selected]
 ctx.clearRect(0,0,w,h)
 const pointer=t/Number(seek.max)*w
 for(let j=0;j<levels.length;j+=2){
  const x=j*w/levels.length,amp=5+Math.max(levels[j],levels[j+1])
  ctx.fillStyle=x<pointer?'#cef586':'#96b6a9'
  ctx.beginPath();ctx.roundRect(x,(h-amp)/2,7,amp,4);ctx.fill()
 }
 ctx.fillStyle='#fffce7';ctx.fillRect(Math.max(0,pointer-2),0,4,h)
}
function render(t=audio.currentTime){
 const rows=excerpts[selected]
 const id=Math.max(0,rows.findLastIndex(r=>r[0]<=t))
 const [, ,who,words,starts]=rows[id]
 if(index!==id){
  story.children[index]?.firstChild.removeAttribute('aria-current')
  index=id
  story.children[id]?.firstChild.setAttribute('aria-current','true')
  speaker.textContent=who===2?'Caller':'SnakeLine'
  speaker.classList.toggle('caller',who===2)
  line.replaceChildren()
  for(const word of words.split(' ')){
   const s=document.createElement('span');s.textContent=word+' ';line.append(s)
  }
 }
 const active=starts.findLastIndex(at=>at<=t)
 Array.from(line.children).forEach((span,i)=>{span.className=i<active?'said':i===active?'now':''})
 const [,title,place,status]=scenes[selected].findLast(row=>row[0]<=t)
 for(const [selector,value] of [['.cueLabel',title],['#suburb',place],['#referral',status]]) {
  const node=$(selector);if(node.textContent!==value)node.textContent=value
 }
 seek.value=t;seek.setAttribute('aria-valuetext',format(t)+' of '+format(+seek.max))
 time.textContent=format(t);wave(t)
}
function controls(){
 const stopped=audio.paused||audio.ended
 play.innerHTML=window.icon(stopped?'play':'pause')
 play.setAttribute('aria-label',stopped?'Play example':'Pause example')
}
function animate(){
 cancelAnimationFrame(frame)
 render()
 if(!audio.paused&&!audio.ended)frame=requestAnimationFrame(animate)
}
function select(k){
 ++revision
 audio.pause()
 selected=k;index=-1;seek.max=lengths[k]
 $('#watchDesk').href='/desk#example-'+(k+1)
 audio.src='/studio/example'+k+'.mp3';audio.playbackRate=rate
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)))
 story.replaceChildren()
 for(const [start,,who,text] of excerpts[k]){
  const li=document.createElement('li'),button=document.createElement('button')
  for(const [kind,value] of [['time',format(start)],['strong',who===2?'Caller':'SnakeLine'],['span',text]]){
   const el=document.createElement(kind);el.textContent=value;button.append(el)
  }
  button.onclick=()=>{audio.currentTime=start;render(start);begin()}
  li.append(button);story.append(li)
 }
 $('#audioError').textContent=''
 render(0);controls()
}
async function begin(){
 const run=revision
 $('#audioError').textContent=''
 try{await audio.play()}catch(e){
  if(revision===run&&e.name!=='AbortError')$('#audioError').textContent='Audio unavailable. Try again or read the transcript below.'
 }
}
buttons.forEach((b,k)=>b.onclick=()=>{if(k!==selected)select(k);begin()})
play.onclick=()=>audio.paused?begin():audio.pause()
$('#listen').addEventListener('click',()=>{if(selected!==0)select(0);begin()})
audio.onplay=()=>{controls();animate()}
audio.onpause=()=>{controls();animate()}
audio.onended=()=>{controls();render(+seek.max)}
audio.onloadedmetadata=()=>{if(isFinite(audio.duration))seek.max=audio.duration}
audio.onseeked=()=>render()
seek.oninput=()=>{audio.currentTime=+seek.value;render(+seek.value)}
$('.speed').onclick=e=>{
 const speeds=[1,1.25,1.5,.75]
 rate=speeds[(speeds.indexOf(rate)+1)%speeds.length]
 audio.playbackRate=rate;e.currentTarget.textContent=rate+'×'
 e.currentTarget.setAttribute('aria-label','Playback speed '+rate+' times')
}
window.addEventListener('pagehide',()=>audio.pause())
select(0)

