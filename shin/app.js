const $=id=>document.getElementById(id), asset=n=>'assets/'+n+'.png'
const defaultAudioByCharacter = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 16, 17, 18, 11]
const audioAsset = number => 'assets/audio/' + number + '.mp3'
const defaultAudioUrl = id => audioAsset(defaultAudioByCharacter[id])
const colors=['#ff8742','#ff5543','#b6bcc7','#ffcf47','#72ee68','#ca7553','#9cfd40','#59dcff','#ffb622','#6dc684','#be82ff','#ffd6a1','#ffeb42','#a6afbc','#ff78d4','#588afa','#39384c','#747583','#232138']
const paths={shuffle:'M3 6H6C11 6 13 18 18 18H21M17 14L21 18L17 22M3 18H6L9 15M15 8L18 6H21M17 2L21 6L17 10',pause:'M8 5V19M16 5V19',play:'M6 4L20 12L6 20Z',clearAll:'M4 10A8.5 8.5 0 1 1 5 17M3 4V11H10',edit:'M3 6H9M14 6H21M3 18H14M19 18H21M9 3H14V9H9ZM14 15H19V21H14Z',mute:'M3 9H7L12 4V20L7 15H3ZM16 10L21 15M16 15L21 10',solo:'M3 16V11A9 9 0 0 1 21 11V16M3 13H7V20H3ZM21 13H17V20H21Z',remove:'M5 5L19 19M19 5L5 19'}
function icon(el,name){el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';el.setAttribute('aria-label',el.title)}
for(let b of document.querySelectorAll('nav button'))icon(b,b.id)
let slots=Array(7).fill(null),chosen=null,menu=-1,solo=-1,drag,paused=false,ctx,epoch=0,elapsed=0,db
const art={},sounds={},voices=new Map(),tiles=[]
const customAudioFiles = new Map()
const defaultSounds = new Map()
const loadingDefaults = new Set()
const soundFor = id => sounds[id] ?? defaultSounds.get(id)
const picture=i=>art[i]||asset(i+4)
function audioContext(){
 if(!ctx){ctx=new AudioContext();epoch=ctx.currentTime}
 return ctx
}
function audioStart(){
 audioContext()
 if(!paused)ctx.resume()
}
async function decodeLoop(data){
 const context = audioContext()
 const original = await context.decodeAudioData(data)
 const loop = context.createBuffer(original.numberOfChannels, context.sampleRate * 4, context.sampleRate)
 for(let channel=0; channel<loop.numberOfChannels; channel++){
  loop.copyToChannel(original.getChannelData(channel).subarray(0, loop.length), channel)
 }
 return loop
}
async function loadDefaultSound(id){
 const url = defaultAudioUrl(id)
 if(!url || loadingDefaults.has(id) || defaultSounds.has(id))return
 loadingDefaults.add(id)
 try{
  const response = await fetch(url)
  if(!response.ok)throw new Error('Audio download failed')
  defaultSounds.set(id, await decodeLoop(await response.arrayBuffer()))
  sync()
 }catch(error){
  console.warn('初期音源を読み込めませんでした', id + 1, error)
 }finally{
  loadingDefaults.delete(id)
 }
}
function sync(){
 for(let [i,v] of voices)if(!slots.some(s=>s?.id===i)||soundFor(i)!==v.src.buffer){v.src.stop();voices.delete(i)}
 slots.forEach((s,k)=>{
 if(!s)return
 const buffer = soundFor(s.id)
 if(!buffer)return
 if(!voices.has(s.id)){
 let src=ctx.createBufferSource(),gain=ctx.createGain()
 src.buffer=buffer;src.loop=true;src.connect(gain).connect(ctx.destination)
 src.start(0,(ctx.currentTime-epoch)%4);voices.set(s.id,{src,gain})
 }
 voices.get(s.id).gain.gain.setTargetAtTime((solo===-1?!s.muted:solo===k)?.32:0,ctx.currentTime,.01)
 })
}
function render(){
 sync()
 $('sample').hidden=chosen===null;if(chosen!==null)$('sample').src=picture(chosen)
 $('band').replaceChildren()
 slots.forEach((s,k)=>{
 let d=document.createElement('div');d.className='slot'+(!s?' empty':(solo<0?s.muted:solo!==k)?' quiet':'');d.dataset.k=k
 let im=new Image();im.src=s?picture(s.id):asset(1);im.style.animationDelay=-k*.73+'s';d.append(im)
 d.onclick=()=>{if(chosen!==null)place(k,chosen);else if(s){menu=menu===k?-1:k;render()}}
 if(menu===k&&s){
 let bar=document.createElement('div');bar.className='menu'
 for(let [key,label] of Object.entries({mute:'ミュート',solo:'ソロ',remove:'外す'})){
 let b=document.createElement('button');b.title=label;icon(b,key);b.className='circle'
 if(key==='mute'&&s.muted||key==='solo'&&solo===k)b.classList.add('on')
 b.onclick=e=>{e.stopPropagation();if(key==='mute'){s.muted=!s.muted;solo=-1}else if(key==='solo')solo=solo===k?-1:k;else{slots[k]=null;menu=solo=-1}render()};bar.append(b)
 }d.append(bar)
 }
 $('band').append(d)
 })
 tiles.forEach((t,i)=>{t.className='tile'+(slots.some(s=>s?.id===i)?' used':'')+(chosen===i?' picked':'')})
 $('hint').textContent=chosen!==null?'置きたいところをタップ！':paused?'▶ でつづける':slots.some(Boolean)?'キャラをタップで操作　／　右上の設定で音を追加':'アイコンを上の子にのせてね！'
}
function place(k,i){
 audioStart();let old=slots.findIndex(s=>s?.id===i)
 if(old>=0)slots[old]=null
 slots[k]={id:i};chosen=null;menu=solo=-1;$('choose').value=i;render()
 if(!sounds[i])loadDefaultSound(i)
}
colors.forEach((c,i)=>{
 let t=document.createElement('button');t.style.background=c;t.title=i===18?'19 特別':String(i+1)
 t.innerHTML='<img draggable="false" src="'+asset(i===18?3:2)+'" style="'+([16,17].includes(i)?'filter:invert(1)':'')+'"><small>'+(i+1)+'</small>'
 document.querySelectorAll('.row')[i<10?0:1].append(t);tiles.push(t)
 $('choose').add(new Option('キャラ '+t.title,i))
 t.onpointerdown=e=>{if(drag||e.button!==0)return;t.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,i,p:e.pointerId}}
 t.onpointermove=e=>{
 if(!drag||drag.p!==e.pointerId)return
 if(!drag.g&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5){drag.g=t.cloneNode(true);drag.g.id='ghost';drag.g.className='tile';document.body.append(drag.g)}
 if(drag.g){Object.assign(drag.g.style,{left:e.clientX+'px',top:e.clientY+'px'});let hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.slot');for(let d of $('band').children)d.classList.toggle('target',d===hit)}
 }
 t.onlostpointercapture=t.onpointercancel=t.onpointerup=e=>{
 if(!drag||drag.p!==e.pointerId)return
 let g=drag.g;drag=null;g?.remove()
 if(e.type==='pointerup'){
 let hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.slot')
 if(g&&hit)return place(+hit.dataset.k,i)
 if(!g){audioStart();chosen=chosen===i?null:i;menu=-1;$('choose').value=i}
 }render()
 }
 t.onclick=e=>{if(!e.detail){chosen=i;render()}}
})
$('shuffle').onclick=()=>{
 audioStart()
 const ids=colors.map((_,i)=>i)
 slots=slots.map(()=>({id:ids.splice(Math.floor(Math.random()*ids.length),1)[0]}))
 chosen=null;menu=solo=-1;render()
 for(const slot of slots)if(!sounds[slot.id])loadDefaultSound(slot.id)
}
$('clearAll').onclick=()=>{slots.fill(null);menu=solo=-1;chosen=null;render()}
$('pause').onclick=()=>{audioStart();paused=!paused;paused?ctx.suspend():ctx.resume();$('pause').title=paused?'再開':'一時停止';icon($('pause'),paused?'play':'pause');render()}
function animate(){
 if(ctx&&!paused)elapsed=ctx.currentTime-epoch
 slots.forEach((s,k)=>{
 if(!s)return
 let d=$('band').children[k],t=elapsed*Math.PI*2,n=s.id
 let a=d.classList.contains('quiet')?0:1
 let beat=Math.max(0,Math.cos(t*(n%3===0?2:1)+n%2*Math.PI))
 d.firstChild.style.transform='translateY('+(-a*beat*(2+n%5))+'%) rotate('+a*Math.sin(t*.5+n)*(3+n%6)+'deg) scaleY('+(1-a*.06*beat)+')'
 })
 requestAnimationFrame(animate)
}
render();animate()
const selected=()=>+$('choose').value
function preview(){
 const i=selected()
 $('preview').src=picture(i)
 $('statusText').textContent=sounds[i]?'差し替えた音源 ♪':defaultAudioUrl(i)?'初期音源 ♪':'音なし　録音するか、音声ファイルを選んでね'
}
$('edit').onclick=()=>{preview();$('panel').showModal()}
$('choose').onchange=preview
$('closeBtn').onclick=()=>$('panel').close()
$('exportSounds').onclick=async()=>{
 const button = $('exportSounds')
 button.disabled = true
 try{
  const entries = [...customAudioFiles.entries()].sort(([a], [b]) => a - b)
  if(!entries.length){
   $('statusText').textContent='このブラウザに保存された差し替え音源はありません'
   return
  }
  const tracks = await Promise.all(entries.map(async ([id, file]) => ({
   character: id + 1,
   filename: file.name ?? null,
   audio: await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
   })
  })))
  const url = URL.createObjectURL(new Blob([JSON.stringify({tracks})], {type:'application/json'}))
  const link = document.createElement('a')
  link.href = url
  link.download = 'shin-band-audio.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url), 30000)
  $('statusText').textContent=tracks.length+'体分の音源を書き出しました'
 }catch{
  $('statusText').textContent='音源を書き出せませんでした'
 }finally{
  button.disabled = false
 }
}
function save(key,file){
 if(!db){$('statusText').textContent='保存できないため、今回は一時的に使えます';return}
 let store=db.transaction('files','readwrite').objectStore('files')
 let req=file?store.put(file,key):store.delete(key)
 req.onerror=()=>$('statusText').textContent='保存できませんでした'
}
async function apply(key,file){
 let i=key==='b'?'bg':+key.slice(1)
 if(key[0]==='s'){
  if(file){
   sounds[i] = await decodeLoop(await file.arrayBuffer())
   customAudioFiles.set(i, file)
  }else{
   delete sounds[i]
   customAudioFiles.delete(i)
   if(slots.some(slot=>slot?.id===i))loadDefaultSound(i)
  }
 }else{
 let url=file?URL.createObjectURL(file):''
 if(url){let im=new Image();im.src=url;await im.decode()}
 if(art[i])URL.revokeObjectURL(art[i]);art[i]=url
 if(key==='b'){$('land').hidden=false;$('land').style.display=url?'none':'';$('sky').style.backgroundImage=url?'url('+url+')':''}
 }
 render();preview()
}
async function change(key,file){try{await apply(key,file);save(key,file)}catch{$('statusText').textContent='読み込めませんでした。別のファイルを選んでください'}}
for(let [btn,type] of [['soundBtn','s'],['artBtn','a'],['bgBtn','b']])$(btn).onclick=()=>{
 let input=document.createElement('input');input.type='file';input.accept=type==='s'?'audio/*':'image/*';input.onchange=()=>{if(input.files.length)change(type+(type==='b'?'':selected()),input.files[0])};input.click()
}
$('restore').onclick=()=>{change('s'+selected());change('a'+selected())}
$('bgReset').onclick=()=>change('b')
$('record').onclick=async()=>{
 let i=selected(),stream,button=$('record')
 button.disabled=true
 try{
 stream=await navigator.mediaDevices.getUserMedia({audio:true})
 let recorder=new MediaRecorder(stream),parts=[]
 recorder.ondataavailable=e=>parts.push(e.data)
 recorder.onstop=()=>{if(ctx&&!paused)ctx.resume();stream.getTracks().forEach(t=>t.stop());button.disabled=false;button.textContent='● 4秒録音';change('s'+i,new Blob(parts,{type:recorder.mimeType}))}
 if(ctx)ctx.suspend();recorder.start();button.textContent='録音中…';setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},4000)
 }catch{if(ctx&&!paused)ctx.resume();stream?.getTracks().forEach(t=>t.stop());button.disabled=false;$('statusText').textContent='録音できません。マイクの許可を確認してください'}
}
try{let req=indexedDB.open('shin-band',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('files')
 req.onsuccess=()=>{db=req.result;db.transaction('files').objectStore('files').openCursor().onsuccess=e=>{let cur=e.target.result;if(cur){apply(cur.key,cur.value);cur.continue()}}}
}catch{}
