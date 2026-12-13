'use client'
import {Canvas,useFrame,useLoader,useThree} from '@react-three/fiber'
import {Suspense,useEffect,useMemo,useRef,useState} from 'react'
import {TextureLoader,Group} from 'three'
import gsap from 'gsap'
import {hardcover} from './book'
import {savedBooks,addBook,removeVolume,visibleStarters} from './importer'
import {library as initialBooks,label,shortTitle,type Volume} from './library'
import Reader from './Reader'
import './style.css'

const modulo=(n:number,count:number)=>((n%count)+count)%count
function Shelf({motion,select,library}:{motion:Motion,select:(i:number,position:number)=>void,library:Volume[]}){
 const textures=useLoader(TextureLoader,library.map(v=>v.cover))
 const books=useMemo(()=>textures.map((t,i)=>hardcover(t.image as HTMLImageElement,library[i])),[textures,library])
 const width=useThree(s=>s.viewport.width)
 const gap=1.21*Math.min(1,width/5.6)
 const count=library.length
 const slots=count*Math.ceil((width/gap+5)/count)
 const copies=useMemo(()=>Array.from({length:slots},(_,i)=>books[i%count].clone()),[books,slots,count])
 const root=useRef<Group>(null!)
 const {invalidate}=useThree()
 useEffect(()=>{motion.covers=books.map(b=>b.userData.front);motion.draw=invalidate;invalidate()},[motion,invalidate,books])
 useFrame(()=>{
  const {at,open,yaw,pitch}=motion
  motion.step=gap*innerWidth/width
  root.current.children.forEach((slot,i)=>{
   const d=modulo(i-at+slots/2,slots)-slots/2
   slot.userData.position=Math.round(at+d)
   const focus=Math.abs(d)<.5?open:0
   const scale=Math.min(1,width/5.6)*(1-focus)+Math.min(1,width/3.85)*focus
   slot.scale.setScalar(scale)
   slot.position.set((d+.14*Math.tanh(3*d))*gap*(1+open),.12,focus*2.15-.62*Math.min(1,Math.abs(d)))
   const book=slot.children[0]
   book.rotation.set(.09+focus*(pitch-.09),1.44-.49*Math.exp(-5*d*d)-Math.atan(d*gap/10.62)*(1-focus)+focus*(yaw-.95),0)
   slot.visible=(focus>0||open<.94)&&Math.abs(d)*gap<width/2+2
   slot.scale.multiplyScalar(focus?1:Math.max(.001,1-open))
  })
 })
 return <group ref={root}>{copies.map((book,i)=>
  <group key={i}>
   <primitive object={book} onClick={(e:{stopPropagation:()=>void})=>{e.stopPropagation();select(i%count,root.current!.children[i].userData.position)}}/>
   <mesh position={[0,-1.77,0]} scale={[3,.38,1]} raycast={()=>null}>
    <planeGeometry/><shaderMaterial transparent depthWrite={false} fragmentShader={`varying vec2 v;void main(){vec2 p=v-.5;gl_FragColor=vec4(.19,.14,.08,.22*exp(-dot(p,p)*18.));}`} vertexShader={`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}/>
   </mesh>
  </group>)}</group>
}
function initial(){
 return {step:180,reading:false,covers:[] as HTMLCanvasElement[],at:0,target:0,open:0,yaw:.62,pitch:.21,inspecting:false,moved:false,draw:()=>{}}
}
type Motion=ReturnType<typeof initial>
export default function Page(){
 const [dark,setDark]=useState(false)
 useEffect(()=>{setDark(localStorage.getItem('theme')==='dark')},[])
 function toggle(){
  localStorage.setItem('theme',dark?'light':'dark')
  setDark(!dark)
 }
 const m=useRef(initial()).current
 const [library,setLibrary]=useState(initialBooks)
 const [status,setStatus]=useState('')
 const [busy,setBusy]=useState(false)
 const confirmRemoval=useRef<HTMLDialogElement>(null)
 const picker=useRef<HTMLInputElement>(null)
 const count=library.length
 const mod=(n:number)=>modulo(n,count||1)
 useEffect(()=>{
  Promise.all([visibleStarters(initialBooks),savedBooks()]).then(([defaults,saved])=>{setLibrary([...defaults,...saved])}).catch(()=>setStatus('Local storage unavailable'))
 },[])
 async function add(file:File){
  setBusy(true);setStatus('Reading book…')
  try{
   const saved=await addBook(file,setStatus)
   const all=[...await visibleStarters(initialBooks),...saved]
   gsap.killTweensOf(m)
   m.at=m.target=all.length-1
   setLibrary(all);setIndex(m.target);setStatus('')
  }catch(err){
   console.error(err)
   setStatus('Import failed. Try an unlocked EPUB or PDF with available storage.')
  }finally{setBusy(false)}
 }
 const [index,setIndex]=useState(0)
 const [active,setActive]=useState(false)
 const [cover,setCover]=useState('')
 async function remove(){
  if(busy)return
  setBusy(true)
  try{
   await removeVolume(v)
   const next=library.filter((_,i)=>i!==index)
   gsap.killTweensOf(m)
   m.inspecting=false;m.open=0;m.yaw=.62;m.pitch=.21
   m.at=m.target=Math.max(0,Math.min(index,next.length-1))
   m.covers=[]
   setIndex(m.target);setLibrary(next);setActive(false);setStatus('')
  }catch{setStatus('Could not remove this book. Try again.')}
  finally{confirmRemoval.current?.close();setBusy(false)}
 }
 function exitReader(){
  if(!m.reading)return
  m.reading=false
  setCover('')
  tween({yaw:.62,pitch:.21})
 }
 const start=useRef({x:0,y:0,at:0,yaw:0,pitch:0,id:-1})
 function tween(values:gsap.TweenVars,duration=.55){
  gsap.to(m,{...values,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:duration,ease:'power3.out',overwrite:'auto',onUpdate:()=>{m.draw();setIndex(mod(Math.round(m.at)))}})
 }
 function go(target:number){
  if(m.inspecting||!count||busy)return
  m.target=target
  tween({at:target})
 }
 function close(){
  m.inspecting=false;setActive(false)
  tween({open:0,yaw:.62,pitch:.21})
 }
 function inspect(i:number,position?:number){
  if(busy||!count)return
  if(m.moved||m.reading)return
  if(m.inspecting){
   if(i!==mod(m.target)||m.open<.98||!m.covers[i])return
   m.reading=true
   const front=m.covers[i].toDataURL('image/jpeg',.94)
   const yaw=Math.round(m.yaw/(2*Math.PI))*2*Math.PI
   tween({yaw,pitch:0,onComplete:()=>{if(m.reading)setCover(front)}},.42)
   return
  }
  m.inspecting=true;setActive(true)
  m.target=position??i+count*Math.round((m.at-i)/count)
  tween({at:m.target,onComplete:()=>{if(m.inspecting)tween({open:1},.7)}},Math.abs(m.at-m.target)<.01?0:.36)
 }
 useEffect(()=>{
  let settle:number
  function wheel(e:WheelEvent){
   const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
   if(!count||e.ctrlKey||m.inspecting||busy||!delta)return
   clearTimeout(settle)
   const pixels=delta*(e.deltaMode===1?28:e.deltaMode===2?innerHeight:1)
   m.target+=gsap.utils.clamp(-3,3,pixels/115)
   tween({at:m.target},.32)
   settle=window.setTimeout(()=>go(Math.round(m.target)),135)
  }
  function key(e:KeyboardEvent){
   if(confirmRemoval.current?.open||busy||!count)return
   if(m.reading){if(!cover&&e.key==='Escape')exitReader();return}
   if(e.key==='Escape')close()
   if(e.key==='ArrowLeft')go(Math.round(m.target)-1)
   if(e.key==='ArrowRight')go(Math.round(m.target)+1)
   if(e.key==='Enter'&&!(e.target instanceof HTMLButtonElement)){m.moved=false;inspect(mod(Math.round(m.target)))}
  }
  window.addEventListener('wheel',wheel)
  window.addEventListener('keydown',key)
  return ()=>{clearTimeout(settle);window.removeEventListener('wheel',wheel);window.removeEventListener('keydown',key);gsap.killTweensOf(m)}
 },[m,count,busy,cover])
 const v=library[index]
 return <main className={dark?'dark':''}>
  <div inert={!!cover} style={{height:"100%"}}><header><span>Library</span>{active?<div className="tools">
    <button disabled={busy||m.open<.98&&index!==mod(m.target)} onClick={()=>confirmRemoval.current?.showModal()}>Remove book</button>
    <button onClick={close}>× &nbsp; Back to shelf</button></div>:<div className="tools">
    <span>{String(count?index+1:0).padStart(2,'0')} &nbsp; / &nbsp; {String(count).padStart(2,'0')}</span>
    <button aria-label="Dark mode" aria-pressed={dark} onClick={toggle}>{dark?'☀ Light':'☾ Dark'}</button>
    <input hidden type="file" ref={picker} accept=".pdf,.epub,application/pdf,application/epub+zip" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)add(file)}}/>
    <button disabled={busy} onClick={()=>picker.current?.click()}>＋ Add book</button>
   </div>}</header>
   {status&&<div role="status">{status}</div>}
  {count===0?<div className="empty">Your shelf is empty. Add a PDF or EPUB to start reading.</div>:<>
  <section onPointerDown={e=>{
   if(m.reading)return
   m.moved=false
   start.current={x:e.clientX,y:e.clientY,at:m.at,yaw:m.yaw,pitch:m.pitch,id:e.pointerId}
   ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }} onPointerMove={e=>{
   if(m.reading)return
   const s=start.current
   if(s.id!==e.pointerId)return
   const dx=e.clientX-s.x,dy=e.clientY-s.y
   if(Math.hypot(dx,dy)<5&&!m.moved)return
   m.moved=true
   if(m.inspecting)tween({yaw:s.yaw+dx*.01,pitch:gsap.utils.clamp(-1.55,1.55,s.pitch+dy*.01)},.16)
   else{
    m.target=s.at-dx/m.step
    tween({at:m.target},.12)
   }
  }} onLostPointerCapture={()=>{
   start.current.id=-1
   if(m.moved&&!m.inspecting)go(Math.round(m.target))
  }}>
   <Canvas frameloop="demand" flat camera={{position:[0,0,10],fov:35}} gl={{antialias:true}}>
    <hemisphereLight intensity={1.65} color="#fffaf3" groundColor="#e0d5c6"/>
    <directionalLight position={[-4,6,4]} intensity={2.35}/>
    <directionalLight position={[4,2,-3]} intensity={1.25}/>
    <Suspense fallback={null}><Shelf library={library} motion={m} select={inspect}/></Suspense>
   </Canvas>
  </section>
  <footer>
   {!active&&<button aria-label="Previous book" onClick={()=>go(Math.round(m.target)-1)}>←</button>}
   <div aria-live="polite" key={index}><button className="title" title={label(v)}  onClick={()=>{m.moved=false;inspect(index)}}>{shortTitle(v)}</button>
   <small>{active?'Drag to rotate · Click to read':v.author??v.artwork?.caption}</small></div>
   {!active&&<button aria-label="Next book" onClick={()=>go(Math.round(m.target)+1)}>→</button>}
  </footer></>}
  </div>
  {v&&<dialog className="removeDialog" ref={confirmRemoval} aria-labelledby="removeTitle">
   <h2 id="removeTitle">Remove book?</h2>
   <p>{label(v)}</p>
   <p>{v.content?.startsWith('local:')?'This removes the browser copy, highlights, bookmarks and reading position. Your original file stays on your device.':'This hides the included book from your shelf on this device.'}</p>
   <div><button disabled={busy} onClick={()=>confirmRemoval.current?.close()}>Cancel</button><button disabled={busy} onClick={remove}>Remove</button></div>
  </dialog>}
  {cover&&<Reader dark={dark} toggle={toggle} volume={v} cover={cover} exit={exitReader}/>}
 </main>
}





