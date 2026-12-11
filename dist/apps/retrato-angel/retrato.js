'use strict';

const $=s=>document.getElementById(s), c=$('lienzo'), ctx=c.getContext('2d');
const W=c.width,H=c.height;
const vals={escala:100,px:0,py:0,alas:100,altura:0};
const inputs=Object.keys(vals);
const photoLayer=document.createElement('canvas');
photoLayer.width=W;photoLayer.height=H;
const photoCtx=photoLayer.getContext('2d');
let portraitDirty=true,flowerLayer=null,photo=null,loadKey=0,clock=0,lastTime=null,frame=0,paused=window.matchMedia('(prefers-reduced-motion: reduce)').matches,recording=false;
const status=text=>{$('aviso').textContent=text;};
function curve(g,p){
 g.beginPath();g.moveTo(...p[0]);
 for(let i=1;i<p.length;i++)g.bezierCurveTo(...p[i]);
 g.closePath();
}
function rgba(value,alpha){return 'rgba('+value+','+alpha+')';}
function plume(g,x,y,ang,len,width,hue,shade){
 g.save();g.translate(x,y);g.rotate(ang);
 const wash=g.createLinearGradient(0,-width*.45,len*.96,width*.4);
 wash.addColorStop(0,shade?'#68586d':'#98798a');
 wash.addColorStop(.32,shade?'#a38ba1':'#d5b7be');
 wash.addColorStop(.7,shade?'#dbc9cf':'#f9e5dc');wash.addColorStop(1,'#fff5e5');
 curve(g,[[0,0],[len*.27,-width*.72,len*.69,-width*.65,len,-width*.14],[len*.85,width*.45,len*.44,width*.68,0,0]]);
 g.fillStyle=wash;g.fill();
 g.strokeStyle=rgba('255,232,220',shade?.28:.62);g.lineWidth=1.25;g.stroke();
 g.beginPath();g.moveTo(len*.08,0);g.quadraticCurveTo(len*.54,width*.1,len*.92,-width*.12);
 g.strokeStyle=rgba('255,244,228',.47);g.lineWidth=.95;g.stroke();
 for(let n=1;n<=10;n++){
  const f=n/12, u=len*f, b=width*Math.sin(Math.PI*f);
  g.beginPath();g.moveTo(u,b*.05);g.quadraticCurveTo(u+len*.085,-b*.06,u+len*.145,-b*.42);
  g.moveTo(u,b*.05);g.quadraticCurveTo(u+len*.07,b*.23,u+len*.145,b*.37);
  g.strokeStyle=rgba(hue,n%2?.27:.17);g.lineWidth=.65;g.stroke();
 }
 g.restore();
}
let wingLayer;
function wing(side,t){
 if(!wingLayer){
  wingLayer=document.createElement('canvas');wingLayer.width=380;wingLayer.height=490;
  const g=wingLayer.getContext('2d');g.translate(21,332);
  g.shadowColor='#edc7c940';g.shadowBlur=12;
  const dim='66,37,79';
  for(let n=0;n<12;n++){
   const f=n/11;plume(g,11+f*18,8+f*9,-1.07+f*1.69,320-136*f,70-f*16,dim,true);
  }
  g.shadowBlur=0;
  for(let n=0;n<10;n++){
   const f=n/9;plume(g,17+f*14,-19+20*f,-1.10+f*1.70,238-98*f,55-f*12,dim,false);
  }
  for(let n=0;n<8;n++){
   const f=n/7;plume(g,15+f*13,-31+f*21,-.98+f*1.68,144-62*f,46-f*13,'103,55,82',false);
  }
 }
 const swing=Math.sin(t*1.65+side*.15);
 ctx.save();ctx.translate(W/2+side*90,410+vals.altura);
 ctx.scale(side*vals.alas/100*(1+swing*.035),vals.alas/100);ctx.rotate(.14*swing);
 ctx.drawImage(wingLayer,-21,-332);ctx.restore();
}
function demo(g){
 const x=384,y=454;
 g.save();g.translate(x,y);
 g.shadowColor='#0b060e';g.shadowBlur=30;
 curve(g,[[-167,280],[-159,199,-108,140,-80,103],[-42,60,37,59,91,103],[130,155,161,214,170,280],[-105,320,-115,302,-167,280]]);
 const fabric=g.createLinearGradient(-144,90,137,280);fabric.addColorStop(0,'#9b7a83');fabric.addColorStop(.42,'#4f3c57');fabric.addColorStop(1,'#1d1725');g.fillStyle=fabric;g.fill();
 curve(g,[[-84,31],[-103,-98,-44,-176,31,-163],[113,-156,123,-61,90,56],[80,103,53,131,9,121],[-68,128,-108,75,-84,31]]);
 const hair=g.createLinearGradient(-80,-126,95,95);hair.addColorStop(0,'#9d6875');hair.addColorStop(.54,'#442c46');hair.addColorStop(1,'#241b2d');g.fillStyle=hair;g.fill();
 curve(g,[[-54,-33],[-53,-105,14,-127,64,-82],[86,-57,76,10,61,45],[44,71,11,87,-14,70],[-45,53,-50,6,-54,-33]]);
 const skin=g.createLinearGradient(-55,-84,75,73);skin.addColorStop(0,'#e8b5a4');skin.addColorStop(.64,'#b97e83');skin.addColorStop(1,'#744f70');g.fillStyle=skin;g.fill();
 curve(g,[[-75,12],[-93,-69,-70,-135,0,-146],[42,-157,87,-121,84,-76],[42,-74,17,-95,-2,-109],[-19,-90,-36,-50,-75,12]]);
 g.fillStyle=hair;g.fill();
 g.shadowBlur=0;
 g.strokeStyle='#714659';g.lineWidth=3;
 g.beginPath();g.moveTo(17,-20);g.quadraticCurveTo(32,-26,43,-19);g.moveTo(25,40);g.quadraticCurveTo(43,48,51,36);g.stroke();
 g.fillStyle='#3b283e';g.beginPath();g.ellipse(31,-18,2.8,3.8,0,0,2*Math.PI);g.fill();
 g.strokeStyle='#efbda48c';g.lineWidth=1.2;
 for(let i=0;i<7;i++){g.beginPath();g.moveTo(-64+i*8,-53);g.bezierCurveTo(-52+i*6,-85,-48+i*8,-118,7+i*7,-133);g.stroke();}
 g.restore();
}
function portraitPaint(){
 if(!portraitDirty){ctx.drawImage(photoLayer,0,0);return;}
 portraitDirty=false;
 photoCtx.clearRect(0,0,W,H);
 photoCtx.globalCompositeOperation='source-over';
 const s=vals.escala/100;
 photoCtx.save();
 if(photo){
  const cover=Math.max(430/photo.width,585/photo.height)*s;
  const w=photo.width*cover,h=photo.height*cover;
  photoCtx.drawImage(photo,384+vals.px-w/2,445+vals.py-h/2,w,h);
 }else{
  photoCtx.translate(384+vals.px,455+vals.py);photoCtx.scale(s,s);photoCtx.translate(-384,-455);demo(photoCtx);
 }
 photoCtx.restore();
 photoCtx.globalCompositeOperation='destination-in';
 photoCtx.save();photoCtx.translate(384+vals.px*.62,450+vals.py*.65);photoCtx.scale(1,1.38);
 const mask=photoCtx.createRadialGradient(0,0,45,0,0,224);
 mask.addColorStop(0,'#fff');mask.addColorStop(.62,'#fff');mask.addColorStop(.88,'#ffffffbe');mask.addColorStop(1,'#ffffff00');
 photoCtx.fillStyle=mask;photoCtx.fillRect(-W,-H,W*2,H*2);photoCtx.restore();
 photoCtx.globalCompositeOperation='source-over';ctx.drawImage(photoLayer,0,0);
}
function leaf(ctx,x,y,ang,s){
 ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.scale(s,s);
 const wash=ctx.createLinearGradient(0,-30,102,15);wash.addColorStop(0,'#142323');wash.addColorStop(.66,'#52705c');wash.addColorStop(1,'#98a17a');
 curve(ctx,[[0,0],[31,-24,60,-36,113,-13],[75,14,31,11,0,0]]);ctx.fillStyle=wash;ctx.fill();
 ctx.beginPath();ctx.moveTo(3,0);ctx.quadraticCurveTo(61,-10,106,-13);ctx.strokeStyle='#babb905d';ctx.lineWidth=1.1;ctx.stroke();
 ctx.restore();
}
function lily(ctx,x,y,s,rot,dark){
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.rotate(rot);
 for(let i=0;i<6;i++){
  ctx.save();ctx.rotate(i*Math.PI/3);
  const fill=ctx.createLinearGradient(0,0,0,-116);
  fill.addColorStop(0,'#a38470');fill.addColorStop(.33,dark?'#dcc4a6':'#e7c8a8');fill.addColorStop(.72,dark?'#f3dfc4':'#fff1d5');fill.addColorStop(1,'#fff6e5');
  curve(ctx,[[0,0],[-35,-21,-38,-77,-16,-101],[-8,-111,9,-113,24,-124],[34,-82,42,-36,0,0]]);
  ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#fff1d8a3';ctx.lineWidth=1.05;ctx.stroke();
  for(let j=0;j<4;j++){
   ctx.beginPath();ctx.moveTo(j*2-3,-11);ctx.quadraticCurveTo(j*9-15,-55,j*7+6,-99);ctx.strokeStyle='#9b6b6050';ctx.lineWidth=.65;ctx.stroke();
  }
  for(let j=0;j<13;j++){const a=j*2.399;ctx.beginPath();ctx.ellipse(Math.sin(a)*(11+j*.5),-21-j*3.15,1.0,1.75,.13,0,Math.PI*2);ctx.fillStyle=j<6?'#ad765d7f':'#ba88776e';ctx.fill();}
  ctx.restore();
 }
 for(let i=0;i<6;i++){
  const a=i*1.047+.25,u=Math.cos(a)*27,v=Math.sin(a)*25-6;
  ctx.beginPath();ctx.moveTo(0,7);ctx.quadraticCurveTo(u*.4,v*.6-13,u,v);ctx.strokeStyle='#f6dfaa';ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.ellipse(u,v,5.8,2.75,a,0,Math.PI*2);ctx.fillStyle='#a75d41';ctx.fill();
 }
 ctx.restore();
}
const fleurs=[[36,876,1.35,.27],[155,809,1.03,-.35],[291,936,1.5,.38],[697,852,1.25,.22],[602,783,1.01,-.3],[751,953,1.34,.42],[470,985,.84,0]];
function draw(){
 ctx.globalCompositeOperation='source-over';ctx.fillStyle='#040305';ctx.fillRect(0,0,W,H);
 const amb=ctx.createRadialGradient(384,544,35,384,544,365);
 amb.addColorStop(0,'#302131');amb.addColorStop(.52,'#190e1c');amb.addColorStop(1,'#040305');
 ctx.fillStyle=amb;ctx.fillRect(0,165,W,795);
 // No bright sky or sun. Sparse drifting petals stay around the wings.
 for(let i=0;i<17;i++){
  const x=38+(i*137)%690+Math.sin(clock*.42+i)*5,y=360+(i*73)%462;
  ctx.fillStyle=rgba('234,207,192',.10+.10*(.5+.5*Math.sin(clock*.9+i)));
  ctx.beginPath();ctx.ellipse(x,y,i%3===0?2.1:1.4,1,0,0,Math.PI*2);ctx.fill();
 }
 wing(-1,clock);wing(1,clock);portraitPaint();
 const veil=ctx.createLinearGradient(0,706,0,945);
 veil.addColorStop(0,'#06030700');veil.addColorStop(1,'#060307ee');ctx.fillStyle=veil;ctx.fillRect(0,706,W,254);
 if(!flowerLayer){
  flowerLayer=document.createElement('canvas');flowerLayer.width=W;flowerLayer.height=H;
  const g=flowerLayer.getContext('2d');
  fleurs.forEach(([x,y,s,a],i)=>{leaf(g,x,y+26,a+2.9,s*.75);leaf(g,x,y+21,a-.14,s*.88);leaf(g,x,y-5,a-1.06,s*.68);if(i!==2)leaf(g,x,y-10,a-2.05,s*.69);});
  fleurs.forEach(([x,y,s,a],i)=>lily(g,x,y,s,a,i%2===1));
 }
 ctx.drawImage(flowerLayer,0,0);
}
function timeline(ts){
 if(lastTime!=null&&!paused)clock+=Math.min(65,ts-lastTime)/1000;
 lastTime=ts;draw();
 if(!paused)frame=requestAnimationFrame(timeline);else frame=0;
}
function activate(){
 if(frame)cancelAnimationFrame(frame);frame=0;lastTime=null;
 if(paused)draw();else frame=requestAnimationFrame(timeline);
 $('pausa').textContent=paused?'Animate wings':'Pause wings';$('pausa').setAttribute('aria-pressed',String(paused));
}
for(const k of inputs){
 const n=$(k);
 function update(){vals[k]=Number(n.value);if(k==='escala'||k==='px'||k==='py')portraitDirty=true;$('o-'+k).textContent=n.value+(k==='alas'||k==='escala'?' %':'');if(paused)draw();}
 n.addEventListener('input',update);
}
$('pausa').addEventListener('click',()=>{if(recording)return;paused=!paused;activate();});
$('restaurar').addEventListener('click',()=>{
 for(const k of inputs){$(k).value=k==='alas'||k==='escala'?100:0;$(k).dispatchEvent(new Event('input'));}
 if(!photo)status('The sample framing has been reset.');else status('Framing reset. Your photo is still loaded.');
});
$('foto').addEventListener('change',async e=>{
 const f=e.target.files?.[0];if(!f)return;
 const ticket=++loadKey;e.target.value='';
 if(!(f.type?/^image\/(jpe?g|png|webp)$/i.test(f.type):/\.(jpe?g|png|webp)$/i.test(f.name))){status('Choose a JPG, PNG, or WebP photo.');return;}
 if(f.size>20*1024*1024){status('This photo exceeds 20 MB. Choose a smaller file.');return;}
 await incorporar(f,ticket,'Your photo · processed on this device');
});
async function incorporar(blob,ticket,origen){
 const url=URL.createObjectURL(blob);
 try{
  const im=new Image();im.src=url;await im.decode();
  if(ticket!==loadKey)return;
  if(!im.width||!im.height)throw new Error('Empty image');
  photo=im;portraitDirty=true;$('origen').textContent=origen;draw();status('Photo added. Adjust its size and position to fit the wings.');
 }catch{if(ticket===loadKey)status('Could not open this photo. Try another JPG, PNG, or WebP.');}
 finally{URL.revokeObjectURL(url);}
}
const bridge=window.JuanoBridge;
if(bridge&&typeof bridge.get==='function'&&typeof bridge.put==='function'){
 $('triptico').hidden=false;
 let capture=null;
 Promise.resolve().then(()=>bridge.get('energia-manos')).then(blob=>{
  if(blob instanceof Blob&&blob.size>0&&blob.type.startsWith('image/')){capture=blob;$('captura').hidden=false;}
 }).catch(()=>{});
 $('captura').addEventListener('click',()=>capture?incorporar(capture,++loadKey,'Your Palm Spark snapshot · local'):undefined);
 $('triptico').addEventListener('click',async()=>{
  const button=$('triptico');if(button.disabled)return;
  button.disabled=true;draw();
  try{
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
   if(!blob)throw new Error('No image');
   await bridge.put(blob,'retrato-angel');
   window.location.href='../triptico-3d/';
  }catch{status('Could not send the portrait to Foldspace 3D in this browser. You can still download the PNG.');button.disabled=false;}
 });
}
function download(blob,name){
 const u=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);
}
$('png').addEventListener('click',()=>{
 draw();c.toBlob(blob=>{if(blob){download(blob,'halo-portrait.png');status('PNG ready to download.');}else status('Could not create the PNG.');},'image/png');
});
const mimes=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];
const mediaType=typeof window.MediaRecorder==='function'&&typeof c.captureStream==='function'&&mimes.find(x=>window.MediaRecorder.isTypeSupported?.(x));
if(mediaType){
 $('video').hidden=false;
 $('video').addEventListener('click',()=>{
  if(recording)return;
  const oldPause=paused;let stream,rec,timer;const chunks=[];
  function done(){clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());recording=false;$('video').disabled=false;$('pausa').disabled=false;paused=oldPause;activate();}
  try{
   stream=c.captureStream(24);rec=new window.MediaRecorder(stream,{mimeType:mediaType,videoBitsPerSecond:3000000});
   recording=true;$('video').disabled=true;$('pausa').disabled=true;paused=false;activate();
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   rec.onerror=()=>{status('Could not record the video. You can still download the PNG.');done();};
   rec.onstop=()=>{
    if(!recording)return;
    if(chunks.length){const tn=rec.mimeType||mediaType;download(new Blob(chunks,{type:tn}),'halo-portrait.'+(tn.includes('mp4')?'mp4':'webm'));status('Video ready to download.');}
    else status('Could not record the video. You can still download the PNG.');
    done();
   };
   rec.start();status('Recording for 4 seconds. Keep this tab open.');
   timer=setTimeout(()=>{if(rec.state!=='inactive')rec.stop();},4000);
  }catch{status('This browser does not support video recording. You can still download the PNG.');done();}
 });
}
activate();
