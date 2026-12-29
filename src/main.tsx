import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { canUnlock, readProgress, saveProgress, skills } from './skills';
import type { Skill } from './skills';
import { createSky } from './sky';
import { levelProgress } from './progress';
import { VerificationDialog } from './VerificationDialog';
import { levels, isExam } from './verification';
import type { Evidence, ExamLevel, Level } from './verification';
import './style.css';

const icons = {
  star:<><path d="M12 1.5 14.3 9.7 22.5 12l-8.2 2.3L12 22.5l-2.3-8.2L1.5 12l8.2-2.3L12 1.5Z"/><circle cx="12" cy="12" r="2"/></>,
  reset:<><circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/></>,
  plus:<path d="M12 5v14M5 12h14"/>,
  minus:<path d="M5 12h14"/>,
  check:<path d="m5 12 4 4L19 6"/>,
  lock:<><rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></>,
  focus:<><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/><circle cx="12" cy="12" r="2.5"/></>,
};
function Icon({name,size=18}:{name:keyof typeof icons;size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;
}

function Meter({marks}:{marks:readonly string[]}) {
  return <span className="level-meter" aria-hidden="true">
    {marks.map((mark,i)=><i key={levels[i].id} className={mark}/>)}
  </span>;
}

function App(){
  const [progress,setProgress]=useState(readProgress);
  const {unlocked,evidence,passes,scores,graduateMethods}=progress;
  const [assessment,setAssessment]=useState<Level|'external'|null>(null);
  const [selected,setSelected]=useState<Skill>(skills[0]);
  const [hover,setHover]=useState('');
  const [pinned,setPinned]=useState(()=>matchMedia('(min-width: 1000px)').matches);
  const panel=useRef<HTMLDivElement>(null);
  const stats=useMemo(()=>new Map(skills.map(skill=>[skill.id,levelProgress(skill,progress)])),[progress]);
  const preview=skills.find(s=>s.id===hover) ?? (pinned?selected:null);
  const summary=preview && stats.get(preview.id);
  const selectedStats=stats.get(selected.id)!;
  const [notice,setNotice]=useState('');
  const [sceneError,setSceneError]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const nebula=useRef<HTMLDivElement>(null);
  const map=useRef<HTMLDivElement>(null);
  const sky=useRef<ReturnType<typeof createSky>|null>(null);
  const labels=useRef(new Map<string,HTMLButtonElement>());
  const pointers=useRef(new Map<number,{x:number;y:number}>());
  const timer=useRef<number>(0);
  const state=(skill:Skill)=>unlocked.has(skill.id)?'unlocked':canUnlock(skill,unlocked)?'available':'locked';
  const status=state(selected);
  useEffect(()=>{
    try { sky.current=createSky(canvas.current!,nebula.current!,labels.current,matchMedia('(prefers-reduced-motion: reduce)'),panel.current!); }
    catch {setSceneError(true);}
    const surface=map.current!;
    const wheel=(event:WheelEvent)=>{
      event.preventDefault();
      sky.current?.zoom(Math.exp(-Math.max(-110,Math.min(110,event.deltaY*(event.deltaMode===1?16:1)))*.0028));
    };
    surface.addEventListener('wheel',wheel,{passive:false});
    const dismiss=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){setHover('');setPinned(false);}
    };
    window.addEventListener('keydown',dismiss);
    return ()=>{
      window.removeEventListener('keydown',dismiss);
      surface.removeEventListener('wheel',wheel);
      sky.current?.dispose();
      sky.current=null;
      window.clearTimeout(timer.current);
    };
  },[]);
  useEffect(()=>{sky.current?.sync(unlocked,selected.id,hover);},[unlocked,selected,hover]);

  function choose(skill:Skill){
    setSelected(skill);setNotice('');setPinned(true);setHover('');
    const field=map.current?.parentElement;
    if(field && field.clientWidth<600 && field.clientHeight<=window.innerHeight) {
      field.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
  }
  function commit(updated:typeof progress,message:string){
    setProgress(updated);
    saveProgress(updated);
    setAssessment(null);
    setPinned(true);
    setNotice(message);
    window.clearTimeout(timer.current);
    timer.current=window.setTimeout(()=>setNotice(''),2700);
  }
  function recordPass(level:ExamLevel,score:number,method?:'ai'|'guided'){
    if(level==='graduate' && status==='locked') return;
    const formalUnlock=level==='graduate' && status==='available';
    commit({
      ...progress,
      unlocked:formalUnlock?new Set([...unlocked,selected.id]):unlocked,
      passes:{...passes,[selected.id]:{...passes[selected.id],[level]:true}},
      scores:{...scores,[selected.id]:{...scores[selected.id],[level]:score}},
      graduateMethods:level==='graduate'&&method?{...graduateMethods,[selected.id]:method}:graduateMethods,
    },formalUnlock?selected.name+' unlocked':level==='undergraduate'?'Research speed run passed · '+score+'%':'Exam passed · '+score+'%');
    if(formalUnlock) sky.current?.unlock(selected.id);
  }
  function recordReview(level:Level,score:number){
    commit({...progress,scores:{...scores,[selected.id]:{...scores[selected.id],[level]:score}}},'Self-review saved');
  }
  const record=evidence[selected.id];
  const earned=passes[selected.id];
  const formal=earned?.graduate===true;

  function pointerDown(event:ReactPointerEvent<HTMLDivElement>){
    if((event.target as HTMLElement).closest('button') || event.button!==0) return;
    setHover('');
    setPinned(false);
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    event.currentTarget.classList.add('dragging');
  }
  function move(event:ReactPointerEvent<HTMLDivElement>){
    const bounds=event.currentTarget.getBoundingClientRect();
    if(event.pointerType==='mouse') sky.current?.point((event.clientX-bounds.left)/bounds.width*2-1,(event.clientY-bounds.top)/bounds.height*2-1);
    const previous=pointers.current.get(event.pointerId);
    if(!previous) return;
    const next={x:event.clientX,y:event.clientY};
    const other=[...pointers.current].find(([id])=>id!==event.pointerId)?.[1];
    if(other){
      const oldDistance=Math.hypot(previous.x-other.x,previous.y-other.y);
      if(oldDistance>1) sky.current?.zoom(Math.max(.75,Math.min(1.33,Math.hypot(next.x-other.x,next.y-other.y)/oldDistance)));
    } else sky.current?.drag(next.x-previous.x,next.y-previous.y,event.shiftKey);
    pointers.current.set(event.pointerId,next);
  }
  function end(event:ReactPointerEvent<HTMLDivElement>){
    pointers.current.delete(event.pointerId);
    if(!pointers.current.size) event.currentTarget.classList.remove('dragging');
  }

  return <div className="app">
    <header className="top">
      <div className="brand"><Icon name="star" size={25}/><span>ASTRA</span><span className="brand-divider"/><span className="atlas">Skill Atlas</span></div>
      <div className="progress" aria-label={unlocked.size+' of '+skills.length+' skills unlocked'}>
        <span className="progress-label">Constellation progress</span>
        <div className="segments" aria-hidden="true">{skills.map((skill,index)=><i key={skill.id} className={index<unlocked.size?'lit':''}/>)}</div>
        <span className="count"><b>{String(unlocked.size).padStart(2,'0')}</b><span> / {String(skills.length).padStart(2,'0')}</span></span>
      </div>
    </header>

    <main>
      <section className="field" aria-labelledby="constellation-title">
        <div className="nebula" ref={nebula}/>
        <div className="grain"/>
        <div className="field-heading">
          <div className="eyebrow"><span/> THE QUANTUM CONSTELLATION</div>
          <h1 id="constellation-title">Quantum <em>Physics</em></h1>
          <p>Trace the paths from first principles<br className="desktop-break"/> to the physics of information.</p>
        </div>
        <div className={'map'+(sceneError?' fallback':'')} ref={map}
          onPointerDown={pointerDown} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          onLostPointerCapture={end} onPointerLeave={()=>sky.current?.point(0,0)}>
          <canvas ref={canvas} aria-hidden="true"/>
          {sceneError && <p className="fallback-note">3D view requires WebGL. Explore skills below.</p>}
          {skills.map(skill=>{
            const info=stats.get(skill.id)!;
            return <button key={skill.id} className={'node '+state(skill)+(selected.id===skill.id?' selected':'')}
            ref={button=>{if(button) labels.current.set(skill.id,button);else labels.current.delete(skill.id);}}
            aria-label={skill.name+' · '+state(skill)+' · '+info.percent+'% · Exams passed: '+info.passed+', self-reviews saved: '+info.reviewed} aria-pressed={selected.id===skill.id}
            onPointerEnter={e=>{if(e.pointerType!=='touch'&&!e.buttons)setHover(skill.id);}} onPointerLeave={()=>setHover('')}
            onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))setHover(skill.id);}} onBlur={()=>setHover('')}
            onClick={()=>choose(skill)} onDoubleClick={()=>sky.current?.focus(skill.id)}>
            <span className="hit"><span/></span><span className="star-label">{skill.short}<Meter marks={info.marks}/></span>
          </button>})}
          <div className="progress-anchor" ref={panel} data-skill={preview?.id} aria-hidden="true">
            {preview && summary && <div key={preview.id} className={'progress-card '+state(preview)}>
              <div className="progress-heading"><Icon name={state(preview)==='locked'?'lock':state(preview)==='available'?'star':'check'} size={13}/>
                {state(preview)} <span>{summary.done} / {levels.length} levels</span>
              </div>
              <div className="progress-title">{preview.short}<strong>{summary.percent}<small>%</small></strong></div>
              <Meter marks={summary.marks}/>
              <div className="progress-caption">
                {summary.done===levels.length?'All levels complete':summary.next?.id==='graduate' && state(preview)==='locked'?'Graduate exam locked':<>Next <b>·</b> {summary.next?.name}</>}
              </div>
            </div>}
          </div>
        </div>
        <div className="field-footer">
          <div className="legend" aria-label="Skill status legend"><span><i className="unlocked"/> Unlocked</span><span><i className="available"/> Available</span><span><i className="locked"/> Locked</span></div>
          <div className="view-tools" aria-label="Camera controls">
            <button title="Zoom out" aria-label="Zoom out" disabled={sceneError} onClick={()=>sky.current?.zoom(1/1.2)}><Icon name="minus"/></button>
            <button title="Zoom in" aria-label="Zoom in" disabled={sceneError} onClick={()=>sky.current?.zoom(1.2)}><Icon name="plus"/></button>
            <button title="Reset view" aria-label="Reset view" disabled={sceneError} onClick={()=>sky.current?.reset()}><Icon name="reset"/></button>
          </div>
        </div>
      </section>
      <aside className="inspector" aria-label="Selected skill">
        <div className="inspector-top"><span className="eyebrow">SELECTED SKILL</span>
          <button className="icon-btn" title="Focus selected star" aria-label="Focus selected star" disabled={sceneError} onClick={()=>{setPinned(true);sky.current?.focus(selected.id);}}><Icon name="focus"/></button>
        </div>
        <div className="inspector-content" key={selected.id}>
          <div className={'insignia '+status}><Icon name="star" size={35}/></div>
          <div className="skill-branch">{selected.branch}</div>
          <h2>{selected.name}</h2>
          <div className={'badge '+status}><Icon name={status==='locked'?'lock':status==='available'?'star':'check'} size={13}/>{status==='available'?'Ready to unlock':status==='locked'?'Locked':'Unlocked'}</div>
          <p className="description">{selected.text}</p>
        <div className="actions">
          <div className="path-heading">
            <h3>Skill path</h3>
            <span>{selectedStats.done} / {levels.length} levels · {selectedStats.percent}%</span>
          </div>
          <div className="progress-key"><span>Exams passed · {selectedStats.passed}</span><span>Self-reviews · {selectedStats.reviewed}</span></div>
          <ol className="skill-path">
            {levels.map(level=>{
              const passed=isExam(level.id)&&earned?.[level.id];
              const grade=scores[selected.id]?.[level.id];
              const blocked=level.id==='graduate'&&status==='locked';
              const reviewed=!isExam(level.id)&&grade!==undefined;
              return <li key={level.id} className={passed?'passed':reviewed?'reviewed':'unpassed'}>
                <button onClick={()=>setAssessment(level.id)}>
                  <span className="level-icon"><Icon name={passed||reviewed?'check':blocked?'lock':'star'} size={15}/></span>
                  <span><strong>{level.name}</strong><small>{passed?(grade===undefined?'Previous pass':level.id==='graduate'?'Passed · '+grade+'% · '+(graduateMethods[selected.id]==='ai'?'AI Examiner':graduateMethods[selected.id]==='guided'?'Guided':'Previous exam'):'Passed · '+grade+'%'):grade!==undefined?'Self-review · '+grade+'%':blocked?'Study available · Exam requires prerequisites':level.description}</small></span>
                </button>
              </li>;
            })}
          </ol>
          <div className="evidence-summary">
            {earned?.undergraduate && <p>Speed run passed</p>}
            {status==='unlocked' && !formal && <p>{selected.id==='foundations'?'Starter skill available':'Previously unlocked'} · Graduate exam pending</p>}
            {record?.kind==='external' && <><p>External evidence · Self-reported</p><p>{record.assessment} · {record.result}</p></>}
            {record?.kind==='quiz' && <p>Previous ASTRA quiz · {record.score}/{record.total}</p>}
          </div>
          <button className="external-evidence" onClick={()=>setAssessment('external')}>Record external evidence</button>
          <div className="notice" role="status">{notice}</div>
        </div>
          <div className="detail"><h3>Practice</h3><p>{selected.practice}</p></div>
          {selected.needs.length>0&&<div className="detail"><h3>Prerequisites</h3>
            <ul>{selected.needs.map(id=>{
              const skill=skills.find(item=>item.id===id)!;
              return <li key={id}><button onClick={()=>choose(skill)}><Icon name={unlocked.has(id)?'check':'lock'} size={14}/>{skill.short}</button></li>;
            })}</ul>
          </div>}
        </div>
      </aside>
    </main>
    {assessment && <VerificationDialog key={selected.id+'-'+assessment} skill={selected} mode={assessment}
      willUnlock={assessment==='graduate'&&status==='available'} blocked={assessment==='graduate'&&status==='locked'} onClose={()=>setAssessment(null)} onPass={recordPass} onReview={recordReview}
      onEvidence={record=>commit({...progress,evidence:{...evidence,[selected.id]:record}},'External evidence saved')}/>}
    <footer className="bottom"><span>QUANTUM PHYSICS</span><span className="desktop-hints">Drag to pan <b>·</b> Shift + drag to orbit <b>·</b> Scroll to zoom</span><span className="mobile-hints">Drag to pan <b>·</b> Pinch to zoom</span></footer>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App/>);
