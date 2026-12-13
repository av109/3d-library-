import fs from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
const page=await browser.newPage({viewport:{width:1080,height:1130},deviceScaleFactor:1.5})
page.on('pageerror',e=>console.log(e.message))
await page.route('**/*',route=>{
 const path=new URL(route.request().url()).pathname.slice(1)
 if(path==='library'||path==='book.js')return route.fulfill({contentType:'text/javascript',body:stripTypeScriptTypes(fs.readFileSync(path==='library'?'app/library.ts':'app/book.ts','utf8'))})
 if(path)return route.fulfill({path:path==='wave.jpg'?'public/wave.jpg':'node_modules/three/'+path})
 return route.fulfill({contentType:'text/html',body:`<style>body{margin:0;background:#f7f5ef}canvas{display:block}body:before{content:"";position:absolute;top:83%;left:12%;width:76%;height:10%;background:radial-gradient(ellipse,#3824102b,transparent 69%)}</style>
 <script type=importmap>{"imports":{"three":"/build/three.module.js","three/":"/"}}</script>
 <script>window.process={env:{}}</script><script type=module>
 import * as T from 'three'
 import {hardcover} from './book.js'
 const r=new T.WebGLRenderer({alpha:true,antialias:true})
 r.setPixelRatio(devicePixelRatio);r.setSize(innerWidth,innerHeight);document.body.append(r.domElement)
 const s=new T.Scene(),c=new T.PerspectiveCamera(32,innerWidth/innerHeight,.1,100)
 c.position.z=8
 const a=new T.DirectionalLight(0xffffff,2.35),b=new T.DirectionalLight(0xffffff,1.25)
 a.position.set(-4,6,4);b.position.set(4,2,-3)
 const book=hardcover(await new T.ImageLoader().loadAsync('/wave.jpg'))
 book.rotation.set(.24,location.search.includes('pages')?-.85:.65,0)
 s.add(book,a,b,new T.HemisphereLight(0xfffaf3,0xe0d5c6,1.65))
 r.render(s,c);document.title='ready'
 </script>`})
})

for(const view of ['cover','pages']){
 await page.goto('https://render.local/?'+view)
 await page.waitForFunction(()=>document.title==='ready',null,{timeout:8000})
 console.log(await page.locator('body').innerText().then(t=>t.slice(0,250)))
 await page.screenshot({path:view+'.png'})
 await sharp(view+'.png').resize(440).toFile(view+'-small.jpg')
}
}finally{await browser.close()}




