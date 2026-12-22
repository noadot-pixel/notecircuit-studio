'use strict'
const $=id=>document.getElementById(id), N=NC
const icons={help:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',plus:'M5 12h14M12 5v14',open:'M3 19V5h7l2 3h8v3M3 19l3-8h16l-3 8Z',down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',pen:'M4 20l1-5L17 3l4 4L9 19Z M14 6l4 4',undo:'M8 5l-5 5 5 5M3 10h11a6 6 0 0 1 6 6v3',redo:'M16 5l5 5-5 5m5-5H10a6 6 0 0 0-6 6v3',play:'M6 4l13 8-13 8Z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',stop:'M6 6h12v12H6z',start:'M5 5v14m13-14L8 12l10 7Z',loop:'M3 12V9q0-3 3-3h14l-3-3m3 3-3 3M21 12v3q0 3-3 3H4l3 3m-3-3 3-3',metro:'M4 20L10 4h4l6 16ZM12 16l8-12M8 16h8',left:'M14 6l-6 6 6 6',right:'M10 6l6 6-6 6',sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',copy:'M9 9h11v12H9zM15 6V3H4v12h2',paste:'M8 5H4v16h16V5h-4M8 3h8v5H8zm0 10h8m-8 4h5',bin:'M3 6h18M9 3h6M6 7l1 14h10l1-14m-8 4v6m4-6v6',lock:'M5 10h14v11H5zm3 0V7a4 4 0 1 1 8 0v3m-4 5v2',x:'M6 6l12 12M6 18 18 6',drums:'M3 10q9 5 18 0v8q-9 5-18 0zm0 0q5-3 18 0M9 7 4 2m10 5 6-5M8 13v6m8-6v6',bass:'M3 12v2m4-8v12m5-15v18m5-13v8m4-6v4',harp:'M2 5h20v14H2zM7 5v14m5-14v14m5-14v14M5 5v7m5-7v7m5-7v7',guitar:'M13 10 21 2l1 2-8 8q2 6-4 9-9 2-8-6 1-6 6-5 2-4 5 0ZM8 14l2 2',flute:'M4 16 17 3l4 4L8 20H4zM9 14l1 1m2-4 1 1m2-4 1 1',note:'M8 17V6l12-3v12m-12 2a3 3 0 1 1-3-3h3m12 1a3 3 0 1 1-3-3h3'}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(icons[k]||icons.note)+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.i)))
const keys=Object.keys(N.names), colors=['#ffa16f','#70dcc8','#b89bfa','#7bbaff','#f9cc74','#ee97bb','#b9e792']
const color=k=>colors[keys.indexOf(k)%colors.length],pitch=m=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][m%12]+(Math.floor(m/12)-1)
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n)), bars=()=>Math.ceil(s.steps/16)
const group=e=>N.track(e[1]), tracksFor=song=>keys.filter(k=>song.events.some(e=>group(e)===k))
let s=N.demo(), list=tracksFor(s), current='drums',bar=0,pos=0,hi=72,from=0,to=0,loop=false,metro=false,clipboard=null
const muted=new Set(),solo=new Set(),undo=[],redo=[],audible=k=>!muted.has(k)&&(!solo.size||solo.has(k))
let timer,dirty=false,cache=new Map()
function say(t){$('toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3700)}
function snapshot(){return JSON.stringify({s,list,current,bar,hi,from,to})}
function persist(){
 dirty=true
 try{localStorage.setItem('nc_work_1',snapshot());$('status').textContent='이 기기에 저장됨'}catch{$('status').textContent='파일로 저장하세요'}
}
function restore(raw){
 let a=JSON.parse(raw);s=N.check(a.s,true);current=a.current;list=a.list;bar=a.bar;hi=a.hi;from=a.from;to=a.to;pos=bar*16
}
try{const last=localStorage.getItem('nc_work_1');if(last){restore(last);$('status').textContent='최근 작업 복원됨';dirty=true}}catch{}
function commit(fn){
 let before=snapshot()
 try{fn();s=N.check(s,true)}
 catch(e){restore(before);paint();throw e}
 if(snapshot()!==before){undo.push(before);if(undo.length>24)undo.shift();redo.length=0;persist()}
 paint()
}
function history(src,dst){if(!src.length)return;halt();dst.push(snapshot());restore(src.pop());muted.clear();solo.clear();persist();paint()}
function load(song,parts=tracksFor(song)){
 halt();muted.clear();solo.clear();loop=false
 commit(()=>{s=song;list=parts;current=list.find(k=>s.events.some(e=>e[0]<16&&group(e)===k))||list[0];pos=bar=from=0;to=bars()-1;fit()})
}
function fit(){
 let ns=s.events.filter(e=>group(e)===current), local=ns.filter(e=>e[0]>>4===bar)
 if(local.length){
  const pitches=local.map(e=>e[2]),center=(Math.min(...pitches)+Math.max(...pitches))/2+6
  const windows=Array.from({length:73},(_,i)=>i+30)
  const score=h=>1000*pitches.filter(m=>h>=m&&m>=h-12).length-Math.abs(center-h)
  hi=windows.reduce((best,h)=>score(h)>score(best)?h:best,30)
  return
 }
 hi=clamp((ns.length?Math.round(ns.reduce((a,e)=>a+e[2],0)/ns.length):current==='bass'?36:64)+6,30,102)
}
let ac,master,noise,limiter,run=null
function context(){
 if(!ac){
  ac=new AudioContext();master=ac.createGain();limiter=ac.createDynamicsCompressor()
  master.connect(limiter);limiter.connect(ac.destination);master.gain.value=$('vol').value/100
  noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);let a=noise.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1
 }
 if(ac.state==='suspended')ac.resume()
}
const openHats=new Set()
function hit([,k,m,v],t,output=master){
 const f=440*2**((m-69)/12),power=v/127
 function tone(type,hz,end,dur,g,delay=0,band=0){
  let n,gain=ac.createGain(),a=t+delay
  if(type==='noise'){n=ac.createBufferSource();n.buffer=noise}
  else {n=ac.createOscillator();n.type=type;n.frequency.setValueAtTime(hz,a);if(end)n.frequency.exponentialRampToValueAtTime(end,a+dur*.6)}
  if(band){let filter=ac.createBiquadFilter();filter.type='highpass';filter.frequency.value=band;n.connect(filter);filter.connect(gain)}else n.connect(gain)
  gain.gain.setValueAtTime(.0001,a);gain.gain.exponentialRampToValueAtTime(g*power,a+.004);gain.gain.exponentialRampToValueAtTime(.0001,a+dur)
  gain.connect(output);n.start(a);n.stop(a+dur+.005)
  if(k==='hat_open'){openHats.add(n);n.onended=()=>openHats.delete(n)}
 }
 if(N.drums.includes(k)){
  let r=2**(clamp(m-60,-8,8)/12)
  if(k==='kick'){tone('sine',165*r,42*r,.41,.93);tone('noise',0,0,.035,.13,0,3800)}
  else if(k==='snare'||k==='rim'){tone('triangle',k==='rim'?500:220,135,.17,.29);tone('noise',0,0,k==='rim'?.07:.27,.5,0,1400)}
  else if(k==='clap'){for(let i=0;i<3;i++)tone('noise',0,0,i===2?.26:.04,.21,i*.016,990)}
  else if(k.startsWith('tom'))tone('sine',(k==='tom_low'?180:270)*r,k==='tom_low'?86:150,.4,.52)
  else{
    if(k==='hat_closed')for(let n of openHats)try{n.stop(t+.003)}catch{}
    tone('noise',0,0,({hat_open:.46,hat_closed:.085,ride:.55,crash:.98})[k],.32,0,6500*r)
    if(k==='ride')tone('sine',3700,0,.39,.08)
  }
 }else{
  let dur=({bass:.47,chime:.8,bell:.8,guitar:.37,flute:.48,banjo:.25})[k]||.61
  tone(k==='bit'?'square':k==='flute'||k==='chime'?'sine':'triangle',f,0,dur,k==='bass'?.46:.26)
  tone('sine',f*(k==='chime'?3.01:2),0,dur*.54,k==='guitar'?.12:.055)
 }
}
function audition(e){context();hit(e,ac.currentTime+.01)}
function halt(reset=false,natural=false){
 if(run){
  clearInterval(run.timer)
  if(!natural){
   run.output.gain.setTargetAtTime(0,ac.currentTime,.003)
   const next=run.queue.find(x=>x.at>ac.currentTime)?.n??run.next
   if(!reset){
    pos=next>=(loop?Math.min(s.steps,16*(to+1)):s.steps)?(loop?16*from:0):next
    if(bar!==pos>>4){bar=pos>>4;fit();grid();draw()}
   }
  }
  run=null;tick()
 }
 $('play').innerHTML=icon('play');$('play').setAttribute('aria-label','재생')
 if(reset){pos=loop?from*16:0;bar=pos>>4;fit();paint()}
}
function transport(){
 if(run){halt();return}
 context()
 if(loop&&(pos<from*16||pos>to*16+15))pos=from*16
 $('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','일시 정지')
 const state=run={next:pos,at:ac.currentTime+.03,output:ac.createGain(),queue:[]}
 state.output.connect(master)
 function pump(){
  if(run!==state)return
  while(state.at<ac.currentTime+.095){
   const end=loop?Math.min((to+1)*16,s.steps):s.steps
   if(state.next>=end){if(loop)state.next=from*16;else{if(ac.currentTime>=state.at)halt(true,true);return}}
   if(state.at<ac.currentTime-.2)state.at=ac.currentTime+.03
   let n=state.next++, at=state.at
   state.queue=state.queue.filter(x=>x.at>ac.currentTime)
   state.queue.push({n,at})
   for(let e of cache.get(n)||[])if(audible(group(e)))hit(e,at,state.output)
   if(metro&&n%4===0)hit([n,'bit',n%16?83:90,40],at,state.output)
   setTimeout(()=>{if(run!==state)return;pos=n;if(bar!==n>>4){bar=n>>4;fit();grid();draw()}tick()},Math.max(0,1000*(at-ac.currentTime)))
   state.at+=15/s.bpm
  }
 }
 state.timer=setInterval(pump,20);pump()
}
function go(b,p=b*16){
 let playing=!!run;halt();bar=clamp(b,0,bars()-1);pos=clamp(p,bar*16,Math.min(bar*16+15,s.steps-1))
 if(loop&&(bar<from||bar>to))from=to=bar
 fit();paint();if(playing)transport()
}
function tick(){
 const t=Math.round(pos*150/s.bpm)/10
 $('time').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(1).padStart(4,'0')
 $('beat').textContent=[(pos>>4)+1,((pos>>2)%4)+1,(pos%4)+1].join(' . ')
 $('pointer').style.left=100*pos/s.steps+'%'
 $('grid').querySelectorAll('.now').forEach(el=>el.classList.remove('now'))
 if(run||pos%16)$('grid').querySelectorAll('[data-t="'+(pos%16)+'"]').forEach(el=>el.classList.add('now'))
}
function draw(){
 let c=$('overview'),ctx=c.getContext('2d'),w=c.width=c.clientWidth*2,h=c.height=112
 let scale=w/s.steps, dy=72/list.length
 ctx.fillStyle='#282c39';ctx.fillRect(scale*bar*16,0,16*scale,h)
 if(loop){ctx.fillStyle='#bdf68b19';ctx.fillRect(scale*from*16,0,(to+1-from)*16*scale,h)}
 let every=Math.max(1,Math.ceil(84/(scale*16)))
 ctx.font='19px Consolas,monospace'
 for(let b=0;b<bars();b+=every){let x=16*b*scale;ctx.fillStyle='#3c404f';ctx.fillRect(x,0,1,h);ctx.fillStyle='#aab0bf';ctx.fillText(String(b+1),x+6,22)}
 for(const [t,k,m,v] of s.events){
  const id=N.track(k), i=list.indexOf(id)
  ctx.fillStyle=color(id);ctx.globalAlpha=audible(id)?.42+.56*v/127:.14
  ctx.fillRect(t*scale,31+i*dy+(dy*.1),Math.max(2,scale*.82),Math.max(2,dy*.75))
 }
 ctx.globalAlpha=1
}
function tracks(){
 $('num').textContent=list.length
 $('tracks').replaceChildren()
 list.forEach(k=>{
  let row=document.createElement('div'),events=s.events.filter(e=>group(e)===k)
  row.className='track'+(current===k?' active':'');row.style.setProperty('--c',color(k))
  row.innerHTML='<button>'+icon(k)+'<span>'+N.names[k]+'<small>'+events.length+' notes</small></span></button>'
  row.firstChild.onclick=()=>{current=k;fit();paint()}
  for(let set of [muted,solo]){
   let b=document.createElement('button');b.textContent=set===muted?'M':'S';b.title=N.names[k]+(set===muted?' 음소거':'만 듣기');b.setAttribute('aria-label',b.title)
   b.setAttribute('aria-pressed',set.has(k));b.onclick=()=>{if(set.has(k))set.delete(k);else set.add(k);tracks();draw()};row.append(b)
  }
  $('tracks').append(row)
 })
}
function paint(){
 cache=new Map();for(let e of s.events){if(!cache.has(e[0]))cache.set(e[0],[]);cache.get(e[0]).push(e)}
 $('title').value=s.title;fitTitle()
 $('info').textContent=bars()+' 마디  ·  '+s.events.length.toLocaleString()+' 음'
 $('bpm').value=s.bpm;$('total').textContent='/ '+bars()+' 마디';$('bar').max=bars()
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
 $('in').value=from+1;$('out').value=to+1;$('repeat').hidden=!loop
 $('loop').setAttribute('aria-pressed',loop);$('metro').setAttribute('aria-pressed',metro)
 tracks();grid();draw();tick()
}
function grid(){
 const g=$('grid'),drum=current==='drums'
 $('bar').value=bar+1;$('prev').disabled=!bar;$('next').disabled=bar===bars()-1
 $('part').textContent=N.names[current];$('current').textContent=(bar+1)+'마디'
 $('pitch').hidden=drum;$('paste').disabled=clipboard===null
 document.documentElement.style.setProperty('--tone',color(current))
 g.className=drum?'':'pitched';g.innerHTML='<div>1 / 16</div>'
 const rows=drum?N.drums:Array.from({length:13},(_,i)=>hi-i)
 const local=s.events.filter(e=>e[0]>>4===bar&&group(e)===current)
 const extra=drum?[]:[...new Set(local.map(e=>e[2]).filter(m=>m>hi||m<hi-12))]
 if(extra.length){rows.push(...extra);rows.sort((a,b)=>b-a)}
 g.classList.toggle('wide',rows.length>15)
 $('hint').textContent=extra.length?'색이 다른 음이름은 기본 음역 밖의 음입니다. ±12로 음역을 옮길 수 있습니다.':'클릭으로 입력·삭제  /  우클릭 또는 길게 눌러 수정'
 for(let i=0;i<16;i++)g.insertAdjacentHTML('beforeend','<div data-t="'+i+'" class="'+(i%4?'':'barline')+'">'+[1+(i>>2),'e','&','a'][i%4]+'</div>')
 rows.forEach((row,i)=>{
  let b=document.createElement('button'),name=drum?N.labels[i]:pitch(row),k=drum?row:current,m=drum?60:row
  b.className='pitch'+(extra.includes(m)?' extra':'');b.innerHTML='<span>▶</span>'+name;b.title='미리듣기 '+name;b.onclick=()=>audition([0,k,m,+$('vel').value]);g.append(b)
  for(let col=0;col<16;col++){
   let t=bar*16+col,hits=local.filter(e=>e[0]===t&&e[1]===k&&(drum||e[2]===m)),e=hits[0]
   let pad=document.createElement('button'),label=name+' · '+(col+1)+'칸'+(e?' · 세기 '+e[3]:'')
   pad.className='cell'+(col%8>=4?' alt':'')+(col&&col%4===0?' gap':'')+(e?' noteon':!drum&&name.includes('♯')?' black':'')
   pad.dataset.t=col;pad.title=label;pad.setAttribute('aria-label',label);pad.setAttribute('aria-pressed',!!e)
   pad.disabled=t>=s.steps
   if(e)pad.style.setProperty('--power',(32+e[3]*.53)+'%')
   if(hits.length>1)pad.textContent='×'+hits.length
   pad.onpointerenter=()=>$('cursor').textContent=label
   let long,held=false
   pad.onclick=()=>{if(held)return;const add=[t,k,m,+$('vel').value];try{commit(()=>{if(e)s.events.splice(s.events.indexOf(e),1);else s.events.push(add)});if(!e)audition(add)}catch(err){say(err.message)}}
   function edit(){modal('음표 수정',field('음높이 · MIDI','mid',e?.[2]??m,18,102)+field('세기','power',e?.[3]??+$('vel').value,1,127),'적용',()=>{
    let v=[t,k,+$('mid').value,+$('power').value]
    commit(()=>{if(e)s.events.splice(s.events.indexOf(e),1);s.events.push(v)});audition(v)
   })}
   pad.oncontextmenu=ev=>{ev.preventDefault();if(!$('modal').open)edit()}
   pad.onpointerdown=ev=>{held=false;if(ev.pointerType==='touch')long=setTimeout(()=>{held=true;if(!$('modal').open)edit()},550)}
   pad.onpointerup=pad.onpointercancel=pad.onpointerleave=()=>clearTimeout(long)
   g.append(pad)
  }
 })
}
const field=(label,id,v,min,max)=>'<label>'+label+'<input id="'+id+'" required type="number" step="'+(id==='newbpm'?'0.1':'1')+'" min="'+min+'" max="'+max+'" value="'+v+'"></label>'
function modal(title,body,action,onSubmit){
 if(run)halt()
 const d=$('modal');$('heading').textContent=title;$('content').innerHTML=body;$('ok').textContent=action;$('err').textContent=''
 $('form').onsubmit=async ev=>{ev.preventDefault();$('ok').disabled=true;try{await onSubmit();d.close()}catch(e){$('err').textContent=e.message||'내용을 다시 확인하세요.'}finally{$('ok').disabled=false}}
 d.showModal()
}
$('cancel').onclick=$('x').onclick=()=>$('modal').close()
function fileDialog(append,files){
 modal(append?'파트 파일 합치기':'악보 불러오기','<p>'+(append?'첫 마디를 맞춰 합칩니다. 교체하면 해당 악기의 기존 음은 모든 마디에서 지워집니다.':'전체 악보 하나 또는 여러 파트의 JSON을 선택하세요. 기존 악보는 실행 취소로 돌아갈 수 있습니다.')+'</p>'+(append?'<label>합치는 방법<select id="joinMode"><option value="voice">같은 악기 교체 · 킥과 스네어 등 개별 처리</option><option value="part">같은 파트 교체 · 드럼 전체를 한 파트로 처리</option><option value="layer">기존 음을 유지하고 겹치기</option></select></label>':'')+'<label>NoteCircuit JSON · 스튜디오 파트 ZIP<input type="file" id="files" accept=".json,.zip" multiple></label><label>또는 JSON 붙여넣기<textarea id="preview" rows="4" placeholder="클립보드의 악보를 붙여넣으세요"></textarea></label><p class="note">여러 파일은 같은 BPM이어야 합니다. 긴 곡의 끝에 맞춰 길이가 유지됩니다.</p>',append?'합치기':'불러오기',async()=>{
   const chosen=[...$('files').files],raw=$('preview').value.trim()
   if(chosen.length>32||chosen.reduce((n,f)=>n+f.size,0)>16777216)throw Error('최대 32개, 합계 16 MiB까지 선택하세요.')
   if(raw&&chosen.length)throw Error('파일 선택과 붙여넣기 중 한 가지를 사용하세요.')
   let songs=[]
   if(raw)songs.push(...N.read(new TextEncoder().encode(raw)))
   for(let f of chosen){
    try{songs.push(...N.read(new Uint8Array(await f.arrayBuffer())))}catch(err){throw Error(f.name+' · '+err.message)}
   }
   if(!songs.length)throw Error('파일을 고르거나 JSON을 붙여넣으세요.')
   let merged=append?N.overlay(s,songs,$('joinMode').value):N.merge(songs)
   load(merged);say(songs.length+'개 악보 · '+merged.events.length+'음 불러옴')
 })
 if(files)$('files').files=files
}
function download(data,name,type){
 const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a')
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000)
}
function save(){
 modal('악보 내보내기','<label>내보낼 내용<select id="what"><option value="all">전체 합주 · JSON</option><option value="one">선택한 파트 · '+N.names[current]+' JSON</option><option value="parts">파트별 분리 · ZIP</option><option value="each">드럼도 악기별로 분리 · ZIP</option></select></label><label>파일명 · 영문 소문자, 숫자, _ 또는 -<input id="filename" required pattern="[a-z0-9_\\-]{1,30}" maxlength="30" value="my_song"></label><div class="line">'+field('시작 마디','a',1,1,bars())+field('끝 마디','z',bars(),1,bars())+'</div>'+(loop?'<button type="button" id="useLoop">반복 구간만 선택 · '+(from+1)+'~'+(to+1)+'마디</button>':'')+'<p id="summary"></p><p class="note">전체 마디를 선택하면 앞부분의 쉼표가 유지됩니다. 게임에서는 ZIP을 풀고 JSON을 config/notecircuit/songs에 넣으세요. M과 S는 미리듣기에만 적용됩니다.</p>','다운로드',()=>{
   const mode=$('what').value,name=$('filename').value
   if(!/^[a-z0-9_-]{1,30}$/.test(name)||/^(con|prn|nul|aux|com\d|lpt\d)$/.test(name))throw Error('다른 파일명을 사용해 주세요.')
   let part=chosen()
   if(mode==='all'||mode==='one')download(JSON.stringify(part),name+(mode==='one'?'_'+current:'')+'.json','application/json')
   else download(N.zip([...N.split(part,mode==='each')].map(([k,v])=>[name+'_'+k+'.json',v])),name+'_parts.zip','application/zip')
   say('다운로드를 요청했습니다.')
 })
 function chosen(){return N.subset(s,(+$('a').value-1)*16,Math.min(s.steps,+$('z').value*16),$('what').value==='one'?current:'all')}
 function refresh(){try{let p=chosen();$('summary').textContent=p.events.length+'음 · '+p.steps+'칸 · '+(p.steps*15/p.bpm).toFixed(1)+'초'}catch{$('summary').textContent='선택한 구간에 음이 없습니다.'}}
 if(loop)$('useLoop').onclick=()=>{$('a').value=from+1;$('z').value=to+1;refresh()}
 $('what').onchange=$('a').oninput=$('z').oninput=refresh;refresh()
}
$('open').onclick=()=>fileDialog(false);$('merge').onclick=()=>fileDialog(true);$('save').onclick=save
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();if(!$('modal').open&&e.dataTransfer.files.length)fileDialog(false,e.dataTransfer.files)}
$('new').onclick=()=>modal('새 악보','<label>제목<input required id="nm" value="나의 첫 곡" maxlength="80"></label><div class="line">'+field('마디 수','len',8,1,2048)+field('BPM','newbpm',120,20,300)+'</div><p class="note">새 악보를 만들기 전에 지금 작업을 파일로 보관해 두세요.</p>','만들기',()=>{
 let song=N.check({title:$('nm').value,bpm:+$('newbpm').value,steps:16*+$('len').value,events:[]},true);load(song,['drums','bass','harp'])
})
$('help').onclick=()=>{
 modal('NoteCircuit Studio','<p><b>1 · 연주하기</b><br>재생을 누르고 타임라인을 클릭해 이동하세요. 반복 버튼을 켜면 시작과 끝 마디를 정할 수 있습니다. 소리는 브라우저에서 합성한 연습용 음색입니다.</p><p><b>2 · 파트 편집</b><br>M은 음소거, S는 단독 듣기입니다. 한 칸은 16분음표입니다. 왼쪽 이름으로 소리를 확인하고 빈칸을 누르면 음이 생깁니다. 세기를 바꾸려면 우클릭하거나 길게 누르세요. 복사와 붙여넣기는 선택한 파트의 한 마디를 교체합니다.</p><p><b>3 · 마인크래프트로</b><br>내보내기로 전체·단일 파트·파트 ZIP을 받으세요. 파일은 기기에서만 열리며 서버에 업로드되지 않습니다. 저장된 악보는 해당 브라우저의 마지막 작업 하나입니다. 중요한 곡은 다운로드하세요.</p><button type="button" id="demo">연습곡 ‘새벽 산책’ 열기</button>','닫기',()=>{})
 $('demo').onclick=()=>{load(N.demo());$('modal').close()}
}
$('trackadd').onclick=()=>{
 let choices=keys.filter(k=>!list.includes(k))
 if(!choices.length){say('모든 파트가 이미 있습니다.');return}
 modal('파트 추가','<label>악기<select id="newpart">'+choices.map(k=>'<option value="'+k+'">'+N.names[k]+'</option>').join('')+'</select></label>','추가',()=>{commit(()=>{current=$('newpart').value;list.push(current);fit()});$('tracks').lastElementChild.scrollIntoView({block:'nearest'})})
}
$('title').onchange=()=>{let v=$('title').value.trim();if(v)commit(()=>s.title=v);else paint()}
$('rename').onclick=()=>{$('title').focus();$('title').select()}
$('title').onfocus=()=>$('title').style.width='20em'
$('title').onblur=fitTitle
function fitTitle(){$('title').style.width=(Math.min(42,Array.from(s.title).reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.61),.6)))+'em'}
$('bpm').onchange=()=>commit(()=>s.bpm=clamp(Math.round(Number($('bpm').value)*10)/10,20,300))
$('bar').onchange=()=>go(Math.round(+$('bar').value)-1)
$('prev').onclick=()=>go(bar-1);$('next').onclick=()=>go(bar+1)
$('add').onclick=()=>{if(bars()===2048)return say('최대 2,048마디입니다.');halt();commit(()=>{s.steps=(bars()+1)*16;bar=bars()-1;pos=bar*16;loop=false})}
$('start').onclick=()=>{loop=false;go(0)}
$('play').onclick=transport;$('stop').onclick=()=>halt(true)
$('loop').onclick=()=>{loop=!loop;if(loop)from=to=bar;paint();if(run)go(bar)}
$('metro').onclick=()=>{metro=!metro;paint()}
for(let id of ['in','out'])$(id).onchange=()=>{
 let a=clamp(Math.round(+$('in').value)-1,0,bars()-1),b=clamp(Math.round(+$('out').value)-1,0,bars()-1)
 if(a>b)id==='in'?b=a:a=b;from=a;to=b;go(from)
}
$('thisbar').onclick=()=>{from=to=bar;go(bar)}
$('undo').onclick=()=>history(undo,redo);$('redo').onclick=()=>history(redo,undo)
$('vel').oninput=()=>$('vval').textContent=$('vel').value
$('vol').oninput=()=>{let v=$('vol').value;$('amt').textContent=v+'%';if(master)master.gain.value=v/100};$('vol').oninput()
$('first').onclick=()=>{let e=s.events.find(e=>group(e)===current);if(e)go(e[0]>>4,e[0]);else say('이 파트에는 아직 음이 없습니다.')}
$('lower').onclick=()=>{hi=clamp(hi-12,30,102);grid();tick()};$('higher').onclick=()=>{hi=clamp(hi+12,30,102);grid();tick()};$('focus').onclick=()=>{fit();grid();tick()}
$('timeline').onclick=e=>{let r=$('timeline').getBoundingClientRect(),p=clamp(Math.floor((e.clientX-r.left)*s.steps/r.width),0,s.steps-1);go(p>>4,p)}
function here(e){return (e[0]>>4)===bar&&group(e)===current}
$('copy').onclick=()=>{
 const notes=s.events.filter(here).map(([t,...x])=>[t%16,...x])
 if(!notes.length)return say('복사할 음이 없습니다.')
 clipboard={notes,src:current};$('paste').disabled=false;say(N.names[current]+' '+(bar+1)+'마디 복사됨')
}
$('paste').onclick=()=>{
 if((current==='drums')!==(clipboard.src==='drums'))return say('드럼과 선율 파트끼리는 교환할 수 없습니다.')
 try{commit(()=>{s.events=s.events.filter(e=>!here(e)).concat(clipboard.notes.map(([t,k,m,v])=>[bar*16+t,current==='drums'?k:current,m,v]));fit()});say('한 마디를 교체했습니다.')}catch(e){say(e.message)}
}
$('clear').onclick=()=>{commit(()=>s.events=s.events.filter(e=>!here(e)));say('한 마디를 비웠습니다. 실행 취소로 복원할 수 있습니다.')}
document.addEventListener('keydown',e=>{
 if($('modal').open)return
 if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)){if(e.key==='Enter')e.target.blur();return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)transport()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(bar+(e.key==='ArrowLeft'?-1:1))}
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();save()}
})
window.addEventListener('resize',draw);paint()

