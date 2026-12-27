import {readFileSync} from 'node:fs';

const types = {
  woff2:'font/woff2', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml', webp: 'image/webp', mp3: 'audio/mpeg'
};
const allowed = new Set([
  'sans-400.woff2','sans-600.woff2','sans-700.woff2','serif.woff2','mono.woff2',
  'site.css','mark.svg','common.js','home.js','examples.js','phone.js','mic.js','desk.js','receipt.js',
  'phone.webp','sections.css','desk.css','replay.js','call.css','receipt.css',
  'example0.mp3','example1.mp3','example2.mp3','example3.mp3'
]);
const cache = new Map();
export function serveMedia(req, res) {
  const key = req.url.slice('/studio/'.length).split('?')[0];
  if (!allowed.has(key) || !['GET','HEAD'].includes(req.method)) {
    res.writeHead(404); res.end(); return;
  }
  if (!cache.has(key)) {
    try { cache.set(key, readFileSync(new URL('./studio/' + key, import.meta.url))); }
    catch { res.writeHead(404); res.end(); return; }
  }
  const bytes = cache.get(key);
  const size = bytes.length;
  const headers = {
    'Content-Type': types[key.split('.').pop()],
    'Cache-Control': 'public, max-age=600, must-revalidate',
    'Accept-Ranges':'bytes', 'X-Content-Type-Options':'nosniff'
  };
  let start=0, end=size-1, status=200;
  const range = req.headers.range;
  if (range && req.method==='GET') {
    const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (parts && (parts[1] || parts[2])) {
      start = parts[1] ? Number(parts[1]) : Math.max(0,size-Number(parts[2]));
      if (parts[1] && parts[2]) end=Math.min(end,Number(parts[2]));
      if (start>end || start>=size) {
        res.writeHead(416,{'Content-Range':'bytes */'+size}); res.end(); return;
      }
      status=206;
      headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    }
  }
  res.writeHead(status,{...headers,'Content-Length':end-start+1});
  res.end(req.method==='HEAD'?undefined:bytes.subarray(start,end+1));
}

