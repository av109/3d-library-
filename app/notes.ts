export type Highlight={page:number,row:number,start:number,end:number,text:string}
export type Notes={marks:Highlight[],pins:number[]}
export const emptyNotes=():Notes=>({marks:[],pins:[]})
const selector='.line,.heading,.copy p,.copy h1'

export function attachNotes(doc:Document,sheets:HTMLElement[],notes:Notes,update:(notes:Notes)=>void){
 const rows=(i:number)=>Array.from(sheets[i].querySelectorAll<HTMLElement>(selector))
 function paint(i:number){
  const pageRows=rows(i)
  pageRows.forEach((row,index)=>{
   const text=row.textContent??''
   const ranges=notes.marks.filter(h=>h.page===i&&h.row===index).sort((a,b)=>a.start-b.start)
   if(!ranges.length&&!row.querySelector('mark'))return
   row.replaceChildren()
   let cursor=0
   for(const h of ranges){
    const mark=doc.createElement('mark')
    mark.textContent=text.slice(h.start,h.end)
    row.append(text.slice(cursor,h.start),mark)
    cursor=h.end
   }
   row.append(text.slice(cursor))
  })
 }
 for(const page of new Set(notes.marks.map(h=>h.page)))if(sheets[page])paint(page)
 function apply(e:Event){
  if(!doc.body.classList.contains('marking'))return
  const sel=doc.getSelection()
  if(!sel?.rangeCount)return
  const range=sel.getRangeAt(0)
  const sheet=(e.target as Element)?.closest?.('.sheet') as HTMLElement
  const i=sheets.indexOf(sheet)
  if(i<0)return
  const target=(e.target as Element).closest(selector)
  const pageRows=rows(i)
  let changed=false
  pageRows.forEach((row,index)=>{
   if(sel.isCollapsed?row!==target:!range.intersectsNode(row))return
   const text=row.textContent??''
   function offset(node:Node,n:number,fallback:number){
    if(!row.contains(node))return fallback
    const prefix=doc.createRange()
    prefix.selectNodeContents(row);prefix.setEnd(node,n)
    return prefix.toString().length
   }
   const start=sel.isCollapsed?0:offset(range.startContainer,range.startOffset,0)
   const end=sel.isCollapsed?text.length:offset(range.endContainer,range.endOffset,text.length)
   if(end<=start)return
   const previous=notes.marks.length
   notes.marks=notes.marks.filter(h=>h.page!==i||h.row!==index||h.end<=start||h.start>=end)
   if(previous===notes.marks.length||(!sel.isCollapsed&&!(e.target as Element).closest('mark'))){
    notes.marks.push({page:i,row:index,start,end,text:text.slice(start,end)})
   }
   changed=true
  })
  if(changed){sel.removeAllRanges();paint(i);update({...notes})}
 }
 for(const type of ['mousedown','mousemove','mouseup','touchstart','touchmove','touchend','click']){
  doc.addEventListener(type,e=>{
   if(!doc.body.classList.contains('marking'))return
   e.stopPropagation()
   if(type==='mouseup')apply(e)
  },true)
 }
 return {paint}
}
