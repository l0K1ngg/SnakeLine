import {excerpts} from './examples.js'
// Offline examples never open a socket or resolve a receipt.
const fragment=/^#example-([1-4])$/
const match=fragment.exec(location.hash)
if(!teamPage){
 el('tryReplay').onclick=e=>{
  // A preview must not disconnect a live operator.
  if(ws || historySteps.length){
   e.preventDefault();window.open(el('tryReplay').href,'_blank','noopener')
  }
 }
 window.addEventListener('hashchange',()=>{
  const example=fragment.exec(location.hash)
  if(!!match!==!!example)location.reload()
 })
 if(match)setup(Number(match[1])-1)
}
function setup(initial){
 const node=id=>document.getElementById(id)
 const player=node('sampleAudio'),seek=node('sampleSeek'),play=node('samplePlay')
 const pick=node('exampleList'),list=node('chapters')
 node('start').hidden=node('timeline').hidden=node('lookup').hidden=true
 node('practicePlayer').hidden=false
 node('ready').textContent='Example · No live call'
 node('tryReplay').hidden=true
 node('mode').textContent='Playback'
 document.title='SnakeLine — Example call'
 const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 const lengths=[49.81,12.92,11.44,19.36]
 // Each row is a full snapshot so scrubbing backwards never retains a newer match.
 const rows=[
 [
 [0,'Answering the call','screen'],
 [4,'Indoor sighting','distance','Kitchen'],
 [6.64,'Carlton reported','distance','Kitchen','Carlton'],
 [13.3,'Caller outside','location','Caller outside','Carlton'],
 [17.12,'First match','confirm','Caller outside','Carlton','Mia Torres',25],
 [23.94,'Correction started','hold','Location under review'],
 [25.34,'Suburb updated','location','Checking coverage','Preston'],
 [29.55,'New match','confirm','Caller outside','Preston','Dave Nguyen',35],
 [37.15,'Suburb confirmed','confirm','Caller confirmed','Preston','Dave Nguyen',35],
 [45.84,'Reference issued','done','Reference only','Preston','Dave Nguyen',35]
 ],
 [[0,'Answering the call','screen'],[1.2,'Only exit blocked','hold','Blocked exit'],[5.45,'Distance check','distance','Blocked exit'],[9.91,'Checking another room','hold','Checking safe options']],
 [[0,'Answering the call','screen'],[1.1,'Pet nearby','hold','Dog nearby'],[2.21,'Pet safety check','distance','Dog nearby'],[6.1,'Checking separation','hold','Barrier options']],
 [[0,'Answering the call','screen'],[1.82,'Bite reported','emergency','Matching stopped'],[2.68,'Emergency guidance','emergency','Ambulance guidance'],[9.04,'Breathing check','emergency','Checking response'],[14.54,'Follow-up guidance','emergency','Follow-up questions']]
 ]
 let demo=initial,step=-1,current=-1,raf,version=0
 function display(t){
  const events=rows[demo],sentences=excerpts[demo]
  const index=Math.max(0,events.findLastIndex(r=>r[0]<=t))
  const cue=Math.max(0,sentences.findLastIndex(r=>r[0]<=t))
  if(current!==cue){
   current=cue
   node('exampleRole').textContent=sentences[cue][2]===2?'Caller':'SnakeLine'
   node('exampleLine').textContent=sentences[cue][3]
  }
  if(index!==step){
   step=index
   const [,name,stage,evidence,place,catcher,eta]=events[step]
   const alarm=stage==='emergency'
   node('stage').textContent=name
   node('panel').classList.toggle('alarm',alarm)
   node('alarm').hidden=!alarm
   node('alarm').textContent='Emergency guidance · Wildlife matching stopped'
   node('context').textContent=evidence||'Listening'
   node('match').textContent=alarm?'Blocked':catcher?catcher+' · '+eta+' min':'Pending'
   node('priority').textContent=alarm?'Medical':stage==='screen'?'Unassessed':demo?'Safety first':'Sighting'
   node('cover').textContent=catcher?place:place?'Checking':'—'
   node('proof').hidden=stage!=='done'
   node('proof').textContent=stage==='done'?'Example reference · SNK-015174 · No booking':''
   deskView.update({stage,place,catcher})
   node('history').replaceChildren()
   for(const [at,what] of events.slice(0,step+1)){
    const li=document.createElement('li'),info=document.createElement('span')
    li.textContent=what;info.textContent=clock(at);li.append(info);node('history').prepend(li)
   }
   for(const b of list.children)b.setAttribute('aria-pressed',String(Number(b.dataset.id)===index))
   node('log').querySelector('small').textContent='Example · Latest first'
  }
  node('sampleTime').textContent=clock(t)
  seek.value=t;seek.setAttribute('aria-valuetext',clock(t)+' of '+clock(+seek.max))
 }
 function tick(){
  cancelAnimationFrame(raf);display(player.currentTime)
  if(!player.paused&&!player.ended)raf=requestAnimationFrame(tick)
 }
 function controls(){
  const pause=player.paused||player.ended
  play.setAttribute('aria-label',pause?'Play example':'Pause example')
  play.innerHTML=window.icon(pause?'play':'pause')
 }
 async function playFromHere(){
  const n=version;node('sampleError').textContent=''
  try{await player.play()}catch(e){if(n===version&&e.name!=='AbortError')node('sampleError').textContent='Audio unavailable. Use the moments below to explore the call.'}
 }
 function select(k){
  version++;player.pause();demo=k;pick.selectedIndex=k
  player.src='/studio/example'+k+'.mp3'
  current=step=-1;seek.max=lengths[k];list.replaceChildren()
  for(const n of [[4,6,7,9],[1,2,3],[1,2,3],[1,2,3,4]][k]){
   const [at,name]=rows[k][n]
   const button=document.createElement('button')
   button.type='button';button.dataset.id=n
   const time=document.createElement('time');time.textContent=clock(at)
   button.append(time,name)
   button.onclick=()=>{player.currentTime=at;display(at);if(!player.paused)tick()}
   list.append(button)
  }
  node('sampleError').textContent=''
  display(0);controls()
 }
 pick.onchange=()=>{select(pick.selectedIndex);history.replaceState(null,'','#example-'+(demo+1))}
 player.onplay=player.onpause=()=>{controls();tick()}
 player.onended=()=>{controls();display(+seek.max)}
 player.onloadedmetadata=()=>{if(Number.isFinite(player.duration))seek.max=player.duration}
 player.onseeked=tick
 play.onclick=()=>player.paused?playFromHere():player.pause()
 seek.oninput=()=>{player.currentTime=+seek.value;display(+seek.value)}
 window.addEventListener('pagehide',()=>player.pause())
 select(initial)
}
