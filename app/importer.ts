import {pdfText,unreadable} from './pdf-text'
import {epubIndex,pdfIndex,printedIndex} from './contents'
import {get,setMany,createStore,promisifyRequest} from 'idb-keyval'
import type {Volume} from './library'
import type {Block} from './paginate'

export const savedBooks=async()=>await get<Volume[]>('shelf')??[]
export async function readBlocks(key:string):Promise<Block[]>{
 return key.startsWith('local:')?get(key):fetch(key).then(r=>r.json())
}
function canvas(w=900,h=1350){
 const el=document.createElement('canvas')
 el.width=w;el.height=h
 return el.getContext('2d')!
}
function fallback(title:string){
 const c=canvas()
 c.fillStyle='#25493f';c.fillRect(0,0,900,1350)
 c.fillStyle='#fff4da';c.textAlign='center';c.font='72px Georgia'
 const lines=title.match(/.{1,18}(?:\s|$)|.{1,18}/g)??[title]
 lines.forEach((line,i)=>c.fillText(line,450,690+(i-(lines.length-1)/2)*90,780))
 return c.canvas.toDataURL('image/jpeg',.9)
}
async function epub(file:File,name:string){
 const {default:Zip}=await import('jszip')
 const zip=await Zip.loadAsync(file)
 const resolve=(base:string,path:string)=>decodeURIComponent(new URL(path,new URL(base,'https://book.invalid/')).pathname.slice(1))
 async function xml(path:string){
  const raw=await zip.file(path)?.async('string')
  if(!raw)throw Error('Missing book file')
  const doc=new DOMParser().parseFromString(raw.replaceAll('&nbsp;','&#160;'),'application/xml')
  if(doc.querySelector('parsererror'))throw Error('Invalid book markup')
  return doc
 }
 const path=(await xml('META-INF/container.xml')).querySelector('rootfile')!.getAttribute('full-path')!
 const opf=await xml(path)
 const {pkg,links}=await epubIndex(opf,path,xml,resolve)
 const title=pkg.metadata.title||name,author=pkg.metadata.creator
 const manifest=new Map(Object.entries(pkg.manifest).map(([id,item])=>[id,resolve(path,item.href)]))
 const coverPath=(pkg.coverPath&&resolve(path,pkg.coverPath))||[...manifest.values()].find(p=>/cover\.(jpg|jpeg|png|webp)$/i.test(p))
 async function image(path?:string){
  if(!path)return
  const blob=await zip.file(path)?.async('blob')
  if(!blob)return
  const bitmap=await createImageBitmap(blob).catch(()=>null)
  if(!bitmap)return
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height))
  const c=canvas(bitmap.width*scale,bitmap.height*scale)
  c.fillStyle='white';c.fillRect(0,0,c.canvas.width,c.canvas.height)
  c.drawImage(bitmap,0,0,c.canvas.width,c.canvas.height);bitmap.close()
  return c.canvas.toDataURL('image/jpeg',.9)
 }
 let cover=await image(coverPath)
 const blocks:Block[]=[]
 for(const ref of pkg.spine){
  const src=manifest.get(ref.idref)
  if(!src)continue
  const doc=await xml(src)
  const body=doc.getElementsByTagNameNS('*','body')[0]
  if(!body)continue
  if(links.has(src))blocks.push({kind:'chapter',text:links.get(src)!})
  let text=''
  function flush(kind='p'){
   const clean=text.replace(/\s+/g,' ').trim()
   if(clean)blocks.push({kind,text:clean})
   text=''
  }
  async function walk(node:Node){
   if(node.nodeType===3){text+=node.textContent;return}
   if(node.nodeType!==1)return
   const el=node as Element,tag=el.localName
   if(['script','style','noscript'].includes(tag))return
   const destination=el.id&&links.get(src+'#'+el.id)
   if(destination){flush();blocks.push({kind:'chapter',text:destination})}
   if(tag==='img'||tag==='image'){
    flush()
    const href=el.getAttribute('src')||el.getAttribute('href')||el.getAttribute('xlink:href')
    if(!href)return
    const filePath=resolve(src!,href)
    if(filePath===coverPath&&cover)return
    const data=await image(filePath)
    if(data){
     if(!cover&&!blocks.length)cover=data
     blocks.push({kind:'image',text:data,alt:el.getAttribute('alt')||''})
    }
    return
   }
   const heading=/^h[1-6]$/.test(tag)
   const separate=heading||/^(p|div|br|li|section|tr|td|blockquote|pre)$/.test(tag)
   if(separate)flush()
   if(!links.size&&/^h[12]$/.test(tag)&&el.textContent?.trim())blocks.push({kind:'chapter',text:el.textContent.trim()})
   for(const child of el.childNodes)await walk(child)
   if(separate)flush(heading?'h1':'p')
  }
  await walk(body);flush()
 }
 return {title,author,blocks,cover:cover||fallback(title)}
}

