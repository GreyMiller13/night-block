import './style.css'
import Phaser from 'phaser'
import { Combat } from './combat'
import { Practice } from './practice'
import { Controller } from './controls'
import { Sound } from './sound'
import { Hud } from './hud'
import { Actors,actorsReady,loadActors } from './actors'
import { createCity,preloadCity,cityKeys } from './city'
import { Menu,type Options,type Screen } from './menu'
import { heroes,type Fighter,type Match,type Hero,type Difficulty } from './types'
import { campaign } from './campaign'
import { isBoss } from './moves'

const defaults:Options={hero:'mark',partner:'kira',friendly:false,arcade:false,muted:false,difficulty:'normal'}
type PlayerSave=Pick<Fighter,'score'|'stars'|'hp'|'energy'|'lives'|'weapon'|'weaponKind'>
type Progress={routeVersion?:3; hero:Hero; partner?:Hero; level:number; stage:number; elapsed:number; team:PlayerSave[]; difficulty?:Difficulty; practice?:boolean}
function read<T>(key:string,initial:T):T{
  try{return JSON.parse(localStorage.getItem('quarter-v2-'+key)??'null')??initial}catch{return initial}
}
function save(key:string,value:unknown){
  try{localStorage.setItem('quarter-v2-'+key,JSON.stringify(value))}catch{ /* Без доступа к хранилищу прогресс живёт до закрытия страницы. */ }
}

function loadProgress():Progress|null{
  const p=read<Progress|null>('save',null)
  if(!p||!Number.isInteger(p.level)||!campaign[p.level]||!Number.isInteger(p.stage)||p.stage<0)return null
  // Две новые улицы вставлены между прежними тремя контрольными точками.
  const stage=p.routeVersion===3?p.stage:p.stage*2
  return campaign[p.level].places[stage]?{...p,stage,routeVersion:3 as const}:null
}

class Street extends Phaser.Scene {
  private screen:Screen='title'
  private playingBeforeHelp=false
  private model?:Match
  private emphasisUntil=0
  private inSpecial=false
  private clockMs=0
  private elapsed=0
  private lag=0
  private opts={...defaults,...read<Options>('settings',defaults)}
  private checkpoint=loadProgress()
  private runCheckpoint?:Progress
  private unlocked=read('unlocked',0 as number)
  private records=read('records',{story:0,arcade:0})
  private controller!:Controller
  private menu!:Menu
  private actors!:Actors
  private hud!:Hud
  private city!:ReturnType<typeof createCity>
  private soundFx=new Sound()
  private fightStarted=0
  private primary?:number
  private selected:Hero='mark'
  private second=false
  private duo=false
  private route=false
  private level=0
  private carrying?:Progress
  private bossMusic=false

  create(){
    this.city=createCity(this)
    this.actors=new Actors(this)
    this.hud=new Hud(this)
    this.menu=new Menu((action,pad)=>this.action(action,pad))
    this.controller=new Controller()
    this.controller.onMenu=(code,pad)=>this.key(code,pad)
    this.controller.onDisconnect=()=>this.action('pause')
    const blur=()=>{
      if(this.screen==='playing')this.action('pause')
      this.soundFx.setMuted(true)
    }
    const focus=()=>this.soundFx.setMuted(this.opts.muted)
    window.addEventListener('blur',blur)
    window.addEventListener('focus',focus)
    document.addEventListener('visibilitychange',()=>document.hidden?blur():focus())
    this.soundFx.setMuted(this.opts.muted)
    this.title(true)
    // Пока игрок выбирает героя, Phaser загружает спрайты и первый район.
    this.load.on('progress',(p:number)=>{
      if(this.screen==='loading'){
        const meter=document.querySelector('progress')
        if(meter)meter.value=p
      }
    })
    preloadCity(this)
    loadActors(this,this.menu.portraits)
    this.load.start()
  }

