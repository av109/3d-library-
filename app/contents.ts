import type {PDFDocumentProxy} from 'pdfjs-dist'
import type {NavItem} from 'epubjs/types/navigation'

export async function epubIndex(opf:XMLDocument,path:string,xml:(s:string)=>Promise<XMLDocument>,resolve:(base:string,path:string)=>string){
 const {default:Packaging}=await import('epubjs/lib/packaging')
 const {default:Navigation}=await import('epubjs/lib/navigation')
 const pkg=new Packaging(opf)
 const links=new Map<string,string>()
 for(const source of [pkg.navPath,pkg.ncxPath]){
  if(!source)continue
  const base=resolve(path,source)
  function visit(items:NavItem[]){
   for(const item of items){
    if(item.href&&item.label){
     const [href,anchor]=item.href.split('#')
     const key=resolve(base,href)+(anchor?'#'+decodeURIComponent(anchor):'')
     links.set(key,item.label.trim())
    }
    visit(item.subitems??[])
   }
  }
  try{visit(new Navigation(await xml(base)).toc)}catch{continue}
  if(links.size)break
 }
 return {pkg,links}
}

export async function pdfIndex(doc:PDFDocumentProxy){
 const links=new Map<number,string>()
 type Outline=NonNullable<Awaited<ReturnType<typeof doc.getOutline>>>
 async function walk(entries:Outline){
  for(const node of entries){
   try{
    const dest=typeof node.dest==='string'?await doc.getDestination(node.dest):node.dest
    if(dest?.length){
     const page=1+(typeof dest[0]==='number'?dest[0]:await doc.getPageIndex(dest[0]))
     if(!links.has(page))links.set(page,node.title)
    }
   }catch{/* Ignore a broken cross-reference. */}
   await walk(node.items??[])
  }
 }
 await walk(await doc.getOutline().catch(()=>null)??[])
 return links
}

// When bookmarks are missing, match printed contents entries to chapter headings.
export function printedIndex(pages:string[]){
 const links=new Map<number,string>()
 const contents=pages.findIndex((s,i)=>i<30&&/(?:^|\n)\s*(table of )?contents\s*(?:\n|$)/i.test(s))
 const normalize=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
 if(contents>=0){
  links.set(contents+1,'Contents')
  const starts=pages.map(s=>normalize(s.slice(0,260)))
  for(let i=contents;i<Math.min(contents+5,pages.length);i++){
   let found=0
   for(const line of pages[i].split('\n')){
    const match=line.trim().match(/^(.{3,100}?)[.·…\s]+(\d{1,4})$/)
    if(!match)continue
    const title=normalize(match[1])
    const page=starts.findIndex((s,j)=>j>i&&title.length>=4&&s.includes(title))
    if(page>=0){links.set(page+1,match[1]);found++}
   }
   if(!found&&i>contents)break
  }
 }
 pages.forEach((s,i)=>{
  const heading=s.split('\n').slice(0,5).map(t=>t.trim()).find(t=>/^(chapter|part|section|book)\s+([0-9]+|[ivxlcdm]+|one|two|three|four|five)\b.{0,90}$/i.test(t))
  if(heading&&!links.has(i+1))links.set(i+1,heading)
 })
 return links
}
