// Для сайта кодируем отдельные копии ресурсов. Оригиналы используются в переносимом HTML.
import { build } from 'vite'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

await build({
  base:'./', mode:'pages', publicDir:false,
  plugins:[{
    name:'preload-cover',
    transformIndexHtml(){
      return ['splash.webp','logo.svg'].map(name=>({
        tag:'link', attrs:{rel:'preload', as:'image', href:'./city/'+name}, injectTo:'head-prepend'
      }))
    }
  }]
})
for(const folder of ['city','fighters','audio']){
  await mkdir('dist/'+folder,{recursive:true})
  const files=await readdir('public/'+folder)
  for(const name of files){
    const src='public/'+folder+'/'+name, dest='dist/'+folder+'/'+name
    if(!name.endsWith('.png')){
      await copyFile(src,dest)
      continue
    }
    const options=name==='loot.png'?{lossless:true}:folder==='city'?
      {quality:90,smartSubsample:true}:{nearLossless:true,quality:45}
    await sharp(src).webp({...options,effort:5}).toFile(dest.replace(/\.png$/,'.webp'))
  }
}
const licenses=['phaser/LICENSE.md','@fontsource/press-start-2p/LICENSE','@fontsource/russo-one/LICENSE']
const texts=await Promise.all(licenses.map(file=>readFile('node_modules/'+file,'utf8')))
await writeFile('dist/licenses.txt',texts.join('\n\n'))