async function pdf(file:File,name:string,progress:(s:string)=>void){
 const pdfjs=await import('pdfjs-dist')
 pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs'
 const task=pdfjs.getDocument({data:await file.arrayBuffer()})
 try{
  const doc=await task.promise
  const info=(await doc.getMetadata()).info as {Title?:string,Author?:string}
  const blocks:Block[]=[]
  const outline=await pdfIndex(doc)
  const texts:string[]=[]
  let cover=''
  for(let i=1;i<=doc.numPages;i++){
   progress('Reading '+i+' / '+doc.numPages)
   const page=await doc.getPage(i)
   const items=(await page.getTextContent()).items
   const text=pdfText(items)
   const asImage=!text||unreadable(text)
   texts.push(text)
   blocks.push({kind:'source',text:String(i)})
   if(i===1||asImage){
    const bounds=page.getViewport({scale:1})
    const viewport=page.getViewport({scale:1600/Math.max(bounds.width,bounds.height)})
    const c=canvas(viewport.width,viewport.height)
    await page.render({canvas:c.canvas,viewport}).promise
    const data=c.canvas.toDataURL('image/jpeg',.93)
    if(i===1)cover=data
    if(asImage)blocks.push({kind:'image',text:data})
   }
   if(!asImage){
    for(const para of text.replace(/-\s*\n(?=[a-z])/g,'').split(/\n\s*\n/)){
     if(para.trim())blocks.push({kind:'p',text:para.replace(/\s+/g,' ').trim()})
    }
   }
   page.cleanup()
  }
  const detected=printedIndex(texts)
  for(const block of blocks)if(block.kind==='source')block.alt=outline.get(+block.text)||detected.get(+block.text)
  return {cover,title:info.Title||name,author:info.Author,blocks}
 }finally{await task.destroy()}
}
export async function addBook(file:File,progress:(s:string)=>void){
 const name=file.name.replace(/\.[^.]+$/,'')
 if(!/\.(pdf|epub)$/i.test(file.name))throw Error('Unsupported file')
 const {blocks,cover,title,author}=/\.pdf$/i.test(file.name)?await pdf(file,name,progress):await epub(file,name)
 if(!blocks.length)throw Error('Empty book')
 const content='local:'+crypto.randomUUID()
 const size=blocks.reduce((sum,b)=>sum+(b.kind==='image'?900:b.text.length),0)
 const volume:Volume={pdf:/\.pdf$/i.test(file.name),title,author,cover,content,thickness:Math.min(54,22+size/17000),color:['#22504a','#843832','#283e61','#804f26'][title.length%4]}
 const saved=[...await savedBooks(),volume]
 await setMany([[content,blocks],['shelf',saved],['source:'+content,file]])
 return saved
}

const shelfStore=createStore('keyval-store','keyval')
export async function removeVolume(volume:Volume){
 const id=volume.content
 if(id?.startsWith('local:')){
  await shelfStore('readwrite',store=>{
   const request=store.get('shelf')
   request.onsuccess=()=>{
    const saved:Volume[]=request.result??[]
    store.put(saved.filter(item=>item.content!==id),'shelf')
    store.delete(id)
    store.delete('source:'+id)
   }
   return promisifyRequest(store.transaction)
  })
  localStorage.removeItem('reader:'+id)
  localStorage.removeItem('reader:'+id+':page')
 }else{
  const hidden=await get<string[]>('hidden')??[]
  await setMany([['hidden',[...hidden,volume.cover]]])
 }
}
export async function visibleStarters(books:Volume[]){
 const hidden=await get<string[]>('hidden')??[]
 return books.filter(b=>!hidden.includes(b.cover))
}