  private title(intro=false){
    this.level=this.elapsed=0
    this.hud.clear()
    this.duo=this.second=this.route=this.playingBeforeHelp=false
    this.carrying=undefined
    this.runCheckpoint=undefined
    this.controller.assign()
    this.primary=undefined
    this.soundFx.setStage(0,false)
    this.model=undefined
    this.emphasisUntil=0
    this.change(intro?'splash':'title')
  }
  private change(mode:Screen,keep=false){
    this.screen=mode
    if(!keep)this.lag=0
    this.controller.playing=mode==='playing'
    if(!keep)this.controller.clear()
    const backdrop=!this.model||mode==='loading'||mode==='error'||mode==='finale'
    document.getElementById('game')!.hidden=backdrop
    const hide=backdrop||mode==='brief'
    this.actors.show(!hide)
    document.getElementById('hud')!.hidden=hide
    const resume=mode==='lost'?this.runCheckpoint:this.checkpoint
    this.menu.draw(mode,{...this.opts,arcade:this.arcade},{
      points:this.points(),stage:this.model?.stage??0,level:this.level,time:this.elapsed,
      canResume:!!resume,savedLevel:resume?.level??0,replay:this.route,
      introHero:this.selected,selectingSecond:this.second,coop:this.duo,
      practice:this.model instanceof Practice?this.model:undefined,
      inGame:this.playingBeforeHelp,unlocked:this.unlocked,best:this.records[this.arcade?'arcade':'story']
    },keep)
  }

  private get arcade(){return this.opts.arcade&&!this.route}
  private players(){return this.model?.fighters.filter(a=>a.player)??[]}
  private points(){return this.players().reduce((n,a)=>n+a.score,0)}
  private progress(next=false):Progress{
    const players=this.players()
    return {routeVersion:3,level:this.level+(next?1:0),stage:next?0:this.model!.stage,elapsed:this.elapsed,difficulty:this.opts.difficulty,
      hero:players[0].kind as Hero,partner:players[1]?.kind as Hero|undefined,
      team:players.map(({hp,maxHp,lives,score,stars,weapon,weaponKind,energy})=>({
        hp:next?maxHp:hp,lives:next?Math.min(lives+1,3):lives,score,stars,
        weapon:next?0:weapon,weaponKind,energy:next?100:energy
      }))}
  }
  private remember(p:Progress){
    if(this.arcade)return
    // У повтора своя временная точка. Сюжетный слот остаётся доступен из главного меню.
    this.runCheckpoint=p
    if(this.route)return
    this.checkpoint=p
    save('save',p)
  }
  private begin(p:Progress){
    if(p.difficulty)this.opts.difficulty=p.difficulty
    this.level=p.level
    this.carrying=p
    if(p.level===campaign.length-1)this.menu.prepareEnding()
    this.duo=!!p.partner
    this.second=false
    this.selected=p.hero
    const loaded=()=>actorsReady(this)&&cityKeys(p.level).every(k=>this.textures.exists(k))
    const ready=()=>{
      if(!loaded())return this.change('error')
      this.elapsed=p.elapsed
      this.model=p.practice?new Practice(p.hero):new Combat(p.hero,this.duo,this.opts.friendly,p.stage,p.level,p.partner,this.opts.difficulty,true)
      for(const a of this.players()){
        const stats=p.team[a.player-1]
        if(!stats)continue
        Object.assign(a,stats)
        // В сюжетном режиме на контрольной точке игроки возвращаются в бой вместе.
        if(!a.lives||!a.hp){a.lives=Math.max(a.lives,1);a.hp=a.maxHp}
      }
      this.hud.clear()
      this.emphasisUntil=0
      this.inSpecial=false
      this.bossMusic=false
      this.soundFx.setStage(p.level,false)
      this.city.update(p.stage,this.clockMs,0,p.level)
      // Оставляем стартовый экран и текущий квартал, освобождая память видеокарты.
      for(let l=1;l<campaign.length;l++)if(l!==p.level){
        for(const k of cityKeys(l))if(this.textures.exists(k))this.textures.remove(k)
      }
      if(!this.arcade&&p.stage===0)this.change('brief')
      else this.fight()
    }
    if(loaded())return ready()
    this.change('loading')
    const busy=this.load.isLoading()
    if(!busy)loadActors(this,this.menu.portraits)
    if(!busy||p.level!==0)preloadCity(this,p.level)
    this.load.once('complete',ready)
    if(!busy)this.load.start()
  }
  private fight(){
    this.fightStarted=this.clockMs
    if(this.model&&!this.model.practice)this.hud.announce(campaign[this.level].places[this.model.stage].toUpperCase(),this.clockMs)
    this.soundFx.play('start')
    this.change('playing')
    if(document.hidden)this.change('paused')
  }
  private fresh(){
    this.runCheckpoint=undefined
    this.begin({hero:this.selected,partner:this.duo?this.opts.partner:undefined,
      level:this.arcade?0:this.level,stage:0,elapsed:0,team:[]})
  }

