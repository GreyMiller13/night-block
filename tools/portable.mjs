// Сборка для открытия через file://. Внешние запросы и установка Node игроку не нужны.
import fs from 'node:fs'
import path from 'node:path'

const read = file=>fs.readFileSync(file,'utf8')
const resourceTypes={'.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.mp3':'audio/mpeg','.wav':'audio/wav'}
const files={}
for(const folder of ['fighters','city','audio']){
  for(const name of fs.readdirSync('dist/'+folder)){
    const key=folder+'/'+name
    const type=resourceTypes[path.extname(name)]
    if(!type)continue
    files[key]=[type,fs.readFileSync('dist/'+key).toString('base64')]
  }
}

function unpack(files){
  const urls = new Map()
  window.quarterResource = key => {
    if(urls.has(key))return urls.get(key)
    const [type,data]=files[key]
    const bytes=typeof Uint8Array.fromBase64==='function'
      ?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0))
    const url=URL.createObjectURL(new Blob([bytes],{type}))
    urls.set(key,url)
    delete files[key]
    return url
  }
}

let page=read('dist/index.html')
const lazy='('+unpack.toString()+')('+JSON.stringify(files)+')'
page=page.replace(/<link rel="stylesheet"[^>]+href="(\/assets\/[^"]+)"[^>]*>/,(_,href)=>{
  const css=read('dist'+href).replace(/url\((["']?)(\/assets\/[^"')]+\.woff2)\1\)/g,(_,q,url)=>{
    return 'url(data:font/woff2;base64,'+fs.readFileSync('dist'+url).toString('base64')+')'
  })
  return '<style>'+css+'</style>'
})
const script=page.match(/<script type="module"[^>]*src="(\/assets\/[^"]+)"[^>]*><\/script>/)
if(!script)throw new Error('В сборке не найден основной модуль')
const moduleText=read('dist'+script[1]).replace(/<\/script/gi,'<\\/script')
page=page.replace(script[0],'').replace('</body>',()=>'<script>'+lazy+'</script><script type="module">'+moduleText+'</script></body>')
// Лицензии движка и шрифтов хранятся и в переносимом файле.
const licenses=['phaser/LICENSE.md','@fontsource/press-start-2p/LICENSE','@fontsource/russo-one/LICENSE']
for(const name of licenses)page+='\n<!-- '+name+'\n'+read('node_modules/'+name).replaceAll('--','—')+'\n-->'
fs.mkdirSync('release',{recursive:true})
const dest='release/Ночной квартал.html'
fs.writeFileSync(dest,page)
console.log(dest,Math.round(fs.statSync(dest).size/1048576)+' МБ, '+Object.keys(files).length+' ресурсов')
