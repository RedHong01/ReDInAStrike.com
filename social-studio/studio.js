import {publications} from './manifest.js'
import {mountPrintMockup,printPublications} from '/src/print-mockup.js'

// The interactive renderer runs normally in preview. Export steps the very same
// RAF callbacks with fixed 1/60 second intervals.
const realRaf=window.requestAnimationFrame.bind(window),realCancel=window.cancelAnimationFrame.bind(window)
let fixed=false,uid=1000000,t=0,pending=new Map()
window.requestAnimationFrame=function(cb){if(!fixed)return realRaf(cb);const k=uid++;pending.set(k,cb);return k}
window.cancelAnimationFrame=function(k){if(k>=1000000)pending.delete(k);else realCancel(k)}
window.studioClock={
 start(){fixed=true;t=performance.now()},
 frame(n=2){for(let j=0;j<n;j++){t+=1000/60;const current=pending;pending=new Map();for(const cb of current.values())cb(t)}},
 real(){fixed=false;const current=pending;pending=new Map();for(const cb of current.values())realRaf(cb)}
}
const key = new URLSearchParams(location.search).get('work') || publications[0].id
const work = publications.find(p=>p.id===key) || publications[0]
document.body.dataset.base = new URL('/', location.href).href
const board=document.querySelector('#artboard')
board.style.setProperty('--paper',work.paper || '#f8f7f5')
board.style.setProperty('--accent',work.accent || '#001122')
const set=(id,value)=>document.getElementById(id).textContent=value
set('sequence',work.id.slice(0,2)+' / 06')
set('title',work.title)
set('category',work.category)
set('year',work.year)
set('material',work.material)
const progress=document.getElementById('progress')
for(let i=0;i<=work.turns;i++) progress.append(document.createElement('i'))
const fit=()=>{const k=Math.min(innerWidth/1080,innerHeight/1920);board.style.transform=k===1?'none':'scale('+k+')';board.style.marginLeft=Math.max(0,(innerWidth-1080*k)/2)+'px'}
fit()
window.addEventListener('resize',fit)
const pub=printPublications[work.pub]
const api=mountPrintMockup(document.getElementById('mount'),pub,{mode:'embed',start:0,config:{...(work.variant?{variant:work.variant}:{}),quality:'high',tilt:4}})
const cursor=document.getElementById('cursor')
const counter=document.querySelector('.pm-counter')
function captions(){
  const state=api.getState()
  const label=counter.textContent
  set('folio',state.spread===work.turns?'Back cover':state.spread===0?'Cover':label.replace('Pages ','').replace('Page ','').replace(' / '+work.pages,'').trim())
  for(let i=0;i<progress.children.length;i++)progress.children[i].classList.toggle('active',i<=state.spread)
}
new MutationObserver(captions).observe(counter,{childList:true,characterData:true,subtree:true})
captions()
const hit=document.querySelector('.pm-hit')
function project(s,y){const [x0,y0]=api.test.project([s,y,0.014]);const b=hit.getBoundingClientRect();return [b.left+x0,b.top+y0]}
function pointer(type,x,y,down){
  cursor.style.left=x+'px';cursor.style.top=y+'px'
  cursor.classList.toggle('show',type!=='pointerleave')
  hit.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,pointerId:1,pointerType:'mouse',isPrimary:true,button:type==='pointerdown'||type==='pointerup'?0:-1,buttons:down?1:0,bubbles:true,cancelable:true}))
}
window.studio={api,work,pub,project,pointer,captions,hideCursor:()=>cursor.classList.remove('show'),captureState:()=>({...api.getState(),diagnostics:api.getDiagnostics()})}
document.documentElement.dataset.studio=work.id

