import {measure,viewport} from './gesture.mjs';
const $=id=>document.getElementById(id);
const stage=$('stage'), video=$('video'), canvas=$('fx'), ctx=canvas.getContext('2d'), status=$('state'), msg=$('msg'), hint=$('hint');
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v)), smooth=(a,b,k)=>a+(b-a)*k;
let w=1,h=1,dpr=1, stream=null, engine=null, busy=false, demo=true, epoch=0;
let modelInfo=null,lastVideo=-1,lastInfer=0,lastPalm=-1000,last=performance.now(),pointer=null,visible=0,charge=.56,tracking=false;
const orb={x:0,y:0,r:48},aim={x:0,y:0,r:48};let two=false, particles=[];
let seed=1192;const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
const filaments=Array.from({length:27},(_,i)=>({i,p:random()*6.283,k:.55+random()*1.35,a:random()*6.283,b:random()*6.283,j:random()}));
function resize(){
 w=stage.clientWidth;h=stage.clientHeight;dpr=Math.min(devicePixelRatio||1,1.65);
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 if(!orb.x){orb.x=aim.x=w*.5;orb.y=aim.y=h*.48;}
}
new ResizeObserver(resize).observe(stage);resize();
function State(t,tag,tip){
 if(status.textContent!==t)status.textContent=t;
 status.dataset.state=tag;
 if(hint.textContent!==tip)hint.textContent=tip;
}
function cleanup(){
 if(stream) for(const t of stream.getTracks())t.stop();
 stream=null;video.srcObject=null;stage.classList.remove('live');tracking=false;lastVideo=-1;lastPalm=-1000;two=false;
 $('stop').disabled=true;
}
function setDemo(){
 epoch++;busy=false;cleanup();demo=true;$('start').disabled=false;modelInfo=null;
 msg.textContent='Try the effect without a camera, or turn it on to track your hand.';
 State('DEMO · CAMERA OFF','demo','Drag, tap, or use the arrow keys to move the orb.');
}
async function loadEngine(){
 if(engine)return engine;
 const {FilesetResolver,HandLandmarker}=await import('./vendor/vision_bundle.mjs');
 const files=await FilesetResolver.forVisionTasks('./vendor/wasm');
 const options={baseOptions:{modelAssetPath:'./vendor/hand_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.47,minHandPresenceConfidence:.46,minTrackingConfidence:.46};
 engine=await HandLandmarker.createFromOptions(files,options);
 return engine;
}
async function start(){
 if(busy||stream)return;
 if(!navigator.mediaDevices?.getUserMedia){
  msg.textContent='Your browser requires HTTPS for camera access. You can still try the demo.';
  return;
 }
 busy=true;const my=++epoch;demo=false;$('start').disabled=true;$('stop').disabled=false;
 msg.textContent='Allow camera access when your browser asks.';
 State('WAITING FOR PERMISSION','demo','Allow camera access to start.');
 try{
  const cam=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:960},height:{ideal:540},facingMode:'user'},audio:false});
  if(my!==epoch){cam.getTracks().forEach(x=>x.stop());return;}
  stream=cam;video.srcObject=cam;
  cam.getVideoTracks()[0]?.addEventListener('ended',()=>{if(my===epoch)setDemo()});
  await video.play();if(my!==epoch)return;
  stage.classList.add('live');State('LOADING HAND TRACKING','demo','Starting hand tracking in your browser…');
  await loadEngine();if(my!==epoch)return;
  modelInfo='ready';lastVideo=-1;
  msg.textContent='Find good lighting and keep your whole hand in frame.';
  State('CAMERA LIVE','live','Open your palm in front of the camera.');
 }catch(e){
  if(my!==epoch)return;
  cleanup();demo=true;$('start').disabled=false;
  const message={NotAllowedError:'Camera permission was denied. Enable it in your browser’s site settings and try again.',NotFoundError:'No camera found. Connect one or try the demo without a camera.',NotReadableError:'Could not open the camera. Close other apps that may be using it.'}[e.name]||'Hand tracking could not start. Reload the page or try a different up-to-date browser. The demo is still available.';
  State('CAMERA UNAVAILABLE','demo','You can still try the demo without a camera.');
  msg.textContent=message;console.error(e);
 }finally{if(my===epoch)busy=false;}
}
$('start').addEventListener('click',start);$('stop').addEventListener('click',setDemo);$('demo').addEventListener('click',setDemo);
$('mirror').onchange=e=>video.style.transform=e.target.checked?'scaleX(-1)':'none';
$('size').oninput=e=>$('sizeValue').value=e.target.value+'%';
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(stage.requestFullscreen)await stage.requestFullscreen();}catch{}};
if(!stage.requestFullscreen)$('full').hidden=true;
window.addEventListener('pagehide',()=>{setDemo();engine?.close();engine=null;});
function movePointer(e){
 if(!demo||e.target.closest('button'))return;
 const b=stage.getBoundingClientRect();
 pointer={x:clamp(e.clientX-b.left,0,w),y:clamp(e.clientY-b.top,0,h)};
}
stage.addEventListener('pointermove',movePointer);
stage.addEventListener('pointerdown',e=>{
 if(!demo||e.target.closest('button'))return;
 movePointer(e);
 if(e.pointerType==='touch') stage.setPointerCapture?.(e.pointerId);
});
stage.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')pointer=null;});
stage.addEventListener('keydown',e=>{
 const steps={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
 if(!demo||e.target!==stage||!steps[e.key])return;
 e.preventDefault();
 const [x,y]=steps[e.key];
 pointer={x:clamp((pointer?.x??orb.x)+x*24,20,w-20),y:clamp((pointer?.y??orb.y)+y*24,20,h-20)};
});
function detect(t){
 if(!stream||!engine||modelInfo!=='ready'||video.readyState<2||lastVideo===video.currentTime||t-lastInfer<53||document.hidden)return;
 lastVideo=video.currentTime;lastInfer=t;
 try{
  const detected=engine.detectForVideo(video,t).landmarks.map(measure).filter(Boolean);
  const options=detected.filter(x=>x.open).map(c=>{
   let p=viewport(c.p,video.videoWidth,video.videoHeight,w,h,$('mirror').checked);
   return {p,c};
  }).filter(x=>x.p.x>-40&&x.p.x<w+40&&x.p.y>-40&&x.p.y<h+40);
  if(options.length){
   const len=a=>Math.hypot(a.p.x-orb.x,a.p.y-orb.y);
   options.sort((a,b)=>tracking?len(a)-len(b):b.c.size-a.c.size);
   const {p,c}=options[0];
   if(!tracking&&visible<.14){orb.x=p.x;orb.y=p.y;}
   aim.x=p.x;aim.y=p.y;
   aim.r=clamp(c.size*Math.max(w,h)*.39,28,100);lastPalm=t;tracking=true;
   two=options.length===2&&Math.hypot(options[0].p.x-options[1].p.x,options[0].p.y-options[1].p.y)<Math.max(92,aim.r*3.65);
   State(two?'TWO-HAND CHARGE':'PALM DETECTED','locked',two?'Charging faster.':'Move your hand to guide the orb.');
  }else{
   two=false;
   if(detected.length&&detected.some(x=>x.fingers<=1)){tracking=false;lastPalm=-1000;}
   if(t-lastPalm>190){tracking=false;State('CAMERA LIVE','live','Open your palm in front of the camera.');}
  }
 }catch(e){console.error(e);setDemo();msg.textContent='Hand tracking stopped. You can turn the camera back on.';}
}
function gradient(x,y,r,stops){let c=ctx.createRadialGradient(x,y,0,x,y,r);for(let [i,s] of stops)c.addColorStop(i,s);return c;}
const TAU=Math.PI*2;
function project(u,v,curve,t,r){
 const sway=curve.p+t*(.42+curve.j*.3), a=u*TAU;
 const z=Math.sin(a)*curve.k*.69, ax=Math.cos(a)*Math.cos(sway)-z*Math.sin(sway);
 const az=Math.cos(a)*Math.sin(sway)+z*Math.cos(sway), ay=Math.sin(a)*Math.cos(curve.a)*.74;
 const rad=.79+.075*Math.sin(a*4+t*3+curve.b)+.052*Math.sin(a*7-t*2);
 const rr=r*rad*(1+.09*Math.sin(v*3+t));
 return [rr*(ax*.83-ay*.43),rr*(ay*.92+az*.32),az];
}
function ball(t,dt,active){
 const m=visible*(.45+.55*charge), x=orb.x,y=orb.y,r=orb.r*(Number($('size').value)/100)*(.78+.35*charge);
 if(active&&visible>.15&&particles.length<(w<600?75:125)){
  const n=two?4:2;
  for(let i=0;i<n;i++){let a=random()*TAU;particles.push({x:x+Math.cos(a)*r*.59,y:y+Math.sin(a)*r*.59,vx:Math.cos(a)*(48+random()*105),vy:Math.sin(a)*(39+random()*86),life:.28+random()*.42,max:.7,s:1+random()*2.3});}
 }
 ctx.globalCompositeOperation='lighter';
 particles=particles.filter(p=>{
  p.life-=dt;if(p.life<=0)return false;
  const px=p.x,py=p.y;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.99;p.vy*=.988;
  ctx.strokeStyle='rgba(92,190,255,'+(.68*p.life/p.max)+')';ctx.lineWidth=p.s;
  ctx.beginPath();ctx.moveTo(px-p.vx*.023,py-p.vy*.023);ctx.lineTo(p.x,p.y);ctx.stroke();return true;
 });
 if(m<.012)return;
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle=gradient(0,0,r*2.05,[[0,'rgba(69,165,255,'+(.48*m)+')'],[.34,'rgba(38,115,255,'+(.34*m)+')'],[1,'rgba(22,86,221,0)']]);
 ctx.fillRect(-r*2.1,-r*2.1,r*4.2,r*4.2);
 ctx.fillStyle=gradient(-r*.1,-r*.13,r*.89,[[0,'rgba(211,251,255,'+(.81*m)+')'],[.27,'rgba(111,226,255,'+(.68*m)+')'],[.62,'rgba(44,126,247,'+(.44*m)+')'],[1,'rgba(3,88,252,0)']]);
 ctx.beginPath();ctx.arc(0,0,r*.94,0,TAU);ctx.fill();
 for(const f of filaments){
  const n=47+f.i%4*6, alpha=m*(.09+f.j*.24);
  ctx.lineWidth=1+f.j*1.6;ctx.strokeStyle='rgba('+(f.j>.54?'174,242,255':'43,152,255')+','+alpha+')';
  ctx.beginPath();for(let j=0;j<=n;j++){const q=project(j/n,j/n,f,t,r*(.92+f.j*.28));if(j)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);}ctx.stroke();
 }
 ctx.lineCap='round';
 for(let i=0;i<5;i++){
   let a=t*(i%2?3.3:-2.7)+i*TAU/5, e=.45+i*.17;
   ctx.strokeStyle='rgba(162,237,255,'+(.62*m)+')';ctx.lineWidth=(1.6+i*.33);
   ctx.beginPath();ctx.ellipse(0,0,r*(.97+i*.043),r*(.44+i*.09),i*.62,a,a+e);ctx.stroke();
 }
 ctx.restore();
}
function frame(t){
 const dt=clamp((t-last)/1000,.001,.05);last=t;
 detect(t);const active=demo||(!!stream&&tracking&&t-lastPalm<210);
 if(demo){
  const u=t/1000;aim.x=pointer?.x??w*.51+Math.sin(u*.8)*w*.044;aim.y=pointer?.y??h*.46+Math.sin(u*1.27)*h*.034;aim.r=clamp(Math.min(w,h)*.15,44,90);
 }
 const ease=1-Math.exp(-dt*16);
 orb.x=smooth(orb.x,aim.x,ease);orb.y=smooth(orb.y,aim.y,ease);orb.r=smooth(orb.r,aim.r,1-Math.exp(-dt*9));visible=smooth(visible,active?1:0,1-Math.exp(-dt*(active?10:14)));
 charge=clamp(charge+dt*(active?(two?1.98:.66):-2.55));
 $('fill').style.transform='scaleX('+charge.toFixed(3)+')';
 $('meter').setAttribute('aria-valuenow',String(Math.round(charge*100)));
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,w,h);
 ball(t/1000,dt,active);
 requestAnimationFrame(frame);
}