  private key(code:string,pad?:number){
    if(this.screen==='loading')return
    if(code==='KeyF')return this.action('full')
    if(code==='KeyM')return this.action('audio')
    if(this.screen==='splash'){
      if(code==='Digit1'||code==='Digit2')return this.action(code==='Digit1'?'solo':'coop')
      if(['Enter','Space','NumpadEnter','Escape','KeyJ','KeyK'].includes(code))this.action('start')
      return
    }
    if(code==='KeyH'||code==='F1'){
      if(this.screen==='help'||this.screen==='moves')this.action('close')
      else if(['playing','title','paused'].includes(this.screen))this.action('help')
      return
    }
    if(this.screen==='playing'){
      if(code==='Escape'||code==='KeyP')this.action('pause')
      if(this.model instanceof Practice){
        if(['Digit1','Digit2','Digit3','Digit4','KeyQ','KeyE','NextHero','KeyR'].includes(code))this.action('try-'+code)
        return
      }
      if(code==='Digit2'||code==='NumpadEnter'||code==='Join')this.action('join',pad)
      return
    }
    if(code==='Escape') {
      if(this.screen==='moves')this.action('help')
      else if(this.screen==='help')this.action('close')
      else if(this.screen==='paused')this.action('resume')
      else if(this.screen==='select')this.action('return')
      else if(this.screen==='title')this.change('splash')
      else this.action('title')
      return
    }
    if(this.screen==='title'){
      if(code==='KeyT')return this.action('train',pad)
      if(code==='Digit1')return this.action('solo')
      if(code==='Digit2')return this.action('coop')
    }
    if(this.screen==='select'&&/^Digit[1-4]$/.test(code)){
      return this.action('pick-'+heroes[Number(code.slice(-1))-1],pad)
    }
    this.menu.key(code,pad)
  }
  private action(action:string,pad?:number){
    const o=this.opts
    if(action==='full'){
      if(document.fullscreenElement)void document.exitFullscreen()
      else void document.documentElement.requestFullscreen().catch(()=>{})
      return
    }
    if(action==='pause'&&this.screen!=='playing')return
    if(action!=='pause')this.soundFx.start()
    this.soundFx.play('menu')
    if(action==='start')return this.change('title')
    if(action==='train'){
      this.controller.assign(pad)
      return this.begin({hero:o.hero,level:4,stage:4,elapsed:0,team:[],practice:true})
    }
    if(action.startsWith('try-')&&this.model instanceof Practice){
      this.model=this.model.setup(action.slice(4))
      this.hud.clear()
      return this.change('playing')
    }
    if(action==='solo'||action==='coop'){
      this.primary=pad
      this.duo=action==='coop'
      this.route=this.second=false
      this.level=0
      return this.change('select')
    }
    if(action==='route'||action==='duo'){
      this.route=true
      if(action==='duo')this.duo=!this.duo
      return this.change('route',action==='duo')
    }
    if(action.startsWith('route-')){
      this.level=Number(action.slice(6))
      this.primary=pad
      return this.change('select')
    }
    if(action==='return'){
      if(this.second){this.second=false;return this.change('select')}
      if(this.route)return this.change('route')
      return this.title()
    }
    if(action.startsWith('pick-')){
      const hero=action.slice(5) as Hero
      if(this.second){
        if(hero===this.selected)return
        o.partner=hero
      }else{
        this.primary=pad??this.primary
        this.selected=o.hero=hero
        if(o.partner===hero)o.partner=heroes[heroes.indexOf(hero)^1]
        if(this.duo){this.second=true;return this.change('select')}
      }
      save('settings',o)
      // Привязываем устройства один раз на всю игру, включая переходы и перезапуски.
      this.controller.assign(this.primary)
      if(this.duo)this.controller.bindSecond(pad)
      return this.fresh()
    }
    if(action==='fight')return this.fight()
    if(action==='next'||action==='reload')return this.begin(this.carrying!)
    if(action==='retry'){
      const partner=this.players()[1]?.kind as Hero|undefined
      if(partner)o.partner=partner
      return this.fresh()
    }
    if(action==='continue'){
      if(this.screen==='title'){
        this.controller.assign(pad)
        this.runCheckpoint=this.checkpoint??undefined
      }
      if(this.runCheckpoint)return this.begin(this.runCheckpoint)
      return
    }
    if(action==='title')return this.title()
    if(action==='pause')return this.change('paused')
    if(action==='resume')return this.change('playing')
    if(action==='join'){
      if(this.duo)return
      this.duo=true
      this.model?.join(o.partner===this.selected?undefined:o.partner)
      this.controller.bindSecond(pad)
      this.hud.announce('2P В ИГРЕ',this.clockMs,820)
      return
    }
    if(action==='moves')return this.change('moves')
    if(action==='help'){
      if(this.screen!=='moves')this.playingBeforeHelp=this.screen!=='title'
      return this.change('help')
    }
    if(action==='close')return this.change(this.playingBeforeHelp?'paused':'title')
    if(action==='audio'){
      o.muted=!o.muted
      this.soundFx.setMuted(o.muted)
    }
    if(action==='friendly'){
      o.friendly=!o.friendly
      if(this.model)this.model.friendlyFire=o.friendly
    }
    if(action==='difficulty'){
      o.difficulty=o.difficulty==='normal'?'hard':o.difficulty==='hard'?'easy':'normal'
    }
    if(action==='mode'){
      o.arcade=!o.arcade
      if(o.arcade)this.level=0
    }
    save('settings',o)
    this.change(this.screen,true)
  }

