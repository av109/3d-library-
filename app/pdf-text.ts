import type {TextContent} from 'pdfjs-dist/types/src/display/api'

// PDF.js often splits a word into multiple glyph runs. Infer a word break
// from the advance along the baseline, not the number of runs.
export function pdfText(items:TextContent['items']){
 let text='',right=0,y=0,size=0
 for(const item of items){
  if(!('str' in item))continue
  const x=item.transform[4],baseline=item.transform[5]
  const height=Math.abs(item.height)||size||10
  if(text&&!/\s$/.test(text)&&!/^\s/.test(item.str)&&item.str){
   if(Math.abs(y-baseline)>height*.72)text+='\n'
   else if(x-right>height*.14||item.dir==='rtl'&&x<right-item.width-height*.14)text+=' '
  }
  text+=item.str
  if(item.hasEOL)text+='\n'
  right=x+item.width;y=baseline;size=height
 }
 return text.replace(/\u00ad\s*\n?/g,'').replace(/[\ufb00-\ufb06]/g,c=>c.normalize('NFKC')).trim()
}

export function unreadable(text:string){
 return /[\ufffd\ue000-\uf8ff\u0000-\u0008\u000b\u000c\u000e-\u001f]|\(cid:\d+\)|(?:Ã[\x80-\xbf]|â€|ï¿½)|\p{L}[:;|~^]{2,}\p{L}/u.test(text)
}

// Keep the sheet count and page anchors of existing imports intact.
export async function repairPages(id:string,sheets:HTMLElement[]){
 const damaged=sheets.filter(el=>Number(el.dataset.source)>0&&unreadable(el.textContent??''))
 if(!damaged.length)return
 const {get}=await import('idb-keyval')
 const file=await get<File>('source:'+id)
 if(!file)return
 const pdf=await import('pdfjs-dist')
 pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs'
 const task=pdf.getDocument({data:await file.arrayBuffer()})
 try{
  const doc=await task.promise
  for(const sheet of damaged){
   const number=Number(sheet.dataset.source)
   const page=await doc.getPage(number)
   const bounds=page.getViewport({scale:1})
   const viewport=page.getViewport({scale:1900/Math.max(bounds.width,bounds.height)})
   const canvas=document.createElement('canvas')
   canvas.width=viewport.width;canvas.height=viewport.height
   await page.render({canvas,viewport}).promise
   const img=document.createElement('img')
   img.src=canvas.toDataURL('image/jpeg',.95)
   img.alt='Original PDF page '+number
   img.style.objectFit='contain'
   sheet.replaceChildren(img)
   page.cleanup()
  }
 }finally{await task.destroy()}
}
