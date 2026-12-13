import {advanceHeading} from './travel-heading.mjs?v=070e8314dd84';
export const CONFIG=Object.freeze({step:1/480,ballRadius:.23,pivot:{x:-5.8,y:4},length:7.6,baseRadius:.45,tipRadius:.30,restAngle:-.28,raisedAngle:.78,upTime:.42,holdTime:.10,downTime:.46,gravity:.65,restitution:.55,targetY:48,tableHalfWidth:27});
export const TARGETS=Object.freeze([{id:1,x:-17,radius:4.4},{id:2,x:-4,radius:4.4},{id:3,x:9,radius:4.4}]);
export function paddleAt(time,flipAt){
  const c=CONFIG,age=flipAt===null?-1:time-flipAt,span=c.raisedAngle-c.restAngle;
  let angle=c.restAngle,omega=0;
  if(age>=0&&age<c.upTime){angle+=span*age/c.upTime;omega=span/c.upTime;}
  else if(age>=c.upTime&&age<c.upTime+c.holdTime)angle=c.raisedAngle;
  else if(age>=c.upTime+c.holdTime&&age<c.upTime+c.holdTime+c.downTime){angle=c.raisedAngle-span*(age-c.upTime-c.holdTime)/c.downTime;omega=-span/c.downTime;}
  return {angle,omega,end:{x:c.pivot.x+Math.cos(angle)*c.length,y:c.pivot.y+Math.sin(angle)*c.length}};
}
export function createAttempt(){return {time:0,ball:{x:-.8,y:17,vx:.6,vy:-4},flipAt:null,contact:null,pendingResult:null,result:null,path:[{t:0,x:-.8,y:17}],orientation:[0,0,0,1],yaw:Math.atan2(.6,-4),travelYaw:Math.atan2(.6,-4)};}
export function flip(state){if(state.result||state.flipAt!==null)return false;state.flipAt=state.time;return true;}
export function stepAttempt(s,dt=CONFIG.step){
  if(s.result)return s;
  const c=CONFIG,b=s.ball,previous={x:b.x,y:b.y},paddle=paddleAt(s.time+dt,s.flipAt);
  s.time+=dt;b.vy-=c.gravity*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
  s.travelYaw=advanceHeading(s.travelYaw,b.vx,b.vy);
  if(!s.contact){
    const dx=paddle.end.x-c.pivot.x,dy=paddle.end.y-c.pivot.y;
    const u=Math.max(0,Math.min(1,((b.x-c.pivot.x)*dx+(b.y-c.pivot.y)*dy)/(c.length*c.length)));
    const q={x:c.pivot.x+u*dx,y:c.pivot.y+u*dy},rx=b.x-q.x,ry=b.y-q.y,d=Math.hypot(rx,ry),r=c.ballRadius+c.baseRadius+(c.tipRadius-c.baseRadius)*u;
    if(d<r&&d>1e-8){
      const nx=rx/d,ny=ry/d,surface={x:-paddle.omega*(q.y-c.pivot.y),y:paddle.omega*(q.x-c.pivot.x)};
      const into=(b.vx-surface.x)*nx+(b.vy-surface.y)*ny;
      b.x=q.x+nx*(r+.0001);b.y=q.y+ny*(r+.0001);
      if(into<0){
        b.vx-=(1+c.restitution)*into*nx;b.vy-=(1+c.restitution)*into*ny;
        s.contact={time:s.time,x:b.x,y:b.y,u,nx,ny,viewYaw:s.yaw,impactSpeed:-into,angle:paddle.angle,omega:paddle.omega,powered:paddle.omega>.05,vx:b.vx,vy:b.vy};
      }
    }
  }
  const speed=Math.hypot(b.vx,b.vy);s.travelYaw=advanceHeading(s.travelYaw,b.vx,b.vy);
  s.yaw+=Math.max(-Math.PI/2*dt,Math.min(Math.PI/2*dt,(s.travelYaw-s.yaw)*(1-Math.exp(-dt/.22))));
  const axis=speed>1e-8?[-b.vy/speed,b.vx/speed,0]:[1,0,0],half=speed*dt/c.ballRadius*.035/2,a=[...axis.map(v=>v*Math.sin(half)),Math.cos(half)],q=s.orientation;
  const next=[a[3]*q[0]+a[0]*q[3]+a[1]*q[2]-a[2]*q[1],a[3]*q[1]-a[0]*q[2]+a[1]*q[3]+a[2]*q[0],a[3]*q[2]+a[0]*q[1]-a[1]*q[0]+a[2]*q[3],a[3]*q[3]-a[0]*q[0]-a[1]*q[1]-a[2]*q[2]],length=Math.hypot(...next);
  s.orientation=next.map(v=>v/length);
  const contactY=c.targetY-c.ballRadius;
  if(s.pendingResult){if(s.time>=s.pendingResult.time+.6)s.result={...s.pendingResult};}
  else if(b.y>=contactY&&previous.y<contactY){
    const u=(contactY-previous.y)/(b.y-previous.y),x=previous.x+(b.x-previous.x)*u,hit=TARGETS.find(t=>Math.abs(x-t.x)<=t.radius+c.ballRadius);
    b.x=x;b.y=contactY;b.vx*=.18;b.vy=-Math.abs(b.vy)*.22;
    // Rebound gently; the weighted view keeps following the physical turn.
    s.travelYaw=advanceHeading(s.travelYaw,b.vx,b.vy);
    s.pendingResult={kind:hit?'target':'between',target:hit?.id??null,x,time:s.time,nx:0,ny:-1,viewYaw:s.yaw};
  }else if(b.y<1||Math.abs(b.x)>c.tableHalfWidth||s.time>12||(s.contact&&b.vy<0&&b.y>7))s.result={kind:s.contact?.powered?'short':'miss',target:null,x:b.x,time:s.time};
  if(s.path.length===1||s.time-s.path.at(-1).t>1/60||s.result)s.path.push({t:s.time,x:b.x,y:b.y});
  return s;
}
export function simulate(flipTime=null){const s=createAttempt();while(!s.result){if(flipTime!==null&&s.time>=flipTime&&s.flipAt===null)flip(s);stepAttempt(s);}return s;}
