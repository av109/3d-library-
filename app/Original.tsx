'use client'
import {get} from 'idb-keyval'
import {useEffect,useRef,useState} from 'react'
import type {PDFDocumentProxy} from 'pdfjs-dist'

export default function Original({id,initial,jump,close,dark,toggle}:{dark:boolean,toggle:()=>void,id:string,initial:number,jump:(n:number)=>void,close:()=>void}){
 const [pdf,setPdf]=useState<PDFDocumentProxy>()
 const [page,setPage]=useState(initial)
 const [zoom,setZoom]=useState(1)
 const [error,setError]=useState(false)
 const canvas=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  let disposed=false
  let destroy:()=>void
  async function load(){
   const pdfjs=await import('pdfjs-dist')
   pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs'
   const file=await get<File>('source:'+id)
   const data=await file!.arrayBuffer()
   if(disposed)return
   const task=pdfjs.getDocument({data})
   destroy=()=>{void task.destroy()}
   const doc=await task.promise
   if(!disposed)setPdf(doc)
  }
  load().catch(()=>{if(!disposed)setError(true)})
  return ()=>{disposed=true;destroy?.()}
 },[id])
 useEffect(()=>{
  if(!pdf)return
  let disposed=false
  let cancel:()=>void
  pdf.getPage(page).then(p=>{
   if(disposed)return
   const el=canvas.current!
   const size=p.getViewport({scale:1})
   const scale=Math.min((innerWidth-36)/size.width,(innerHeight-96)/size.height)*zoom
   const viewport=p.getViewport({scale:scale*Math.min(2,devicePixelRatio)})
   el.width=viewport.width;el.height=viewport.height
   el.style.width=size.width*scale+'px'
   el.parentElement!.scrollTop=0
   const task=p.render({canvas:el,viewport})
   cancel=()=>task.cancel()
   return task.promise
  }).catch(()=>{if(!disposed)setError(true)})
  return ()=>{disposed=true;cancel?.()}
 },[pdf,page,zoom])
 function go(n:number){
  if(!pdf||n<1||n>pdf.numPages)return
  setPage(n);jump(n)
 }
 return <div className="original">
  <div><button onClick={close}>← Reader</button>
   <button aria-label="Previous PDF page" disabled={page===1} onClick={()=>go(page-1)}>←</button>
   <span>{page} / {pdf?.numPages??'…'}</span>
   <button aria-label="Next PDF page" disabled={page===pdf?.numPages} onClick={()=>go(page+1)}>→</button>
   <button aria-label="Zoom out" onClick={()=>setZoom(Math.max(.5,zoom-.25))}>−</button>
   {Math.round(zoom*100)}%
   <button aria-label="Zoom in" onClick={()=>setZoom(Math.min(4,zoom+.25))}>+</button>
   <button aria-label="PDF dark mode" onClick={toggle}>{dark?'☀':'☾'}</button>
  </div>
  <div>{error&&<p>Unable to render the original PDF.</p>}<canvas ref={canvas}/></div>
 </div>
}

