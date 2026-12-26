// Съёмочная площадка. Ставим бойцов на стартовые метки, затем посылаем команды
// в обычную модель игры. Удары, попадания и их эффекты исполняет сама игра.
import Phaser from 'phaser'
import '@fontsource/press-start-2p/400.css'
import '@fontsource/russo-one/400.css'
import {Combat} from '../src/combat'
import {Actors,loadActors} from '../src/actors'
import {createCity,preloadCity} from '../src/city'
import {Hud} from '../src/hud'
import {streets} from '../src/waves'
import {arms} from '../src/moves'
import {heroes} from '../src/types'
import {names,bios,colors} from '../src/campaign'

const film=document.querySelector('#movie'), ctx=film.getContext('2d',{alpha:false,willReadFrequently:true})
const hudCanvas=document.querySelector('#hud')
const paper='#fffbea', yellow='#ffdc29', cyan='#39effc', ink='#07091a'
const clamp=(v)=>Math.max(0,Math.min(1,v))
const ease=(v)=>1-(1-clamp(v))**4
const time=frame=>frame*1000/30
const b=(start,end,key)=>[start,end,key]
const dash=[b(1,4,'>'),b(6,18,'>'),b(15,18,'x'),b(40,49,'x')]
const attack=[b(0,9,'>'),b(8,68,'x')]
const jump=[b(1,10,'>'),b(4,6,'a'),b(12,40,'x'),b(41,49,'s')]
const streetTeam=[ [380,468,-1],[536,456,1],[202,464],[753,464],[65,404],[890,412] ]
const hands=[ [324,466,1],[534,462],[689,465],[853,409] ]
const rush=[ [205,467,1],[481,466],[627,468],[803,459] ]
const both=[ [374,463,-1],[544,469,1],[173,459],[783,464],[902,406],[61,416] ]
const left=[b(0,9,'<'),b(8,46,'x')]
const special=[b(0,12,'>'),b(12,14,'s'),b(32,49,'x')]
const tagTeam=[left,jump]

// Музыка босса, 144 BPM. Один такт занимает ровно 50 кадров при 30 кадрах/с.
const cuts=[
 {id:'night',level:0,stage:0},
 {id:'first',level:0,stage:0,team:['mark','kira'],marks:streetTeam,keys:[left,jump],close:true},
 {id:'four'},
 {id:'mark',n:75,level:0,stage:1,team:['mark'],marks:hands,keys:[attack],hero:true},
 {id:'kira',n:75,level:1,stage:1,team:['kira'],marks:[[640,468,-1],[419,465],[238,464],[99,405]],keys:[[b(0,9,'<'),b(8,53,'x'),b(56,58,'s')]],hero:true},
 {id:'boris',n:75,level:3,stage:0,team:['boris'],marks:[[335,458,1],[477,456],[672,459],[836,455]],keys:[[b(0,14,'>'),b(15,18,'g'),b(26,29,'>x'),b(46,58,'>'),b(56,58,'s')]],hero:true},
 {id:'lev',n:75,level:2,stage:2,team:['lev'],marks:[[691,459,-1],[438,463],[303,461],[120,409]],keys:[[b(0,9,'<'),b(3,5,'a'),b(12,14,'x'),b(20,23,'x'),b(31,35,'x'),b(45,47,'s'),b(62,73,'x')]],hero:true},
 {id:'city'},
 {id:'solo',level:4,stage:0,team:['kira'],marks:[[451,464,-1],[280,461],[617,462],[878,411]],keys:[[b(9,12,'s'),b(34,40,'<'),b(41,49,'x')]],caption:'ОДИН'},
 {id:'duo',level:6,stage:1,team:['boris','lev'],marks:both,keys:tagTeam,caption:'ИЛИ ВДВОЁМ'},
 {id:'pipe',n:37,level:2,stage:1,team:['mark'],marks:[[324,466,1],[522,462],[625,465],[806,409]],keys:[attack],weapon:'pipe'},
 {id:'knife',n:38,level:3,stage:2,team:['boris'],marks:[[581,467,-1],[413,464]],keys:[[b(4,6,'x')]],weapon:'knife',close:true,slow:true},
 {id:'sword',n:25,level:4,stage:1,team:['kira'],marks:hands,keys:[attack],weapon:'katana'},
 {id:'fuse',level:5,stage:0,team:['lev'],marks:[[269,468,1],[602,468],[718,457],[830,425]],keys:[[b(1,4,'x'),b(31,48,'>')]],weapon:'grenade'},
 {id:'star1',level:1,stage:0,team:['boris'],marks:rush,keys:[dash],stars:1},
 {id:'star2',level:6,stage:0,team:['kira'],marks:rush,keys:[dash],stars:2},
 {id:'star3',level:5,stage:1,team:['mark'],marks:rush,keys:[dash],stars:3},
 {id:'mafia',level:7,stage:2,team:['mark'],boss:true,marks:[[114,461,1],[745,466]],keys:[[]]},
 {id:'twins',level:1,stage:2,team:['mark','boris'],boss:true,marks:both,keys:[left,special]},
 {id:'lady',level:6,stage:2,team:['kira'],boss:true,marks:[[290,460,1],[631,458]],keys:[[b(19,24,'g'),b(26,42,'>'),b(39,42,'s')]]},
 {id:'steel',level:5,stage:2,team:['lev','kira'],boss:true,marks:[[351,467,-1],[561,465,1],[758,465],[132,466],[878,407]],keys:[left,special]},
 {id:'title',n:100}
]
let total=0
for(const shot of cuts){shot.n??=50;shot.first=total;total+=shot.n}
const sounds=[]
function cue(frame,event,x=480,gain=1){sounds.push([frame,event,x,gain])}

