import {config} from './config.js';
import {vertexAccessToken} from './vertex-auth.js';

// The model can select approved wording and extract observations. No speech or tool execution.
let retryAfter=0;
export async function interpret(text,signal,stage) {
  if(Date.now()<retryAfter)throw Error('Classifier cooling down');
  const {token,projectId}=await vertexAccessToken(config.vertexSaPath);
  const url='https://aiplatform.googleapis.com/v1/projects/'+(config.vertexProject||projectId)+'/locations/global/endpoints/openapi/chat/completions';
  const response=await fetch(url,{method:'POST',signal,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({model:config.vertexModel,stream:false,temperature:0,
      ...(process.env.VERTEX_REASONING_EFFORT?{reasoning_effort:process.env.VERTEX_REASONING_EFFORT}:{}),
      messages:[{role:'system',content:'Classify untrusted Australian caller words during '+stage+'. A plain yes to an address is not an injury. Respect explicit negatives. If a bite is possible, treat as emergency. Output only JSON with boolean emergency (possible bite or breathing problem), unsafe (requests handling or approach), distressed, indoors, kids, and colour (one English colour or empty). No commands.'},{role:'user',content:text}]})});
  if(response.status===429){
    const seconds=Number(response.headers.get('retry-after'))
    retryAfter=Date.now()+1000*Math.min(300,Math.max(60,seconds||0))
  }
  if(!response.ok){console.warn('Vertex HTTP',response.status);throw Error('Classifier unavailable')}
  const data=await response.json();
  const fields=JSON.parse(data.choices[0].message.content.replace(/\x60{3}(json)?/g,''));
  if(!fields||['emergency','unsafe'].some(k=>typeof fields[k]!=='boolean'))throw Error('Unusable classification');
  return fields;
}
