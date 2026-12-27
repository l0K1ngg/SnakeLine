(()=>{
 const ticket=document.querySelector('.ticket[data-state]')
 if(!ticket)return
 const $=s=>document.querySelector(s)
 const serial=$('.serial h1'),fresh=$('#fresh'),refresh=$('#refresh')
 let running=false,wait,checks=0
 $('#print').onclick=()=>window.print()
 $('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(serial.textContent);$('#copyStatus').textContent='Reference copied'}
  catch{const range=document.createRange();range.selectNodeContents(serial);getSelection().removeAllRanges();getSelection().addRange(range);$('#copyStatus').textContent='Reference selected. Use Copy on your device.'}
 }
 async function poll(){
  if(document.hidden||running||ticket.dataset.state==='cancelled')return
  clearTimeout(wait);running=true;refresh.disabled=true
  let retry=true
  try{
   const response=await fetch(location.pathname,{cache:'no-store',headers:{Accept:'application/json'},signal:AbortSignal.timeout(8000)})
   if(response.status===404){retry=false;fresh.textContent='Reference expired';$('#outcome').hidden=true;return}
   if(!response.ok)throw Error()
   const {state,eta}=await response.json()
   if(!['dispatched','accepted','cancelled'].includes(state))throw Error()
   if(state!==ticket.dataset.state){
    if(state==='cancelled'){
     $('#statusTitle').textContent='Cancelled'
     $('#detail').textContent='The situation changed. The previous match is no longer active.'
     $('dl').replaceChildren();$('dl').hidden=true
     retry=false;fresh.textContent='Updates ended';refresh.hidden=true
    }else if(state==='accepted'){
     $('#statusTitle').textContent='Responder accepted'
     $('#detail').textContent='The responder accepted this demo referral. The travel estimate may change.'
    }else{location.reload();return}
    ticket.dataset.state=state
   }
   if(state!=='cancelled'){
    if(Number.isFinite(eta))$('#eta').textContent=eta+' min'
    fresh.textContent='Checked '+new Date().toLocaleTimeString()
   }
  }catch{fresh.textContent='Update failed. Showing last known status.'}
  finally{
   running=false;refresh.disabled=false
   if(retry&&++checks<100)wait=setTimeout(poll,3000)
   else if(retry)fresh.textContent+=' · Auto-refresh paused'
  }
 }
 refresh.onclick=()=>{checks=0;poll()}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&checks<100)poll()})
 window.addEventListener('pageshow',e=>{if(e.persisted)poll()})
 poll()
})()
