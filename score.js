// NoteCircuit v1, 1 tick per sixteenth. No browser APIs required in this file.
const NC = (() => {
 const drums = ['kick','snare','hat_closed','hat_open','clap','tom_low','tom_high','crash','ride','rim']
 const names={drums:'드럼',bass:'베이스',harp:'피아노',flute:'플루트',guitar:'기타',chime:'차임',bell:'벨',xylophone:'실로폰',iron_xylophone:'철 실로폰',cow_bell:'카우벨',didgeridoo:'디저리두',bit:'비트',banjo:'밴조',pling:'플링'}
 const labels=['킥','스네어','닫힌 햇','열린 햇','클랩','낮은 탐','높은 탐','크래시','라이드','림']
 const voices=new Set([...drums,...Object.keys(names).slice(1)])
 const track=k=>drums.includes(k)?'drums':k
 const byTime=(a,b)=>a[0]-b[0]||a[1].localeCompare(b[1])||a[2]-b[2]||a[3]-b[3]
 const integer=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h
 function check(s,allowEmpty=false){
   if(!s||typeof s.title!='string'||!s.title.trim()||s.title.length>80||/[\x00-\x1f\x7f-\x9f]/.test(s.title)) throw Error('곡 제목은 한 줄로 1~80자까지 입력하세요.')
   if(!Number.isFinite(s.bpm)||s.bpm<20||s.bpm>300)throw Error('BPM은 20~300 사이의 숫자여야 합니다.')
   if(!integer(s.steps,1,32768))throw Error('길이는 1~32,768칸까지 가능합니다.')
   if(!Array.isArray(s.events)||(!allowEmpty&&!s.events.length)||s.events.length>40000)throw Error('곡마다 1~40,000개의 음이 필요합니다.')
   let count=new Uint8Array(s.steps)
   s.events.forEach((e,i)=>{
     if(!Array.isArray(e)||e.length!==4||!integer(e[0],0,s.steps-1)||!voices.has(e[1])||!integer(e[2],18,102)||!integer(e[3],1,127))throw Error((i+1)+'번째 음의 위치·악기·음높이·세기를 확인하세요.')
     if(++count[e[0]]>16)throw Error((1+(e[0]>>4))+'마디 '+(e[0]%16+1)+'칸의 동시 발음은 16개까지입니다.')
   })
   return {title:s.title,bpm:s.bpm,steps:s.steps,events:s.events.map(e=>[...e]).sort(byTime)}
 }
 function merge(songs,title) {
   if(!songs.length)throw Error('선택된 파일이 없습니다.')
   if(songs.some(s=>s.bpm!==songs[0].bpm))throw Error('파일들의 BPM이 다릅니다. 템포를 먼저 맞춰 주세요.')
   if(title===undefined){
     title=songs[0].title
     const base=title.slice(0,title.lastIndexOf(' · '))
     if(songs.length>1&&base.trim()&&songs.every(s=>{
       const part=s.title.slice(base.length+3)
       return s.title===base+' · '+part&&s.events.every(e=>track(e[1])===part||
         (part==='melody'&&!['drums','bass'].includes(track(e[1]))))
     }))title=base
   }
   return check({title,bpm:songs[0].bpm,steps:Math.max(...songs.map(s=>s.steps)),events:songs.flatMap(s=>s.events)})
 }
 function overlay(current,songs,mode='layer'){
   const input=merge(songs)
   const key=mode==='part'?e=>track(e[1]):e=>e[1]
   const changed=new Set(input.events.map(key))
   const keep=mode==='layer'?current.events:current.events.filter(e=>!changed.has(key(e)))
   return merge([{...current,events:keep},input],current.title)
 }
 function subset(s,from=0,to=s.steps,id='all'){
   return check({title:s.title,bpm:s.bpm,steps:to-from,events:s.events.filter(e=>e[0]>=from&&e[0]<to&&(id==='all'||track(e[1])===id||e[1]===id)).map(([t,...rest])=>[t-from,...rest])})
 }
 function split(s,individual=false){
   let dict=new Map()
   for(let e of check(s).events){
     let k=individual?e[1]:track(e[1])
     if(!dict.has(k))dict.set(k,{...s,events:[]})
     dict.get(k).events.push(e)
   }
   return dict
 }
 // Store-only ZIP. Kept simple to make exported part archives usable offline.
 const encoder=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true})
 function crc(a){let v=-1;for(let n of a){v^=n;for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0)}return (v^-1)>>>0}
 const le=(v,n=4)=>Array.from({length:n},(_,i)=>(v>>>(8*i))&255)
 function join(parts){let out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0)),off=0;for(let p of parts){out.set(p,off);off+=p.length}return out}
 function zip(files){
   let data=[],directory=[],offset=0
   for(let [filename,s] of files){
     let n=encoder.encode(filename),a=encoder.encode(JSON.stringify(check(s))),len=le(a.length)
     let h=[20,0,0,8,0,0,0,0,33,0,...le(crc(a)),...len,...len,...le(n.length,2),0,0]
     let head=[80,75,3,4,...h,...n]
     data.push(head,a);directory.push([80,75,1,2,20,0,...h,...Array(10).fill(0),...le(offset),...n])
     offset+=head.length+a.length
   }
   let dir=join(directory), cnt=le(directory.length,2)
   return join([...data,dir,[80,75,5,6,0,0,0,0,...cnt,...cnt,...le(dir.length),...le(offset),0,0]])
 }
 function read(bytes){
   const raw=a=>check(JSON.parse(decoder.decode(a)))
   if(bytes.length>4194304)throw Error('한 파일은 4 MiB까지 지원합니다.')
   if(bytes[0]!==80||bytes[1]!==75)return [raw(bytes)]
   let v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u=i=>v.getUint16(i,true),b=i=>v.getUint32(i,true)
   let i=0,songs=[]
   while(i+30<=bytes.length&&b(i)===0x04034b50){
     if(u(i+8)!==0||(u(i+6)&9)||b(i+18)!==b(i+22))throw Error('다른 프로그램으로 압축한 ZIP은 먼저 풀고 JSON을 선택하세요.')
     let a=i+30+u(i+26)+u(i+28),end=a+b(i+18),body=bytes.subarray(a,end)
     if(end>bytes.length||crc(body)!==b(i+14)||songs.length>=32)throw Error('손상되거나 너무 큰 묶음입니다.')
     songs.push(raw(body));i=end
   }
   if(!songs.length||i+22>bytes.length||b(i)!==0x02014b50||b(bytes.length-22)!==0x06054b50||u(bytes.length-12)!==songs.length)throw Error('스튜디오에서 만든 파트 ZIP을 선택하세요.')
   return songs
 }
 function demo(){
   let events=[]
   for(let bar=0;bar<8;bar++){
     const n=bar*16,put=(t,k,m,v)=>events.push([n+t,k,m,v])
     const root=[38,34,41,36][bar%4]
     for(let t of (bar%2?[0,6,9,11]:[0,3,6,8,11]))put(t,'kick',60,t%4?83:115)
     for(let t of [4,12])put(t,'snare',60,112)
     for(let t=0;t<16;t+=2)put(t,t===14?'hat_open':'hat_closed',60,t%4?60:84)
     for(let t of [4,12])put(t,'clap',60,68)
     if(bar%4===0)put(0,'crash',60,84)
     if(bar%4===3){put(13,'tom_high',60,88);put(15,'tom_low',60,100)}
     for(let t of [0,3,6,8,11,14])put(t,'bass',root+(t===6?7:t===14?12:0),t%4?77:101)
     for(let t of [0,6,10])for(let j of [0,bar%4===0?3:4,7])put(t,'harp',root+24+j,58)
     for(let [j,m] of [69,72,74,77,76,72].entries())put([0,3,4,7,10,12][j],'flute',m+(bar%2?-2:0),78)
     for(let t of [2,7,10,15])put(t,'guitar',root+19,64)
     for(let t of [6,14])put(t,'chime',root+36,48)
   }
   return check({title:'새벽 산책',bpm:108,steps:128,events})
 }
 return {drums,names,labels,voices,track,check,merge,overlay,split,subset,zip,read,demo}
})()
if(typeof module!=='undefined')module.exports=NC

