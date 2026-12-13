'use client'
import {useEffect,useRef,useState} from 'react'
import {attachNotes,emptyNotes,type Notes} from './notes'
import Original from './Original'
import gsap from 'gsap'
import {label,type Volume} from './library'
import {repairPages} from './pdf-text'
import {readBlocks} from './importer'
import {essays} from './essays'
import {paginate,type Chapter} from './paginate'

type Flip={
 loadFromHTML:(pages:HTMLElement[])=>void
 on:(name:string,cb:()=>void)=>void
 flipNext:()=>void
 flipPrev:()=>void
 turnToPage:(index:number)=>void
 getOrientation:()=>string
 getCurrentPageIndex:()=>number
}
const documentHTML=`<!doctype html><html><head><style>
body{background:#f7f5ef;margin:0;overflow:hidden;display:grid;place-items:center;height:100vh}
#book{width:96vw;height:96vh;visibility:hidden}
.sheet{background:#fffdf6;color:#2c2923;container-type:inline-size;overflow:hidden}
.sheet:after{content:'';position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 1px #47362218;background:linear-gradient(90deg,#48351d32,transparent 7%,transparent 99%,#70553212)}
.left:after{transform:scaleX(-1)}
.sheet img{width:100%;height:100%;display:block;object-fit:cover}
.copy{padding:14% 11%;font:4.5cqw/1.55 Georgia,serif}
h1{font:normal 8cqw/1.12 Georgia,serif;margin:11% 0 9%;letter-spacing:-.035em}
small{font:3.1cqw system-ui;letter-spacing:.045em}
.folio{position:absolute;bottom:3%;right:9%}
.line,.heading{position:absolute;left:9%;white-space:pre;font:3.889cqw/5.556cqw "Times New Roman",serif}
.heading{font:5.185cqw/7.59cqw Georgia,serif;color:#69376c}
.sheet:after{pointer-events:none}
body.dark{background:#161819;color-scheme:dark}
body.dark .sheet{background:#242628!important;color:#e9e3d6}
body.dark .heading{color:#e3b6de}
body.dark .sheet img{filter:brightness(.78)}
body.dark .sheet img.paper{filter:invert(.89) hue-rotate(180deg)}
body.dark .sheet:after{box-shadow:inset 0 0 1px #b5aa9866;background:linear-gradient(90deg,#0006,transparent 6%)}
.marking #book,.marking #book *{user-select:text!important;-webkit-user-select:text!important;cursor:text!important;touch-action:auto!important}
mark{color:inherit;background:#f5da7a}
.dark mark{background:#765b19;color:#fff5cf}
::selection{background:#ccab5e77}
</style><script src="/page-flip.js"></script></head><body><div id="book"></div></body></html>`