  private finish(){
    const key=this.arcade?'arcade':'story'
    this.records[key]=Math.max(this.records[key],this.points())
    save('records',this.records)
    this.soundFx.setStage(this.level,false)
    if(this.model?.status==='lost')return this.change('lost')
    this.unlocked=Math.max(this.unlocked,Math.min(this.level+1,campaign.length-1))
    save('unlocked',this.unlocked)
    if(this.level===campaign.length-1){
      if(!this.arcade&&!this.route){
        this.checkpoint=null
        save('save',null)
      }
      this.soundFx.setStage(this.level,false,true)
      return this.change('finale')
    }
    this.carrying=this.progress(true)
    this.remember(this.carrying)
    this.change('won')
  }

  update(_time:number,delta:number){
    this.controller.poll(this.duo,!!this.model?.practice)
    const m=this.model
    const step=1/60
    const ms=Math.min(delta,100)
    this.clockMs+=ms
    if(!m||this.screen==='loading'||this.screen==='error'||this.screen==='finale')return
    this.city.update(m.stage,this.clockMs,m.cameraX,m.level)
    if(this.screen==='brief')return
    if(this.screen==='playing'&&this.clockMs-this.fightStarted>=180){
      // Замедление показа сохраняет фиксированный шаг и все моменты контакта.
      const speed=m instanceof Practice && m.previewing ? .5 : this.clockMs<this.emphasisUntil ? .38 : 1
      this.lag+=ms*speed/1000
      while(this.lag>=step){
        this.elapsed+=step
        this.lag-=step
        const stage=m.stage
        const approaching=m.status==='approach'
        m.step(step,this.controller.read())
        if(approaching&&m.status==='fight'){
          this.hud.announce('ЗАСАДА',this.clockMs,860)
          this.soundFx.play('start')
        }
        const special=m.fighters.some(a=>a.player?a.pose==='special':a.finisher&&a.pose!=='windup')
        if(special&&!this.inSpecial)this.emphasisUntil=this.clockMs+150
        this.inSpecial=special
        if(stage!==m.stage){
          this.remember(this.progress())
          this.hud.change(this.clockMs)
          this.hud.announce(campaign[m.level].places[m.stage].toUpperCase(),this.clockMs,1450)
        }
        if(!this.bossMusic&&m.fighters.some(f=>isBoss(f.kind))){
          this.bossMusic=true
          if(m.level===campaign.length-1)this.menu.prepareEnding()
          this.soundFx.setStage(m.level,true)
        }
        for(const e of m.effects){
          this.soundFx.play(e.kind)
          this.hud.effect(e,this.clockMs)
        }
        if(m.status==='won'||m.status==='lost'){
          this.finish()
          break
        }
      }
    }
    this.actors.draw(m,this.clockMs)
    this.hud.draw(m,this.clockMs,this.elapsed)
  }
}

async function start(){
  await Promise.all([document.fonts.load('16px "Press Start 2P"','МАРК 1P'),document.fonts.load('16px "Russo One"','Игра')])
  new Phaser.Game({
    type:Phaser.AUTO,parent:'game',width:960,height:540,
    backgroundColor:'#0b0d1b',pixelArt:true,roundPixels:true,banner:false,
    input:{keyboard:false,mouse:false,touch:false},
    audio:{noAudio:true},scene:Street,
    scale:{mode:Phaser.Scale.NONE,width:960,height:540,autoRound:true}
  })
}
void start()
