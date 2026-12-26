// Из корня проекта запустить node tools/trailer.mjs и открыть адрес из консоли.
// Движку нужны Chrome и npm-зависимости проекта. Монтажу нужны Python, numpy, imageio-ffmpeg.
import { createServer } from 'vite'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

const base='output/trailer'
mkdirSync(base,{recursive:true})
const port=5187, fps=30, bytes=960*540*4, id=randomUUID()
const ff=execFileSync('python',['-c','import imageio_ffmpeg as ff;print(ff.get_ffmpeg_exe())'],{encoding:'utf8'}).trim()
const origin='http://127.0.0.1:'+port
const app=await createServer({
  cacheDir:base+'/vite',
  server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:{ignored:['**/output/**','**/release/**','**/.audio-work/**']},allowedHosts:['127.0.0.1']},
  plugins:[{name:'trailer',configureServer(server){
    let encoder, next=0
    server.middlewares.use(async(req,res,pass)=>{
      if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(403);return res.end()}
      if(req.url==='/promo'){
        res.setHeader('content-type','text/html;charset=utf-8')
        return res.end('<!doctype html><html lang="ru"><head><base href="/"><title>Ночной квартал</title></head><body style="background:#050515"><div id="game" hidden></div><canvas id="hud" hidden width="960" height="540"></canvas><canvas id="movie" width="960" height="540"></canvas><script>window.promo="/'+id+'/";window.hasSplash='+['splash.png','logo.svg'].every(f=>existsSync('public/city/'+f))+'</script><script type="module" src="/tools/trailer-scene.js"></script></body></html>')
      }
      if(!req.url.startsWith('/'+id+'/'))return pass()
      if(req.method!=='POST'||req.headers.origin!==origin){res.writeHead(403);return res.end()}
      try{
        const route=req.url.split('/')[2],chunks=[]
        if(Number(req.headers['content-length']??Infinity)>bytes*4)throw Error('Размер пакета')
        for await(const part of req)chunks.push(part)
        const data=Buffer.concat(chunks)
        if(route==='open'){
          if(encoder)throw Error('Запись уже идёт')
          next=0
          encoder=spawn(ff,['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','960x540','-r',String(fps),'-i','pipe:0',
            '-vf','scale=iw*2:ih*2:flags=neighbor:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
            '-c:v','libx264','-preset','veryfast','-threads','5','-crf','16','-movflags','+faststart',base+'/game.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
          encoder.on('close',code=>{console.log('Видео',code,next);encoder=null})
        }else if(route==='close'){
          const {total,sounds}=JSON.parse(data)
          if(total!==next||!Array.isArray(sounds))throw Error('Не хватает кадров')
          encoder.stdin.end()
          if((await once(encoder,'close'))[0]!==0)throw Error('Кодировщик')
          writeFileSync(base+'/sound.json',data)
          execFileSync('python',['tools/trailer-mix.py'],{stdio:'inherit'})
        }else if(route==='stop'){
          encoder?.kill()
        }else if(route==='proof'){
          writeFileSync(base+'/proof.jpg',data)
        }else if(Number(route)===next&&data.length&&data.length%bytes===0){
          if(!encoder.stdin.write(data))await once(encoder.stdin,'drain')
          next+=data.length/bytes
          if(next%200===0)console.log(next)
        }else throw Error('Неверная последовательность')
        res.end('OK')
      }catch(e){console.error(e);res.writeHead(500);res.end(String(e))}
    })
  }}]
})
await app.listen()
console.log(origin+'/promo')