function keys(list,tick){
  const at=t=>list.filter(([a,b])=>2*a<=t&&t<2*b).map(([, ,key])=>key).join('')
  const now=at(tick),prev=at(tick-1),edge=k=>now.includes(k)&&!prev.includes(k)
  return {x:+now.includes('>')-now.includes('<'),y:+now.includes('v')-now.includes('^'),
    attack:edge('x'),jump:edge('a'),special:edge('s'),back:edge('b'),guard:edge('g'),
    attackHeld:now.includes('x'),guardHeld:now.includes('g')}
}
function setStage(shot){
  if(!shot.team)return
  const [lead,other]=shot.team
  const m=new Combat(lead,!!other,false,shot.stage*2,shot.level,other)
  if(shot.boss){
    m.fighters=m.fighters.filter(a=>a.player)
    m.wave=streets[m.level][m.stage].waves.length-1
    m.spawn(true)
  }
  m.items=[]
  m.fighters=m.fighters.slice(0,shot.marks.length)
  m.fighters.forEach((f,i)=>{
    const [x,y,dir]=shot.marks[i]
    f.x=x;f.y=y;f.dir=dir??(x<shot.marks[0][0]?1:-1)
    if(f.player){
      f.stars=shot.stars??Math.min(3,shot.level)
      f.score=f.stars*2100+(f.stars===3?Math.max(0,shot.level-3)*4050:0)+shot.stage*510+f.player*220
      if(shot.weapon){f.weapon=arms[shot.weapon].uses;f.weaponKind=shot.weapon}
    }else f.walkAfter=(shot.boss?.08:.58)+i*.09
  })
  // Отбиваем первый нож Графини. Начинаем кадр ближе к окончанию замаха.
  if(shot.id==='lady')for(let i=0;i<162;i++)m.step(1/60,[keys([],i)])
  return m
}
function shade(y0,y1,alpha){
  const g=ctx.createLinearGradient(0,y0,0,y1)
  g.addColorStop(0,'rgba(3,4,19,'+alpha+')');g.addColorStop(1,'rgba(3,4,19,0)')
  ctx.fillStyle=g;ctx.fillRect(0,0,960,540)
}
function rect(x,y,w,h,tone){
  ctx.fillStyle=tone;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
function title(str,x,y,size,color=paper,align='center',face='Russo One',line=6){
  ctx.textAlign=align;ctx.textBaseline='middle'
  ctx.font=size+'px "'+face+'"'
  ctx.lineWidth=line;ctx.lineJoin='round'
  ctx.strokeStyle=ink
  if(line)ctx.strokeText(str,Math.round(x),Math.round(y+3))
  ctx.fillStyle=color;ctx.fillText(str,Math.round(x),Math.round(y))
}
function stripes(x,y,color){
  ctx.save()
  ctx.translate(x,y);ctx.transform(1,0,-.29,1,0,0)
  for(let i=0;i<3;i++)rect(i*12,0,8,23,color)
  ctx.restore()
}
function heading(t,caption,top,accent=yellow){
  const u=ease(t/9)
  ctx.save()
  ctx.globalAlpha=u
  ctx.translate(480,top+38*(1-u))
  ctx.transform(1,0,-.14,1,0,0)
  ctx.font='68px "Russo One"'
  const w=ctx.measureText(caption).width
  rect(-w/2,-36,w+10,79,ink)
  rect(-w/2-16,-36,10,79,accent)
  rect(-w/2+15,44,w-8,4,accent)
  title(caption,5,8,68,paper,'center','Russo One',0)
  ctx.restore()
}
function splitPanels(shot,t,scene){
  const city=shot.id==='city'
  const plates=['platform','harbor','market','slots']
  rect(0,0,960,540,ink)
  for(let i=0;i<4;i++){
    const u=ease((t-i*3)/8)
    ctx.save()
    ctx.translate(240*i+(1-u)*1080,0)
    ctx.transform(1,0,-.19,1,51,0)
    ctx.beginPath();ctx.rect(i===0?-65:0,0,i===0||i===3?298:233,540);ctx.clip()
    ctx.transform(1,0,.19,1,-51,0)
    const image=scene.textures.get(city?plates[i]:'card-'+heroes[i]).getSourceImage()
    const h=(city?556:545)+t*.48,w=h*image.width/image.height
    ctx.drawImage(image,Math.round(120-w/2+(city?[72,-50,0,70][i]:[-37,-86,-67,-28][i])),Math.round(270-h/2),Math.round(w),Math.round(h))
    if(!city)rect(-70,0,380,10,colors[heroes[i]])
    ctx.restore()
  }
  shade(530,290,.77)
  heading(t-7,city?'ВОСЕМЬ ЭТАПОВ':'ЧЕТЫРЕ ГЕРОЯ',427,city?cyan:yellow)
}
function nameTag(shot,t){
  const hero=shot.team[0],color=colors[hero]
  const u=ease((t-1)/8)
  shade(0,156,.67)
  ctx.save();ctx.translate(-420*(1-u),0)
  ctx.transform(1,0,-.13,1,0,0)
  const w=hero==='boris'?277:236
  rect(0,27,w,61,ink);rect(w+6,27,9,61,color);rect(w+20,27,6,61,color)
  rect(0,88,w-26,33,color)
  title(names[hero],32,62,49,color,'left','Russo One',0)
  title(bios[hero].role.toUpperCase(),32,106,21,ink,'left','Russo One',0)
  ctx.restore()
}
const gleam=document.createElement('canvas')
gleam.width=876
gleam.height=456
function outro(t,art){
  const u=ease(t/11)
  const zoom=1.04-.04*u
  ctx.imageSmoothingEnabled=true
  if(art){
    ctx.drawImage(art[0],480*(1-zoom),270*(1-zoom),960*zoom,540*zoom)
    for(let i=0;i<76;i++){
      const y=(t*(11+i%6)+i*127)%624-42
      const x=(i*173+960-y*.31)%960
      ctx.strokeStyle=i%4?'#acb8ff32':'#e2f5ff72'
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3-i%4,y+11+(i%4)*3);ctx.stroke()
    }
    const width=438+65*(1-u),height=width*art[1].height/art[1].width
    ctx.globalAlpha=u
    ctx.drawImage(art[1],224-width/2,222-height/2,width,height)
    if(t>=25&&t<61){
      const c=gleam.getContext('2d')
      c.clearRect(0,0,876,456);c.drawImage(art[1],0,0,876,456)
      c.save()
      c.globalCompositeOperation='source-in'
      const x=(t-25)*36-160,g=c.createLinearGradient(x-128,0,x+128,80)
      g.addColorStop(0,'#ffffff00');g.addColorStop(.42,'#ffffff72');g.addColorStop(.54,'#ffffffad');g.addColorStop(1,'#ffffff00')
      c.fillStyle=g;c.fillRect(0,0,876,456);c.restore()
      ctx.drawImage(gleam,224-width/2,222-height/2,width,height)
    }
  }else{
    rect(0,0,960,540,ink);title('НОЧНОЙ КВАРТАЛ',480,250,82,yellow)
  }
  const v=ease((t-10)/11)
  ctx.globalAlpha=v
  const x=art?224:480
  rect(x-166,359+(1-v)*17,332,43,ink)
  stripes(x-150,369+(1-v)*17,cyan)
  title('1–2 ИГРОКА  /  ПК',x+18,382+(1-v)*17,26,paper,'center','Russo One',0)
  ctx.globalAlpha=1
  ctx.imageSmoothingEnabled=false
}

