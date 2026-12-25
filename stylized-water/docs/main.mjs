import {breakdown} from './breakdown.mjs';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ground} from './shore.mjs';
import {createScene} from './scene.mjs';
import {tuning} from './tuning.mjs';

const params=new URLSearchParams(location.search);
const app=document.querySelector('main'), screen=document.querySelector('canvas'),status=document.querySelector('#status');
const camera=new T.PerspectiveCamera(40,1,.045,80);
const renderer=new T.WebGLRenderer({canvas:screen,antialias:false,powerPreference:'high-performance'});
const controls=new OrbitControls(camera,screen);
controls.enablePan=false;controls.enableDamping=true;controls.dampingFactor=.087;
controls.minDistance=1.12;controls.maxDistance=5.85;controls.maxPolarAngle=Math.PI*.463;
controls.minPolarAngle=.055;controls.rotateSpeed=.44;controls.zoomSpeed=.58;
const {ball,pond:pondScene,apply,step:stepScene}=await createScene(renderer,params.get('solver'));
const views=document.querySelectorAll('nav button');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let followingTour=false;
let frame=0,auto=true,mode=0,drag=null,held=null,previous=0,lag=0;
const dt=1/60;
let time=0,aperture=1,transition=null;
let viewChanged=true;
const drawnPose=new T.Matrix4();
function setCamera(theta,r,y,tx,ty,tz,fov){
  camera.position.set(Math.sin(theta)*r,y,Math.cos(theta)*r);
  camera.fov=fov;camera.updateProjectionMatrix();controls.target.set(tx,ty,tz);
  camera.lookAt(controls.target);
}
function changeView(i,guided=false){
  if(!guided)followingTour=false;
  viewChanged=true;mode=i;
  views.forEach((q,j)=>q.setAttribute('aria-pressed',j===i));
  if(reduced.matches){
    // Cut to the view and stay there. The ball stays where it is, too.
    transition=null;controls.maxDistance=5.85;direct(time);controls.update();
    return;
  }
  transition={start:time,from:new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target)),
    aim:controls.target.clone(),field:camera.fov,blur:aperture};
  held=null;auto=true;
}
// Tall screens get a wider view, so the pond still fits across them.
function fieldOfView(){
  const across=Math.tan(.30)/Math.min(1,camera.aspect);
  return 2*Math.atan(across)*180/Math.PI+(mode===2?5:4);
}
// Aim the camera for the current view, and glide there from the last one.
function direct(t){
  const arrival=Math.exp(-t*3.2);
  const aim=ball.position;
  const field=fieldOfView();
  if(mode===0){
    const a=-.475+.375*Math.sin(t*.292);
    setCamera(a,2.34+.23*Math.cos(t*.35),.438+.13*Math.sin(t*.39),aim.x*.41,.208+.15*arrival,aim.z*.32,field);
    aperture=.82;
  }else if(mode===1){
    const a=1.1+t*.247;
    setCamera(a,2.1+.24*Math.sin(.63*t),1.01+.62*Math.cos(.58*t),aim.x*.48,.016,aim.z*.52,field);aperture=1;
  }else{
    setCamera(.51+t*.084,.67+.3*Math.sin(.53*t),3.12+.38*Math.sin(.39*t),aim.x*.41,.02,aim.z*.44,field);aperture=.57;
  }
  if(!transition)return;
  const m=T.MathUtils.smootherstep(t-transition.start,0,1.15);
  if(m===1){transition=null;return}
  const s=transition.from;
  const target=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const delta=target.theta-s.theta;
  target.theta=s.theta+m*Math.atan2(Math.sin(delta),Math.cos(delta));
  target.phi=T.MathUtils.lerp(s.phi,target.phi,m);
  target.radius=T.MathUtils.lerp(s.radius,target.radius,m);
  controls.target.lerp(transition.aim,1-m);
  camera.position.setFromSpherical(target).add(controls.target);camera.lookAt(controls.target);
  camera.fov=T.MathUtils.lerp(transition.field,camera.fov,m);camera.updateProjectionMatrix();
  aperture=T.MathUtils.lerp(transition.blur,aperture,m);
}
// The water shader does a lot of work for every pixel. Draw at most this many along
// the longer side and let the browser scale the picture up.
const mostPixels=1240;
function resize(){
  viewChanged=true;
  const ratio=Math.min(devicePixelRatio,1.75,mostPixels/Math.max(innerWidth,innerHeight));
  camera.aspect=innerWidth/innerHeight;camera.fov=fieldOfView();camera.updateProjectionMatrix();
  renderer.setSize(Math.round(innerWidth*ratio),Math.round(innerHeight*ratio),false);
  pondScene.resize(screen.width,screen.height);
}
function step(){
  time=++frame/60;
  const phase=time*1.15;
  let x=.385*Math.sin(phase+.37),z=.294*Math.sin(2*phase);
  if(auto&&transition){
    const k=Math.min(.16,.041/Math.hypot(x-ball.position.x,z-ball.position.z));
    x=ball.position.x+(x-ball.position.x)*k;z=ball.position.z+(z-ball.position.z)*k;
  }
  if(held){
    const dx=held.x-ball.position.x,dz=held.z-ball.position.z;
    const k=Math.min(.22,.042/Math.hypot(dx,dz));x=ball.position.x+dx*k;z=ball.position.z+dz*k;
  }
  // Until someone takes over, five splashes repeat every 16 seconds: tick, x, z, strength.
  if(auto)for(const [n,a,b,p] of [[83,-.49,.07,1],[257,.41,-.07,.93],[417,-.41,.25,1.08],[637,.43,.12,1.12],[827,.32,-.32,.96]]){
    if(frame%967===n)pondScene.impact(a,b,p);
  }
  stepScene(x,z,dt);
}
function paint(){
  if(auto)direct(time);
  else{
    // At low angles stay inside the ring of rocks. Above it, show the entire pool.
    const up=Math.cos(controls.getPolarAngle());
    controls.maxDistance=2.39+3.46*T.MathUtils.smoothstep(up,.17,.87);
    controls.update();
  }
  // Input handlers can move the camera before this callback. Compare with
  // the last drawn pose after updating damping, including between ticks.
  camera.updateMatrix();
  if(!viewChanged&&!pondScene.waterDirty&&drawnPose.equals(camera.matrix))return;
  pondScene.render(renderer,camera,aperture);
  drawnPose.copy(camera.matrix);
  viewChanged=false;
}
function reveal(key){
  if(key==='flat')followingTour=auto&&!reduced.matches;
  if(followingTour){
    const next={flat:1,reflection:0,refraction:2,micro:1,foam:0}[key];
    if(next!==undefined&&next!==mode)changeView(next,true);
  }
}
function disturb(key){
  // Aim alongside the ball in the current view so the splash reads from any angle.
  const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
  const sign=right.dot(ball.position)>0?-1:1;
  const point=ball.position.clone().addScaledVector(right,sign*.46);
  pondScene.impact(point.x,point.z,key==='spray'?1.18:.94);
}
let advance;
function run(now){
  const seconds=Math.min(.095,(now-(previous||now))*.001);
  previous=now;
  if(advance(seconds))viewChanged=true;
  lag+=seconds;
  while(lag>=dt){step();lag-=dt}
  paint();
  requestAnimationFrame(run);
}
function stop(){
  followingTour=false;
  if(!auto)return;
  auto=false;transition=null;controls.maxDistance=5.85;controls.update();
  views.forEach(b=>b.setAttribute('aria-pressed','false'));
}
function bind(){
  controls.addEventListener('start',stop);
  reduced.onchange=()=>{if(reduced.matches){stop();held??=ball.position.clone()}};
  const cast=new T.Raycaster();
  function pointer(e){
    cast.setFromCamera(new T.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight),camera);
    return {ball:cast.intersectObject(ball).length>0};
  }
  screen.addEventListener('pointerdown',e=>{
    const a=pointer(e);
    if(e.button!==0||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,ball:a.ball,move:false};
    if(a.ball){
      stop();controls.enabled=false;screen.setPointerCapture(e.pointerId);
      held=ball.position.clone();
      drag.plane=new T.Plane(new T.Vector3(0,1,0),-ball.position.y);
      const hit=cast.ray.intersectPlane(drag.plane,new T.Vector3());
      drag.offset=hit?held.clone().sub(hit):new T.Vector3();
    }
  },true);
  screen.addEventListener('pointermove',e=>{
    const a=pointer(e);
    screen.style.cursor=drag?'grabbing':a.ball?'grab':'move';
    if(!drag||drag.id!==e.pointerId)return;
    drag.move ||= Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4;
    if(drag.ball&&drag.move){
      const point=cast.ray.intersectPlane(drag.plane,new T.Vector3());
      if(point && point.distanceTo(camera.position)>.47){
        point.add(drag.offset);point.y=0;
        held=point.clampLength(0,1.57);
      }
    }
  });
  // At eye level a small vertical displacement moves the hit a long way.
  // Find the first crest crossed by the pointer ray, then refine the hit.
  function waterHit(){
    const ray=cast.ray,water=pondScene.surface,point=new T.Vector3();
    const above=t=>{
      ray.at(t,point);
      return point.y-water.sample(point.x,point.z);
    };
    const limit=ray.origin.length()+3.4;
    for(let t=water.stepSize;t<=limit;t+=water.stepSize){
      if(above(t)>0)continue;
      let lo=t-water.stepSize,hi=t;
      for(let i=0;i<7;i++){
        const mid=(hi+lo)*.5;
        if(above(mid)>0)lo=mid;else hi=mid;
      }
      return ray.at(hi,point);
    }
    return null;
  }
  function release(e){
    if(!drag||e.pointerId!==drag.id)return;
    if(e.type==='pointerup'&&!drag.move&&!drag.ball){
      pointer(e);
      const p=waterHit();
      if(p&&p.length()<3.23&&ground(p.x,p.z)<0)pondScene.impact(p.x,p.z,1);
    }
    controls.enabled=true;drag=null;
  }
  for(const e of ['pointercancel','pointerup','lostpointercapture'])screen.addEventListener(e,release,true);
  window.addEventListener('blur',()=>{controls.enabled=true;drag=null});
  views.forEach((b,i)=>b.onclick=()=>changeView(i));
  screen.addEventListener('keydown',e=>{
    if(e.code==='Space'){e.preventDefault();pondScene.impact(-.43,.04,1)}
    else if(e.key.startsWith('Arrow')){
      stop();e.preventDefault();
      const d=camera.position.clone().sub(controls.target),sp=new T.Spherical().setFromVector3(d);
      sp.theta+=(e.key==='ArrowLeft'?.14:e.key==='ArrowRight'?-.14:0);
      sp.phi+=(e.key==='ArrowDown'?.11:e.key==='ArrowUp'?-.11:0);
      camera.position.setFromSpherical(sp).add(controls.target);controls.update();
    }
  });
}
function init(){
  resize();addEventListener('resize',resize);bind();
  camera.position.set(0,1,2);
  direct(0);
  if(reduced.matches){
    stop();
    held=new T.Vector3();
  }
  paint();
  app.classList.add('ready');status.hidden=true;
  const layers=breakdown(pondScene.layers,reveal,disturb,()=>tuner.natural());
  const tuner=tuning((values,keys)=>{apply(values,keys);viewChanged=true},layers.present);
  advance=seconds=>{tuner.advance(seconds);return layers.advance(seconds)};
  requestAnimationFrame(run);
}
init();
