import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1360,height:800}})
 p.setDefaultTimeout(7000)
 p.on('pageerror',e=>console.log('ERROR',e.message.slice(0,220)))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
 const wait=(ms=1200)=>p.waitForTimeout(ms)
 const snap=async name=>{await sharp(await p.screenshot({path:name+'.png'})).resize(740).toFile(name+'-small.jpg')}
 const btn=name=>p.getByRole('button',{name,exact:true})
 await p.setContent('<title>PDF test</title>'+[1,2,3].map(i=>'<h1 style="break-before:page">Chapter '+i+'</h1><p>'+('The night sky shows a shimmering world of stars. '.repeat(20))+'</p>').join(''))
 const pdf=await p.pdf({outline:true,tagged:true})
 await p.goto(process.argv[2]||'http://127.0.0.1:3103')
 await wait(4200)
 await btn('Dark mode').click()
 async function open(){
  await p.locator('footer .title').click();await wait()
  await p.locator('footer .title').click();await btn('Contents').waitFor()
 }
 async function close(){
  await p.getByText('Close book',{exact:false}).click();await wait(1450);await p.keyboard.press('Escape');await wait()
 }
 await open()
 await p.locator('select').selectOption({index:5});await wait(250)
 const position=()=>p.locator('.readerNav span[aria-live]').innerText()
 const at=await position()
 console.log('position',at)
 await btn('Bookmark').click()
 await btn('Highlight').click()
 const frame=p.frameLocator('iframe')
 const row=frame.locator('.line:visible').first()
 await row.click()
 console.log('marks',await frame.locator('mark').count())
 await btn('Done').click()
 await snap('night-reading')
 await btn('Highlight').click()
 const box=await frame.locator('.line:visible').nth(1).boundingBox()
 await p.mouse.move(box.x+2,box.y+6)
 await p.mouse.down()
 await p.mouse.move(box.x+80,box.y+6,{steps:8})
 await p.mouse.up()
 assert.equal(await frame.locator('mark').count(),2)
 await btn('Done').click()
 await p.reload();await wait(4300);await open()
 assert.equal(await position(),at)
 assert.equal(await btn('Bookmark').getAttribute('aria-pressed'),'true')
 assert.equal(await frame.locator('mark').count(),2)
 assert.equal(await btn('Dark mode').getAttribute('aria-pressed'),'true')
 await btn('Contents').click();await snap('tools')
 await btn('Remove highlight').first().click();await btn('Remove highlight').click()
 assert.equal(await frame.locator('mark').count(),0)
 await btn('Close contents').click()
 await close()
 for(const file of [{name:'Demo.pdf',mimeType:'application/pdf',buffer:pdf},process.env.NVC_EPUB]){
  await p.locator('input[type=file]').setInputFiles(file)
  await wait(4600)
  console.log((await p.locator('body').innerText()).slice(0,160))
  await open()
  const chapters=await p.locator('select option').count()
  console.log('chapters',chapters)
  assert.ok(chapters>= (typeof file==='string'?14:3))
  if(typeof file!=='string'){
   await btn('PDF').click()
   await p.locator('.original canvas').waitFor()
   await wait()
   await btn('Next PDF page').click();await wait(500)
   await btn('Zoom in').click();await wait(500);await snap('original')
   await btn('← Reader').click()
  }else{
   await p.locator('select').selectOption({index:6})
   await wait(500)
   await snap('epub-night');await p.setViewportSize({width:390,height:844});await wait();await snap('phone-night')
  }
  await close()
 }
 console.log('Passed')
}finally{await browser.close()}