function composite(shot,t,scene,canvas,art,m){
  const u=t/shot.n
  const whole=shot.id==='four'||shot.id==='city'
  ctx.save()
  ctx.imageSmoothingEnabled=false
  if(whole)splitPanels(shot,t,scene)
  else if(shot.id==='title')outro(t,art)
  else if(shot.id==='night'){
    const z=1.16-u*.14
    ctx.drawImage(canvas,-220*(z-1),-70*(z-1),960*z,540*z)
    shade(512,250,.95)
    heading(t,'ОДНА НОЧЬ',379)
    title('22:10  /  КИНОТЕАТР «ОРБИТА»',480,473,15,cyan,'center','Press Start 2P',4)
  }else if(shot.id==='mafia'){
    const z=1.37+u*.3
    ctx.drawImage(canvas,718-m.fighters[1].x*z,327-334*z,960*z,540*z)
    const gradient=ctx.createLinearGradient(32,0,594,0)
    gradient.addColorStop(0,'#080616');gradient.addColorStop(.58,'#100921ef');gradient.addColorStop(1,'#08041500')
    ctx.fillStyle=gradient;ctx.fillRect(0,0,960,540)
    const move=ease(t/8)
    ctx.translate(-440*(1-move),0)
    title('ДОБЕРИСЬ',49,231,58,paper,'left')
    title('ДО ВАРГО',49,306,79,yellow,'left')
    rect(52,358,308,7,cyan);rect(369,358,12,7,cyan);rect(389,358,7,7,cyan)
  }else if(shot.hero||shot.close){
    const z=shot.slow?1.34+u*.10:shot.close?1.02+u*.035:1.04+u*.068
    const x=480*(1-z),y=375*(1-z)
    ctx.drawImage(canvas,x,y,960*z,540*z)
    ctx.drawImage(hudCanvas,0,127,960,413,x,y+127*z,960*z,413*z)
    if(shot.hero)nameTag(shot,t)
  }else{
    ctx.drawImage(canvas,0,0);ctx.drawImage(hudCanvas,0,0)
    if(shot.stars){
      ctx.save()
      ctx.translate(480,108-Math.round(13*(1-ease(t/8))))
      ctx.transform(1,0,-.15,1,0,0)
      rect(-135,-23,270,46,ink)
      title('РЫВОК',-65,2,29,paper,'center','Russo One',0)
      for(let i=0;i<3;i++){
        const grid=['0001000','0011100','1111111','0111110','0011100','0110110','0100010']
        const s=i===shot.stars-1&&t<7?5:4
        for(let a=0;a<7;a++)for(let b=0;b<7;b++)if(grid[b][a]==='1'){
          rect(25+38*i+(a-3.5)*s,(b-3.5)*s,s,s,i<shot.stars?yellow:'#444764')
        }
      }
      ctx.restore()
    }
    if(shot.caption){
      const x=480-(1-ease(t/7))*380
      const w=shot.id==='solo'?145:278
      ctx.save();ctx.translate(x,111);ctx.transform(1,0,-.17,1,0,0)
      rect(-w/2,-22,w,44,ink);rect(-w/2-12,-22,7,44,shot.id==='solo'?yellow:cyan)
      title(shot.caption,0,2,33,paper,'center','Russo One',0)
      ctx.restore()
    }
  }
  ctx.restore()
  if(shot.id==='night'&&t<8)rect(0,0,960,540,'rgba(2,2,10,'+(1-ease(t/8))+')')
  if(shot.id==='title'&&t>85)rect(0,0,960,540,'rgba(2,2,10,'+clamp((t-85)/14)+')')
  if((whole||shot.id==='mafia'||shot.id==='title'||shot.hero)&&t<7){
    ctx.save()
    ctx.translate(-80+t*193,0);ctx.transform(1,0,-.24,1,0,0)
    rect(-36,0,48,540,ink);rect(14,0,13,540,shot.hero?colors[shot.id]:cyan)
    rect(33,0,4,540,paper)
    ctx.restore()
  }
}

