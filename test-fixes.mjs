import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {pdfText,unreadable} from './app/pdf-text.ts'
assert(unreadable('wl:::�;!ces'))
const run=(str,x)=>({str,width:12,height:10,transform:[1,0,0,1,x,0]})
assert.equal(pdfText([run('wo',0),run('rd',12),run('gap',28)]),'word gap')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1172,height:800}})
 const wait=(ms=1200)=>p.waitForTimeout(ms)
 const button=name=>p.getByRole('button',{name,exact:true})
 p.setDefaultTimeout(6500)
 p.on('pageerror',e=>console.error(e.message.slice(0,160)))
 const title='Between Past and Future: Eight Exercises in Political Thought'
 await p.setContent('<title>'+title+'</title><style>body{background:#84508d;color:white;font:22px Georgia}h1{break-before:page}</style><h1>1. Tradition and the Modern Age in the history of politics and ideas</h1><p>Word spacing should be readable and clear.</p><h1>2. The next chapter</h1>')
 const buffer=await p.pdf({printBackground:true,outline:true,tagged:true,margin:{top:0,left:0,bottom:0,right:0}})
 await p.goto('http://127.0.0.1:3103')
 await wait(3500)
 const before=await p.locator('.tools span').innerText()
 await p.locator('input[type=file]').setInputFiles({name:'Layout.pdf',mimeType:'application/pdf',buffer})
 await wait(4700)
 await p.locator('footer .title').click();await wait()
 await sharp(await p.screenshot()).extract({left:385,top:80,width:402,height:600}).resize(300).toFile('seam-test.png')
 // Simulate a previously imported PDF with a corrupt text layer, in this isolated test origin.
 await p.evaluate(async()=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('keyval-store');r.onsuccess=()=>resolve(r.result)})
  const tx=db.transaction('keyval','readwrite'),store=tx.objectStore('keyval')
  const a=store.get('shelf')
  a.onsuccess=()=>{
   const k=a.result.at(-1).content,b=store.get(k)
   b.onsuccess=()=>{b.result.find(row=>row.kind==='p').text='wl:::�;!ces';store.put(b.result,k)}
  }
  await new Promise(resolve=>tx.oncomplete=resolve)
 })
 await p.locator('footer .title').click()
 await button('Contents').waitFor()
 assert.equal(await p.frameLocator('iframe').locator('img[alt="Original PDF page 1"]').count(),1)
 for(const width of [1172,860,768,390,320]){
  await p.setViewportSize({width,height:800});await wait(300)
  const result=await p.locator('.readerBar').evaluate(el=>[el.scrollWidth,el.clientWidth,el.lastElementChild.getBoundingClientRect().right])
  console.log(width,result)
  assert.ok(result[0]<=width&&result[2]<=width)
  if(width===1172)await p.screenshot({clip:{x:0,y:0,width,height:60},path:'toolbar-test.png'})
 }
 await p.setViewportSize({width:1172,height:800})
 await p.getByText('Close book',{exact:false}).click();await wait(1500)
 await button('Remove book').click();await button('Cancel').click()
 assert.equal(await p.locator('footer .title').innerText(),title.split(':')[0])
 await button('Remove book').click();await button('Remove').click()
 await wait(1600);await p.reload();await wait(3000)
 assert.equal(await p.locator('.tools span').innerText(),before)
 console.log('Passed')
}finally{await browser.close()}

