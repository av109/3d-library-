import {chromium} from 'playwright-core'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1360,height:800}})
p.on('pageerror',e=>console.log(e.message))
await p.goto(process.argv[2]||'http://127.0.0.1:3103/')
await p.waitForTimeout(2800)
const wait=()=>p.waitForTimeout(1050)
await p.screenshot({path:'shelf.png'})
await p.mouse.wheel(0,120);await wait()
console.log(await p.locator('footer').innerText())
await p.mouse.click(680,380);await wait()
console.log(await p.locator('header').innerText())
await p.screenshot({path:'inspect.png'})
await p.mouse.move(680,380);await p.mouse.down();await p.mouse.move(500,380,{steps:6});await p.mouse.up()
await wait()
await p.screenshot({path:'drag.png'})
await p.keyboard.press('Escape');await wait()
for(let i=0;i<2;i++){await p.keyboard.press('ArrowRight');await wait()}
console.log(await p.locator('footer').innerText())
await p.setViewportSize({width:390,height:844});await wait()
await p.screenshot({path:'mobile.png'})
}finally{await browser.close()}