async function post(route,body){
  const r=await fetch(window.promo+route,{method:'POST',body})
  if(!r.ok)throw Error(await r.text())
}
const jpeg=canvas=>new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94))
const load=async path=>{
  const img=new Image()
  img.src=path;await img.decode()
  return img
}

async function run(scene,art,render,selection){
  if(render&&!art)throw Error('Для записи нужен титульный экран')
  const selected=selection?cuts.filter(s=>selection.includes(s.id)):cuts
  const count=selection?4:3,w=selection?480:320,h=w*9/16
  const sheet=document.createElement('canvas')
  sheet.width=w*count;sheet.height=h*selected.length
  const mosaic=sheet.getContext('2d')
  let pending=Promise.resolve(),bundle=[],n=0
  const info={}
  sounds.length=0
  if(render)await post('open','')
  for(const [row,shot] of selected.entries()){
    const m=setStage(shot)
    info[shot.id]={poses:new Set(),hits:[]}
    const record=info[shot.id]
    scene.hud.clear()
    scene.cameras.main.resetFX()
    if(shot.hero||['four','city','mafia'].includes(shot.id))cue(shot.first,'swing',310,.8)
    if(shot.id==='title')cue(shot.first,'ko',480,.85)
    if(shot.id==='night')cue(shot.first,'start',480,.67)
    if(['four','city'].includes(shot.id))for(let beat=0;beat<4;beat++)cue(shot.first+beat*3,'menu',beat*230+122,.64)
    const thumbs=(count===3?[.19,.46,.81]:[.1,.33,.6,.87]).map(v=>Math.round(v*shot.n))
    for(let i=0;i<shot.n;i++){
      const frame=shot.first+i,t=time(frame)+5000
      // Замедление ножевого выпада показывает все четыре кадра хвата без интерполяции.
      const ticks=shot.slow?1:2
      if(m)for(let k=0;k<ticks;k++){
        m.step(1/60,shot.keys.map(list=>keys(list,i*ticks+k)))
        for(const e of m.effects){
          scene.hud.effect(e,t)
          cue(frame+k*.5,e.kind,e.x-m.cameraX)
          if(['hit','heavy','parry','ko','special'].includes(e.kind))record.hits.push(i+':'+e.kind)
        }
        for(const f of m.fighters)if(f.player)record.poses.add(f.kind+':'+f.pose)
      }
      const col=thumbs.indexOf(i)
      if(!render&&col<0)continue
      if(shot.level!==undefined){
        scene.city.update(shot.stage*2,t,m?.cameraX??i*4,shot.level)
        scene.actors.show(!!m)
        if(m){
          scene.actors.draw(m,t)
          scene.hud.draw(m,t,shot.level*101+shot.stage*37+i/30+15)
        }
        scene.game.step(t,1000/30)
      }
      composite(shot,i,scene,scene.game.canvas,art,m)
      if(col>=0){
        mosaic.drawImage(film,col*w,row*h,w,h)
        mosaic.fillStyle=ink;mosaic.fillRect(col*w,row*h+h-19,123,19)
        mosaic.fillStyle=paper;mosaic.font='14px monospace';mosaic.fillText(shot.id+' '+i,col*w+3,row*h+h-4)
      }
      if(render){
        bundle.push(ctx.getImageData(0,0,960,540).data)
        if(bundle.length===4||frame===total-1){
          await pending
          pending=post(String(n),new Blob(bundle))
          n+=bundle.length
          bundle=[]
          window.movieState='Кадр '+n+' из '+total
        }
      }
    }
    record.poses=[...record.poses]
  }
  await pending
  if(render)await post('close',JSON.stringify({total,sounds,draft:render==='draft'}))
  await post('proof',await jpeg(sheet))
  window.info=info
  window.movieState='Готово'
  return total
}

