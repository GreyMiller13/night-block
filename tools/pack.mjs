// Упаковка игровых кадров с одноцветного монтажного листа в атлас Phaser.
// node tools/pack.mjs mark путь-к-листу.png
import fs from 'node:fs'
import { PNG } from 'pngjs'
const [name, path] = process.argv.slice(2)
const source = PNG.sync.read(fs.readFileSync(path))
const {width:w, height:h, data} = source
const dir = 'public/fighters/'
const save = (key, p) => fs.writeFileSync(dir+key+'.png',PNG.sync.write(p))
if (name === 'cards') {
  for (const [i,key] of ['mark','kira','boris','lev'].entries()){
    const p = new PNG({width:w/2,height:h/2})
    PNG.bitblt(source,p,i%2*(w/2),Math.floor(i/2)*(h/2),w/2,h/2,0,0)
    save('card-'+key,p)
  }
  process.exit()
}
if (name === 'portraits') {
  for (const [key,x] of [['mark',32], ['kira',1540]]) {
    const p = new PNG({width:100,height:100})
    PNG.bitblt(source,p,x,22,100,100,0,0)
    save('face-'+key,p)
  }
  process.exit()
}
// Ищем фигуры по связным областям, поскольку зазоры между кадрами неравномерны.
const mark = new Int32Array(w*h), q = new Int32Array(w*h)
for(let i=0;i<mark.length;i++){
  const r=data[4*i],g=data[4*i+1],b=data[4*i+2]
  if(data[4*i+3]<120 || (g>r*1.35 && g>b*1.34 && g>51))mark[i]=-1
}
const all=[]
let id=0
for(let start=0;start<w*h;start++){
  if(mark[start]) continue
  mark[start]=++id;q[0]=start
  let a=w,b=h,c=0,d=0,n=1
  for(let j=0;j<n;j++){
    const i=q[j],x=i%w,y=Math.floor(i/w)
    a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)
    for (const k of [i-1,i+1,i-w,i+w]){
      if(mark[k]===0){mark[k]=id;q[n++]=k}
    }
  }
  if(n>200)all.push({id,n,x:a,y:b,w:c-a+1,h:d-b+1})
}
const rows=4
let rects=all.sort((a,b)=>b.n-a.n).slice(0,rows*4).sort((a,b)=>a.y+a.h/2-b.y-b.h/2)
const cells=[]
for(let r=0;r<rows;r++)cells.push(...rects.slice(r*4,r*4+4).sort((a,b)=>a.x+a.w/2-b.x-b.w/2))
console.log(name,w,h,all.length,cells.map(t=>t.w+'x'+t.h).join(' '))
if(cells.length!==rows*4)throw Error('Проверьте число поз')
function exportFrames(key,frames){
 const width=Math.max(...frames.map(t=>t.w))+4,height=Math.max(...frames.map(t=>t.h))+4
 const png=new PNG({width:4*width,height:frames.length/4*height})
 const table={}
 frames.forEach((f,i)=>{
   const x=i%4*width+2,y=Math.floor(i/4)*height+2
   table[i]={frame:{x,y,w:f.w,h:f.h},rotated:false,trimmed:false,sourceSize:{w:f.w,h:f.h},spriteSourceSize:{x:0,y:0,w:f.w,h:f.h}}
   for(let v=0;v<f.h;v++)for(let u=0;u<f.w;u++){
     const idx=(v+f.y)*w+u+f.x
     if(mark[idx]!==f.id)continue
     const j=idx*4,k=((y+v)*png.width+x+u)*4
     const r=data[j],g=data[j+1],b=data[j+2]
     png.data[k]=r;png.data[k+1]=Math.min(g,Math.max(r,b)+13);png.data[k+2]=b;png.data[k+3]=255
   }
 })
 save(key,png)
 fs.writeFileSync(dir+key+'.json',JSON.stringify({frames:table,meta:{image:key+'.png',scale:1}}))
}
const split={
 gang:['punk','pipe'],street:['hood','big'],pair1:['knife','boxer'],
 pair2:['biker','ninja'],pair3:['guard','agent'],pair4:['brute','kick'],
 lords1:['twins','rider'],lords2:['captain','kungfu'],lords3:['armor','lady']
}[name]
if(split)split.forEach((key,i)=>exportFrames(key,cells.slice(i*8,(i+1)*8)))
else exportFrames(name,cells)
