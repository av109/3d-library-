export type Volume = {
 cover: string
 thickness: number // millimetres, for a 160 × 240 mm hardcover
 title?: string
 author?: string
 content?: string
 pdf?:boolean
 color?: string
 artwork?: { caption:string, year:string, mark:string }
}
export const library:Volume[]=[
 {cover:'/nvc/cover.jpeg',content:'/nvc/book.json',title:'Nonviolent Communication',author:'Marshall B. Rosenberg',color:'#713579',thickness:32},
 {cover:'/wave.webp',thickness:40,title:'Hokusai',color:'#153756',artwork:{caption:'Thirty-six Views of Mount Fuji',year:'1831',mark:'北斎'}},
 {cover:'/kiss.webp',thickness:52,title:'Klimt',color:'#982f22',artwork:{caption:'The Kiss',year:'1908',mark:'GK'}},
 {cover:'/night.webp',thickness:29,title:'Van Gogh',color:'#255446',artwork:{caption:'The Starry Night',year:'1889',mark:'VG'}}
]
if (process.env.NEXT_PUBLIC_HAS_NVC !== 'true') library.shift()
export const label=(v:Volume)=>v.title ?? v.cover.split('/').pop()!.replace(/\.[^.]+$/,'').replace(/[-_]/g,' ')

export function shortTitle(v:Volume){
 const title=label(v)
 return title.length>45?title.split(/:\s+|\s+[–—]\s+/)[0]:title
}

