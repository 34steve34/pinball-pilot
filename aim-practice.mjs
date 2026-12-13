import {CONFIG as C,TARGETS,createAttempt,flip,stepAttempt,paddleAt,simulate} from './aim-physics.mjs?v=a2968feeba6b';
import {classifyImpact,drawImpactCue,IMPACT_SECONDS} from './impact-cue.mjs?v=5bd84cd3498e';
const root=document.getElementById('aim-practice'),canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
const start=root.querySelector('[data-start]'),button=root.querySelector('[data-flip]'),cue=root.querySelector('[data-cue]'),result=root.querySelector('[data-result]');
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function rotate(a,q){const t=cross(q,a).map(v=>v*2),c=cross(q,t);return a.map((v,i)=>v+q[3]*t[i]+c[i]);}
let state=createAttempt(),running=false,paused=false,manual=false,raf=0,last=null,accumulator=0,goal=2,attempt=0,w=800,h=500,dpr=1,colours={},phase='ready';
// These are contact references, not button-press positions. Derive their heights
// along the floor from real successful shots; the drawing never changes a shot.
const floorReferences=[[1,1.9,'LEFT','blue'],[2,2.3,'CENTRE','teal'],[3,2.65,'RIGHT','violet']].map(([id,press,direction,colour])=>{const shot=simulate(press);return {id,direction,colour,x:shot.contact.x,y:shot.contact.y,press,landingX:shot.result.x};});
let renderStats={};
function palette(){const css=getComputedStyle(document.documentElement);for(const k of ['bg','ink','quiet','blue','orange','teal','violet'])colours[k]=css.getPropertyValue('--'+k).trim();}
function basis(){const pitch=.10,heading=state.yaw;return {position:[state.ball.x+Math.sin(heading)*.02,state.ball.y+Math.cos(heading)*.02,.34],forward:[Math.sin(heading)*Math.cos(pitch),Math.cos(heading)*Math.cos(pitch),-Math.sin(pitch)],right:[Math.cos(heading),-Math.sin(heading),0],up:[Math.sin(heading)*Math.sin(pitch),Math.cos(heading)*Math.sin(pitch),Math.cos(pitch)]};}
function project(p,s,edge=false){const d=sub(p,s.position),x=dot(d,s.right),y=dot(d,s.up),z=dot(d,s.forward),r=Math.hypot(x,y),angle=Math.atan2(r,z);if(!edge&&(angle>1.6||Math.hypot(...d)<.025))return null;const scale=angle/(r||1),fx=w/(2*1.23),fy=Math.max(fx,h/(2*1.10));return [w*.5+x*fx*scale,h*.48-y*fy*scale];}
function sample(a,b,spacing=.5){const n=Math.max(1,Math.ceil(Math.hypot(...sub(b,a))/spacing));return Array.from({length:n+1},(_,i)=>a.map((v,k)=>mix(v,b[k],i/n)));}
function chain(points,closed=false){const out=[];for(let i=0;i<points.length-1;i++)out.push(...sample(points[i],points[i+1]).slice(0,-1));if(closed)out.push(...sample(points.at(-1),points[0]));else out.push(points.at(-1));return out;}
function path(points,s,{colour='ink',width=1,fill=0,closed=false,opacity=1}={}){
  if(fill){
    const clipped=[],depth=p=>dot(sub(p,s.position),s.forward),near=.03;let a=points.at(-1),az=depth(a);
    for(const b of points){const bz=depth(b);if((az>=near)!==(bz>=near)){const u=(near-az)/(bz-az);clipped.push(a.map((v,i)=>mix(v,b[i],u)));}if(bz>=near)clipped.push(b);a=b;az=bz;}
    if(clipped.length>=3){const rim=[];for(let i=0;i<clipped.length;i++){const a=clipped[i],b=clipped[(i+1)%clipped.length];rim.push(a);if(Math.abs(depth(a)-near)<1e-6&&Math.abs(depth(b)-near)<1e-6)rim.push(...sample(a,b,.3).slice(1,-1));}
      const projected=rim.map(p=>project(p,s,true));ctx.beginPath();projected.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.globalAlpha=fill*opacity;ctx.fillStyle=colours[colour];ctx.fill();}
  }
  ctx.beginPath();let open=false;for(const p of points.map(p=>project(p,s))){if(!p){open=false;continue;}if(open)ctx.lineTo(...p);else{ctx.moveTo(...p);open=true;}}if(closed&&points.every(p=>project(p,s)))ctx.closePath();ctx.globalAlpha=opacity;ctx.strokeStyle=colours[colour];ctx.lineWidth=width;ctx.stroke();ctx.globalAlpha=1;
}
function ring(x,y,z,rx,ry=rx){return Array.from({length:65},(_,i)=>[x+Math.cos(i*TAU/64)*rx,y+Math.sin(i*TAU/64)*ry,z]);}
function label(text,p,s,colour='blue',size=20,keepInWindow=false){const q=project(p,s);if(!q)return;ctx.font=`650 ${size}px system-ui`;if(keepInWindow){const half=ctx.measureText(text).width/2+12;q[0]=clamp(q[0],half,w-half);}ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=colours[colour];ctx.fillText(text,...q);}
function floorBands(s){
  for(const band of floorReferences){
    const active=band.id===goal;
    path(chain([[-24,band.y-.10,.018],[24,band.y-.10,.018],[24,band.y+.10,.018],[-24,band.y+.10,.018]],true),s,{colour:band.colour,fill:active?.075:.035,width:.4,opacity:.55,closed:true});
    path(sample([-24,band.y,.022],[24,band.y,.022],.45),s,{colour:band.colour,width:active?2.25:1.6,opacity:active?.85:.62});
    label(`${band.id} ${band.direction}`,[[4,0,-4][band.id-1],band.y,.038],s,band.colour,14,true);
  }
}
function paddle(s){
  const p=paddleAt(state.time,state.flipAt),angle=p.angle,profile=[];
  for(let i=0;i<=16;i++){const a=angle+Math.PI/2-i*Math.PI/16;profile.push([p.end.x+Math.cos(a)*C.tipRadius,p.end.y+Math.sin(a)*C.tipRadius]);}
  for(let i=0;i<=16;i++){const a=angle-Math.PI/2-i*Math.PI/16;profile.push([C.pivot.x+Math.cos(a)*C.baseRadius,C.pivot.y+Math.sin(a)*C.baseRadius]);}
  const faces=[];for(let i=0;i<profile.length;i++){const a=profile[i],b=profile[(i+1)%profile.length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2,.45];if(dot([a[1]-b[1],b[0]-a[0],0],sub(s.position,mid))<=0)continue;faces.push({mid,points:chain([[...a,.045],[...b,.045],[...b,.86],[...a,.86]],true)});}
  faces.sort((a,b)=>dot(sub(b.mid,s.position),s.forward)-dot(sub(a.mid,s.position),s.forward));for(const f of faces)path(f.points,s,{colour:'orange',fill:.28,width:1.3,closed:true});
  if(s.position[2]>.86)path(chain(profile.map(p=>[...p,.86]),true),s,{colour:'orange',fill:.17,width:1.5,closed:true});
  // Repeated stripes give the moving face recognisable locations without an aim assist.
  for(const fraction of [.35,.60,.80,.93]){const x=mix(C.pivot.x,p.end.x,fraction),y=mix(C.pivot.y,p.end.y,fraction),r=mix(C.baseRadius,C.tipRadius,fraction);path(sample([x-Math.sin(angle)*r,y+Math.cos(angle)*r,.08],[x-Math.sin(angle)*r,y+Math.cos(angle)*r,.82],.12),s,{colour:'orange',width:2,opacity:.8});}
}
let seed=714093;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const marks=Array.from({length:125},(_,id)=>{const z=random()*2-1,a=random()*TAU,r=Math.sqrt(1-z*z),n=[r*Math.cos(a),r*Math.sin(a),z],t=unit(cross(n,Math.abs(z)>.85?[1,0,0]:[0,0,1])),b=cross(n,t),length=id%19===0?.28:.06+random()*.1;return {id,points:Array.from({length:9},(_,i)=>{const u=(i/8-.5)*length;return unit(n.map((v,k)=>v+t[k]*u+b[k]*u*u/length*.5));})};});
function shell(s){for(const mark of marks){const points=mark.points.map(n=>{const p=rotate(n,state.orientation);return [state.ball.x+p[0]*C.ballRadius,state.ball.y+p[1]*C.ballRadius,C.ballRadius+p[2]*C.ballRadius];});path(points,s,{width:mark.id%19===0?1.6:1,opacity:mark.id%19===0?.42:.23});}}
function cockpit(){
  const left=w*.012,top=h*.012,right=w-left,bottom=h*.946,r=Math.min(w*.12,h*.2);
  function outline(){ctx.moveTo(left+r,top);ctx.quadraticCurveTo(w*.5,top-h*.02,right-r,top);ctx.quadraticCurveTo(right,top,right,top+r);ctx.lineTo(right,bottom-r);ctx.quadraticCurveTo(right,bottom,right-r,bottom);ctx.quadraticCurveTo(w*.5,bottom+h*.02,left+r,bottom);ctx.quadraticCurveTo(left,bottom,left,bottom-r);ctx.lineTo(left,top+r);ctx.quadraticCurveTo(left,top,left+r,top);ctx.closePath();}
  ctx.beginPath();ctx.rect(0,0,w,h);outline();ctx.fillStyle=colours.bg;ctx.globalAlpha=.96;ctx.fill('evenodd');ctx.globalAlpha=.26;ctx.beginPath();outline();ctx.strokeStyle=colours.quiet;ctx.lineWidth=1.6;ctx.stroke();ctx.globalAlpha=1;
  ctx.fillStyle=colours.orange;ctx.beginPath();ctx.roundRect(w*.44,bottom+h*.026,w*.12,Math.max(3,h*.009),3);ctx.fill();
}
function draw(){
  const s=basis();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=colours.bg;ctx.fillRect(0,0,w,h);ctx.lineJoin='round';ctx.lineCap='round';
  path(chain([[-27,0,0],[-27,52,0],[27,52,0],[27,0,0]],true),s,{colour:'blue',fill:.055,opacity:.8,closed:true});
  for(const side of [-1,1]){const colour=side<0?'teal':'violet';path(chain([[side*27,0,0],[side*27,52,0],[side*27,52,1.1],[side*27,0,1.1]],true),s,{colour,fill:.48,width:2,closed:true});path(chain([[side*27,0,.85],[side*27,52,.85],[side*27,52,1.1],[side*27,0,1.1]],true),s,{colour,fill:.58,width:1.3,closed:true});}
  // Subtle floor markings provide distance and the approach's fixed position.
  for(const y of [12,18,27,36,45])path(sample([-26,y,.015],[26,y,.015],1),s,{colour:'quiet',opacity:.15,width:.7});
  floorBands(s);
  path(chain([[-27,C.targetY,0],[27,C.targetY,0],[27,C.targetY,1.1],[-27,C.targetY,1.1]],true),s,{colour:'violet',fill:.23,width:1.8,closed:true});
  for(const t of TARGETS){const active=t.id===goal,hit=(state.result??state.pendingResult)?.target===t.id,tone=floorReferences[t.id-1].colour;path(ring(t.x,C.targetY,.012,t.radius*1.12,1.8),s,{colour:tone,fill:hit?.12:.05,width:.8});path(chain([[t.x-t.radius,C.targetY-.02,.08],[t.x+t.radius,C.targetY-.02,.08],[t.x+t.radius,C.targetY-.02,3.4],[t.x-t.radius,C.targetY-.02,3.4]],true),s,{colour:tone,fill:hit?.30:active?.22:.10,width:hit?2.5:active?2:1.2,closed:true});label(String(t.id),[t.x,C.targetY-.04,.85],s,tone,24);}
  paddle(s);shell(s);cockpit();
  const recent=[state.contact&&{...state.contact,tone:'orange'},state.pendingResult&&{...state.pendingResult,tone:state.pendingResult.target?floorReferences[state.pendingResult.target-1].colour:'violet'}].filter(e=>e&&state.time-e.time<IMPACT_SECONDS).at(-1);
  const impact=recent?drawImpactCue(ctx,{width:w,height:h,direction:classifyImpact([-recent.nx,-recent.ny,0],recent.viewYaw),colour:colours[recent.tone],age:state.time-recent.time}):{visible:false};
  renderStats={ballInside:true,paddleCount:1,targetCount:3,paddle:paddleAt(state.time,state.flipAt),camera:s.position,forward:s.forward,shadingMaxAlpha:.58,floorReferences,impact};
}
function feedback(){
  const r=state.result;if(!r)return;
  if(r.kind==='target'){if(r.target===goal)return `Target ${r.target}! That was your chosen target.`;return `Hit ${r.target}. Try ${r.x<TARGETS[goal-1].x?'later':'earlier'} for target ${goal}.`;}
  if(r.kind==='between')return `Between targets. Try ${r.x<TARGETS[goal-1].x?'later':'earlier'} for target ${goal}.`;
  if(state.flipAt===null)return 'No flip. Tap FLIP as the orange paddle approaches.';
  if(!state.contact?.powered)return state.flipAt<(state.contact?.time??2.5)?'Too early — the paddle had finished rising.':'Too late — the ball reached the resting paddle.';
  return 'That shot fell short. Try a different moment on the next approach.';
}
function ui(){
  phase=state.result?'result':running?(state.contact?'shot':'approach'):paused?'paused':'ready';root.dataset.phase=phase;root.dataset.attempt=String(attempt);
  button.disabled=!running||state.flipAt!==null||!!state.contact;button.textContent=state.flipAt!==null?'FLIPPED':'FLIP';
  start.textContent=paused?'Continue':state.result?'Next ball':running?'Restart approach':'Start approach';
  cue.textContent=state.result?(state.result.target?`Target ${state.result.target}`:'Try another shot'):paused?'Paused':running?(state.contact?.powered?'Following your shot':state.flipAt!==null?'Paddle swinging':`Aim for ${goal} · tap once`):'Choose a target, then start';
  if(state.result)result.textContent=feedback();else if(running)result.textContent=state.contact?.powered?'Watch where your shot goes.':`Meet at floor ${goal}. Tap FLIP, the window, or Space before contact.`;
  else if(paused)result.textContent='Approach paused. Continue when you are ready.';
}
function advance(seconds){let steps=Math.round(seconds/C.step);while(steps-->0&&!state.result)stepAttempt(state);if(state.result)running=false;ui();draw();}
function tickTo(now){if(last===null){last=now;return;}accumulator+=Math.min((now-last)/1000,.06);last=now;while(accumulator>=C.step&&running&&!state.result){stepAttempt(state);accumulator-=C.step;}if(state.result)running=false;}
function frame(now){if(!running)return;tickTo(now);ui();draw();if(running)raf=requestAnimationFrame(frame);}
function begin(){cancelAnimationFrame(raf);state=createAttempt();attempt++;running=true;paused=false;last=null;accumulator=0;ui();draw();if(!manual)raf=requestAnimationFrame(frame);}
function press(){if(!running||state.contact||state.result)return false;if(!manual)tickTo(performance.now());const accepted=flip(state);ui();draw();return accepted;}
function pause(){if(!running)return;running=false;paused=true;cancelAnimationFrame(raf);last=null;ui();draw();}
start.addEventListener('click',()=>{if(paused){paused=false;running=true;last=null;ui();if(!manual)raf=requestAnimationFrame(frame);}else begin();});
button.addEventListener('pointerdown',event=>{event.preventDefault();press();});button.addEventListener('click',event=>{if(event.detail===0)press();});
canvas.addEventListener('pointerdown',event=>{event.preventDefault();press();});
window.addEventListener('keydown',event=>{if(event.code==='Space'&&running){event.preventDefault();if(!event.repeat)press();}});
root.querySelectorAll('[data-target]').forEach(button=>button.addEventListener('click',()=>{goal=Number(button.dataset.target);root.querySelectorAll('[data-target]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));if(state.result)result.textContent=feedback();else ui();draw();}));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
function resize(){const rect=canvas.getBoundingClientRect();w=Math.max(1,rect.width);h=Math.max(1,rect.height);dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);palette();draw();}
new ResizeObserver(resize).observe(canvas);matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{palette();draw();});
root.practice={inspect(){return {phase,running,paused,goal,attempt,...structuredClone(state),render:renderStats};},manual(value=true){manual=value;if(value){cancelAnimationFrame(raf);last=null;}},advance,begin,press,pause};
resize();ui();
