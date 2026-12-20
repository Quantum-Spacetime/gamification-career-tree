import type { Skill } from './skills';
import type { Level } from './verification';
import content from './curriculum.txt?raw';

export type Lesson = { title:string; theory:string; formula:string; example:string; exercise:string; solution:string };
const courses = {} as Record<Skill['id'],Lesson[]>;
let current:Lesson[] = [];
for(const line of content.trim().split('\n')){
  const parts=line.split(' § ');
  if(parts.length===1){
    current=[];
    courses[line as Skill['id']]=current;
  } else {
    const [title,theory,formula,example,exercise,solution]=parts;
    current.push({title,theory,formula,example,exercise,solution});
  }
}
const order:Level[]=['rookie','undergraduate','graduate','phd','professor','feynman'];
export const getLesson=(skill:Skill, level:Level)=>courses[skill.id][order.indexOf(level)];