export default function Reader({volume,cover,exit,dark,toggle}:{volume:Volume,cover:string,exit:()=>void,dark:boolean,toggle:()=>void}){
 const frame=useRef<HTMLIFrameElement>(null)
 const [ready,setReady]=useState(false)
 const key='reader:'+(volume.content??volume.cover)
 const [panel,setPanel]=useState(false)
 const [original,setOriginal]=useState(0)
 const [dim,setDim]=useState(()=>Number(localStorage.getItem('reader-dim'))||0)
 const [marking,setMarking]=useState(false)
 const [notes,setNotes]=useState<Notes>(emptyNotes)
 const saved=useRef<Notes>(emptyNotes())
 const sheetsRef=useRef<HTMLElement[]>([])
 const painter=useRef<{paint:(i:number)=>void}|null>(null)
 const [warning,setWarning]=useState('')
 const state=useRef({panel,original,marking,dark})
 state.current={panel,original,marking,dark}
 function persist(){
  try{localStorage.setItem(key,JSON.stringify(saved.current))}
  catch{setWarning('Storage full. Changes may not be saved.')}
  setNotes({...saved.current})
 }
 function jump(n:number){
  flip.current?.turnToPage(n)
  setPanel(false)
 }
 useEffect(()=>{
  const body=frame.current?.contentDocument?.body
  body?.classList.toggle('dark',dark)
  body?.classList.toggle('marking',marking)
 },[dark,marking,ready])
 const flip=useRef<Flip|null>(null)
 const closing=useRef(false)
 const shut=useRef<()=>void>(exit)
 function close(){
  if(closing.current)return
  closing.current=true
  setReady(false)
  shut.current()
 }
 const timeline=useRef<gsap.core.Timeline|null>(null)
 const [page,setPage]=useState(0)
 const [single,setSingle]=useState(false)
 const [chapters,setChapters]=useState<Chapter[]>([])
 const [end,setEnd]=useState(0)
 const [visible,setVisible]=useState(false)

 const [error,setError]=useState(false)
 async function init(){
  const win=frame.current!.contentWindow as Window & {St:{PageFlip:new(el:HTMLElement,settings:object)=>Flip}}
  const doc=win.document, host=doc.getElementById('book')!
  if(!host||flip.current)return
  doc.body.classList.toggle('dark',state.current.dark)
  const sheets:HTMLElement[]=[]
  sheetsRef.current=sheets
  function sheet(){
   const el=doc.createElement('div')
   el.className='sheet'+(sheets.length%2?'':' left')
   sheets.push(el);host.append(el)
   return el
  }
  if(volume.content){
   const blocks=await readBlocks(volume.content)
   if(!frame.current)return
   sheet().style.background='#eee8db'
   setChapters(paginate(blocks,sheet).map(c=>({...c,index:c.index+1})))
   if(volume.pdf){
    await repairPages(volume.content,sheets).catch(()=>setWarning('Unable to recover a page. Open PDF to view the original.'))
    if(!frame.current)return
   }
   sheets.forEach((el,i)=>{
    if(!i||el.querySelector('img'))return
    const num=doc.createElement('small')
    num.className='folio';num.textContent=String(i);el.append(num)
   })
  }else{
   for(const [i,[title,body,pos]] of essays[volume.cover].entries()){
    const img=doc.createElement('img')
    img.src=volume.cover;img.alt=volume.artwork?.caption??label(volume)
    img.style.objectPosition=pos;img.style.transformOrigin=pos
    if(i)img.style.transform='scale(1.55)'
    else img.style.objectFit='contain'
    sheet().append(img)
    const copy=doc.createElement('div')
    copy.className='copy'
    for(const [tag,value] of [['small',label(volume)+'   /   '+volume.artwork?.year],['h1',title],['p',body],['small',String(2*i+2)]]){
     const node=doc.createElement(tag)
     node.textContent=value;copy.append(node)
    }
    copy.lastElementChild!.className='folio'
    sheet().append(copy)
   }
  }
  const limit=sheets.length-1
  if(!volume.content)setChapters(essays[volume.cover].map(([title],i)=>({title,index:2*i})))
  setEnd(limit)
  let resume=0
  try{
   saved.current=JSON.parse(localStorage.getItem(key)??'null')??emptyNotes()
   setNotes({...saved.current})
   resume=Math.min(limit,Math.max(0,Number(localStorage.getItem(key+':page'))||0))
  }catch{setWarning('Reading history unavailable')}
  for(const img of host.querySelectorAll('img')){
   if(volume.pdf||img.getAttribute('src')?.endsWith('00005.jpeg')||img.alt.toLowerCase().includes('title'))img.classList.add('paper')
  }
  painter.current=attachNotes(doc,sheets,saved.current,persist)
  if(sheets.length%2)sheet().style.background='#eee8db'
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const portrait=host.clientWidth<720
  const book=new win.St.PageFlip(host,{width:600,height:900,size:'stretch',minWidth:360,minHeight:120,maxWidth:2000,maxHeight:3000,autoSize:false,startPage:resume||(portrait&&volume.content?1:0),showCover:false,flippingTime:reduced?1:780,maxShadowOpacity:.32,showPageCorners:false})
  flip.current=book
  function sync(){
   const index=book.getCurrentPageIndex()
   setPage(index)
   try{localStorage.setItem(key+':page',String(index))}catch{setWarning('Reading position unavailable')}
   setSingle(book.getOrientation()==='portrait')
  }
  book.on('flip',sync)
  book.on('init',()=>{
   shut.current=()=>{void animate(true).catch(exit)}
   void animate(false).catch(()=>setError(true))
  })
  async function animate(backwards:boolean){
   const portrait=book.getOrientation()==='portrait'
   const current=book.getCurrentPageIndex()
   timeline.current?.kill()
   doc.getElementById('stage')?.remove()
   sync()
   const board=doc.createElement('div')
   const right=doc.createElement('div')
   const front=doc.createElement('img')
   const reverse=sheets[portrait?0:current].cloneNode(true) as HTMLElement
   reverse.className='sheet left'
   front.src=cover
   const width=Math.min(host.clientWidth/(portrait?1:2),host.clientHeight/1.5)
   const hinge=portrait?(win.innerWidth-width)/2:win.innerWidth/2
   const rect='position:absolute;left:'+hinge+'px;top:'+(win.innerHeight-width*1.5)/2+'px;width:'+width+'px;height:'+width*1.5+'px;'
   right.style.cssText=rect+'background:#fffdf6;box-shadow:0 4px 12px #382d1c24;overflow:hidden'
   const title=sheets[portrait?current:current+1].cloneNode(true) as HTMLElement
   title.className='sheet'
   title.style.cssText='position:absolute;inset:0'
   right.append(title)
   board.style.cssText=rect+'transform-origin:left center;transform-style:preserve-3d;'
   front.style.cssText='position:absolute;inset:0;width:100%;height:100%;backface-visibility:hidden;box-shadow:0 3px 8px #27191133'
   reverse.style.cssText='position:absolute;inset:0;backface-visibility:hidden;transform:rotateY(180deg);background:'+(volume.content?'#eee8db':'#fffdf6')
   board.append(front,reverse)
   const stage=doc.createElement('div')
   stage.id='stage'
   stage.style.cssText='position:fixed;inset:0;perspective:'+width*5+'px;pointer-events:none;visibility:hidden'
   stage.append(right,board);doc.body.append(stage)
   await Promise.all([...stage.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})))
   if(!frame.current||!stage.isConnected)return
   const finish=()=>{
    if(backwards){exit();return}
    host.style.visibility='visible'
    stage.remove();setReady(true)
   }
   setVisible(true)
   if(reduced){finish();return}
   const height=window.innerHeight
   const initialWidth=Math.min(1,window.innerWidth/(height*3.85)*6.306)*height*2/(.6306*(7.85-volume.thickness/160))
   host.style.visibility='hidden'
   const closed={scale:initialWidth/width,x:portrait?0:-width/2,y:-height*.024}
   const opened={scale:1,x:0,y:0}
   gsap.set(board,{rotationY:backwards?-180:0})
   gsap.set(stage,{visibility:'visible',...(backwards?opened:closed),transformOrigin:portrait?'50% 50%':(hinge+width/2)+'px 50%'})
   timeline.current=gsap.timeline({onComplete:finish})
    .to(stage,{...(backwards?closed:opened),duration:.98,ease:'power2.inOut'})
    .to(board,{rotationY:backwards?0:-180,duration:1.02,ease:'power2.inOut'},backwards?0:.12)
  }
  win.addEventListener('resize',()=>win.requestAnimationFrame(sync))
  win.addEventListener('keydown',keys)
  book.loadFromHTML(sheets)
 }
 function keys(e:KeyboardEvent){
  if(state.current.original){if(e.key==='Escape')setOriginal(0);return}
  if(state.current.panel){if(e.key==='Escape')setPanel(false);return}
  if(e.key==='Escape'&&state.current.marking){setMarking(false);return}
  if(e.target instanceof HTMLSelectElement&&e.key!=='Escape')return
  if(e.key==='Escape')close()
  if(!timeline.current?.isActive()){
   if(e.key==='ArrowLeft')flip.current?.flipPrev()
   if(e.key==='ArrowRight')flip.current?.flipNext()
  }
 }
 useEffect(()=>{
  window.addEventListener('keydown',keys)
  return ()=>{window.removeEventListener('keydown',keys);timeline.current?.kill()}
 },[])
 const offset=volume.content?0:1
 const pinned=notes.pins.includes(page)
 const source=Number(sheetsRef.current[page]?.dataset.source)||1
 const first=Math.max(1,page+offset),last=Math.min(end+offset,page+offset+Number(!single))
 return <div className="reader" style={{opacity:visible||error?1:0}} role="dialog" aria-modal="true" aria-label={label(volume)}>
  <div className="readerBar"><span title={label(volume)}>{label(volume)}</span>
   {!!chapters.length&&<select aria-label="Chapter" disabled={!ready} value={chapters.filter(c=>c.index<=page+Number(!single)).at(-1)?.index??1} onChange={e=>{flip.current?.turnToPage(Number(e.target.value));e.target.blur()}}>
    {chapters.map((c,i)=><option key={i} value={c.index}>{c.title}</option>)}
   </select>}
   <button aria-pressed={dark} aria-label="Dark mode" onClick={toggle}>{dark?'☀ Light':'☾ Dark'}</button>
   <button onClick={close}>× &nbsp; Close book</button>
  </div>
  {error?<p role="alert">The book could not load. Close it and try again.</p>:<iframe ref={frame} style={{filter:'brightness('+(1-dim/100)+')'}} title={label(volume)+' pages'} srcDoc={documentHTML} onLoad={()=>init().catch(()=>setError(true))}/>}
  <div className="readerNav" style={{visibility:ready?'visible':'hidden'}}>
   <button className="tool" aria-expanded={panel} onClick={()=>setPanel(!panel)}>Contents</button>
   {volume.pdf&&<button className="tool" onClick={()=>setOriginal(source)}>PDF</button>}
   <button aria-label="Previous page" disabled={page<=Number(single&&!!volume.content)} onClick={()=>flip.current?.flipPrev()}>←</button>
   <span aria-live="polite">{first===last?first:first+'–'+last} / {end+offset}</span>
   <button aria-label="Next page" disabled={page+Number(!single)>=end} onClick={()=>flip.current?.flipNext()}>→</button>
   <button className="tool" aria-pressed={marking} onClick={()=>{setMarking(!marking);setPanel(false)}}>{marking?'Done':'Highlight'}</button>
   <button className="tool" aria-pressed={pinned} aria-label="Bookmark" onClick={()=>{
    saved.current.pins=pinned?notes.pins.filter(n=>n!==page):[...notes.pins,page]
    persist()
   }}>{pinned?'★':'☆'}<span> Bookmark</span></button>
  </div>
  {(marking||warning)&&!panel&&<div className="hint">{warning||'Drag over text or tap a line. Tap a highlight to remove it.'}</div>}
  {panel&&<aside className="contents" aria-label="Reading tools">
   <div><strong>Contents</strong><button onClick={()=>setPanel(false)} aria-label="Close contents">×</button></div>
   <label className="brightness">Brightness <input type="range" min="45" max="100" value={100-dim} onChange={e=>{const n=100-Number(e.target.value);setDim(n);localStorage.setItem('reader-dim',String(n))}}/></label>
   <form onSubmit={e=>{e.preventDefault();jump(Number(new FormData(e.currentTarget).get('page'))-offset)}}>
    <label>Page <input name="page" type="number" min="1" max={end+offset} required defaultValue={first}/></label> of {end+offset}
    <button>Go →</button>
   </form>
   {notes.pins.length>0&&<h3>Bookmarks</h3>}
   {notes.pins.map(n=><button key={n} onClick={()=>jump(n)}>Page {Math.max(1,n+offset)}</button>)}
   {notes.marks.length>0&&<h3>Highlights</h3>}
   {notes.marks.map((h,i)=><div key={i}><button onClick={()=>jump(h.page)}>{h.page+offset} · {h.text}</button><button aria-label="Remove highlight" onClick={()=>{
    saved.current.marks.splice(i,1);painter.current?.paint(h.page);persist()
   }}>×</button></div>)}
   {chapters.length>0&&<h3>Chapters</h3>}
   {chapters.map((chapter,i)=><button key={i} onClick={()=>jump(chapter.index)}>{chapter.title}<small>{Math.max(1,chapter.index+offset)}</small></button>)}
  </aside>}
  {!!original&&<Original toggle={toggle} dark={dark} id={volume.content!} initial={original} close={()=>setOriginal(0)} jump={n=>{
   const index=sheetsRef.current.findIndex(el=>Number(el.dataset.source)===n)
   if(index>=0)jump(index)
  }}/>}
 </div>
}




