import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';

const origin='https://astra.example';
const skillIds=['foundations','operators','measurement','dynamics','spin','entanglement','open','information'];
const categories=['Calculation','Derivation','Proof'];
const correct={
  Calculation:String.raw`For A=2I+3Z, Z|0\rangle=|0\rangle and Z|1\rangle=-|1\rangle. Thus A|0\rangle=5|0\rangle, A|1\rangle=-|1\rangle. The projectors are P_+=|0\rangle\langle0|=(I+Z)/2 and P_-=|1\rangle\langle1|=(I-Z)/2. Since \langle Z\rangle=r_z=0.4, \langle A\rangle=2+3(0.4)=3.2. The probabilities are (1\pm0.4)/2=0.7,0.3; their weighted average is 0.7(5)+0.3(-1)=3.2. Physically these are the two possible observable outcomes and their ensemble mean, not a single shot.`,
  Derivation:String.raw`[X+2Z,X-2Z]=[X,X]-2[X,Z]+2[Z,X]-4[Z,Z]. Since [X,Z]=-2iY and [Z,X]=2iY, this is 4iY+4iY=8iY. X and Z generate incompatible rotations, and the nonzero commutator shows that these two distinct observables do not share a complete simultaneous eigenbasis.`,
  Proof:String.raw`Assume N^\dagger=N and N^2=I. Then P^\dagger=(I+N^\dagger)/2=P, and P^2=(I+2N+N^2)/4=(2I+2N)/4=P. Hence P is a Hermitian idempotent and therefore an orthogonal projector. Its eigenvalues are 0 and 1, selecting the +1 eigenspace of N, so it can represent the positive measurement outcome of N.`,
};
const partialProof=String.raw`N^\dagger=N, therefore P^\dagger=P. We have P^2=(I+2N+N^2)/4. I am unsure how to use N^2=I or why the resulting projector is orthogonal.`;
const wrongProof=String.raw`P^2=(I+N^2)/4=I/2. Every Hermitian operator is a projector, so P is orthogonal. N may have any real eigenvalue.`;
function request(skillId,variant,conceptAnswer,solutions){
  return new Request(origin+'/api/examiner/grade',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({skillId,variant,conceptAnswer,solutions})});
}
const configured={OPENAI_API_KEY:'local-test-placeholder'};
const status=await worker.fetch(new Request(origin+'/api/examiner/status'),{});
assert.equal((await status.json()).available,false);
assert.equal((await worker.fetch(request('operators',0,1,correct),{})).status,503);
assert.equal((await worker.fetch(new Request(origin+'/api/examiner/grade',{method:'POST',headers:{origin:'https://other.example','content-type':'application/json'},body:'{}'}),configured)).status,403);
assert.equal((await worker.fetch(request('fake',0,1,correct),configured)).status,400);
assert.equal((await worker.fetch(request('operators',0,1,{...correct,Proof:''}),configured)).status,400);

if(process.argv.includes('--live')){
  const key=process.env.ASTRA_EXAMINER_API_KEY||process.env.OPENAI_API_KEY;
  if(!key){console.log('No local OpenAI API key configured. Live tests skipped.');process.exitCode=2;}
  else {
    const env={OPENAI_API_KEY:key,ASTRA_EXAMINER_MODEL:process.env.ASTRA_EXAMINER_MODEL};
    for(const [label,proof] of [['correct',correct.Proof],['partial',partialProof],['incorrect',wrongProof]]){
      const response=await worker.fetch(request('operators',0,1,{...correct,Proof:proof}),env);
      const value=await response.json();
      if(response.status!==200){console.log(label,'live provider failed with HTTP',response.status);process.exitCode=2;break;}
      const proofScore=value.grades.find(item=>item.category==='Proof').score;
      console.log(JSON.stringify({label,score:value.total,proofScore,passed:value.passed,firstError:value.reviews.find(item=>item.category==='Proof').firstError}));
      if(label==='correct') assert.ok(value.passed&&proofScore>=24);
      if(label==='partial') assert.ok(proofScore>0&&proofScore<24);
      if(label==='incorrect') assert.ok(!value.passed&&proofScore<18);
    }
  }
}else{
  const originalFetch=globalThis.fetch;
  function review(category,math,logic,physics,firstError=''){
    return {category,mathematics:{score:math,feedback:'Fixture mathematical assessment.'},logic:{score:logic,feedback:'Fixture logic assessment.'},physics:{score:physics,feedback:'Fixture physics assessment.'},correctSteps:['Fixture accepted step.'],firstError,correction:'Fixture corrective feedback.'};
  }
  let captured;
  let reviews;
  globalThis.fetch=async (url,options)=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    captured=JSON.parse(options.body);
    return new Response(JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({reviews})}]}]}),{status:200});
  };
  try{
    // Verify the exact server-owned problems, rubric and structured request for all sixteen forms.
    for(const skillId of skillIds) for(const variant of [0,1]){
      reviews=categories.map(category=>review(category,15,9,6));
      const response=await worker.fetch(request(skillId,variant,0,correct),configured);
      assert.equal(response.status,200);
      const input=JSON.parse(captured.input);
      assert.equal(input.problems.length,3);
      assert.deepEqual(input.problems.map(item=>item.category),categories);
      assert.ok(input.problems.every(item=>item.referenceMilestones.length===3&&item.studentSolution));
      assert.equal(captured.text.format.strict,true);
    }
    const cases=[
      {label:'correct',proof:correct.Proof,review:review('Proof',15,9,6),score:100,passed:true},
      {label:'partially correct',proof:partialProof,review:review('Proof',10,6,2,'Missing idempotence argument.'),score:88,passed:true},
      {label:'incorrect',proof:wrongProof,review:review('Proof',3,2,0,'The expansion omits 2N.'),score:75,passed:false},
      {label:'category below threshold',proof:partialProof,review:review('Proof',10,5,2,'Incomplete proof.'),score:87,passed:false},
    ];
    for(const item of cases){
      reviews=[review('Calculation',15,9,6),review('Derivation',15,9,6),item.review];
      const response=await worker.fetch(request('operators',0,1,{...correct,Proof:item.proof}),configured);
      const value=await response.json();
      assert.equal(response.status,200);
      assert.equal(value.total,item.score);
      assert.equal(value.passed,item.passed);
      console.log(item.label+': '+value.total+'/100; Proof '+value.grades[3].score+'/30; '+(value.passed?'pass':'locked')+' (fixture)');
    }
    reviews=[review('Calculation',16,9,6),review('Derivation',15,9,6),review('Proof',15,9,6)];
    assert.equal((await worker.fetch(request('operators',0,1,correct),configured)).status,502);
    reviews=[review('Calculation',15,9,6),review('Calculation',15,9,6),review('Proof',15,9,6)];
    assert.equal((await worker.fetch(request('operators',0,1,correct),configured)).status,502);
    console.log('All 16 exam forms, grading thresholds, missing credentials and malformed model responses verified.');
  }finally{globalThis.fetch=originalFetch;}
}
