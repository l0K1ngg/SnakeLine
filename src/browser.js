import {options} from './languages.js'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {isIP} from 'node:net'
const require=createRequire(new URL('../browser/package.json',import.meta.url))
const page=readFileSync(new URL('./call.html',import.meta.url),'utf8').replace('<!--languages-->',options)
let sdk,AccessToken
try {
  sdk=readFileSync(new URL('../browser/node_modules/@twilio/voice-sdk/dist/twilio.min.js',import.meta.url))
  AccessToken=require('twilio').jwt.AccessToken
} catch { if(process.env.RENDER) throw Error('Install browser dependencies before deployment') }

export function quota(){
  let hits=[]
  return (ip,now=Date.now())=>{
    hits=hits.filter(h=>now-h.time<86400000)
    const recent=hits.filter(h=>h.ip===ip&&now-h.time<600000)
    if(hits.length>=30||recent.length>=6||recent.some(h=>now-h.time<10000))return false
    hits.push({ip,time:now})
    return true
  }
}
const allow=quota()
export function issue(env,Token=AccessToken){
  const {TWILIO_ACCOUNT_SID:a,TWILIO_API_KEY_SID:k,TWILIO_API_KEY_SECRET:s,TWILIO_TWIML_APP_SID:p}=env
  if(!Token||!/^AC[\da-f]{32}$/i.test(a)||!/^SK[\da-f]{32}$/i.test(k)||!s||!/^AP[\da-f]{32}$/i.test(p))throw Error('Incomplete configuration')
  const jwt=new Token(a,k,s,{identity:'web_'+randomUUID().replaceAll('-',''),ttl:180})
  jwt.addGrant(new Token.VoiceGrant({outgoingApplicationSid:p,incomingAllow:false}))
  return jwt.toJwt()
}
export function browser(req,res,end,host){
  res.setHeader('X-Frame-Options','DENY')
  if(req.method!=='GET')return end(405,'')
  if(req.url==='/call')return end(200,host?page:page.replace('<body class="calling">','<body class="calling" data-local>'),'text/html')
  if(req.url==='/voice-sdk.js')return sdk?end(200,sdk,'application/javascript'):end(503,'')
  if(!host||req.headers['x-snakeline']!=='web'||(req.headers.origin&&req.headers.origin!=='https://'+host)||!['same-origin',undefined].includes(req.headers['sec-fetch-site']))return end(403,'')
  const forwarded=req.headers['x-forwarded-for']?.split(',').at(-1).trim()
  const ip=process.env.RENDER&&isIP(forwarded||'')?forwarded:req.socket.remoteAddress
  if(!allow(ip))return end(429,'')
  try{return end(200,JSON.stringify({token:issue(process.env)}),'application/json')}catch{return end(503,'')}
}
