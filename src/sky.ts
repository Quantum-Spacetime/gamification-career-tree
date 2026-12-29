import * as T from 'three';
import { skills } from './skills';
import { placeProgress } from './progress';

const color = { unlocked: 0xffd59a, available: 0xa2dfff, locked: 0x8798ba };
const loc = (id:string) => new T.Vector3(...skills.find(skill=>skill.id===id)!.at);
const clamp = T.MathUtils.clamp;
const lerp = T.MathUtils.lerp;
type Point = { x:number; y:number };
type View = { x:number; y:number; zoom:number; rx:number; ry:number };

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'rgba(255,255,255,1)');
  gradient.addColorStop(.045,'rgba(255,255,255,.94)');
  gradient.addColorStop(.13,'rgba(255,255,255,.46)');
  gradient.addColorStop(.31,'rgba(255,255,255,.14)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(canvas);
}

export function createSky(canvas:HTMLCanvasElement, backdrop:HTMLElement, labels:Map<string,HTMLButtonElement>, reduced:MediaQueryList, panel:HTMLDivElement) {
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setClearColor(0x000000,0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(42,1,.1,110);
  const graph = new T.Group();
  scene.add(graph);
  const glow = glowTexture();
  const sprite = (parent:T.Object3D, size:number, tint:number, opacity:number) => {
    const item = new T.Sprite(new T.SpriteMaterial({map:glow,color:tint,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    item.scale.setScalar(size);
    parent.add(item);
    return item;
  };
  const stars = new T.Group();
  scene.add(stars);
  let seed = 227;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for (const [count, size, opacity] of [[1700,2.3,.65],[480,3.6,.68],[110,5.8,.75]]) {
    const points = [];
    const colors = [];
    for(let i=0;i<count;i++) {
      points.push((random()-.5)*95,(random()-.5)*64,-6-random()*45);
      const starColor = new T.Color().setHSL(.56+random()*.19,.07+random()*.38,.54+random()*.43);
      colors.push(starColor.r,starColor.g,starColor.b);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    stars.add(new T.Points(geometry,new T.PointsMaterial({size,sizeAttenuation:false,map:glow,vertexColors:true,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending})));
  }
  for (let i=0;i<34;i++) {
    sprite(stars,.36+random()*.67, i%4===0 ? 0xf3c3b0 : 0xadc4ff,.22+random()*.42)
      .position.set((random()-.5)*39,(random()-.5)*24,-4-random()*19);
  }
  const nodes = skills.map(skill => {
    const anchor = new T.Group();
    anchor.position.copy(loc(skill.id));
    graph.add(anchor);
    const halo = sprite(anchor,1.2,color.locked,.5);
    const core = sprite(anchor,.39,0xffffff,.82);
    const flare = new T.LineSegments(new T.BufferGeometry().setFromPoints([
      new T.Vector3(-.25,0,0),new T.Vector3(.25,0,0),
      new T.Vector3(0,-.25,0),new T.Vector3(0,.25,0),
    ]),new T.LineBasicMaterial({color:0xb6dbff,transparent:true,opacity:.2,depthWrite:false}));
    anchor.add(flare);
    return {skill,anchor,halo,core,flare,point:{x:0,y:0,visible:false,labelWidth:0}};
  });
  const points=nodes.map(node=>node.point);
  let panelWidth=0, panelHeight=0;
  const panelObserver=new ResizeObserver(()=>{
    panelWidth=panel.offsetWidth;
    panelHeight=panel.offsetHeight;
  });
  panelObserver.observe(panel);
  const edges = skills.flatMap(skill=>skill.needs.map(from=>{
    const a=loc(from), b=loc(skill.id);
    const line=new T.Line(new T.BufferGeometry().setFromPoints([a,b]),new T.LineBasicMaterial({transparent:true,depthWrite:false}));
    graph.add(line);
    const pulse=sprite(graph,.72,0xffcf80,0);
    return {from,to:skill.id,a,b,line,pulse};
  }));
  const ring = new T.Mesh(new T.RingGeometry(.97,1,80),new T.MeshBasicMaterial({color:0xffdaa1,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
  graph.add(ring);
  const target:View={x:0,y:0,zoom:1,rx:0,ry:0};
  const current={...target};
  let pointer:Point={x:0,y:0}, width=1,height=1, base=15, frame=0, previous=0;
  let progress=new Set<string>(), selected='', hover='', pulseId='', pulseStart=0;
  let focusId='';
  const projection = new T.Vector3();
  const resize = () => {
    width=canvas.clientWidth; height=canvas.clientHeight;
    if (!width || !height) return;
    for (const {point,skill} of nodes) {
      point.labelWidth=labels.get(skill.id)?.lastElementChild?.getBoundingClientRect().width??0;
    }
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    base=Math.max(12.6,13.4/camera.aspect);
    if(focusId) focus(focusId);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.7));
    renderer.setSize(width,height,false);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const focus = (id:string) => {
    focusId=id;
    const position=loc(id);
    target.x=position.x; target.y=position.y;
    target.rx=target.ry=0;
    target.zoom=width<600?1.32:1.55;
  };
  const frameLoop = (now:number) => {
    const dt=Math.min(.05,(now-previous)/1000);
    previous=now;
    const motion= !reduced.matches;
    const ease=motion ? 1-Math.exp(-dt*7) : 1;
    for(const key of Object.keys(current) as (keyof View)[]) current[key]=lerp(current[key],target[key],ease);
    graph.rotation.set(current.rx+(motion?pointer.y*.042:0),current.ry+(motion?pointer.x*.065:0),0);
    camera.position.set(current.x,current.y,base/current.zoom);
    camera.lookAt(current.x,current.y,0);
    stars.position.set(current.x*.27-(motion?pointer.x*.34:0),current.y*.27+(motion?pointer.y*.24:0),camera.position.z*.42-7);
    backdrop.style.transform='translate3d('+(-current.x*7+(motion?pointer.x*-13:0))+'px,'+(current.y*7+(motion?pointer.y*-11:0))+'px,0) scale('+(1.15+(current.zoom-1)*.07)+')';
    graph.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    for(const entry of nodes) {
      const {skill,anchor,halo,core,flare}=entry;
      const active=progress.has(skill.id);
      const ready=skill.needs.every(id=>progress.has(id));
      const hot=hover===skill.id || selected===skill.id;
      halo.material.color.setHex(active?color.unlocked:ready?color.available:color.locked);
      const shimmer=motion?Math.sin(now*.0018+anchor.position.x*2)*.07:0;
      halo.material.opacity=(active?.94:ready?.71:.37)+shimmer+(hot?.18:0);
      halo.scale.setScalar(active?1.44:hot?1.32:1.02);
      core.material.opacity=active||hot?.98:ready?.82:.61;
      flare.material.opacity=active?.6:hot?.4:ready?.28:.12;
      flare.material.color.setHex(active?color.unlocked:0xc2dcff);
      const label=labels.get(skill.id);
      if(label) {
        anchor.getWorldPosition(projection).project(camera);
        const x=(projection.x*.5+.5)*width, y=(.5-projection.y*.5)*height;
        const margin=entry.point.labelWidth/2+3;
        const shift=x<margin?margin-x:x>width-margin?width-margin-x:0;
        label.style.setProperty('--shift',shift+'px');
        label.style.transform='translate3d('+(x-22)+'px,'+(y-22)+'px,0)';
        const visible=x>=14 && x<=width-14 && y>=23 && y<=height-23;
        entry.point.x=x;entry.point.y=y;entry.point.visible=visible;
        label.style.visibility=visible?'visible':'hidden';
      }
    }
    const panelId=panel.dataset.skill;
    const star=panelId && nodes.find(node=>node.skill.id===panelId)?.point;
    const placement=star && star.visible && panelHeight ? placeProgress(points,star,width,height,panelWidth,panelHeight) : null;
    panel.style.visibility=placement?'visible':'hidden';
    const edge=placement?.edge??'';
    if(panel.dataset.edge!==edge) panel.dataset.edge=edge;
    if(placement) {
      panel.style.setProperty('--tip',placement.tip+'px');
      panel.style.setProperty('--lead',placement.lead+'px');
      panel.style.transform='translate3d('+placement.left+'px,'+placement.top+'px,0)';
    }
    const elapsed=(now-pulseStart)/1000;
    for (const edge of edges) {
      const active=progress.has(edge.from)&&progress.has(edge.to);
      const relevant=selected===edge.to || selected===edge.from;
      edge.line.material.color.setHex(active?0xcfa26d:relevant?0x9cadcf:0x788dbd);
      edge.line.material.opacity=active?.72:relevant?.62:.35;
      const traveling=motion && edge.to===pulseId && elapsed>=0 && elapsed<.8;
      edge.pulse.material.opacity=traveling?Math.sin(elapsed/.8*Math.PI)*1.3:0;
      if(traveling) edge.pulse.position.lerpVectors(edge.a,edge.b,elapsed/.8);
    }
    ring.material.opacity=0;
    if(pulseId && motion && elapsed>=.55 && elapsed<1.6) {
      const t=(elapsed-.55)/1.05;
      ring.position.copy(loc(pulseId));
      ring.scale.setScalar(.15+t*1.4);
      ring.material.opacity=(1-t)*.65;
    }
    renderer.render(scene,camera);
    frame=requestAnimationFrame(frameLoop);
  };
  resize();
  frame=requestAnimationFrame(frameLoop);
  return {
    sync(next:Set<string>,selection:string,highlight:string){progress=next;selected=selection;hover=highlight;},
    unlock(id:string){pulseId=id;pulseStart=performance.now();},
    focus,
    reset(){focusId=''; Object.assign(target,{x:0,y:0,zoom:1,rx:0,ry:0});},
    point(x:number,y:number){pointer={x,y};},
    drag(dx:number,dy:number,orbit:boolean){
      focusId='';
      if(orbit) {target.ry=clamp(target.ry+dx*.004,-.58,.58);target.rx=clamp(target.rx+dy*.004,-.48,.48);}
      else {
        const unit=2*Math.tan(T.MathUtils.degToRad(21))*base/target.zoom/height;
        target.x=clamp(target.x-dx*unit,-6,6);
        target.y=clamp(target.y+dy*unit,-5,5);
      }
    },
    zoom(factor:number){focusId='';target.zoom=clamp(target.zoom*factor,.65,2.55);},
    dispose(){
      observer.disconnect();
      panelObserver.disconnect();
      cancelAnimationFrame(frame);
      scene.traverse(object=>{
        const item=object as T.Mesh;
        item.geometry?.dispose();
        if(item.material && !Array.isArray(item.material)) item.material.dispose();
      });
      glow.dispose();
      renderer.dispose();
    },
  };
}
