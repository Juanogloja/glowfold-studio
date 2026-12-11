const $ = (id) => document.getElementById(id);
const stage = $('stage'), sheet = $('sheet'), camera = $('camera');
const wings = [$('wing-left'), $('wing-right')];
const fronts = [...sheet.querySelectorAll('.front')], backs = [...sheet.querySelectorAll('.back')];
const status = $('status'), badge = $('design-badge');
const initial = {fold:64, zoom:100, x:-10, y:-13, dx:0, dy:0};
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
const progress = n => { n=clamp(n,0,1); return n*n*(3-2*n); };
const BASE = new URL('./', import.meta.url);
const demo = {
  front: {texture:new URL('demo/exterior.svg',BASE).href, width:1350, height:960},
  back: {texture:new URL('demo/interior.svg',BASE).href, width:1350, height:960}
};
const vendor = new URL('vendor/', BASE);
let state = {...initial}, paperRatio = 1350/960;
let sources = {front:null,back:null}, activeTextures = [];
let sequence = 0, renderSequence = 0, pdfModule;
const maxSize = 25 * 1024 * 1024;
let framePending = false;
const pointerMap = new Map();
function draw() {
  framePending = false;
  const {width,height} = stage.getBoundingClientRect();
  const paperW = Math.max(100, Math.min(width * .83, height * .73 * paperRatio));
  sheet.style.setProperty('--paper-w',paperW+'px');
  sheet.style.setProperty('--paper-h',paperW/paperRatio+'px');
  const folded = 1-state.fold/100;
  const l = 178 * progress(folded/.78);
  const r = -179 * progress((folded-.15)/.85);
  wings[0].style.transform = 'translateZ('+(.78*folded)+'px) rotateY('+l+'deg)';
  wings[1].style.transform = 'translateZ('+(-2.2*folded)+'px) rotateY('+r+'deg)';
  wings[0].style.setProperty('--shade',String(.35+.5*Math.sin(Math.abs(l)*Math.PI/180)));
  wings[1].style.setProperty('--shade',String(.35+.5*Math.sin(Math.abs(r)*Math.PI/180)));
  sheet.style.transform = 'rotateX('+state.x+'deg) rotateY('+state.y+'deg)';
  camera.style.transform = 'translate3d('+state.dx+'px,'+state.dy+'px,0) scale('+state.zoom/100+')';
  $('fold').value = state.fold;
  $('fold-value').textContent = Math.round(state.fold)+' %';
  $('zoom').value = state.zoom;
  $('zoom-value').textContent = Math.round(state.zoom)+' %';
  const front = Math.cos(state.y*Math.PI/180)>=0;
  $('show-front').setAttribute('aria-pressed',String(front));
  $('show-back').setAttribute('aria-pressed',String(!front));
}
function schedule() {
  if (!framePending) { framePending = true; requestAnimationFrame(draw); }
}
function display(front,back,ratio) {
  paperRatio = ratio;
  fronts.forEach((face,i)=>{
    face.style.backgroundImage=front?'url("'+front+'")':'none';
    face.style.backgroundPosition=(i*50)+'% 0%';
  });
  backs.forEach((face,i)=>{
    face.style.backgroundImage=back?'url("'+back+'")':'none';
    face.style.backgroundPosition=((2-i)*50)+'% 0%';
  });
  schedule();
}
function dropTextures() {
  activeTextures.forEach(url=>URL.revokeObjectURL(url));
  activeTextures=[];
}
function showDemo(clearInputs=false) {
  ++sequence;
  ++renderSequence;
  dropTextures();
  sources={front:null,back:null};
  display(demo.front.texture,demo.back.texture,demo.front.width/demo.front.height);
  badge.textContent='Sample design';
  status.textContent='The sample is ready to rotate and unfold.';
  state={...initial};
  if (clearInputs) for(const id of ['pdf','front','back']) $(id).value='';
  schedule();
}
function chooseFace(back) {
  state.y=back?168:-13;
  state.x=-9;
  state.dx=0; state.dy=0;
  if (state.fold<32) state.fold=68;
  schedule();
}
function checkSize(file) {
  if(file.size===0) throw new Error('The file is empty.');
  if(file.size>maxSize) throw new Error('Choose a file up to 25 MB.');
}
function canvasSized(w,h) {
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w));canvas.height=Math.max(1,Math.round(h));
  return canvas;
}
function encodeTexture(canvas) {
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if(!blob) return reject(new Error('Could not prepare the image.'));
    resolve(URL.createObjectURL(blob));
  },'image/jpeg',.92));
}
async function normalized(side,ratio) {
  if (!side) return null;
  const c=canvasSized(1800,1800/ratio);
  const g=c.getContext('2d');
  g.fillStyle='#f9f2ea';g.fillRect(0,0,c.width,c.height);
  const scale=Math.min(c.width/side.width,c.height/side.height);
  const w=side.width*scale,h=side.height*scale;
  g.drawImage(side.drawable,(c.width-w)/2,(c.height-h)/2,w,h);
  return encodeTexture(c);
}
async function install(next,token) {
  const now=++renderSequence;
  const reference=next.front||next.back;
  const ratio=reference.width/reference.height;
  const batch=await Promise.allSettled([normalized(next.front,ratio),normalized(next.back,ratio)]);
  const strings=batch.map(item=>item.status==='fulfilled'?item.value:null);
  const fail=batch.find(item=>item.status==='rejected');
  if(fail||now!==renderSequence||token!==sequence){
    strings.filter(Boolean).forEach(url=>URL.revokeObjectURL(url));
    if(fail) throw fail.reason;
    return false;
  }
  dropTextures();
  activeTextures=strings.filter(Boolean);
  sources=next; display(strings[0],strings[1],ratio);
  badge.textContent='Your design · local';
  return true;
}
function getImage(src) {
  return new Promise((resolve,reject)=>{
    const img=new Image(); img.onload=()=>resolve(img);
    img.onerror=()=>reject(new Error('Could not read the image. Try a valid JPG or PNG.'));
    img.src=src;
  });
}
function checkLandscape(w,h,label) {
  if (w/h<1.05 || w/h>4.1) throw new Error(label+': use a landscape image showing all three panels.');
}
async function openImage(file,face) {
  if(!file) return;
  const token=++sequence;
  try{
    checkSize(file);
    if(!/^image\/(jpeg|png)$/i.test(file.type) && !(file.type===''&&/\.(png|jpe?g)$/i.test(file.name))) throw new Error('This field accepts only JPG and PNG.');
    status.textContent='Preparing image…';
    const URLImage=URL.createObjectURL(file);
    let img;
    try {img=await getImage(URLImage);} finally{URL.revokeObjectURL(URLImage);}
    if(token!==sequence) return;
    const w=img.naturalWidth,h=img.naturalHeight;
    checkLandscape(w,h,'Image');
    if (w*h>55000000) throw new Error('This image exceeds 55 megapixels. Resize it before importing.');
    const scale=Math.min(1,2300/w,1800/h), decoded=canvasSized(w*scale,h*scale);
    decoded.getContext('2d').drawImage(img,0,0,decoded.width,decoded.height);
    const next={...sources,[face]:{drawable:decoded,width:decoded.width,height:decoded.height}};
    if(!await install(next,token)) return;
    chooseFace(face==='back');
    status.textContent=next.front&&next.back?'Both sides are ready.':((face==='front'?'Exterior':'Interior')+' side ready. Import the other side to complete the brochure.');
  }catch(error){if(token===sequence) status.textContent=error.message;}
}
async function pdfPage(doc,num) {
  const page=await doc.getPage(num);
  const original=page.getViewport({scale:1});
  checkLandscape(original.width,original.height,'Page '+num);
  const viewport=page.getViewport({scale:Math.min(1800/original.width,1600/original.height)});
  const canvas=canvasSized(viewport.width,viewport.height);
  await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport,background:'#ffffff'}).promise;
  page.cleanup();
  return {drawable:canvas,width:canvas.width,height:canvas.height};
}
async function openPDF(file) {
  if(!file) return;
  const token=++sequence;
  let task;
  try{
    checkSize(file);
    if(file.type!=='application/pdf' && !(file.type===''&&/\.pdf$/i.test(file.name))) throw new Error('Choose a PDF file.');
    status.textContent='Reading the first two pages…';
    const pdfjs=await (pdfModule ||= import(new URL('pdf.min.mjs',vendor)).catch(e=>{pdfModule=null;throw e;}));
    pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',vendor).href;
    if(token!==sequence) return;
    task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),
      standardFontDataUrl:new URL('standard_fonts/',vendor).href, isEvalSupported:false,
      enableXfa:false, useWasm:false, maxImageSize:36000000, stopAtErrors:true});
    const doc=await task.promise;
    if(token!==sequence) return;
    if(doc.numPages<2) throw new Error('The PDF needs at least two pages: exterior and interior.');
    const next={front:await pdfPage(doc,1),back:await pdfPage(doc,2)};
    if(token!==sequence || !await install(next,token)) return;
    $('front').value='';$('back').value='';
    chooseFace(false);
    status.textContent=doc.numPages>2?'Ready. Only pages 1 and 2 were imported.':'Both PDF pages are now in your brochure.';
  }catch(error){
    if(token===sequence)status.textContent=error.name==='PasswordException'?'This PDF is password protected. Export a copy without a password.':
      /^(Choose|This PDF|Page|The PDF|The file|Could not prepare)/.test(error.message)?error.message:'Could not read the PDF. Try another file or import each side as an image.';
  }finally{if(task) try{await task.destroy();}catch{}}
}
async function bridgePortrait() {
  try {
    const blob=await globalThis.JuanoBridge?.get('retrato-angel');
    $('bridge-actions').hidden=!blob;
  } catch { $('bridge-actions').hidden=true; }
}
$('bridge-use').addEventListener('click',async()=>{
  const token=++sequence;
  let url;
  try {
    const blob=await globalThis.JuanoBridge?.get('retrato-angel');
    if(!blob) throw new Error('No workshop portrait is available yet.');
    checkSize(blob);
    url=URL.createObjectURL(blob);
    const [portrait,background]=await Promise.all([getImage(url),getImage(demo.front.texture)]);
    if(token!==sequence) return;
    const w=1350,h=960,c=canvasSized(w,h),g=c.getContext('2d');
    g.drawImage(background,0,0,w,h);
    g.fillStyle='#143c3b'; g.fillRect(900,0,450,960);
    const mul=Math.min(350/portrait.naturalWidth,660/portrait.naturalHeight);
    const rw=portrait.naturalWidth*mul,rh=portrait.naturalHeight*mul;
    g.drawImage(portrait,900+(450-rw)/2,153+(660-rh)/2,rw,rh);
    g.fillStyle='#f3dfbf';g.font='600 28px sans-serif';g.fillText('Workshop portrait',950,100);
    g.font='500 22px sans-serif';g.fillText('JUANO LABS',950,897);
    if(!await install({...sources,front:{drawable:c,width:w,height:h}},token))return;
    chooseFace(false);status.textContent='The portrait is now on the exterior cover.';
  }catch(error){if(token===sequence)status.textContent=error.message;}
  finally{if(url)URL.revokeObjectURL(url);}
});
$('pdf').addEventListener('change',event=>openPDF(event.target.files[0]));
$('front').addEventListener('change',event=>openImage(event.target.files[0],'front'));
$('back').addEventListener('change',event=>openImage(event.target.files[0],'back'));
$('use-demo').addEventListener('click',()=>showDemo(true));
$('fold').addEventListener('input',event=>{state.fold=Number(event.target.value);schedule();});
$('zoom').addEventListener('input',event=>{state.zoom=Number(event.target.value);schedule();});
$('open-all').addEventListener('click',()=>{state.fold=100;schedule();});
$('close-all').addEventListener('click',()=>{state.fold=0;schedule();});
$('show-front').addEventListener('click',()=>chooseFace(false));
$('show-back').addEventListener('click',()=>chooseFace(true));
$('reset').addEventListener('click',()=>{state={...initial};schedule();});
function pinchData(){
  const [a,b]=pointerMap.values();
  return a&&b?{d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2}:null;
}
stage.addEventListener('pointerdown',event=>{
  if(event.pointerType==='mouse'&&event.button!==0||pointerMap.size>=2)return;
  pointerMap.set(event.pointerId,{x:event.clientX,y:event.clientY});
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove',event=>{
  const old=pointerMap.get(event.pointerId);if(!old)return;
  const previous=pinchData();
  pointerMap.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(previous){
    const next=pinchData();
    if(previous.d>4&&next.d>4) state.zoom=clamp(state.zoom*next.d/previous.d,70,230);
    state.dx=clamp(state.dx+next.x-previous.x,-220,220);state.dy=clamp(state.dy+next.y-previous.y,-160,160);
  }else if(event.shiftKey){
    state.dx=clamp(state.dx+event.clientX-old.x,-220,220);state.dy=clamp(state.dy+event.clientY-old.y,-160,160);
  }else{
    state.y+=(event.clientX-old.x)*.58;
    if(Math.abs(state.y)>3600)state.y%=360;
    state.x=clamp(state.x-(event.clientY-old.y)*.52,-78,78);
  }
  schedule();
});
for(const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type,event=>pointerMap.delete(event.pointerId));
stage.addEventListener('wheel',event=>{
  if(!event.ctrlKey)return;
  event.preventDefault();
  state.zoom=clamp(state.zoom*Math.exp(-event.deltaY*.0015),70,230);schedule();
},{passive:false});
stage.addEventListener('keydown',event=>{
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[event.key];
  if(!dir)return;
  event.preventDefault();
  if(event.shiftKey){state.dx=clamp(state.dx+dir[0]*12,-220,220);state.dy=clamp(state.dy-dir[1]*12,-160,160);}
  else{state.y+=dir[0]*7;state.x=clamp(state.x+dir[1]*7,-78,78);}
  schedule();
});
if(globalThis.ResizeObserver) new ResizeObserver(schedule).observe(stage);
else window.addEventListener('resize',schedule);
window.addEventListener('pageshow',bridgePortrait);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)bridgePortrait();});
showDemo();
bridgePortrait();
