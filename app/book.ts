import {library,shortTitle,type Volume} from './library'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

function canvas(w:number,h:number){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c.getContext('2d')!
}
function texture(ctx:CanvasRenderingContext2D){
 const t=new T.CanvasTexture(ctx.canvas)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return t
}
export function hardcover(image:HTMLImageElement,v:Volume=library[0]){
 const group=new T.Group()
 const depth=Math.max(.18,v.thickness/80), art=v.artwork, name=shortTitle(v).toUpperCase()
 const navy=v.color??'#253346', cream='#f6e9c6'
 function cloth(w:number,paint?:(c:CanvasRenderingContext2D)=>void){
  const c=canvas(w,1920)
  c.fillStyle=navy;c.fillRect(0,0,w,1920)
  c.fillStyle=cream;c.textAlign='center'
  paint?.(c)
  const pixels=c.getImageData(0,0,w,1920),d=pixels.data
  for(let i=0;i<d.length;i+=4){
   const x=i/4%w,y=Math.floor(i/4/w)
   const n=(Math.random()-.5)*19+4*Math.cos(x*2.1)+4*Math.sin(y*2.1+x*.09)
   for(let k=0;k<3;k++)d[i+k]+=n
  }
  c.putImageData(pixels,0,0)
  const map=texture(c)
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0016,roughness:.68})
 }
 const cover=cloth(1280,c=>{
  if(!art){c.drawImage(image,0,0,1280,1920);return}
  c.font='202px Times New Roman';c.fillText(name,690,293,1080)
  c.font='33px Georgia';c.letterSpacing='7px'
  c.fillText(art?.caption.toUpperCase()??'',690,397)
  const h=1460
  c.drawImage(image,0,460,h*image.width/image.height,h)
  c.fillStyle=navy;c.fillRect(0,0,116,1920)
  c.fillStyle=cream;c.fillRect(116,460,3,h)
 })
 group.userData.front=cover.map!.image
 const back=cloth(1280,c=>{
  c.font='78px serif';c.fillText(art?.mark??name,640,990,1100)
 })
 const spine=cloth(320,c=>{
  c.fillStyle='#eed5a1'
  for(const y of [80,92,1828,1840])c.fillRect(35,y,250,3)
  c.font='56px serif';c.fillText(art?.mark??name[0],160,238)
  c.translate(160,960);c.rotate(Math.PI/2)
  c.font=v.content?'68px Georgia':'106px Georgia';c.letterSpacing=v.content?'2px':'12px';c.fillText(name,-100,art||v.author?0:34,1210)
  c.font='29px Georgia';c.letterSpacing='4px';c.fillText(art?.caption.toUpperCase()??v.author??'',-100,76,1120)
  c.font='50px Georgia';c.fillText(art?.year??'',692,17)
 })
 const edge=new T.MeshStandardMaterial({color:navy})
 function box(w:number,h:number,d:number,r:number,m:T.Material|T.Material[],x:number,z:number){
  const mesh=new T.Mesh(new RoundedBoxGeometry(w,h,d,5,r),m)
  mesh.position.set(x,0,z);group.add(mesh)
  return mesh
 }
 for(const s of [-1,1]){
  const board=box(2,3,.052,.013,[edge,edge,edge,edge,s===1?cover:edge,s===-1?back:edge],0,(depth/2-.026)*s)
  const g=new T.BoxGeometry(2,3,.052,360,1,4)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i)
   const groove=.014*Math.exp(-(((x+.86)/.024)**2))
   p.setZ(i,z-s*(groove+.004*Math.pow(Math.abs(x),220))*Math.max(0,z*s/.026))
  }
  g.computeVertexNormals()
  board.geometry.dispose()
  board.geometry=g as RoundedBoxGeometry
 }
 // Keep the binding below both cover surfaces, including the pressed hinge.
 const binding=box(.118,2.994,depth-.034,.046,[edge,spine,edge,edge,edge,edge],-.951,0)
 const pos=binding.geometry.attributes.position
 for(let i=0;i<pos.count;i++)if(pos.getX(i)<-.99)
  pos.setX(i,pos.getX(i)-.024*(1-(pos.getZ(i)*2/depth)**2))
 binding.geometry.computeVertexNormals()
 function paper(vertical:boolean){
  const c=canvas(1024,1024)
  if(vertical){c.translate(1024,0);c.rotate(Math.PI/2)}
  for(let i=0;i<1024;i++){
   const v=237-Math.random()*23-(i%5===0?22:0)-55*Math.exp(-Math.min(i,1023-i)/31)
   c.fillStyle='rgb('+v+','+(v-8)+','+(v-26)+')';c.fillRect(0,i,1024,1)
  }
  const grad=c.createLinearGradient(0,0,1024,0)
  grad.addColorStop(0,'#462d1780');grad.addColorStop(.14,'#462d1700');grad.addColorStop(1,'#462d1710')
  c.fillStyle=grad;c.fillRect(0,0,1024,1024)
  return new T.MeshStandardMaterial({map:texture(c)})
 }
 const top=paper(false)
 box(1.91,2.925,depth-.106,.005,[paper(true),edge,top,top,edge,edge],.005,0)
 return group
}





