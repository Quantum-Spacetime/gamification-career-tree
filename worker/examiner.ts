import { examinerInput, examinerInstructions, examinerSchema, finalizeExaminer, parseSubmission } from '../src/examiner';
import type { ExaminerSubmission } from '../src/examiner';

export interface ExaminerEnv { OPENAI_API_KEY?:string; ASTRA_EXAMINER_MODEL?:string }
export const modelFor=(env:ExaminerEnv)=>env.ASTRA_EXAMINER_MODEL?.trim()||'gpt-6.2-sol';

export async function callExaminer(submission:ExaminerSubmission,env:ExaminerEnv,request:typeof fetch=fetch){
  const model=modelFor(env);
  const response=await request('https://api.openai.com/v1/responses',{
    method:'POST',
    headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},
    signal:AbortSignal.timeout(90000),
    body:JSON.stringify({
      model,store:false,
      instructions:examinerInstructions,
      input:JSON.stringify(examinerInput(submission)),
      text:{format:{type:'json_schema',name:'astra_examiner',strict:true,schema:examinerSchema}},
      max_output_tokens:7000,
    }),
  });
  if(!response.ok) throw new Error('The model service returned HTTP '+response.status+'.');
  const body=await response.json() as {status?:string;output?:Array<{type:string;content?:Array<{type:string;text?:string}>}>};
  if(body.status!=='completed') throw new Error('The model did not complete the examination.');
  const output=body.output?.filter(item=>item.type==='message').flatMap(item=>item.content??[]);
  const text=output?.filter(item=>item.type==='output_text').map(item=>item.text??'').join('');
  if(!text||output?.some(item=>item.type==='refusal')) throw new Error('The model did not return a usable assessment.');
  return finalizeExaminer(submission,JSON.parse(text),model);
}

const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{
  status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store'},
});
export async function examinerRoute(request:Request,env:ExaminerEnv,provider:typeof fetch=fetch){
  const url=new URL(request.url);
  if(url.pathname==='/api/examiner/status'&&request.method==='GET'){
    return json({available:Boolean(env.OPENAI_API_KEY),model:modelFor(env)});
  }
  if(url.pathname!=='/api/examiner/grade') return json({error:'Not found.'},404);
  if(request.method!=='POST') return json({error:'Method not allowed.'},405);
  const origin=request.headers.get('origin');
  if(origin!==url.origin) return json({error:'Submit from ASTRA.'},403);
  if(!request.headers.get('content-type')?.startsWith('application/json')) return json({error:'JSON submission required.'},415);
  if(!env.OPENAI_API_KEY) return json({error:'AI Examiner needs a configured OpenAI API key. Your answers have been kept. Try again after configuration.'},503);
  let submission:ExaminerSubmission;
  try {
    const raw=await request.text();
    if(raw.length>40000) return json({error:'Examination exceeds the submission limit.'},413);
    submission=parseSubmission(JSON.parse(raw));
  } catch(error){
    return json({error:error instanceof Error?error.message:'Invalid submission.'},400);
  }
  try{
    return json(await callExaminer(submission,env,provider));
  }catch(error){
    // Avoid exposing provider response details or student work to the browser or logs.
    console.warn('AI Examiner request failed:',error instanceof Error?error.name:'Unknown error');
    return json({error:'AI Examiner could not complete grading. Your answers are kept. Please retry.'},502);
  }
}
