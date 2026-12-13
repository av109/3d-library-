import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1360,height:800}})
p.setDefaultTimeout(4000)
p.on('pageerror',e=>console.log('ERROR',e.message))
await p.goto(process.argv[2]||'http://127.0.0.1:3103')
const wait=(ms=1150)=>p.waitForTimeout(ms)
const snap=async name=>{
 const b=await p.screenshot({path:name+'.png'})
 await sharp(b).resize({height:420}).toFile(name+'-small.jpg')
 console.log(name,await p.locator('.readerNav').allInnerTexts())
}
await wait(4500)
await p.mouse.click(680,380);await wait()
await snap("first");await p.mouse.move(680,380);await p.mouse.down();await p.mouse.move(575,380,{steps:6});await p.mouse.up()
await wait(400)
assert.equal(await p.locator('iframe').count(),0)
await p.mouse.click(680,380);await wait(1350);await snap("opening");await wait(1700)
await snap('reader')
assert.equal(await p.evaluate(()=>!!document.fullscreenElement),false)
await p.locator('select').selectOption({index:5});await wait(350);await snap('chapter');await p.getByLabel('Next page',{exact:true}).click()
await wait(360);await snap('turn')
await wait();await snap('spread')
await p.keyboard.press('ArrowLeft');await wait()
await snap('backward')
await p.setViewportSize({width:390,height:844});await wait()
await p.keyboard.press('ArrowRight');await wait()
await snap('phone')
await p.getByText('Close book',{exact:false}).click()
await wait(500)
assert.equal(await p.locator('iframe').count(),0)
}finally{await browser.close()}



