// Для сайта кодируем отдельные копии ресурсов. Оригиналы используются в переносимом HTML.
import { build } from 'vite'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

// Сначала показываем лёгкую обложку прямо из HTML. Полный кадр и четыре
// портрета загружаются параллельно с движком, до очереди боевых атласов.
const cover=await sharp('public/city/splash.png').resize(320,180).webp({quality:60}).toBuffer()
const menuFiles=['city/logo.svg','city/splash.webp',...['mark','kira','boris','lev'].map(k=>'fighters/card-'+k+'.webp')]

await build({
  base:'./', mode:'pages', publicDir:false,
  plugins:[{
    name:'preload-cover',
    transformIndexHtml(){
      return [
        ...menuFiles.map(name=>({
          tag:'link', attrs:{rel:'preload',as:'image',fetchpriority:'high',href:'./'+name}, injectTo:'head-prepend'
        })),
        {tag:'style',children:':root{--cover-preview:url(data:image/webp;base64,'+cover.toString('base64')+')}',
          injectTo:'head'}
      ]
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
    const image=sharp(src)
    let options={nearLossless:true,quality:45}
    if(name.startsWith('card-')){
      image.resize({width:384,withoutEnlargement:true})
      options={quality:87,smartSubsample:true}
    }else if(name==='splash.png'){
      image.resize({width:1440,withoutEnlargement:true})
      options={quality:83,smartSubsample:true}
    }else if(name==='loot.png')options={lossless:true}
    else if(folder==='city')options={quality:90,smartSubsample:true}
    await image.webp({...options,effort:5}).toFile(dest.replace(/\.png$/,'.webp'))
  }
}
const licenses=['phaser/LICENSE.md','@fontsource/press-start-2p/LICENSE','@fontsource/russo-one/LICENSE']
const texts=await Promise.all(licenses.map(file=>readFile('node_modules/'+file,'utf8')))
await writeFile('dist/licenses.txt',texts.join('\n\n'))
