import {classifyImpact,drawImpactCue,IMPACT_SECONDS} from './impact-cue.mjs?v=5bd84cd3498e';
const root=document.querySelector('#impact-preview'),canvas=root.querySelector('[data-view]'),ctx=canvas.getContext('2d'),dial=root.querySelector('[data-dial]'),dialCtx=dial.getContext('2d'),slider=root.querySelector('[data-angle]'),label=root.querySelector('[data-label]'),angleLabel=root.querySelector('[data-angle-label]');
let angle=135,start=0,raf=0,width=1,height=1,dpr=1,lastStats={visible:false},dragging=false;
const source=degrees=>{const a=degrees*Math.PI/180;return [Math.sin(a),Math.cos(a),0];};
function text(){const radians=angle*Math.PI/180,rear=Math.cos(radians)<0,centred=Math.abs(Math.sin(radians))<1e-6;return `${rear?'Rear':'Front'} ${centred?'centre':Math.sin(radians)>0?'right':'left'} · ${angle.toFixed(1)}°`;}
function drawDial(){
 const rect=dial.getBoundingClientRect(),size=Math.max(1,rect.width),css=getComputedStyle(document.documentElement),blue=css.getPropertyValue('--blue').trim(),quiet=css.getPropertyValue('--quiet').trim(),ink=css.getPropertyValue('--ink').trim();
 if(dial.width!==Math.round(size*dpr)||dial.height!==Math.round(size*dpr)){dial.width=dial.height=Math.round(size*dpr);}dialCtx.setTransform(dpr,0,0,dpr,0,0);dialCtx.clearRect(0,0,size,size);
 const c=size/2,r=size*.34,p=source(angle);dialCtx.strokeStyle=quiet;dialCtx.globalAlpha=.4;dialCtx.lineWidth=1.3;dialCtx.beginPath();dialCtx.arc(c,c,r,0,Math.PI*2);dialCtx.stroke();dialCtx.globalAlpha=1;
 dialCtx.strokeStyle=ink;dialCtx.beginPath();dialCtx.moveTo(c,c+6);dialCtx.lineTo(c,c-9);dialCtx.lineTo(c-4,c-4);dialCtx.moveTo(c,c-9);dialCtx.lineTo(c+4,c-4);dialCtx.stroke();
 dialCtx.strokeStyle=blue;dialCtx.beginPath();dialCtx.moveTo(c,c);dialCtx.lineTo(c+p[0]*r,c-p[1]*r);dialCtx.stroke();dialCtx.fillStyle=blue;dialCtx.beginPath();dialCtx.arc(c+p[0]*r,c-p[1]*r,5,0,Math.PI*2);dialCtx.fill();
 dialCtx.font='10px system-ui';dialCtx.textAlign='center';dialCtx.fillStyle=quiet;dialCtx.fillText('FRONT',c,10);dialCtx.fillText('BACK',c,size-2);
}
function draw(age=1){
 const css=getComputedStyle(document.documentElement),bg=css.getPropertyValue('--bg').trim(),blue=css.getPropertyValue('--blue').trim(),quiet=css.getPropertyValue('--quiet').trim();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);ctx.strokeStyle=quiet;ctx.lineWidth=1;ctx.globalAlpha=.18;
 for(let i=1;i<7;i++){const y=height*(.48+i*.065);ctx.beginPath();ctx.moveTo(width*.04,y);ctx.quadraticCurveTo(width*.5,y+height*.025,width*.96,y);ctx.stroke();}
 ctx.globalAlpha=.4;ctx.beginPath();ctx.roundRect(width*.012,height*.012,width*.976,height*.934,Math.min(width*.12,height*.2));ctx.stroke();ctx.globalAlpha=1;
 lastStats=drawImpactCue(ctx,{width,height,direction:classifyImpact(source(angle),0),colour:blue,age});drawDial();
}
function select(degrees){angle=((degrees%360)+360)%360;slider.value=String(angle);angleLabel.textContent=`${angle.toFixed(1)}°`;label.textContent=text();}
function frame(now){const age=(now-start)/1000;draw(age);if(age<IMPACT_SECONDS)raf=requestAnimationFrame(frame);}
function hold(degrees){cancelAnimationFrame(raf);select(degrees);draw(.04);}
function release(){start=performance.now()-40;cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);}
function fromPointer(event){const r=dial.getBoundingClientRect(),dx=event.clientX-r.left-r.width/2,dy=event.clientY-r.top-r.height/2;return Math.atan2(dx,-dy)*180/Math.PI;}
dial.addEventListener('pointerdown',event=>{event.preventDefault();dragging=true;dial.setPointerCapture(event.pointerId);hold(fromPointer(event));});
dial.addEventListener('pointermove',event=>{if(dragging)hold(fromPointer(event));});
function endDrag(){if(!dragging)return;dragging=false;release();}
dial.addEventListener('pointerup',endDrag);dial.addEventListener('pointercancel',endDrag);
slider.addEventListener('pointerdown',()=>{dragging=true;});slider.addEventListener('input',()=>{hold(Number(slider.value));if(!dragging)release();});slider.addEventListener('change',()=>{dragging=false;release();});slider.addEventListener('pointercancel',endDrag);
canvas.addEventListener('pointerdown',()=>{hold(angle);release();});
new ResizeObserver(()=>{const rect=canvas.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);draw();}).observe(canvas);
root.preview={inspect(){return {angle,stats:lastStats,width,height};},hold};
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);draw();}});
select(angle);