requestAnimationFrame(frame);


const transfer=$('transfer'), transferStatus=$('transfer-status');
function enableTransfer(){transfer.hidden=typeof window.JuanoBridge?.put!=='function';}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',enableTransfer,{once:true});
else enableTransfer();
window.addEventListener('load',enableTransfer,{once:true});
transfer.addEventListener('click',async()=>{
 transfer.disabled=true;
 transferStatus.textContent='Preparing a snapshot…';
 try {
  const shot=document.createElement('canvas');
  shot.width=canvas.width;shot.height=canvas.height;
  const out=shot.getContext('2d'), sw=shot.width, sh=shot.height;
  if(!out||!sw||!sh)throw Error('No image available');
  const bg=out.createRadialGradient(sw*.48,sh*.46,0,sw*.48,sh*.46,Math.max(sw,sh)*.65);
  bg.addColorStop(0,'#102f52');bg.addColorStop(1,'#070f1b');
  out.fillStyle=bg;out.fillRect(0,0,sw,sh);
  if(stream && video.readyState>=2 && video.videoWidth && video.videoHeight){
    const vw=video.videoWidth,vh=video.videoHeight;
    const s=Math.max(sw/vw,sh/vh);
    out.save();
    if($('mirror').checked){out.translate(sw,0);out.scale(-1,1);}
    out.drawImage(video,(sw-vw*s)/2,(sh-vh*s)/2,vw*s,vh*s);
    out.restore();
  }
  out.drawImage(canvas,0,0,sw,sh);
  const blob=await new Promise(resolve=>shot.toBlob(resolve,'image/png'));
  if(!blob)throw Error('No snapshot available');
  const ok=await window.JuanoBridge.put(blob,'energia-manos');
  if(ok===false)throw Error('Snapshot could not be saved');
  setDemo();
  location.href='../retrato-angel/';
 }catch(e){
  transfer.disabled=false;
  transferStatus.textContent='Could not transfer the snapshot. Try again in this browser.';
 }
});
