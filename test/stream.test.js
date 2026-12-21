import test from 'node:test'
import assert from 'node:assert/strict'
import {readAssistant} from '../src/llm.js'
test('tool deltas retain opaque signature through split UTF-8 and metadata frames',async()=>{
 const delta=t=>'data: '+JSON.stringify({choices:[{delta:{tool_calls:[t]}}]})+'\r\n\r\n'
 const raw=Buffer.from(delta({index:0,id:'one',function:{name:'find_',arguments:'{"sub'}})+
 delta({index:0,extra_content:{google:{thought_signature:'opaque+/='}}})+
 delta({index:0,extra_content:{google:{other:true}},function:{name:'catcher',arguments:'urb":"Mé"}'}})+'data: [DONE]')
 const m=await readAssistant(Array.from(raw,x=>Buffer.from([x])))
 const t=JSON.parse(JSON.stringify(m)).tool_calls[0]
 assert.equal(t.extra_content.google.thought_signature,'opaque+/=')
 assert.equal(t.function.name,'find_catcher')
 assert.equal(JSON.parse(t.function.arguments).suburb,'Mé')
 assert.equal(t.index,undefined)
})
test('incomplete SSE never executes a partial function',async()=>{
 await assert.rejects(readAssistant([Buffer.from('data: {"choices":[]}\n')]),/Incomplete/)
})
