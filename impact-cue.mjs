const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const IMPACT_SECONDS=.80;
export const FRONT_IMPACT_SECONDS=.50;
const rimBuffers=new WeakMap();
// Source points from the ball towards the touching object. Capture the yaw at
// contact, rather than reclassifying the cue while the camera turns afterwards.
export function classifyImpact(source,yaw){
  const length=Math.hypot(...source);if(length<1e-9)return null;
  const x=source[0]/length,y=source[1]/length,z=(source[2]||0)/length;
  const side=x*Math.cos(yaw)-y*Math.sin(yaw),front=x*Math.sin(yaw)+y*Math.cos(yaw);
  const centred=Math.hypot(side,z)<1e-6;
  return {kind:front<0?(centred?'rear-ring':'rear-rim'):(centred?'front-wash':'front-patch'),side,up:z,front,bearing:Math.atan2(side,front),yaw};
}
export function rimPosition(bearing,b,mirror=false){
  const angle=bearing+(mirror?Math.PI:0),hw=(b.right-b.left)/2,hh=(b.bottom-b.top)/2,dx=Math.sin(angle)*hw,dy=-Math.cos(angle)*hh,r=Math.min(b.radius,hw,hh);
  let distance=1/Math.max(Math.abs(Math.sin(angle)),Math.abs(Math.cos(angle)));
  if(Math.abs(dx*distance)>hw-r&&Math.abs(dy*distance)>hh-r){
    const cx=Math.sign(dx)*(hw-r),cy=Math.sign(dy)*(hh-r),along=dx*cx+dy*cy;
    const length2=dx*dx+dy*dy;distance=(along+Math.sqrt(Math.max(0,along*along-length2*(cx*cx+cy*cy-r*r))))/length2;
  }
  return {x:(b.left+b.right)/2+dx*distance,y:(b.top+b.bottom)/2+dy*distance};
}
export function drawImpactCue(ctx,{width,height,direction,colour,age,strength=1,bounds,rearMirror=false}){
  if(!direction)return {visible:false};
  const rear=direction.kind.startsWith('rear'),duration=rear?IMPACT_SECONDS:FRONT_IMPACT_SECONDS,hold=rear?.28:.12;
  if(age<0||age>=duration)return {visible:false};
  const envelope=clamp(age/.022)*Math.pow(clamp((duration-age)/(duration-hold)),1.2),power=clamp(strength,rear?.85:.60,1);
  const b=bounds||{left:width*.012,top:height*.012,right:width*.988,bottom:height*.946,radius:Math.min(width*.12,height*.2)};
  const bw=b.right-b.left,bh=b.bottom-b.top,thickness=height*.15;
  ctx.save();ctx.beginPath();ctx.roundRect(b.left,b.top,bw,bh,b.radius);ctx.clip();
  ctx.fillStyle=colour;const canonical=ctx.fillStyle;
  const clear=/^#[0-9a-f]{6}$/i.test(canonical)?canonical+'00':canonical.startsWith('rgb(')?canonical.replace('rgb(','rgba(').replace(')',',0)'):`color-mix(in srgb, ${colour} 0%, transparent)`;
  function edge(target,x0,y0,x1,y1,x,y,w,h,alpha){const gradient=target.createLinearGradient(x0,y0,x1,y1);gradient.addColorStop(0,colour);gradient.addColorStop(2/3,colour);gradient.addColorStop(1,clear);target.fillStyle=gradient;target.globalAlpha=alpha;target.fillRect(x,y,w,h);}
  function ring(target,alpha){
    edge(target,b.left,0,b.left+thickness,0,b.left,b.top,thickness,bh,alpha);
    edge(target,b.right,0,b.right-thickness,0,b.right-thickness,b.top,thickness,bh,alpha);
    edge(target,0,b.top,0,b.top+thickness,b.left,b.top,bw,thickness,alpha);
    edge(target,0,b.bottom,0,b.bottom-thickness,b.left,b.bottom-thickness,bw,thickness,alpha);
  }
  let anchor=null;
  if(direction.kind.startsWith('rear')){
    if(direction.kind==='rear-ring')ring(ctx,.90*envelope*power);
    else{
      anchor=rimPosition(direction.bearing,b,rearMirror);
      let buffer=rimBuffers.get(ctx);if(!buffer){buffer=ctx.canvas.ownerDocument?.createElement('canvas')??new OffscreenCanvas(width,height);rimBuffers.set(ctx,buffer);}
      const pixelWidth=Math.max(1,Math.ceil(width)),pixelHeight=Math.max(1,Math.ceil(height));if(buffer.width!==pixelWidth||buffer.height!==pixelHeight){buffer.width=pixelWidth;buffer.height=pixelHeight;}
      const mask=buffer.getContext('2d');mask.setTransform(1,0,0,1,0,0);mask.globalCompositeOperation='source-over';mask.clearRect(0,0,buffer.width,buffer.height);ring(mask,1);
      // A continuously positioned soft spot masks the depth-faded rim. There is
      // no edge/quadrant selection, so neighbouring angles move the glow smoothly.
      mask.save();mask.globalCompositeOperation='destination-in';mask.globalAlpha=1;mask.translate(anchor.x,anchor.y);mask.scale(Math.max(thickness*2,bw*.38),Math.max(thickness*2,bh*.60));
      const spot=mask.createRadialGradient(0,0,0,0,0,1);spot.addColorStop(0,'#ffffffff');spot.addColorStop(.45,'#ffffffff');spot.addColorStop(1,'#ffffff00');mask.fillStyle=spot;mask.fillRect(-10,-10,20,20);mask.restore();mask.globalCompositeOperation='source-over';
      ctx.globalAlpha=.90*envelope*power;ctx.drawImage(buffer,0,0,width,height);
    }
  }else if(direction.kind==='front-wash'){
    ctx.globalAlpha=.68*envelope*power;ctx.fillStyle=colour;ctx.fillRect(b.left,b.top,bw,bh);
  }else{
    const cx=(b.left+b.right)/2+clamp(direction.bearing/(Math.PI/2),-1,1)*bw*.46,cy=(b.top+b.bottom)/2-direction.up*bh*.43;
    ctx.translate(cx,cy);ctx.scale(bw*.43,bh*.62);const gradient=ctx.createRadialGradient(0,0,0,0,0,1);gradient.addColorStop(0,colour);gradient.addColorStop(.25,colour);gradient.addColorStop(1,clear);ctx.globalAlpha=.85*envelope*power;ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();
  }
  const baseOpacity=rear?.90:direction.kind==='front-wash'?.68:.85;
  ctx.restore();return {visible:true,kind:direction.kind,side:direction.side,up:direction.up,bearing:direction.bearing,anchor,rearMirror,colour,age,duration,thickness,solidDepth:height*.10,opacity:baseOpacity*envelope*power};
}
