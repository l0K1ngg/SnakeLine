import {streamTurn} from './llm.js'
import {openDb} from './db.js'
import {SnakeEngine} from './engine.js'
import {TOOL_DEFS,runTool} from './tools.js'

// Isolated contract check. Never touches live dispatch records or phone numbers.
export async function checkVertex(){
 const db=openDb(':memory:'),engine=new SnakeEngine(db)
 const history=[{role:'user',content:'Simulation. Everyone is safely outside. No injuries. Brown snake inside kitchen in Carlton. I confirm the fictional address 12 Wattlebird Lane, Carlton. Use assess_risk, find_catcher, create_dispatch in order. After the last tool reply only OK.'}]
 const signal=AbortSignal.timeout(35000)
 try{
  for(const tool of TOOL_DEFS){
   const assistant=await streamTurn(history,tool,signal)
   const c=assistant.tool_calls?.[0],name=tool.function.name
   if(assistant.tool_calls?.length!==1||c.function.name!==name)throw Error('Unexpected tool')
   history.push(assistant)
   const result=await runTool(engine,'fixture','',name,JSON.parse(c.function.arguments))
   if(result.error||result.status==='emergency'||(name==='create_dispatch'&&!result.dispatch_id))throw Error('Fixture failed')
   history.push({role:'tool',tool_call_id:c.id,content:JSON.stringify(result)})
   console.info('Vertex probe',name,'200','signature present',!!c.extra_content?.google?.thought_signature)
  }
  const final=await streamTurn(history,null,signal)
  if(!final.content)throw Error('No final response')
  console.info('Vertex probe complete 200')
 }finally{db.close()}
}
