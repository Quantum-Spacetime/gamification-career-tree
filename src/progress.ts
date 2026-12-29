import { isExam, levels } from './verification';
import type { Progress } from './verification';
import type { Skill } from './skills';

export function levelProgress(skill: Skill, progress: Progress) {
  const marks = levels.map(({id}) => {
    if (isExam(id)) return progress.passes[skill.id]?.[id] ? 'pass' : 'empty';
    return progress.scores[skill.id]?.[id] !== undefined ? 'review' : 'empty';
  });
  const passed = marks.filter(mark => mark === 'pass').length;
  const reviewed = marks.filter(mark => mark === 'review').length;
  const done = passed + reviewed;
  const percent = Math.round(done / levels.length * 100);
  const next = levels[marks.indexOf('empty')];
  return {marks, passed, reviewed, done, percent, next};
}

// All coordinates are in the map's CSS pixels, independent of WebGL pixel density.
export type StarPoint = {x:number; y:number; visible:boolean; labelWidth:number};
export function placeProgress(stars: StarPoint[], star: StarPoint, width:number, height:number, w:number, h:number) {
  const {x,y} = star;
  const clamp = (n:number,min:number,max:number) => Math.max(min, Math.min(n,max));
  const pad = 10;
  const bottom = height - h - 26;
  const gap = Math.max(34,star.labelWidth/2+9);
  const candidates = [
    {edge:'left', left:x+gap, top:y-h/2, side:true},
    {edge:'right', left:x-gap-w, top:y-h/2, side:true},
    {edge:'bottom', left:x-w/2, top:y-27-h, side:false},
    {edge:'top', left:x-w/2, top:y+59, side:false}
  ];
  let best, lowest = Infinity;
  for (const candidate of candidates) {
    const {side,edge} = candidate;
    const left = clamp(candidate.left,pad,width-w-pad);
    const top = width<600 ? 32 : left<305 ? 84 : 20;
    const y0 = clamp(candidate.top,edge==='top'?0:top,bottom);
    // Never let the panel cover its own star. Prefer clear space between neighbours.
    if (side ? left !== candidate.left : y0 !== candidate.top) continue;
    const offset = side ? y-y0 : x-left;
    const tip = clamp(offset,15,(side?h:w)-15);
    let cost = Math.abs(tip-offset)*2 + (side?0:1);
    for(const point of stars) {
      if (!point.visible || point === star) continue;
      const dx = Math.abs(point.x - clamp(point.x,left,left+w));
      const dy = Math.abs(point.y - clamp(point.y,y0,y0+h));
      if (dx<18 && dy<18) cost+=150;
      if (dx<point.labelWidth/2+3 && point.y+49>y0 && point.y+16<y0+h) cost+=30;
    }
    if (cost < lowest) {
      best = {edge,left,top:y0,tip,lead:side?gap-22:0};
      lowest = cost;
    }
  }
  // On narrow maps use the title area when the card would mask another star.
  if (width<600 && lowest>=30) {
    return {edge:'dock',left:(width-w)/2,top:-93,tip:0,lead:0};
  }
  return best;
}