// Native browser export: deterministic physics and a true 1080×1920 canvas.
// The DOM design and export use the same type, brand, positions and colours.
const FPS=30
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
window.renderPrintReel=async function(onStatus=()=>{}){
 const clock=window.studioClock
 const renderer=document.querySelector('.pm-canvas')
 const logo=document.querySelector('.logo')
 const paper=work.paper||'#f8f7f5',accent=work.accent||'#001122',ink='#001122'
 await document.fonts.ready;await logo.decode()
 const surface=document.createElement('canvas');surface.width=1080;surface.height=1920
 const c=surface.getContext('2d',{alpha:false})
 const chunks=[],states=[]
 let encoderError=null
 if(!window.VideoEncoder)throw Error('WebCodecs is unavailable in this browser.')
 let config
 for(const codec of ['avc1.64002a','avc1.4d002a','avc1.42002a']){
  const candidate={codec,width:1080,height:1920,framerate:FPS,bitrate:12000000,latencyMode:'realtime',avc:{format:'annexb'}}
  const result=await VideoEncoder.isConfigSupported(candidate)
  if(result.supported){config=result.config;break}
 }
 if(!config)throw Error('H.264 encoding is unavailable.')
 const encoder=new VideoEncoder({output(chunk){const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);chunks.push(bytes)},error(e){encoderError=e}})
 encoder.configure(config)
 const font=(family,size)=>c.font=size+'px '+family
 const txt=(str,x,y,size,family,color=ink,align='left')=>{font(family,size);c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=color;c.fillText(str,x,y)}
 const rule=(y)=>{c.strokeStyle=ink;c.lineWidth=1.5;c.beginPath();c.moveTo(86,y);c.lineTo(964,y);c.stroke()}
 function compose(showCursor=false){
  api.test.renderNow()
  captions()
  c.fillStyle=paper;c.fillRect(0,0,1080,1920)
  const r=renderer.getBoundingClientRect()
  c.drawImage(renderer,r.x,r.y,r.width,r.height)
  // Keep the renderer's full overscan and shadows. The chrome no longer masks
  // the page at a fixed top/bottom edge; the air above/below the stage holds
  // the entire turn, including its momentary out-of-plane projection.
  c.drawImage(logo,86,198,81,105)
  txt('Graphic design',195,241,34,'Minion','#454545')
  txt('Selected print works',195,274,24,'CourierPrime','#454545')
  txt(work.id.slice(0,2)+' / 06',964,245,26,'CourierPrime','#454545','right')
  rule(330)
  txt(work.title,86,432,94,'Minion',accent)
  txt(work.category,86,488,30,'CourierPrime','#454545')
  txt(work.year,964,488,30,'CourierPrime','#454545','right')
  rule(1500)
  txt(work.material,86,1548,29,'CourierPrime')
  txt(document.getElementById('folio').textContent,964,1548,29,'CourierPrime',ink,'right')
  txt('Digital print study',86,1592,27,'CourierPrime','#454545')
  txt('ReDInAStrikE.com',964,1592,27,'CourierPrime','#454545','right')
  const state=api.getState(),n=work.turns+1,gap=5,w=(878-(n-1)*gap)/n
  for(let i=0;i<n;i++){c.fillStyle=i<=state.spread?accent:'#c4c6c8';c.fillRect(86+i*(w+gap),1618,w,3)}
  if(showCursor&&cursor.classList.contains('show')){
   c.globalCompositeOperation='difference';c.fillStyle='#fff';c.fillRect(parseFloat(cursor.style.left)-6.5,parseFloat(cursor.style.top)-6.5,13,13);c.globalCompositeOperation='source-over'
  }
 }
 let frames=0
 function frame(){
  const ts=Math.round(frames*1e6/FPS),dur=Math.round((frames+1)*1e6/FPS)-ts
  const vf=new VideoFrame(surface,{timestamp:ts,duration:dur})
  encoder.encode(vf,{keyFrame:frames%60===0});vf.close();frames++
 }
 async function emit(repeats=1){
  for(let j=0;j<repeats;j++){frame();if(encoder.encodeQueueSize>5)await sleep(6)}
  if(encoderError)throw encoderError
 }
 async function capture(showCursor=false,repeat=1){compose(showCursor);await emit(repeat)}
 async function waitTextures(){
  clock.real()
  for(let i=0;i<500;i++){
   if(api.getDiagnostics()?.pendingTextures===0)break
   await sleep(30)
   if(i===499)throw Error('Page textures timed out')
  }
  await sleep(100)
  clock.start()
 }
 try{
  await waitTextures()
  compose()
  const cover=await new Promise(r=>surface.toBlob(r,'image/png'))
  await emit(24)
  for(let i=0;i<work.turns;i++){
   onStatus('Turn '+(i+1)+' / '+work.turns)
   await waitTextures()
   const gripY=[-.43,-.34,-.41,-.26][i%4]
   const [sx,sy]=project(.95,pub.aspect*gripY)
   pointer('pointermove',sx,sy,false)
   for(let j=0;j<4;j++){clock.frame();await capture(true)}
   pointer('pointerdown',sx,sy,true)
   const endX=80,distance=sx-endX,n=26
   for(let j=1;j<=n;j++){
    const u=j/n,e=u*u*(3-2*u)
    pointer('pointermove',sx-distance*e,sy-58*Math.sin(Math.PI*u)-18*u,true)
    clock.frame();await capture(true)
   }
   const held=api.getState()
   if(held.mode!=='held')throw Error('Grip did not engage for turn '+(i+1)+' ('+held.mode+')')
   pointer('pointerup',endX,sy-18,false)
   cursor.classList.remove('show')
   let landed=false
   for(let j=0;j<100;j++){
    clock.frame();await capture()
    const state=api.getState()
    if(!state.turning&&state.spread===i+1){landed=true;states.push({turn:i+1,frame:frames,spread:state.spread,page:state.page});break}
    if(!state.turning&&state.spread===i)throw Error('Page fell back at turn '+(i+1)+' (held '+held.theta.toFixed(3)+')')
   }
   if(!landed)throw Error('Turn '+(i+1)+' did not settle')
   await emit(i===work.turns-1?42:29)
  }
  await encoder.flush()
  if(encoderError)throw encoderError
  const report={work:work.id,width:1080,height:1920,fps:FPS,frames,seconds:frames/FPS,turns:states,final:api.getState(),codec:config.codec}
  return {video:new Blob(chunks,{type:'video/h264'}),cover,report}
 }finally{clock.real();encoder.close()}
}
