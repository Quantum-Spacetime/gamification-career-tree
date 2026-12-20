import bank from './graduate-bank.txt?raw';
import variants from './graduate-variants.txt?raw';
import type { Skill } from './skills';

export type Category='Concept'|'Calculation'|'Derivation'|'Proof';
type Checkpoint={ prompt:string; accepted:string[]; explanation:string };
export type WrittenProblem={ category:Exclude<Category,'Concept'>; prompt:string; checkpoints:Checkpoint[] };
function parseBank(content:string){
  const problems={} as Record<Skill['id'],WrittenProblem[]>;
  let list:WrittenProblem[]=[];
  let current:WrittenProblem;
  for(const line of content.trim().split('\n')){
    const parts=line.split(' § ');
    if(parts.length===1){
      list=[];
      problems[line as Skill['id']]=list;
    } else if(parts.length===2){
      current={category:parts[0] as WrittenProblem['category'],prompt:parts[1],checkpoints:[]};
      list.push(current);
    } else {
      current!.checkpoints.push({prompt:parts[0],accepted:parts[1].split(';'),explanation:parts[2]});
    }
  }
  return problems;
}
const problems=parseBank(bank);
const alternatives=parseBank(variants);
export const graduateProblems=(skill:Skill,attempt=0)=>attempt%2===0?problems[skill.id]:[alternatives[skill.id][0],...problems[skill.id].slice(1)];
export const graduateBank=(skill:Skill)=>[...problems[skill.id],...alternatives[skill.id]];

function normalize(value:string){
  return value.trim().replace(/[$\s]/g,'').replace(/[−–]/g,'-')
    .replace(/\\left|\\right/g,'').replace(/\\(?:dfrac|tfrac|frac)\{([^{}]+)\}\{([^{}]+)\}/g,'($1)/($2)')
    .replace(/\\pi/g,'pi').replace(/\\theta/g,'theta').replace(/\\cos/g,'cos').replace(/\\sin/g,'sin')
    .replace(/\^\{\\dagger\}|\^\\dagger|†/g,'dagger').replace(/[{}]/g,'').replace(/\(([-\d.]+)\)/g,'$1');
}
function fraction(value:string):number|null{
  const match=value.match(/^(-?(?:\d+(?:\.\d*)?|\.\d+))(?:\/(-?(?:\d+(?:\.\d*)?|\.\d+)))?$/);
  if(!match) return null;
  const number=Number(match[1])/(match[2]===undefined?1:Number(match[2]));
  return Number.isFinite(number)?number:null;
}
export function matches(answer:string, accepted:string[]){
  if(!answer.trim()) return false;
  const text=normalize(answer);
  return accepted.some(option=>{
    const expected=normalize(option);
    if(text===expected) return true;
    const a=fraction(text), b=fraction(expected);
    return a!==null && b!==null && Math.abs(a-b)<1e-8;
  });
}
export type Grade={ category:Category; score:number; max:number };
export function gradeGraduate(skill:Skill,conceptCorrect:boolean,answers:Record<string,string>,attempt=0):Grade[]{
  return [
    {category:'Concept',score:conceptCorrect?10:0,max:10},
    ...graduateProblems(skill,attempt).map((problem,index)=>({
      category:problem.category,max:30,
      score:problem.checkpoints.reduce((sum,checkpoint,step)=>sum+(matches(answers[index+'-'+step]??'',checkpoint.accepted)?10:0),0),
    })),
  ];
}
export const graduatePass=(grades:Grade[]) =>
  grades.reduce((sum,item)=>sum+item.score,0)>=80 && grades.every(item=>item.score/item.max>=.6);
