// Offline fixture: real project artwork in a single file, so the print engine
// can be checked without a server or cross-origin image permissions.
import { readFile, writeFile, mkdir } from "node:fs/promises"
import { resolve, join } from "node:path"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"
import { printPublications } from "../src/print-mockup-data.js"
import { GLIDE_SECONDS } from "../src/print-paper-model.js"

export async function createPrintFixture(output = "/tmp/red-print-mockup/preview.html") {
  const result = await build({ entryPoints: ["src/print-mockup.js"], bundle: true, format: "iife", globalName: "PrintMockup", write: false, target: "es2022" })
  const assets = {}
  // (The heads of the pages, for a folded booklet, are a picture of their own: fan.)
  for (const publication of Object.values(printPublications)) for (const page of [...publication.pages, { src: publication.fan }]) {
    if (!assets[page.src]) assets[page.src] = `data:image/jpeg;base64,${(await readFile(join("public", page.src))).toString("base64")}`
  }
  const css = await readFile("src/print-mockup.css", "utf8")
  const template = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Print mockup — offline verification</title><style>body{margin:0;padding:28px;background:#f5f4ee;color:#252621}main{max-width:1120px;margin:auto}h1{font:28px Georgia,serif}#results{white-space:pre-wrap;font:12px/1.6 monospace;padding:14px;border:1px solid #aaa}#fixture{min-height:360px}#lead{padding:0 32px}@media(max-width:640px){body{padding:8px}}${css}</style><main><h1>Print mockup / ReDInAStrikE</h1><p><button id="test">Run verification</button> <button id="pitchfork">Pitchfork</button> <button id="specimen">Untitled Sans</button></p><section id="lead"><div id="fixture"></div></section><pre id="results">Ready. Real artwork, local WebGL.</pre></main><script>${result.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script><script>
const artwork = ${JSON.stringify(assets)};
for(const publication of Object.values(PrintMockup.printPublications)){publication.fan=artwork[publication.fan];for(const page of publication.pages) page.src=artwork[page.src]}
const host=document.getElementById('fixture');
let engine=PrintMockup.mountPrintMockup(host,PrintMockup.printPublications.pitchfork);
const output=document.getElementById('results');
document.getElementById('pitchfork').onclick=()=>{engine=PrintMockup.mountPrintMockup(host,PrintMockup.printPublications.pitchfork)};
document.getElementById('specimen').onclick=()=>{engine=PrintMockup.mountPrintMockup(host,PrintMockup.printPublications.specimen)};
const delay=(ms)=>new Promise(r=>setTimeout(r,ms));
const moving=()=>{const s=engine.getState();return s.turning||s.gliding};
async function settled(){for(let i=0;i<300;i++){if(!moving())return 'loop';await delay(20)}engine.test.advance(3);if(moving())throw new Error('Page turn did not settle');return 'stepped'}
async function ready(){for(let i=0;i<3000;i++){if(engine.getState().ready&&engine.getDiagnostics()?.pendingTextures===0)return;await delay(20)}throw new Error('Page textures did not settle')}
window.runPrintVerification=async function(){
 const results=[];output.textContent='Running…';document.documentElement.dataset.test='running';
 const check=(test,name)=>{if(!test)throw new Error(name);results.push('PASS '+name);output.textContent=results.join('\\n')};
 try {
  engine=PrintMockup.mountPrintMockup(host,PrintMockup.printPublications.pitchfork);
  await ready();
  check(engine.getState().renderer==='webgl','WebGL2 shaders compiled and linked');
  check(host.querySelector('.pm-error').hidden,'Real page textures uploaded without errors');
  const d0=engine.getDiagnostics();
  check(Math.abs(d0.backing[0]-Math.round(host.querySelector('canvas').getBoundingClientRect().width*Math.min(devicePixelRatio,3)))<=1,'Backing store matches device pixels (no resample)');
  check(engine.getState().page===1,'Cover starts on page 1');
  const idle=engine.getState().frames;await delay(250);check(engine.getState().frames===idle,'No render loop while idle');
  engine.next();const how=await settled();await ready();check(engine.getState().page===3&&how==='loop','First turn opens pages 2–3 on the real frame loop');
  check(engine.getDiagnostics().drawCalls===5,'Resting spread: one floor draw plus page and edge draws per stack');
  const masks=engine.getDiagnostics().maskPasses;engine.configure({grain:0.23});await delay(100);
  check(engine.getDiagnostics().maskPasses===masks,'Material change at rest does no shadow work');
  check(engine.getDiagnostics().textureBytes<=112*1024*1024,'Artwork pool within 112 MiB');
  // Stability: identical state, identical pixels; the far page does not move while a leaf turns.
  const W=host.querySelector('canvas').width,H=host.querySelector('canvas').height;
  const A=PrintMockup.printPublications.pitchfork.aspect;
  const shot=(theta)=>{engine.test.clear();engine.test.pose({direction:1,theta,grip:[1,-A/2],tilt:-0.25});return engine.test.probe(0,0,W,H)};
  const same=(a,b,x0,y0,x1,y1)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>(window.__rounding||0))return false}return true};
  const a=shot(1.1),b=shot(1.1);check(same(a,b,0,0,W,H),'Identical pose renders identical pixels');
  const l1=shot(0.7),l2=shot(0.75);check(same(l1,l2,Math.round(W*0.16),Math.round(H*0.3),Math.round(W*0.46),Math.round(H*0.7)),'The page that is not turning does not change while the leaf moves');
  engine.test.clear();
  // Hand-over: a leaf lying on its stack is drawn exactly as the stack top it
  // hands over to, so neither the start nor the end of a turn changes a pixel.
  engine.test.clear();const rest0=engine.test.probe(0,0,W,H);engine.test.pose({direction:1,theta:0,bend:0});
  check(same(rest0,engine.test.probe(0,0,W,H),0,0,W,H),'A turn starts without a pixel changing (no shadow switches on)');
  engine.test.pose({direction:1,theta:Math.PI,bend:0});const landed=engine.test.probe(0,0,W,H);engine.test.clear();
  engine.next();engine.test.advance(3);
  check(engine.getState().page===5&&same(landed,engine.test.probe(0,0,W,H),0,0,W,H),'A landed leaf hands over to the resting spread without a pixel changing');
  engine.previous();engine.test.advance(3);engine.test.clear();
  // Grip-driven drag through the real pointer path solver, then release.
  const stage=engine.test.stage();
  const proj=(p)=>engine.test.project(p);
  const from=proj([0.97,-A/2+0.04,0.01]),to=proj([-0.7,-A/2+0.1,0.01]),path=[from];for(let i=1;i<=40;i++)path.push([from[0]+(to[0]-from[0])*i/40,from[1]+(to[1]-from[1])*i/40]);
  const trace=engine.test.drag(path);check(trace&&trace.every((t,i)=>i===0||t.theta>=trace[i-1].theta-1e-6),'Dragging the corner across the spread turns the leaf monotonically');
  engine.test.release();engine.test.advance(2);check(engine.getState().page===5,'Released past the spine, the leaf lands');
  engine.previous();await settled();engine.previous();await settled();check(engine.getState().page===1,'Reverse turns return to the cover');
  {// The book moves over as its cover opens: softly, past the landing of the page, and it lies still where it is bound for.
   const at=[],frame=1/60;engine.next();for(let i=0;i<120&&moving();i++){engine.test.advance(frame);at.push(engine.getState())}
   const step=at.slice(1).map((s,i)=>at[i].center-s.center),land=at.findIndex(s=>!s.turning);
   check(at[0].center>0.499&&at.at(-1).center===0&&step.every(d=>d>=-1e-9&&d<0.5*1.9/${GLIDE_SECONDS.auto}*frame),'The cover opens over a book that glides, never faster than the smoothest way over');
   const jump=step.slice(1).map((d,i)=>Math.abs(d-step[i]));check(Math.max(...jump)<0.0017/${GLIDE_SECONDS.auto}**2,'Its speed never jumps, not as the page lands either');
   check(land<0||at[land].center<0.12,'It is nearly there when the page has landed');
   engine.previous();for(let i=0;i<10;i++)engine.test.advance(frame);const mid=engine.getState();check(mid.gliding&&Math.abs(engine.test.camera().center-mid.center)<1e-12,'What is drawn and what lies under the pointer share the place of the book');
   engine.test.advance(3);check(engine.getState().center===0.5&&engine.getState().page===1,'And back');
   // A click while a page comes down is meant for the next: it goes as soon as this one lies, and not before; one made while it goes up is not.
   engine.next();engine.test.advance(3);const page=engine.getState().page,till=(ok)=>{let t=0;for(;t<3&&!ok(engine.getState());t+=frame)engine.test.advance(frame,frame);return t};engine.next();engine.test.advance(0.2,frame);engine.next();const down=till(s=>s.theta>Math.PI-0.3);engine.next();const lay=till(s=>s.page===page+2);const goes=engine.getState();engine.test.advance(3);
   check(goes.turning&&goes.theta<0.2&&lay<0.45&&engine.getState().page===page+4&&!engine.getState().turning,'A click as a page comes down turns the next one as soon as it lies ('+(0.2+down+lay).toFixed(2)+' s), one while it goes up is let go');
   engine.previous();engine.test.advance(3);engine.previous();engine.test.advance(3);engine.previous();engine.test.advance(3);check(engine.getState().page===1,'Back on the cover');
   // A third of a second, from the fore-edge to half a page past the middle of the stage: the book is still on its way.
   const s=engine.test.stage(),k=engine.test.project([1,0,0])[0]-engine.test.project([0,0,0])[0],p0=engine.test.project([0.93,-0.2,0.01]),quick=[p0];for(let i=1;i<=21;i++){const u=i/21;quick.push([p0[0]+(s.width/2-0.5*k-p0[0])*u*u*(3-2*u),p0[1]])}
   engine.test.drag(quick);engine.test.release();engine.test.advance(3);check(engine.getState().page===3,'A short, quick drag opens the cover before the book has caught up');
   engine.previous();engine.test.advance(3);}
  engine.setView('sheet');engine.next();check(engine.getState().page===2,'Sheet mode advances one page');
  engine.setView('book');check(engine.getState().spread===1,'Sheet maps back to correct spread');
  const stock=host.querySelector('[data-setting="stock"]');stock.value='newsprint';stock.dispatchEvent(new Event('input',{bubbles:true}));
  check(engine.getConfig().stock==='newsprint'&&engine.getConfig().grain===0.72,'Stock applies paper colour, gloss and grain together');
  check(engine.getConfig().gsm===52&&engine.getConfig().caliper===80,'Stock applies independent weight and thickness');
  check(/Bending length 6[0-9] mm/.test(host.querySelector('[data-readout]').textContent),'Bending length readout follows the stock');
  engine.configure({gsm:240,caliper:100,roughness:0.45,quality:'economy'});await delay(100);engine.test.renderNow();
  check(engine.getConfig().gsm===240&&engine.getConfig().caliper===100,'Weight, thickness and roughness adjust independently');
  check(engine.getDiagnostics().pixels<=2e6||engine.getDiagnostics().backing[0]<=Math.ceil(host.querySelector('canvas').getBoundingClientRect().width)+1,'Economy mode respects the framebuffer budget');
  host.querySelector('[data-reset]').click();check(engine.getConfig().stock===PrintMockup.printPublications.pitchfork.stock,'Reset restores publication preset');
  const hit=host.querySelector('.pm-hit');hit.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));
  check(engine.getState().page===20,'End reaches final back cover');check(host.querySelector('[data-step="1"]').disabled,'No blank turn beyond last page');
  hit.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));check(engine.getState().page===1,'Home returns to cover');
  check(document.documentElement.scrollWidth<=innerWidth+1,'Preview fits the viewport without horizontal overflow');
  const first=engine;first.destroy();check(!host.printMockup&&host.children.length===0,'Destroy removes canvas, observers and public instance');
  engine=PrintMockup.mountPrintMockup(host,PrintMockup.printPublications.specimen);await ready();
  check(engine.getState().renderer==='webgl'&&engine.getConfig().stock===PrintMockup.printPublications.specimen.stock,'Second publication mounts with its own preset');
  engine.next();await settled();check(engine.getState().page===3,'Specimen pages turn in reading order');
  engine.destroy();window.__studio=null;
  const lead=document.getElementById('lead');
  engine=PrintMockup.mountPrintMockup(host,PrintMockup.printPublications.pitchfork,{mode:'embed',start:2,bleed:lead,onOpenStudio:(c)=>{window.__studio=c}});await ready();
  check(!host.querySelector('.pm-title')&&!host.querySelector('.pm-controls')&&getComputedStyle(host.querySelector('.print-mockup')).borderTopWidth==='0px','Embedded mode has no frame, title or settings panel');
  check(getComputedStyle(host.querySelector('.pm-stage')).backgroundColor==='rgba(0, 0, 0, 0)','Embedded stage has no backdrop of its own');
  check(engine.getState().page===5,'Embedded mode opens on its start spread');
  host.querySelector('[data-studio]').click();check(window.__studio&&window.__studio.spread===2&&window.__studio.stock===PrintMockup.printPublications.pitchfork.stock,'Paper & light hands the current page and stock to the studio');
  check(document.documentElement.scrollWidth<=innerWidth+1,'Embedded overscan never scrolls the page sideways');
  {const c=host.querySelector('canvas').getBoundingClientRect(),l=lead.getBoundingClientRect(),st=host.querySelector('.pm-stage').getBoundingClientRect(),o=engine.test.canvas().overscan;
   check(Math.abs(c.left-l.left)<=1&&Math.abs(c.right-l.right)<=1&&getComputedStyle(lead).overflowX==='clip','Embedded canvas runs the full width of its bleed element, which clips sideways');
   check(Math.abs(st.top-c.top-0.3*st.height)<=1&&Math.abs(c.bottom-st.bottom-0.7*st.height)<=1&&Math.abs(o.top-0.3)<0.01&&Math.abs(o.bottom-0.7)<0.01,'Embedded canvas has room above the book and its shadow below');
   const aim=engine.test.camera().target,tip=engine.test.project(aim);check(Math.abs(tip[0]-st.width/2)<0.5&&Math.abs(tip[1]-st.height/2)<0.5,'Off-centre canvas keeps the book framed to the stage');}
  {// Folded on a narrow, tall stage (a phone; bookLayout's fold): one page faces the viewer, the pages before it are rolled back round the spine behind it, their heads showing above it.
   const was=engine.getState().spread,counter=host.querySelector('.pm-counter'),settle=async()=>{for(let i=0;i<200;i++){if(engine.getDiagnostics()?.pendingTextures===0)return;await delay(20)}};
   const phasesOf=(go)=>{const seen=new Set();go();for(let i=0;i<600&&engine.getState().turning;i++){engine.test.advance(1/60);seen.add(engine.getState().phase)}return seen};
   host.style.maxWidth='300px';lead.style.setProperty('--pm-lead-height','420px');await delay(120);
   const s=engine.getState();
   const spine=engine.test.project([0,0,0])[0],fore=engine.test.project([1,0,0])[0],half=engine.test.stage().width/2;
   check(s.fold&&s.spread===was&&spine>0&&spine<half&&fore>half&&fore<half*2&&/^Page [0-9IV]+$/.test(counter.textContent),'A narrow, tall stage folds the book on its spread: one page, framed with the roll beside it');
   {const f=engine.test.fan(),top=engine.test.project([0.5,PrintMockup.printPublications.pitchfork.aspect/2,0])[1],crest=Math.min(...f.outline.map(o=>o[1])),stage=host.querySelector('.pm-stage').getBoundingClientRect();
    check(f.sheets===was&&f.strips===was-1&&f.shares.every((v,i)=>!i||v>f.shares[i-1])&&crest>0&&crest<top-12,'Every page before it shows behind it, each turned a little further than the one inside it ('+f.sheets+' sheets, '+Math.round(top-crest)+' px above the head)');
    const hit=host.querySelector('.pm-hit'),press=(x,y)=>{for(const type of ['pointerdown','pointerup'])hit.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:7,button:0,pointerType:'mouse',clientX:x,clientY:y}))};
    await settle();press(...f.crest);const back=engine.getState().phase;engine.test.advance(4);check(back==='unwrap'&&engine.getState().spread===was-1,'A press on a page that shows behind brings it back');
    await settle();engine.next();engine.test.advance(4);await settle();check(engine.getState().spread===was,'and forward again');
    check(engine.getDiagnostics().textureBytes<=112*1024*1024,'The pages behind keep inside the texture budget ('+Math.round(engine.getDiagnostics().textureBytes/1048576)+' MB)');}
   {// Held up on its roll, the book would take a faint grey of light from the table a long way off: over the bar above the stage, and as far as the table is drawn, where it stopped in a straight line. It ends before.
    engine.test.clear();const {width,overscan}=engine.test.canvas(),cv=host.querySelector('canvas'),cw=cv.width,ch=cv.height,top=Math.round(overscan.top*engine.test.stage().height*cw/width)-2,px=engine.test.probe(0,ch-top,cw,top);let over=0;
    for(let y=0;y<top;y++)for(let x=0;x+60<=cw;x+=30){let sum=0;for(let i=0;i<60;i++)sum+=px[(y*cw+x+i)*4+3];over=Math.max(over,sum/60)}
    check(over<0.8,'Folded, its shade ends below what stands above the stage ('+over.toFixed(1)+' of 255 at most)')}
   await settle();let seen=phasesOf(()=>engine.next());
   check(engine.getState().spread===was+1&&seen.has('turn')&&seen.has('wrap')&&!seen.has('unwrap'),'Folded, a leaf that comes down beside the page goes on round behind it');
   await settle();seen=phasesOf(()=>engine.previous());
   check(engine.getState().spread===was&&seen.has('unwrap')&&seen.has('turn')&&!seen.has('wrap'),'Folded, a turn back first brings the leaf round from behind');
   {// In the enlarged book a hand can take hold of the roll. A leaf let go while it still comes round turns back from where it is, without a jump.
    await settle();const p=engine.test.project([-0.07,0,0]);engine.test.drag(Array.from({length:9},(_,i)=>[p[0]-i*3,p[1]]));engine.test.release();
    let last=engine.getState().folding,least=last,most=0;for(let i=0;i<200;i++){engine.test.advance(1/60,1/60);const s=engine.getState();if(!s.turning)break;most=Math.max(most,Math.abs(s.folding-last));last=s.folding;least=Math.min(least,last)}
    engine.test.advance(3);check(least<0.9&&least>0.5&&most<0.06&&last>0.99&&engine.getState().spread===was,'Folded, a leaf let go while it still comes round goes back from where it is ('+[least,most,last].map(v=>v.toFixed(2))+')')}
   {// The turn onto the back cover takes the whole book along. It asks for a page's drag: not for a touch, nor for the width of the phone.
    const last=PrintMockup.printPublications.pitchfork.pages.length/2-1,go=async n=>{for(let i=0;i<30&&engine.getState().spread!==n;i++){engine.getState().spread<n?engine.next():engine.previous();engine.test.advance(4);await settle()}};
    const swipe=async(far,seconds)=>{await go(last);const one=engine.test.project([1,0,0])[0]-engine.test.project([0,0,0])[0],p0=engine.test.project([0.93,-0.2,0.01]),n=Math.round(seconds*60),points=[p0];
     for(let i=1;i<=n;i++){const u=i/n;points.push([p0[0]-far*one*u*u*u*(10-15*u+6*u*u),p0[1]])}
     engine.test.drag(points);engine.test.release();engine.test.advance(4);return engine.getState().spread===last+1};
    const slow=await swipe(0.05,1.5),drag=await swipe(0.35,0.3),flick=await swipe(0.1,0.08);
    check(!slow&&drag&&flick,'Folded, the back cover turns as an inner page does: a flick or a third of a page, not a touch ('+[slow,drag,flick]+')');
    // Laid down by hand before the book has made room for it, a page waits where it lies; it does not rise again.
    await go(last);{const one=engine.test.project([1,0,0])[0]-engine.test.project([0,0,0])[0],p0=engine.test.project([0.93,-0.2,0.01]),points=[p0];for(let i=1;i<=15;i++)points.push([p0[0]-1.25*one*i/15,p0[1]]);engine.test.drag(points)}
    const laid=engine.getState().theta;engine.test.release();let low=laid;for(let i=0;i<60&&engine.getState().turning;i++){engine.test.advance(1/60,1/60);const s=engine.getState();if(s.turning)low=Math.min(low,s.theta)}
    engine.test.advance(4);check(laid>1.7&&low>laid-0.03&&engine.getState().spread===last+1,'A page laid down by hand does not rise again to wait for its book ('+laid.toFixed(2)+' > '+low.toFixed(2)+')');await go(was)}
   host.style.maxWidth='';lead.style.removeProperty('--pm-lead-height');await delay(120);
   const back=engine.test.stage();check(engine.getState().fold===(back.height>=back.width*0.9)&&engine.getState().spread===was,'Back on a wide stage the book lies open again on its spread');}
  engine.destroy();check(lead.style.overflowX===''&&!host.printMockup,'Destroy hands the bleed element back as it was');
  engine=PrintMockup.mountPrintMockup(host,PrintMockup.printPublications.pitchfork,{mode:'embed',start:2,bleed:lead});await ready();
  output.textContent=results.join('\\n')+'\\n'+results.length+' checks passed.';document.documentElement.dataset.test='passed';
 }catch(error){output.textContent=results.join('\\n')+'\\nFAIL '+error.stack;document.documentElement.dataset.test='failed';throw error}
};
document.getElementById('test').onclick=()=>window.runPrintVerification().catch(console.error);
if(new URLSearchParams(location.search).has('test'))runPrintVerification().catch(console.error);
</script></html>`
  await mkdir(resolve(output, ".."), { recursive: true })
  await writeFile(output, template)
  console.log(`Offline print preview: ${output}`)
  return output
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await createPrintFixture(process.argv[2])
