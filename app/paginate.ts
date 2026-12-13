export type Block={kind:string,text:string,alt?:string}
export type Chapter={title:string,index:number}

// Measure at a fixed design size. Pages scale using container units.
export function paginate(blocks:Block[],sheet:()=>HTMLElement){
 const chapters:Chapter[]=[]
 const ctx=document.createElement('canvas').getContext('2d')!
 const widths=new Map<string,number>()
 let source=0
 let page=sheet(),used=0,index=0
 const next=()=>{page=sheet();page.dataset.source=String(source);used=0;index++}
 function line(value:string,heading:boolean){
  const height=heading?41:30
  if(used+height>690)next()
  const row=document.createElement('div')
  row.textContent=value
  row.className=heading?'heading':'line'
  row.style.top=(used+54)/5.4+'cqw'
  page.append(row)
  used+=height
 }
 for(const {kind,text,alt} of blocks){
  if(kind==='source'){
   source=Number(text)
   if(used)next()
   page.dataset.source=text
   if(alt)chapters.push({title:alt,index})
   continue
  }
  if(kind==='chapter'){
   if(used)next()
   chapters.push({title:text,index})
   continue
  }
  if(kind==='image'){
   if(text==='00007.jpeg'){used+=16;continue}
   if(used)next()
   const img=document.createElement('img')
   img.src=text.startsWith('data:image/jpeg;')?text:'/nvc/'+text;img.alt=alt??'';img.style.objectFit='contain'
   page.append(img);used=690
   continue
  }
  const heading=kind==='h1'
  if(used+(heading?128:60)>690)next()
  if(used)used+=heading?16:9
  ctx.font=heading?'28px Georgia':'21px "Times New Roman"'
  function measure(word:string){
   const key=kind+word
   if(!widths.has(key))widths.set(key,ctx.measureText(word).width)
   return widths.get(key)!
  }
  let row='',width=0
  for(let word of text.split(/\s+/)){
   if(row&&width+measure(' ')+measure(word)>440){
    line(row,heading);row='';width=0
   }
   while(measure(word)>440){
    let cut=1
    while(cut<word.length&&measure(word.slice(0,cut+1))<=440)cut++
    line(word.slice(0,cut),heading);word=word.slice(cut)
   }
   width+=measure(word)+(row?measure(' '):0)
   row+=(row?' ':'')+word
  }
  if(row)line(row,heading)
 }
 return chapters
}

