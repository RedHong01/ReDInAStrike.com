import {publications} from './manifest.js'
const frame=document.getElementById('frame'), stage=document.getElementById('stage'), status=document.getElementById('status')
const list=document.getElementById('works'), all=document.getElementById('all'), one=document.getElementById('one')
let current=0,running=false
const rows=publications.map((work,i)=>{
 const li=document.createElement('li')
 const row=document.createElement('div');row.className='row'
 const label=document.createElement('span');label.textContent=work.title+(work.variant?' / '+(work.variant==='film'?'red film':'paper'):'')
 const button=document.createElement('button');button.textContent='Preview';button.onclick=()=>load(i)
 row.append(label,button);li.append(row)
 const detail=document.createElement('small');detail.textContent=work.turns+' turns';li.append(detail)
 const links=document.createElement('div');li.append(links);list.append(li)
 return {detail,links,button}
})
const fit=()=>frame.style.transform='scale('+ Math.min((stage.clientWidth-24)/1080,(stage.clientHeight-24)/1920)+')'
window.addEventListener('resize',fit);fit()
const delay=ms=>new Promise(r=>setTimeout(r,ms))
async function load(i){
 current=i
 frame.src='/social-studio/index.html?work='+publications[i].id
 status.textContent='Loading '+publications[i].title+'…'
 await new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=reject})
 for(let j=0;j<400;j++){
  const studio=frame.contentWindow.studio
  if(studio?.api.getState().ready && studio.api.getDiagnostics()?.pendingTextures===0){
   if(studio.api.getState().renderer!=='webgl')throw Error('WebGL unavailable')
   status.textContent='Ready · '+publications[i].title
   return studio
  }
  await delay(100)
 }
 throw Error('Studio did not finish loading.')
}
function link(blob,filename,label,container){
 const a=document.createElement('a');a.className='download';a.href=URL.createObjectURL(blob);a.download=filename;a.textContent=label;container.append(a)
}
async function run(indices){
 if(running)return;running=true;all.disabled=one.disabled=true;rows.forEach(r=>r.button.disabled=true)
 try{
  for(const i of indices){
   const work=publications[i],row=rows[i]
   const studio=await load(i)
   row.detail.textContent='Rendering…'
   const result=await frame.contentWindow.renderPrintReel(message=>{status.textContent=work.title+' · '+message;row.detail.textContent=message})
   row.links.replaceChildren()
   link(result.video,work.id+'-v2-reel.h264','H.264',row.links)
   link(result.cover,work.id+'-v2-cover.png','Cover PNG',row.links)
   link(new Blob([JSON.stringify(result.report,null,2)],{type:'application/json'}),work.id+'-v2-report.json','Report',row.links)
   row.detail.textContent='Done · '+result.report.seconds.toFixed(1)+' s · '+result.report.turns.length+' turns'
  }
  status.textContent='Finished · files are ready to download'
 }catch(e){status.textContent='ERROR: '+(e.stack||e.message);console.error(e)}
 finally{running=false;all.disabled=one.disabled=false;rows.forEach(r=>r.button.disabled=false)}
}
all.onclick=()=>run(publications.map((_,i)=>i))
one.onclick=()=>run([current])
load(0).catch(e=>status.textContent='ERROR: '+e.message)
