(()=>{
 const icons={
 phone:'<path d="M5 3H3.9A1.9 1.9 0 0 0 2 5c.7 9 8 16.3 17 17a1.9 1.9 0 0 0 2-1.9V17l-5-2.2-2 2c-3.2-1.3-5.6-3.7-6.9-6.9l2-2L7 3Z"/>',
 play:'<path fill="currentColor" stroke="none" d="M6 4q0-1.6 1.5-.8l13 8q1 .8 0 1.6l-13 8Q6 22 6 20Z"/>',
 pause:'<path stroke-width="4" d="M8 5v14M16 5v14"/>',
 cross:'<path stroke-width="5" d="M12 4v16M4 12h16"/>',
 mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3M9 22h6"/>',
 muted:'<path d="M9 5a3 3 0 0 1 6 0v6M5 10v2a7 7 0 0 0 12 5m2-4v-3M12 19v3M2 2l20 20"/>',
 bell:'<path d="M3 17h18l-3-4V9a6 6 0 0 0-12 0v4zM10 21h4"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 link:'<path d="m9 15 6-6m-4 7-2 2a4 4 0 1 1-6-6l4-4a4 4 0 0 1 6 0m-2 8a4 4 0 0 0 6 0l4-4a4 4 0 1 0-6-6l-2 2"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 end:'<path d="M3 16c0-8 18-8 18 0l-5 1-1-3a12 12 0 0 0-6 0l-1 3z"/>'
 };
 window.icon=(name)=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9">'+(icons[name]||'')+'</svg>';
 for(const i of document.querySelectorAll('[data-icon]'))i.innerHTML=icon(i.dataset.icon);
 for(const bar of document.querySelectorAll('.bars'))for(const h of [6,12,19,13,25,18,11,16,6]){
  const b=document.createElement('b');b.style.height=h+'px';bar.append(b)
 }
 const toggle=document.querySelector('.navtoggle'),head=document.querySelector('.mast')
 if(toggle){
  const set=open=>{toggle.setAttribute('aria-expanded',String(open));head.classList.toggle('open',open)}
  const nav=head.querySelector('nav')
  nav.id='mainNav';toggle.setAttribute('aria-controls',nav.id)
  toggle.onclick=()=>{
   const open=!head.classList.contains('open')
   set(open)
   if(open)nav.querySelector('a').focus()
  }
  head.addEventListener('focusout',e=>{if(e.relatedTarget&&!head.contains(e.relatedTarget))set(false)})
  nav.addEventListener('keydown',e=>{
   if(e.key==='Tab'&&!e.shiftKey&&e.target===nav.lastElementChild){e.preventDefault();set(false);toggle.focus()}
  })
  document.addEventListener('click',e=>{if(!toggle.contains(e.target))set(false)})
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&head.classList.contains('open')){set(false);toggle.focus()}})
 }
 for(const form of document.querySelectorAll('form.lookup')){
  const field=form.querySelector('input'),out=form.querySelector('output')
  field.oninput=()=>{field.removeAttribute('aria-invalid');out.textContent=''}
  form.onsubmit=event=>{
   event.preventDefault()
   const code=field.value.trim().toUpperCase().replace(/[ -]/g,'').replace(/^SNK/,'')
   if(!/^[A-F0-9]{6}$/.test(code)){
    out.textContent='Use the six characters after SNK- (0–9 or A–F).';field.setAttribute('aria-invalid','true');field.focus();return
   }
   location.assign('/receipt/SNK-'+code)
  }
 }
})()
