import { useEffect, useRef, useState } from 'react';
import { challenges, examQuestions, isExam, levels } from './verification';
import { getLesson } from './curriculum';
import { gradeGraduate, graduatePass, matches, graduateProblems, graduateBank } from './assessment';
import { dimensions } from './examiner';
import type { Category, ExaminerResult } from './examiner';
import { MathText } from './MathText';
import type { Evidence, ExamLevel, Level } from './verification';
import type { Skill } from './skills';

type Tab='learn'|'practice'|'bank'|'exam';
const pages = import.meta.env.MODE === 'pages';
const tabs:readonly Tab[]=['learn','practice','bank','exam'];
const rubric=['Correct mathematical setup','Valid derivation and calculations','Logical conclusion and assumptions','Physical interpretation and limitations'];
export function VerificationDialog({skill,mode,willUnlock,blocked,onClose,onPass,onEvidence,onReview}:{
  skill:Skill; mode:Level|'external'; willUnlock:boolean; blocked:boolean; onClose:()=>void;
  onPass:(level:ExamLevel,score:number,method?:'ai'|'guided')=>void; onEvidence:(evidence:Evidence)=>void; onReview:(level:Level,score:number)=>void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [tab,setTab]=useState<Tab>('learn');
  const [answers,setAnswers]=useState<Record<number,number>>({});
  const [work,setWork]=useState<Partial<Record<Category,string>>>({});
  const [aiResult,setAiResult]=useState<ExaminerResult|null>(null);
  const [aiBusy,setAiBusy]=useState(false);
  const [aiError,setAiError]=useState('');
  const [guided,setGuided]=useState(pages);
  const [guidedAnswers,setGuidedAnswers]=useState<Record<string,string>>({});
  const [guidedGraded,setGuidedGraded]=useState(false);
  const [aiStatus,setAiStatus]=useState<'checking'|'available'|'unavailable'>('checking');
  const requestRef=useRef<AbortController|null>(null);
  const [graded,setGraded]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [assessment,setAssessment]=useState('');
  const [result,setResult]=useState('');
  const [practice,setPractice]=useState('');
  const [review,setReview]=useState<number[]>([0,0,0,0]);
  const [reviewed,setReviewed]=useState(false);
  const exam=mode!=='external' && isExam(mode) ? mode : null;
  const questions=exam?examQuestions(skill,exam):[];
  const concept=exam==='graduate'?questions[attempt%questions.length]:null;
  const problems=exam==='graduate'?graduateProblems(skill,attempt):[];
  const guidedGrades=exam==='graduate'?gradeGraduate(skill,answers[0]===concept?.answer,guidedAnswers,attempt):[];
  const guidedScore=guidedGrades.reduce((sum,grade)=>sum+grade.score,0);
  const guidedPassed=graduatePass(guidedGrades);
  const guidedComplete=answers[0]!==undefined&&problems.every((p,i)=>p.checkpoints.every((_,j)=>guidedAnswers[i+'-'+j]?.trim()));
  const score=exam==='graduate'?aiResult?.total??0:questions.length?Math.round(100*questions.filter((q,i)=>answers[i]===q.answer).length/questions.length):0;
  const passed=exam==='graduate'?aiResult?.passed===true:score>=(exam==='undergraduate'?70:100);
  const complete=exam==='graduate'?answers[0]!==undefined && problems.every(p=>work[p.category]?.trim()):Object.keys(answers).length===questions.length;
  const title=mode==='external'?'External assessment':levels.find(level=>level.id===mode)!.name;
  const lesson=mode==='external'?null:getLesson(skill,mode);
  const advanced=mode==='phd'||mode==='professor'||mode==='feynman';
  const challenge=advanced?challenges[skill.id][mode==='phd'?0:mode==='professor'?1:2]:null;
  useEffect(()=>{
    const element=dialog.current;
    element?.showModal();
    return ()=>{requestRef.current?.abort();element?.close();};
  },[]);
  useEffect(()=>{
    if(pages || exam!=='graduate') return;
    const controller=new AbortController();
    fetch('/api/examiner/status',{signal:controller.signal,cache:'no-store'})
      .then(async response=>{
        if(!response.ok) throw new Error();
        const value=await response.json();
        setAiStatus(value.available===true?'available':'unavailable');
      })
      .catch(()=>{if(!controller.signal.aborted) setAiStatus('unavailable');});
    return ()=>controller.abort();
  },[exam]);

  const reset=()=>{
    setAnswers({});setWork({});setGraded(false);setGuidedAnswers({});setGuidedGraded(false);setAiResult(null);setAiError('');setAttempt(attempt+1);
  };
  async function submitExaminer(){
    if(pages || aiBusy || !complete || blocked || aiResult) return;
    setAiBusy(true);setAiError('');
    const controller=new AbortController();
    requestRef.current=controller;
    try{
      const response=await fetch('/api/examiner/grade',{
        method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
        body:JSON.stringify({skillId:skill.id,variant:attempt%2,conceptAnswer:answers[0],solutions:work}),
      });
      const value=await response.json();
      if(!response.ok) throw new Error(typeof value.error==='string'?value.error:'Grading failed.');
      if(typeof value.total!=='number'||typeof value.passed!=='boolean'||!Array.isArray(value.reviews)||value.reviews.length!==3||!Array.isArray(value.grades)) throw new Error('Invalid examination response.');
      setAiResult(value as ExaminerResult);setGraded(true);setAiStatus('available');
    }catch(error){
      if(!controller.signal.aborted) setAiError(error instanceof Error?error.message:'Grading failed. Try again.');
    }finally{
      if(!controller.signal.aborted) setAiBusy(false);
    }
  }
  function choice(question:typeof questions[number],index:number){
    return <fieldset key={question.prompt} disabled={graded||aiBusy||guidedGraded}>
      <legend>{question.prompt}</legend>
      {question.options.map((option,optionIndex)=><label className="quiz-option" key={option}>
        <input type="radio" name={'question-'+index} checked={answers[index]===optionIndex}
          onChange={()=>setAnswers({...answers,[index]:optionIndex})}/><span>{option}</span>
      </label>)}
      {(graded||guidedGraded) && <p className="quiz-feedback">{answers[index]===question.answer?'Correct. ':'Incorrect. '}{question.explanation}</p>}
    </fieldset>;
  }
  return <dialog ref={dialog} className="verification course-dialog" aria-labelledby="verification-title"
    onCancel={event=>{event.preventDefault();onClose();}}>
    <div className="verification-header">
      <div><div className="eyebrow">{skill.name}</div><h2 id="verification-title">{title}</h2></div>
      <button type="button" className="icon-btn" aria-label="Close assessment" onClick={onClose}>×</button>
    </div>
    {mode==='external'?<form onSubmit={event=>{
      event.preventDefault();
      if(assessment.trim() && result.trim()) onEvidence({kind:'external',assessment:assessment.trim(),result:result.trim()});
    }}>
      <p className="verification-intro">Record a relevant external result. ASTRA labels it as self-reported. Formal unlock requires the Graduate Student exam.</p>
      <label className="evidence-field">Assessment name<input required maxLength={100} value={assessment} onChange={event=>setAssessment(event.target.value)} placeholder="Quantum Mechanics I final"/></label>
      <label className="evidence-field">Result<input required maxLength={60} value={result} onChange={event=>setResult(event.target.value)} placeholder="82/100"/></label>
      <button className="unlock available" disabled={!assessment.trim() || !result.trim()}>Save external evidence</button>
    </form>:<>
      <nav className="course-tabs" aria-label="Learning sections">{tabs.map(item=><button type="button" key={item} aria-pressed={tab===item}
        onClick={()=>setTab(item)}>{item==='learn'?'Learn':item==='practice'?'Practice':item==='bank'?'Question bank':advanced?'Challenge':exam==='undergraduate'?'Speed run':'Examination'}</button>)}</nav>
      {tab==='learn'&&lesson&&<section className="course-content">
        <h3>{lesson.title}</h3><p>{lesson.theory}</p><MathText value={lesson.formula}/>
        <h4>Worked example</h4><p>{lesson.example}</p>
        <button className="unlock available" onClick={()=>setTab('practice')}>Continue to practice</button>
      </section>}
      {tab==='practice'&&lesson&&<section className="course-content">
        <h3>Guided practice</h3><p>{lesson.exercise}</p>
        <label className="evidence-field">Your working (LaTeX or text)<textarea value={practice} onChange={event=>setPractice(event.target.value)} rows={4}/></label>
        {practice.includes('\\')&&<MathText value={practice}/>}
        <details className="speed-overview"><summary>Worked solution</summary><p>{lesson.solution}</p></details>
        {exam&&questions.map((q,i)=><details className="speed-overview" key={q.prompt}><summary>Practice {i+1} · {q.prompt}</summary><p>{q.options.map((option,j)=>String.fromCharCode(65+j)+'. '+option).join(' · ')}</p><p><strong>Solution</strong> {q.options[q.answer]}. {q.explanation}</p></details>)}
        {challenge&&<details className="speed-overview"><summary>Research extension</summary><p>{challenge}</p><p>Identify assumptions, formulate the mathematical problem, justify the steps, and examine a limiting case.</p></details>}
        <button className="unlock available" onClick={()=>setTab('bank')}>Explore the question bank</button>
      </section>}
      {tab==='bank'&&lesson&&<section className="course-content">
        <h3>Question bank</h3><p>Study these problems, then solve the assessment independently.</p>
        <details className="speed-overview"><summary>{lesson.exercise}</summary><p>{lesson.solution}</p></details>
        {questions.map(q=><details className="speed-overview" key={q.prompt}><summary>{q.prompt}</summary><p>{q.options.join(' · ')}</p><p>{q.options[q.answer]} · {q.explanation}</p></details>)}
        {exam==='graduate'&&graduateBank(skill).map(problem=><details className="speed-overview" key={problem.prompt}><summary>{problem.category} · {problem.prompt}</summary>
          {problem.checkpoints.map(step=><div key={step.prompt}><p><strong>{step.prompt}</strong></p><p>{step.accepted[0]} · {step.explanation}</p></div>)}
        </details>)}
        {challenge&&<details className="speed-overview"><summary>{challenge}</summary><p>Use the worked lesson and rubric to develop a defensible argument. Include at least one check or counterexample.</p></details>}
        <button className="unlock available" onClick={()=>setTab('exam')}>Start {advanced?'challenge':'assessment'}</button>
      </section>}
      {tab==='exam'&&exam&&<section className="course-content">
        <p className="verification-intro">{exam==='graduate'?'Formal unlock: 80/100 overall and at least 60% in each category.':exam==='undergraduate'?'Research speed run: at least 70% to pass. Four questions, 25 points each.':'Rookie examination: both questions correct.'}</p>
        {blocked&&exam==='graduate'&&<p className="course-alert">Complete the formal prerequisites before you can submit this examination. The learning material and problem bank are open.</p>}
        {exam==='graduate'&&concept?<>{!pages&&<div className="examiner-banner">
          <strong>AI Examiner</strong><span>{aiStatus==='checking'?'Checking connection…':aiStatus==='available'?'Ready to grade':'Model connection required'}</span>
          <p>Mathematical accuracy 50% · Logical completeness 30% · Physical interpretation 20%</p>
          <p>Write each full solution with assumptions, equations, intermediate steps, conclusion and physical interpretation. LaTeX and plain text are accepted. The submitted work is sent to the configured OpenAI model for grading.</p>
          {aiStatus==='unavailable'&&<><p className="course-alert">AI grading needs the configured model API key. The previous guided assessment is available during setup.</p><button className="unlock unlocked" disabled={aiBusy||graded} onClick={()=>{setGuided(!guided);setGuidedGraded(false);}}>{guided?'Return to AI Examiner':'Use guided assessment'}</button></>}
        </div>}<h3>Concept · 10 points</h3>{choice(concept,0)}
          {guided ? <><p className="verification-intro">Guided assessment · 10 points per written checkpoint. Answers are checked in your browser. This grade is recorded as guided.</p>
            {problems.map((problem,index)=><section className="written-problem" key={problem.category}>
              <h3>{problem.category} · 30 points</h3><p>{problem.prompt}</p>
              {problem.checkpoints.map((step,j)=>{
                const key=index+'-'+j; const answer=guidedAnswers[key]??''; const correct=matches(answer,step.accepted);
                return <div key={key} className="checkpoint"><label className="evidence-field">{step.prompt}<input aria-label={problem.category+' step '+(j+1)} value={answer} disabled={guidedGraded} onChange={event=>setGuidedAnswers({...guidedAnswers,[key]:event.target.value})}/></label>
                {answer&&<MathText value={answer}/>}
                {guidedGraded&&<p className={correct?'mark-correct':'mark-incorrect'}>{correct?'10/10':'0/10'} · {step.explanation}</p>}</div>;
              })}
            </section>)}
            {guidedGraded&&<div className="grade-result" role="status"><h3>{guidedScore}/100 · {guidedPassed?'Passed':'Try again'} (guided)</h3>{guidedGrades.map(grade=><p key={grade.category}>{grade.category}<strong>{grade.score}/{grade.max}</strong></p>)}</div>}
            {guidedGraded&&!guidedPassed?<button className="unlock available" onClick={reset}>Retry guided exam</button>:
              <button className="unlock available" disabled={!guidedComplete||blocked} onClick={()=>guidedGraded?onPass(exam,guidedScore,'guided'):setGuidedGraded(true)}>{guidedGraded?(willUnlock?'Unlock skill':'Save pass'):'Grade guided assessment'}</button>}
          </>:<>
          {problems.map(problem=>{
            const review=aiResult?.reviews.find(item=>item.category===problem.category);
            return <section className="written-problem" key={problem.category}>
              <h3>{problem.category} · 30 points</h3><p>{problem.prompt}</p>
              <label className="evidence-field">Full {problem.category.toLowerCase()} solution (LaTeX or text)<textarea aria-label={problem.category+' full solution'} rows={8} disabled={graded||aiBusy} maxLength={9000}
                value={work[problem.category]??''} onChange={event=>setWork({...work,[problem.category]:event.target.value})}
                placeholder="State assumptions, show your mathematical steps, and explain the result."/></label>
              <div className="answer-count">{(work[problem.category]??'').length}/9000</div>
              {work[problem.category]?.includes('\\')&&<details className="speed-overview"><summary>LaTeX preview</summary><MathText value={work[problem.category]!}/></details>}
              {review&&<div className="examiner-review">
                {dimensions.map(dimension=><div key={dimension.id}><h4>{dimension.label} <span>{review[dimension.id].score}/{dimension.max}</span></h4><p>{review[dimension.id].feedback}</p></div>)}
                {review.correctSteps.length>0&&<div><h4>Correct steps</h4><ul>{review.correctSteps.map((step,index)=><li key={index}>{step}</li>)}</ul></div>}
                {review.firstError&&<div className="examiner-error"><h4>First consequential error or gap</h4><p>{review.firstError}</p></div>}
                <div><h4>Feedback and correction</h4><p>{review.correction}</p></div>
              </div>}
            </section>;
          })}
          {aiError&&<p className="course-alert" role="alert">{aiError}</p>}
          {aiResult&&<div className="grade-result" role="status"><h3>{aiResult.total}/100 · {aiResult.passed?'Passed':'Try again'}</h3>
            {aiResult.grades.map(g=><p key={g.category}>{g.category} <strong>{g.score}/{g.max}</strong></p>)}
            <p className="examiner-model">Graded by {aiResult.model}</p>
          </div>}
          {aiResult&&!passed?<button className="unlock available" onClick={reset}>Retry exam</button>:
            <button className="unlock available" disabled={!complete || blocked || aiBusy} onClick={()=>aiResult?onPass(exam,score,'ai'):void submitExaminer()}>
              {aiBusy?'Examiner is grading…':aiResult?(willUnlock?'Unlock skill':'Save pass'):'Submit to AI Examiner'}
            </button>}
          </>}
        </>:<>
          {questions.map(choice)}
          {graded&&<div className="grade-result" role="status"><h3>{score}/100 · {passed?'Passed':'Try again'}</h3></div>}
          {graded&&!passed?<button className="unlock available" onClick={reset}>Retry exam</button>:
            <button className="unlock available" disabled={!complete || blocked} onClick={()=>graded?onPass(exam,score):setGraded(true)}>{graded?'Save pass':'Grade examination'}</button>}
        </>}
      </section>}
      {tab==='exam'&&advanced&&<section className="course-content">
        <h3>Research challenge</h3><p>{challenge}</p>
        <label className="evidence-field">Write your argument in LaTeX or text<textarea rows={7} value={practice} onChange={event=>{setPractice(event.target.value);setReviewed(false);}}/></label>
        {practice.includes('\\')&&<MathText value={practice}/>}
        <h4>Self-review rubric</h4><p>Score each criterion from zero (missing) to two (complete). This is an independent review of open-ended work.</p>
        {rubric.map((criterion,index)=><label key={criterion} className="rubric-row">{criterion}<select value={review[index]} onChange={event=>{setReview(review.map((value,i)=>i===index?Number(event.target.value):value));setReviewed(false);}}><option value={0}>0</option><option value={1}>1</option><option value={2}>2</option></select></label>)}
        <button className="unlock available" disabled={!practice.trim()} onClick={()=>setReviewed(true)}>Review score</button>
        {reviewed&&<><div className="grade-result" role="status">{review.reduce((sum,n)=>sum+n,0)}/8 · Self-assessed research challenge</div><button className="unlock available" onClick={()=>onReview(mode as Level,Math.round(review.reduce((sum,n)=>sum+n,0)/8*100))}>Save self-review</button></>}
      </section>}
    </>}
  </dialog>;
}