class Shoot extends Phaser.Scene{
  preload(){
    for(let i=0;i<8;i++)preloadCity(this,i)
    loadActors(this)
    for(const k of heroes)this.load.image('card-'+k,'fighters/card-'+k+'.png')
  }
  create(){
    this.city=createCity(this)
    this.actors=new Actors(this)
    this.hud=new Hud(this)
    window.setTimeout(async()=>{
      this.game.loop.sleep()
      const art=window.hasSplash?await Promise.all(['city/splash.png','city/logo.svg'].map(load)):null
      window.movieState='Ожидание'
      window.makeMovie=(render=false,selection=null)=>{
        window.movieState='Монтаж'
        return run(this,art,render,selection).catch(async e=>{
          window.movieState=String(e.stack??e)
          if(render)await post('stop','')
          throw e
        })
      }
    },120)
  }
}
async function boot(){
  await Promise.all(['Press Start 2P','Russo One'].map(face=>document.fonts.load('36px "'+face+'"','Привет 1P')))
  new Phaser.Game({type:Phaser.CANVAS,parent:'game',width:960,height:540,
    backgroundColor:ink,pixelArt:true,roundPixels:true,banner:false,
    input:{keyboard:false,mouse:false,touch:false},audio:{noAudio:true},scene:Shoot})
}
boot()
