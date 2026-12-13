import {advanceHeading} from './travel-heading.mjs?v=070e8314dd84';
export const TABLE=Object.freeze({step:1/960,radius:.23/3.5,length:2,pivotX:2.25,pivotY:2.72,rest:-.38,raised:.95,gravity:6,maxSpeed:13,worldSpeed:.88,scale:3.5,straightEnd:19.5,top:24.2,bottom:.4,halfWidth:4.7});
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
const upperRight={side:1,id:'upper-right',pivotX:3.55,pivotY:17.45,length:1.65,rest:-.85};
export function paddleGeometry(side,angle,{pivotX=TABLE.pivotX,pivotY=TABLE.pivotY,length=TABLE.length}={}){
 const pivot=[side*pivotX,pivotY],end=[pivot[0]+Math.cos(angle)*length,pivot[1]+Math.sin(angle)*length],profile=[];
 for(let i=0;i<=12;i++){const a=angle+Math.PI/2-i*Math.PI/12;profile.push([end[0]+Math.cos(a)*.16,end[1]+Math.sin(a)*.16]);}
 for(let i=0;i<=12;i++){const a=angle-Math.PI/2-i*Math.PI/12;profile.push([pivot[0]+Math.cos(a)*.24,pivot[1]+Math.sin(a)*.24]);}
 return {pivot,end,profile};
}
export function sweepBall(x,y,dx,dy,colliders,radius=TABLE.radius,gateClosed=true){
 let best=null;
 const accept=(u,nx,ny,c)=>{if(u>=-1e-8&&u<=1&&dx*nx+dy*ny< -1e-10&&(!best||u<best.u))best={u:Math.max(0,u),nx,ny,collider:c};};
 function circle(cx,cy,r,c){const ox=x-cx,oy=y-cy,a=dx*dx+dy*dy,b=ox*dx+oy*dy,z=ox*ox+oy*oy-r*r,d=b*b-a*z;if(a<1e-16||d<0)return;const u=(-b-Math.sqrt(d))/a;if(u< -1e-8||u>1)return;accept(u,(ox+dx*u)/r,(oy+dy*u)/r,c);}
 for(const c of colliders){if(c.kind==='launch-gate'&&!gateClosed)continue;const r=radius+c.r;if(c.type==='circle'){circle(c.x,c.y,r,c);continue;}
  const [ax,ay]=c.a,[bx,by]=c.b,len=Math.hypot(bx-ax,by-ay),tx=(bx-ax)/len,ty=(by-ay)/len,nx=-ty,ny=tx,start=(x-ax)*nx+(y-ay)*ny,delta=dx*nx+dy*ny;
  for(const side of [-1,1]){if(Math.abs(delta)<1e-12)continue;const u=(side*r-start)/delta,along=(x+dx*u-ax)*tx+(y+dy*u-ay)*ty;if(along>=0&&along<=len)accept(u,nx*side,ny*side,c);}
  circle(ax,ay,r,c);circle(bx,by,r,c);
 }
 return best;
}
function nearestPaddle(ball,paddle){
 const {pivot,profile}=paddleGeometry(paddle.side,paddle.angle,paddle);let best=null,inside=false;
 for(let i=0,j=profile.length-1;i<profile.length;j=i++){
  const a=profile[j],b=profile[i],dx=b[0]-a[0],dy=b[1]-a[1],u=clamp(((ball.x-a[0])*dx+(ball.y-a[1])*dy)/(dx*dx+dy*dy)),x=a[0]+u*dx,y=a[1]+u*dy,d=Math.hypot(ball.x-x,ball.y-y);
  if(!best||d<best.distance){const length=Math.hypot(dx,dy);best={x,y,distance:d,outX:-dy/length,outY:dx/length,pivot};}
  if((a[1]>ball.y)!==(b[1]>ball.y)&&ball.x<(b[0]-a[0])*(ball.y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return {...best,inside};
}
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
export function createTableGame(colliders,{rate=TABLE.worldSpeed/TABLE.scale,gravity=TABLE.gravity,recordTrace=true}={}){
 const inputs=[],events=[],trace=[];let cursor=0,s,fixture=null;
 const scoreCooldown=new Map();
 function reset(clearInputs=true){if(clearInputs)inputs.length=0;cursor=0;events.length=0;trace.length=0;scoreCooldown.clear();s={t:0,x:4.35,y:1.6,vx:0,vy:0,yaw:Math.PI,travelYaw:Math.PI,lastHit:-10,orientation:[0,0,0,1],distanceTravelled:0,phase:'shooter-lane',guided:true,gateClosed:false,drained:false,paddleHits:0,poweredHits:0,bumperHits:0,score:0,targetMask:0,completedBanks:0,clownHits:0,lastAward:null,capture:null,captures:0,paddles:[{side:-1,id:'manual--1'},{side:1,id:'manual-1'},upperRight].map(p=>({...p,angle:p.side<0?TABLE.rest:Math.PI-(p.rest??TABLE.rest),omega:0,held:false}))};if(fixture)Object.assign(s,structuredClone(fixture));events.push({t:0,kind:'launch'});trace.push(structuredClone(s));return s;}
 function control(side,down,t=s.t){if(s.drained)return false;const future=inputs.findIndex(e=>e.t>t);if(future>=0){inputs.splice(future);cursor=Math.min(cursor,inputs.length);}const last=inputs.findLast(e=>e.side===side&&e.t<=t);if((last?.down??false)===down)return false;inputs.push({t,side,down});inputs.sort((a,b)=>a.t-b.t);return true;}
 function eventHit(c,nx,ny,before,after,extra={}){
  s.lastHit=s.t;
  let points=0,bonus=0;
  // Award only on an actual incoming collision; contact chatter cannot farm
  // points. A completed bank lights all six targets again for another round.
  if(c.kind!=='saucer'&&c.points&&before<-.22&&s.t-(scoreCooldown.get(c.id)??-Infinity)>.24*rate){
   scoreCooldown.set(c.id,s.t);points=c.points;
   if(c.kind==='target'&&Number.isInteger(c.targetIndex)){
    s.targetMask|=1<<c.targetIndex;
    if(s.targetMask===63){bonus=2000;s.completedBanks++;s.targetMask=0;}
   }
   if(c.kind==='clown')s.clownHits++;
   s.score+=points+bonus;
   s.lastAward={t:s.t,points:points+bonus,label:bonus?'Target bank bonus':c.label??c.kind,tone:c.tone};
   events.push({t:s.t,kind:'score',id:c.id,points,bonus,total:s.score,label:s.lastAward.label});
  }
  events.push({t:s.t,kind:'collision',obstacle:c.kind,id:c.id,tone:c.tone,x:s.x,y:s.y,vx:s.vx,vy:s.vy,nx,ny,viewYaw:s.yaw,beforeNormalSpeed:before,afterNormalSpeed:after,points,bonus,...extra});
 }
 // The cup is a one-way trigger. Sweep tests only accept incoming crossings,
 // so the kick from its centre can leave without re-triggering the rim.
 function catchBall(c,nx,ny,before){
  s.guided=false;s.phase='captured';s.captures++;
  s.capture={id:c.id,start:s.t,fromX:s.x,fromY:s.y,ticks:0,points:0};
  s.vx=s.vy=0;
  eventHit(c,nx,ny,before,0);
  events.push({t:s.t,kind:'capture',id:c.id});
 }
 function updateCup(){
  const lock=s.capture,c=colliders.find(o=>o.id===lock.id);
  const elapsed=(s.t-lock.start)/rate,u=clamp(elapsed/.26),ease=1-(1-u)**3;
  s.x=lock.fromX+(c.x-lock.fromX)*ease;s.y=lock.fromY+(c.y-lock.fromY)*ease;
  s.travelYaw=advanceHeading(s.travelYaw,c.kickX,c.kickY);
  // Ten lamp pulses over two seconds, then a short beat before firing.
  const ticks=Math.min(10,Math.floor((elapsed-.06)/.2));
  if(ticks>lock.ticks){
   const points=c.jackpot/10;
   lock.ticks++;lock.points+=points;s.score+=points;
   s.lastAward={t:s.t,points:lock.points,label:c.label,tone:c.tone};
   events.push({t:s.t,kind:'score',id:c.id,points,bonus:0,total:s.score,label:c.label});
  }
  if(elapsed>=2.35){
   s.capture=null;s.phase='table';s.vx=c.kickX;s.vy=c.kickY;
   const speed=Math.hypot(s.vx,s.vy);
   eventHit(c,s.vx/speed,s.vy/speed,0,speed,{kick:true});
   events.push({t:s.t,kind:'eject',id:c.id});
  }
 }
 function step(){
  if(s.drained)return;const dt=TABLE.step,previous={x:s.x,y:s.y};s.t+=dt;
  while(cursor<inputs.length&&inputs[cursor].t<=s.t+1e-10){const e=inputs[cursor++];for(const p of s.paddles)if(p.side===e.side)p.held=e.down;}
  for(const p of s.paddles){const rest=p.rest??TABLE.rest,up=p.side<0?TABLE.raised:Math.PI-TABLE.raised,down=p.side<0?rest:Math.PI-rest,target=p.held?up:down,change=clamp(target-p.angle,-(TABLE.raised-rest)/(.35*rate)*dt,(TABLE.raised-rest)/(.35*rate)*dt);p.angle+=change;p.omega=change/dt;}
  if(s.capture)updateCup();
  else moveBall(dt);
  finishStep(dt,previous);
 }
 function moveBall(dt){
  let dx,dy;
  if(s.guided&&s.t===dt){
   eventHit({kind:'plunger',id:'plunger',tone:'gold'},0,1,-10,0);
  }
  if(s.guided){const straight=TABLE.straightEnd-1.6,radius=4.35,acceleration=.2,v=(15.5-1.6+radius*2.3)/(2.4-acceleration/2),distance=s.t<acceleration?v*s.t*s.t/(2*acceleration):v*(s.t-acceleration/2),speed=s.t<acceleration?v*s.t/acceleration:v;
   let x,y;if(distance<straight){x=4.35;y=1.6+distance;s.vx=0;s.vy=speed;s.phase='shooter-lane';}else{const a=clamp((distance-straight)/radius,0,2.3);x=radius*Math.cos(a);y=TABLE.straightEnd+radius*Math.sin(a);s.vx=-Math.sin(a)*speed;s.vy=Math.cos(a)*speed;s.phase='top-arc';}dx=x-s.x;dy=y-s.y;
  }else{
   // A steeper upper section eases in for slow rolls only. Leave fast shots
   // and the calibrated approaches to both lower flippers unchanged.
   const slope=clamp((s.y-10)/3)*clamp((4.5-Math.hypot(s.vx,s.vy))/2.5);
   s.vy-=gravity*(1+1.5*slope)*dt;
   dx=s.vx*dt;dy=s.vy*dt;s.phase='table';
  }
  s.travelYaw=advanceHeading(s.travelYaw,s.vx,s.vy);
  let remaining=dt;
  for(let pass=0;pass<8;pass++){
   const hit=sweepBall(s.x,s.y,dx,dy,colliders,TABLE.radius,s.gateClosed);
   if(!hit){s.x+=dx;s.y+=dy;break;}
   const {u,nx,ny,collider:c}=hit;
   s.x+=dx*u+nx*.00002;s.y+=dy*u+ny*.00002;
   const before=s.vx*nx+s.vy*ny;
   if(c.kind==='saucer'){catchBall(c,nx,ny,before);return;}
   const restitution=c.kind==='wall'?.82:c.kind==='slingshot'?.88:.92;
   s.vx-=(1+restitution)*before*nx;s.vy-=(1+restitution)*before*ny;
   if(c.kind==='bumper'){
    const kick=c.y>13?Math.max(1,5+.92*before):1;
    s.vx+=nx*kick;s.vy+=ny*kick;s.bumperHits++;
   }
   // A slow ball on the flat back of the stand-up needs a lateral release.
   if(c.kind==='clown'&&ny>.9&&Math.hypot(s.vx,s.vy)<3){
    s.vx=(Math.sign(s.vx)||Math.sign(s.x)||1)*4;
   }
   eventHit(c,nx,ny,before,s.vx*nx+s.vy*ny);
   s.guided=false;s.phase='table';s.travelYaw=advanceHeading(s.travelYaw,s.vx,s.vy);
   remaining*=1-u;dx=s.vx*remaining;dy=s.vy*remaining;if(remaining<1e-10)break;
  }
  if(s.y>TABLE.straightEnd+1.1)s.gateClosed=true;
  if(!s.guided)for(const p of s.paddles){
   if(Math.abs(s.y-(p.pivotY??TABLE.pivotY))>(p.length??TABLE.length)+.35)continue;
   const q=nearestPaddle(s,p);if(q.distance>=TABLE.radius&&!q.inside)continue;let nx=q.inside?q.outX:(s.x-q.x)/(q.distance||1),ny=q.inside?q.outY:(s.y-q.y)/(q.distance||1);const penetration=q.inside?TABLE.radius+q.distance:TABLE.radius-q.distance;s.x+=nx*(penetration+.00001);s.y+=ny*(penetration+.00001);const surface={vx:-p.omega*(q.y-q.pivot[1]),vy:p.omega*(q.x-q.pivot[0])},into=(s.vx-surface.vx)*nx+(s.vy-surface.vy)*ny;if(into<0){const before=s.vx*nx+s.vy*ny;s.vx-=1.68*into*nx;s.vy-=1.68*into*ny;const powered=p.omega*p.side<-.01;s.paddleHits++;if(powered)s.poweredHits++;const c={kind:'flipper',id:p.id,tone:p.side<0?'leftFlipper':'rightFlipper'};eventHit(c,nx,ny,before,s.vx*nx+s.vy*ny,{side:p.side,powered,angle:p.angle,omega:p.omega,contactX:q.x,contactY:q.y});events.push({t:s.t,kind:'flipper',id:p.id,side:p.side,x:s.x,y:s.y,powered});s.travelYaw=advanceHeading(s.travelYaw,s.vx,s.vy);}}
  // Let a strike carry the ball clear of the moving rubber. An instant speed
  // clamp would leave it slower than the paddle and push it repeatedly instead
  // of releasing a clean shot. Excess shot speed settles over 0.25 real seconds.
  const speed=Math.hypot(s.vx,s.vy);if(speed>TABLE.maxSpeed){const settled=Math.min(90,TABLE.maxSpeed+(speed-TABLE.maxSpeed)*Math.exp(-dt/(.25*rate)));s.vx*=settled/speed;s.vy*=settled/speed;}
 }
 function finishStep(dt,previous){
  s.yaw+=clamp((s.travelYaw-s.yaw)*(1-Math.exp(-dt/(.22*rate))),-Math.PI/2/rate*dt,Math.PI/2/rate*dt);
  const distance=Math.hypot(s.x-previous.x,s.y-previous.y)*TABLE.scale;if(distance>0){const ax=-(s.y-previous.y),ay=s.x-previous.x,length=Math.hypot(ax,ay),half=distance/.23*.045/2,q=[ax/length*Math.sin(half),ay/length*Math.sin(half),0,Math.cos(half)],next=qmul(q,s.orientation),norm=Math.hypot(...next);s.orientation=next.map(v=>v/norm);s.distanceTravelled+=distance;}
  // Below the flippers is a lost ball, not a second walled playfield in which
  // the player has no controls. End before the decorative bottom rail rebounds it.
  if(!s.guided&&s.y<1.65){s.drained=true;s.phase='drained';events.push({t:s.t,kind:'drain'});}
  if(recordTrace)trace.push(structuredClone(s));
  // Seeking rebuilds from input transitions. Keep a small event window for rendering.
  else if(events.length>1024)events.splice(0,512);
 }
 function seek(t){if(t<s.t-TABLE.step){reset(false);}while(s.t+TABLE.step<=t+1e-9&&!s.drained)step();return s;}
 reset();
 return {get state(){return s;},inputs,events,trace,control,seek,reset(){fixture=null;return reset();},fixture(value){fixture=structuredClone(value);reset();return s;},geometry:paddleGeometry,rate,step};
}
