import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1360,height:800}})
 p.on('pageerror',e=>console.log('ERROR',e.message.slice(0,180)))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
 const wait=(ms=1300)=>p.waitForTimeout(ms)
 const snap=async name=>{await sharp(await p.screenshot({path:name+'.png'})).resize(700).toFile(name+'-small.jpg')}
 await p.setContent('<title>Library test</title><h1>Test book</h1><p>'+('Readable paragraphs are imported in a consistent order. '.repeat(40))+'</p>')
 const pdf=await p.pdf()
 await p.goto(process.argv[2]||'http://127.0.0.1:3103')
 await wait(4700)
 await snap('library')
 await p.mouse.wheel(0,115);await wait()
 assert.equal(await p.locator('.title').innerText(),'Hokusai')
 for(const file of [{name:'Sample.pdf',mimeType:'application/pdf',buffer:pdf},process.env.NVC_EPUB]){
  await p.locator('input').setInputFiles(file)
  await wait(4800)
  console.log((await p.locator('body').innerText()).slice(0,240))
  await p.mouse.click(680,380);await wait()
  await p.mouse.click(680,380);await wait(3000)
  console.log(await p.locator('.readerNav').allInnerTexts())
  await snap(typeof file==='string'?'epub-import':'pdf-import')
  assert.equal(await p.locator('iframe').count(),1)
  await p.getByLabel('Next page',{exact:true}).click({timeout:2500});await wait()
  await p.getByText('Close book',{exact:false}).click()
  await wait(460);await snap('closing')
  await wait()
  assert.equal(await p.locator('iframe').count(),0)
  await p.keyboard.press('Escape');await wait()
 }
 await p.reload();await wait(4500)
 assert.match(await p.locator('.tools').innerText(),/06/)
 console.log('Persistence passed')
}finally{await browser.close()}



