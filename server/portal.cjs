// Server-only. This token authorizes one app, never the operator controls.
async function portalAI(payload) {
 const token=process.env.PORTAL_USAGE_TOKEN?.trim()
 if(!token) throw new Error('AI 사용 설정을 확인하세요.')
 const response=await fetch('https://learncompass2.vercel.app/api/portal-ai',{
  method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(53000),
  headers:{'content-type':'application/json','x-class-app':'planner','x-class-token':token},
  body:JSON.stringify(payload)
 })
 if(!response.ok)throw Object.assign(new Error(response.status===429?'사용량 한도에 도달했거나 AI 사용이 중단되었습니다.':'AI 요청을 처리하지 못했습니다.'),{status:response.status})
 const data=await response.json()
 if(payload.permit ? data.allowed!==true : !data.text)throw new Error('응답을 확인하지 못했습니다.')
 return data
}
async function portalFetch(_endpoint,init) {
 try{
  const d=JSON.parse(init.body),cfg=d.generationConfig||{}
  const fields=[d.systemInstruction,...(Array.isArray(d.contents)?d.contents:[d.contents])].filter(Boolean)
  const parts=fields.flatMap(v=>typeof v==='string'?[{text:v}]:v.parts||[v])
  const schema=cfg.responseSchema||cfg.responseJsonSchema
  const json=cfg.responseMimeType==='application/json'||!!schema
  const array=String(schema?.type).toLowerCase()==='array'
  const prompt=parts.map(v=>v.text).filter(Boolean).join('\n')+(schema?'\n반환 형식 JSON\n'+JSON.stringify(schema):'')
  const pdf=parts.find(v=>v.inlineData?.mimeType==='application/pdf')?.inlineData?.data
  const data=await portalAI({prompt,pdf,format:json?'json':'text',max:cfg.maxOutputTokens||5400})
  let text=data.text
  if(array){const obj=JSON.parse(text);text=JSON.stringify(Array.isArray(obj)?obj:obj.items??Object.values(obj).find(Array.isArray)??[])}
  return Response.json({candidates:[{content:{role:'model',parts:[{text}]},finishReason:'STOP'}],modelVersion:'gpt-4.1-mini'})
 }catch(e){
  const status=e.status===429?429:503
  return Response.json({error:{message:status===429?'오늘의 AI 사용량을 확인해 주세요.':'AI를 잠시 사용할 수 없습니다.'}},{status})
 }
}
module.exports={portalFetch}
