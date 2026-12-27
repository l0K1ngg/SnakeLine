const escapeHTML = value => String(value).replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[c]);

export function receiptPage(record){
  const cancelled=record?.state==='cancelled';
  const accepted=record?.state==='accepted';
  const state=cancelled?'cancelled':accepted?'accepted':'dispatched';
  const heading=cancelled?'Cancelled':accepted?'Responder accepted':'Awaiting responder';
  const status=cancelled?'The situation changed. The previous match is no longer active.'
    :accepted?'The responder accepted this demo referral. The travel estimate may change.'
    :'A match was found. The responder hasn’t accepted yet.';
  const eta=Number(record?.eta_min)||0;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>SnakeLine — Dispatch receipt</title>
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#f4f2e4">
<link rel="icon" href="/studio/mark.svg">
<link rel="stylesheet" href="/studio/site.css">
<script src="/studio/common.js" defer></script>
<link rel="stylesheet" href="/studio/receipt.css">
<script defer src="/studio/receipt.js"></script></head>
<body>
<header class="mast wrap">
<a href="/" class="brand" aria-label="SnakeLine home"><img alt="" src="/studio/mark.svg" width="44" height="44">SnakeLine</a>
<nav aria-label="Main"><a href="/#examples">Listen to a call</a><a href="/#receipt" data-find>Find a receipt</a><a class="desklink" href="/desk">Dispatch desk <span aria-hidden="true">↗</span></a></nav>
<button class="navtoggle" aria-label="Menu" aria-expanded="false"><span></span><span></span></button>
</header>
<main class="wrap receiptPage">
${record?`<article class="ticket" data-state="${state}" data-eta="${eta}">
<div class="ticketHeader"><span class="kicker"><span class="bars"></span> Call reference</span><span>Demo</span></div>
<div class="serial"><h1>${escapeHTML(record.id)}</h1><button class="circle" id="copy" aria-label="Copy reference"><i data-icon="copy"></i></button></div>
<div id="copyStatus" role="status"></div>
<div class="tear"></div>
<section id="outcome" aria-live="polite">
<h2><span class="lamp"></span><span id="statusTitle">${heading}</span></h2>
<p id="detail">${status}</p>
<dl ${cancelled?'hidden':''}><div><dt>Matched responder</dt><dd>${cancelled?'':escapeHTML(record.catcher_name)}</dd></div>
<div><dt>Travel estimate</dt><dd id="eta">${cancelled?'':eta+' min'}</dd></div></dl>
</section>
<div class="notice">Reference only. This is not a confirmed field booking.</div>
<div class="sync"><span id="fresh">${cancelled?'Updates ended':'Checking for updates…'}</span><button id="refresh" ${cancelled?'hidden':''}>Refresh</button></div>
</article>
<div class="ticketActions"><a href="/">Return to SnakeLine</a><button id="print">Print or save PDF ↗</button></div>`:
`<article class="ticket unknown"><div class="kicker">Call reference</div>
<h1>Reference <em>not found.</em></h1>
<p>Check the code on your call screen. It may have expired.</p>
<form class="lookup"><label for="retry">Reference number</label><div><input id="retry" placeholder="SNK-______" maxlength="14" spellcheck="false" required><button class="btn">Find receipt →</button></div><output role="status"></output></form>
<a href="/">Return to SnakeLine</a></article>`}
</main>
<footer class="foot wrap"><a class="brand" href="/"><img alt="" src="/studio/mark.svg" width="34" height="34">SnakeLine</a><span>Australian voice assistant · Demonstration only</span><a href="/desk">Dispatch desk ↗</a></footer>
</body></html>`;
}
