import Phaser from 'phaser'
import { heroes, gangs, bosses, type Fighter, type Hero, type Item, type Kind, type Match, type Pose, type Weapon } from './types'
import {asset} from './assets'
import {superFrame,superKeys} from './supers'
import {actionFrame, grip, heldAngle, swingPhase} from './choreography'

export const heights: Record<Kind,number> = {
  mark:239,kira:242,boris:255,lev:225,
  punk:230,hood:206,pipe:196,big:241,knife:217,boxer:232,biker:230,ninja:216,
  guard:236,agent:215,brute:249,kick:222,boss:261,twins:242,rider:255,
  captain:260,kungfu:236,armor:270,lady:249,king:262
}
const opponents:Kind[] = [...gangs,...bosses.slice(1,-1)]
const keys = [...Object.keys(heights),'sprint','sprint2','arms1','arms2','aerial','blades','streetarms','loot',...superKeys]
export function actorsReady(s:Phaser.Scene){
  return keys.every(k=>s.textures.exists(k))&&heroes.every(k=>s.textures.exists('face-'+k))
}
export function loadActors(s:Phaser.Scene,portraits?:ReadonlyMap<Hero,HTMLImageElement>) {
  for(const k of keys)if(!s.textures.exists(k))s.load.atlas(k,asset('fighters/'+k+'.png'),asset('fighters/'+k+'.json'))
  for(const k of heroes){
    const key='face-'+k
    if(s.textures.exists(key))continue
    const card=k==='lev'||k==='boris'
    const img=card&&portraits?.get(k)
    if(img&&img.complete&&img.naturalWidth)s.textures.addImage(key,img)
    else s.load.image(key,asset('fighters/'+(card?'card-':'face-')+k+'.png'))
  }
}

// Смена палитры одежды без тонирования кожи, обуви и контуров.
function palette(s:Phaser.Scene,key:string,variant:number){
  const base=s.textures.get(key)
  const src=base.getSourceImage() as HTMLImageElement
  const alt=s.textures.createCanvas(key+variant,src.width,src.height)!
  const ctx=alt.context
  ctx.drawImage(src,0,0)
  const pixels=ctx.getImageData(0,0,src.width,src.height), d=pixels.data
  for(let i=0;i<d.length;i+=4) {
    if(!d[i+3])continue
    const r=d[i],g=d[i+1],b=d[i+2]
    const red=r>g*1.35 && b>=g*.94 && r>50
    const purple=b>g+6 && r>g+3 && Math.max(b,r)<168
    const grey=b>=r && r>23&&r<132&&g<=b
    if(!red && !purple && !grey)continue
    const light=Math.max(r,b)
    const rgb = variant===1 ? (red?[.24,.8,1.06]:[.53,.81,1]) : (red?[1,.62,.18]:[.86,.94,.48])
    for(let n=0;n<3;n++)d[i+n]=light*rgb[n]
  }
  ctx.putImageData(pixels,0,0)
  for(const frame of base.getFrameNames()){
    const f=base.get(frame)
    alt.add(frame,0,f.cutX,f.cutY,f.cutWidth,f.cutHeight)
  }
  alt.refresh()
}

// В кадрах размечены опорная нога и кисть. Координаты нормализованы внутри
// контура спрайта. Одна таблица обслуживает все варианты одежды уличных бойцов.
type Joints = [root:number,handX:number,handY:number]
const joints:Joints[]=[
  [.50,.78,.45],[.49,.74,.40],[.48,.88,.42],[.5,.76,.39],
  [.5,.77,.24],[.49,.19,.24],[.389,.95,.23],[.45,.95,.28],
  [.4,.8,.24],[.25,.49,.22],[.36,.62,.27],[.5,.72,.05],
  [.54,.7,.41],[.5,.56,.77],[.46,.92,.35],[.45,.9,.32]
]
const gangJoints:Joints[]=[
  [.50,.88,.40],[.48,.70,.48],[.5,.85,.39],[.5,.35,.25],
  [.39,.94,.26],[.29,.49,.41],[.56,.91,.51],[.5,.52,.76]
]
const gangFrames=[0,1,2,1,0,3,4,4,2,5,5,3,6,7,1,3]
const cycles: Partial<Record<Pose,number[]>> = {
  walk:[1,2,3,2], run:[14,2,1,2], swing:[5,5,6,6,7,7,0],
  throw:[15,7,7,0],dash:[14,6,6,11,11,11,0],special:[5,6,7,9,11,11,0],
  punch:[0,5,6,6,6,6,0],cross:[5,5,7,7,7,7,0],kick:[8,8,9,9,9,8,0],
  back:[5,6,6,6,0],jump:[8],guard:[4],airkick:[10],windup:[5],grab:[15],
  held:[12],hurt:[12],down:[12,12,13,13,13,13,4],dead:[12,13,13,13,13,13,13]
}

// Для вооружённых противников оружие входит в кадр. После броска в руке его уже нет.
function enemyArt(a:Fighter) {
  const p=a.progress
  if((a.kind==='knife'||a.kind==='pipe')&&(a.attackWeapon||a.weapon)){
    const knife=a.kind==='knife',offset=knife?0:4
    if(a.pose==='idle')return offset
    if(a.pose==='windup')return offset+(p<.34?0:1)
    if(a.pose==='swing')return offset+(p<(knife?.25:.41)?1:p<(knife?.59:.63)?2:p<.88?3:0)
  }
  if(a.kind==='agent'||a.kind==='lady'){
    const offset=a.kind==='lady'?8:12
    if(a.windupShot==='knife')return offset+(p<.54?0:1)
    if(a.pose==='throw')return offset+(p<.18?0:p<.4?1:p<.74?2:3)
  }
}

type PoseFrame = {
  key:string;idx:number;root:number;hx:number;hy:number;lying:boolean
  embedded?:boolean;scaleBase?:number;lift?:number
}
export function sample(a:Fighter):PoseFrame {
  const special=superFrame(a)
  if(special)return {...special,key:special.key+(a.skin||''),hx:.7,hy:.4,lying:false,embedded:true}
  const attack=enemyArt(a)
  if(attack!==undefined){
    const idx=attack,phase=idx%4
    return {key:'streetarms'+(a.skin||''),idx,root:phase===2?.35:.5,hx:idx===6?.6:.8,hy:idx===6?.37:.3,
      lying:false,embedded:true,scaleBase:idx-phase}
  }
  const basic = opponents.includes(a.kind)
  let frames=cycles[a.pose] ?? [0]
  if(a.kind==='kira'||a.kind==='lev'){
    if(a.pose==='dash')frames=[14,9,10,10,10,9,0]
    if(a.pose==='back')frames=[8,9,9,9,0]
  }
  if(a.kind==='boris'&&a.pose==='dash')frames=[14,5,7,7,6,6,0]
  if(a.charging)frames=[5]
  if(a.pose==='roll'&&!a.player)frames=[2,14,2,0]
  const i=actionFrame(a)??frames[Math.min(frames.length-1,Math.floor(a.progress*frames.length))]
  if(i>=24){
    const blade=i>=28,idxBase=heroes.indexOf(a.kind as Hero)*4
    const phase=i%4
    return {key:blade?'blades':'aerial',idx:idxBase+phase,scaleBase:idxBase,
      root:phase===2?.37:phase===0&&!blade?.35:.48,hx:phase===2?.8:.64,hy:phase===2?.30:.4,
      lying:false,embedded:blade}
  }
  if(i>=16){
    const hero=a.kind as Hero
    const key=hero==='mark'||hero==='kira'?'arms1':'arms2'
    const idx=i-16+(hero==='kira'||hero==='lev'?8:0)
    const [root,hx,hy]=grip[hero][i-16]??(i===23?[.4,.95,.38]:[.5,.75,.4])
    return {key,idx,root,hx,hy,lying:false,scaleBase:idx<8?0:8}
  }
  const roll = a.pose==='roll'||a.vault!==undefined
  const extra = a.player && (a.pose==='run'||roll)
  const idx=extra ? (a.kind==='mark'||a.kind==='boris'?0:8)+(roll?4:0)+Math.min(3,Math.floor((a.vault??a.progress)*4)) : basic?gangFrames[i]:i
  const key=extra?(a.kind==='boris'||a.kind==='lev'?'sprint2':'sprint'):a.kind+(a.skin||'')
  const [root,hx,hy]=extra?[.5,.68,.44] : basic?gangJoints[idx]:joints[i]
  return {key,idx,root,hx,hy,lying:i===13,scaleBase:extra?(idx<8?1:9):undefined}
}

// Предметы и их блики рисуем в единой сетке пикселей с персонажами.
function props(s:Phaser.Scene){
  function tile(key:string,w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
    const t=s.textures.createCanvas('item-'+key,w,h)!
    paint(t.context)
    t.refresh()
  }
  tile('pipe',54,7,c=>{
    c.fillStyle='#100f21';c.fillRect(0,1,54,5);c.fillRect(49,0,4,7)
    for(const [i,t] of ['#bfbbd1','#696482','#423f5e'].entries()){
      c.fillStyle=t;c.fillRect(1,2+i,49,1);c.fillRect(50,i+1,2,1)
    }
    c.fillStyle='#2d2540';c.fillRect(2,2,10,3);c.fillRect(51,2,2,3)
    c.fillStyle='#777b99';for(let i=2;i<12;i+=3)c.fillRect(i,2,1,2)
  })
  for(const kind of ['bat','plank','knife','katana','grenade']){
    const width=kind==='knife'?30:kind==='katana'?68:kind==='grenade'?16:55
    tile(kind,width,16,c=>{
      const box=(x:number,y:number,w:number,h:number,tone:string)=>{
        c.fillStyle=tone;c.fillRect(x,y,w,h)
      }
      const ink='#0e0b1c'
      if(kind==='grenade'){
        box(5,0,9,7,ink);box(2,4,12,10,ink);box(4,3,8,13,ink)
        box(5,4,6,11,'#443933');box(3,6,10,6,'#333224')
        for(let i=0;i<3;i++)for(let j=0;j<3;j++)
          box(4+i*3,5+j*3,2,2,i+j<2?'#bbc138':'#7a8734')
        box(6,1,7,2,'#acb8c5');box(12,2,2,6,'#d58d45')
      }else if(kind==='plank'){
        box(0,0,width,16,ink);box(1,1,width-2,14,'#905530')
        box(1,2,width-2,2,'#e5a060');box(7,6,26,1,'#744135');box(3,12,50,2,'#572a20')
        box(47,4,3,3,ink);box(48,4,1,1,'#cad7f6')
      }else if(kind==='bat'){
        box(0,4,width-2,8,ink);box(26,2,28,12,ink);box(1,5,50,6,'#7c3821')
        box(2,5,48,3,'#ecab71');box(27,3,26,10,'#c58046');box(28,4,24,2,'#ffd9a1')
        for(let i=0;i<4;i++)box(3+i*4,5,2,6,'#301927')
      }else{
        const handle=width===30?10:17
        box(0,4,width,8,ink);box(1,6,handle,4,'#592130');box(handle-2,1,4,14,ink)
        box(handle-1,2,2,12,'#ffc450')
        for(let x=handle+2;x<width-1;x++){
          const end=Math.min(6,width-x-1)
          box(x,5,1,end,'#9babc7');box(x,5,1,1,'#efffff')
        }
      }
    })
  }
}

type Picture=Phaser.GameObjects.Image
type Trail=Phaser.GameObjects.Graphics
type Look={body:Picture,weapon:Picture,shadow:Phaser.GameObjects.Ellipse,arc?:Trail,ghosts?:Picture[]}
const metal:Record<Weapon,number>={knife:0xaecaff,pipe:0x96baff,katana:0x59fbff,bat:0xffae51,plank:0xffd070,grenade:0x79a731}

// След следует за концом лезвия или обухом, включая зеркальный разворот.
function arc(g:Trail,a:Fighter,w:Picture,kind:Weapon,angle:number){
  const d=swingPhase(a),dir=a.dir
  if(d<-.17||d>.27)return
  const alpha=Math.min(1,(d+.17)*8,(.27-d)*7)
  const cx=w.x,cy=w.y
  const radius=w.displayWidth*.82
  if(kind==='knife'){
    const tip=cx+dir*(radius+8)
    for(let i=0;i<3;i++){
      const y=cy+(i-1)*11
      g.fillStyle(i===1?0xffffff:metal[kind],.8*alpha)
        .fillTriangle(tip,y-2,tip,y+1,tip-dir*(i===1?132:80),y+(i-1)*7)
    }
    return
  }
  const sweep=kind==='katana'?2.18:kind==='bat'?1.1:1.75
  const span=sweep*Math.min(1,(d+.17)*6)
  const flat=kind==='bat'?.48:1
  // Две сужающиеся полосы и белая кромка. Не зависят от частоты вывода кадров.
  for(let i=0;i<16;i++){
    const p=i/16,q=(i+1)/16
    const u=angle-span*p,v=angle-span*q
    const x=(r:number,z:number)=>cx+dir*Math.cos(z)*r
    const y=(r:number,z:number)=>cy+Math.sin(z)*r*flat
    for(const rim of [false,true]){
      const r=radius+(rim?4:0)
      const w=rim?6:kind==='katana'?45:27
      const l=r-w*(1-p),h=r-w*(1-q)
      g.fillStyle(rim?0xfffce9:metal[kind],(rim?.96:.61)*alpha*(1-p*.9))
        .fillTriangle(x(r,u),y(r,u),x(r,v),y(r,v),x(l,u),y(l,u))
        .fillTriangle(x(r,v),y(r,v),x(h,v),y(h,v),x(l,u),y(l,u))
    }
  }
}

export class Actors {
  private sprites=new Map<number,Look>()
  private items=new Map<number,Picture>()
  private projectiles=new Map<number,Picture>()
  private shade:Phaser.GameObjects.Graphics
  private zones:Phaser.GameObjects.Graphics
  private blasts:Phaser.GameObjects.Graphics
  constructor(private scene:Phaser.Scene){
    props(scene)
    this.shade=scene.add.graphics().setDepth(-20)
    this.zones=scene.add.graphics().setDepth(-12)
    this.blasts=scene.add.graphics().setDepth(710)
  }
  private danger(m:Match,t:number){
    const g=this.zones.clear(),fx=this.blasts.clear()
    for(const z of m.hazards){
      const x=Math.round(z.x-m.cameraX),y=Math.round(z.y),r=z.radius
      const tone={steam:0xc2ecff,blast:0xffae38,shock:0x42dbff,fire:0xff4821}[z.kind]
      const k=z.progress
      if(k<.75){
        const alpha=.6+Math.sin(k*27)*.24
        g.fillStyle(0xfa371b,.15+k*.3).fillEllipse(x,y,r*2,r*.76)
        g.lineStyle(2,0xff4526,alpha).strokeEllipse(x,y,r*2,r*.76)
        g.lineStyle(3,0xffcf67,.85).strokeEllipse(x,y,k*r*2/.75,k*r*.76/.75)
        fx.fillStyle(0x1e0711,.9).fillTriangle(x,y-38,x+15,y-11,x-15,y-11)
        fx.fillStyle(0xffda23).fillTriangle(x,y-35,x+12,y-13,x-12,y-13)
        fx.fillStyle(0x160b12).fillRect(x-2,y-28,4,8).fillRect(x-2,y-18,4,3)
      }else{
        const phase=(k-.75)*4
        g.fillStyle(tone,.6).fillEllipse(x,y,r*2,r*.76)
        fx.lineStyle(4,tone,1-phase).strokeEllipse(x,y,r*(1+phase),r*.76)
        for(let i=0;i<34;i++){
          const cap=(.7+.3*Math.sin(i*3.1))*Math.sin(phase*Math.PI)
          const dx=Math.cos(i*13.9)*r*.91
          const dy=Math.sin(i*27)*r*.26
          const height=cap*(145-Math.abs(dx)*.65)
          fx.fillStyle(i%5?tone:0xfff0cc,(1-phase)*.76)
          fx.fillRect(x+dx,y+dy-height,5+i%13,height)
          fx.fillStyle(0xffffff,.82-phase*.75).fillRect(x+dx,y+dy-height-13,4,8)
        }
      }
    }
    for(const [id,p] of this.projectiles)if(!m.projectiles.some(a=>a.id===id)){
      p.destroy();this.projectiles.delete(id)
    }
    for(const shot of m.projectiles){
      const x=shot.x-m.cameraX,y=shot.y-shot.z,dir=shot.dir
      g.fillStyle(0x06091d,.7).fillEllipse(x,shot.y,48,8)
      if(shot.kind==='fire'||shot.kind==='wave'){
        const fire=shot.kind==='fire'
        for(let i=6;i>=0;i--){
          const h=(fire?23:43)-i*2
          const dx=x-dir*i*7,dy=y+Math.sin(t*.033+i)*4
          fx.fillStyle(i===0?0xffffbe:fire?0xff5420:0x36eafd,1-i*.11)
          fx.fillEllipse(dx,dy,27-i*2,h*2)
        }
      }else{
        let p=this.projectiles.get(shot.id)
        if(!p){
          p=this.scene.add.image(x,y,'item-'+shot.kind).setDepth(650).setScale(2)
          this.projectiles.set(shot.id,p)
        }
        p.setTexture('item-'+shot.kind).setPosition(x,y).setFlipX(dir<0)
          .setRotation(shot.kind==='knife'?0:dir*t*.018)
      }
    }
  }
  show(visible:boolean){
    this.shade.setVisible(visible)
    this.zones.setVisible(visible);this.blasts.setVisible(visible)
    for(const p of this.sprites.values()){
      p.body.setVisible(visible);p.shadow.setVisible(visible);p.weapon.setVisible(false)
      p.arc?.clear()
      p.ghosts?.forEach(image=>image.setVisible(false))
    }
    for(const p of [...this.items.values(),...this.projectiles.values()])p.setVisible(visible)
  }
  private drawItem(a:Item,x:number,t:number){
    const food=a.kind==='food'
    const frame=food?a.food??'burger':a.kind==='crate'?a.container??'crate':undefined
    const key=frame?'loot':'item-'+a.kind
    let item=this.items.get(a.id)
    if(!item){
      item=this.scene.add.image(0,0,key,frame).setOrigin(.5,1)
      this.items.set(a.id,item)
    }
    const cx=Math.round(a.x-x)
    if(food&&item.frame.name!==frame)item.setData('drop',t)
    const p=Math.min(1,(t-(item.getData('drop')??-1000))/340)
    const lift=food?Math.round(34*4*p*(1-p)):0
    // Пикапы и оружие используют одну сетку. Не поворачиваем спрайты еды в полёте.
    item.setTexture(key,frame).setDepth(a.y-1).setScale(2)
      .setRotation(frame||a.kind==='grenade'?0:-.09)
      .setPosition(cx,Math.round(a.y-lift))
    this.zones.fillStyle(0x040516,.68).fillEllipse(cx,a.y-2,item.displayWidth*1.08,food?7:12)
    if(food&&p===1){
      // Короткий блик помогает найти еду на пёстрой мостовой.
      const beat=(t+a.id*371)%1850
      if(beat<240){
        const r=2+2*Math.floor(3*Math.sin(beat/240*Math.PI))
        const x=cx+Math.round(item.displayWidth*.33),y=a.y-item.displayHeight+2
        this.blasts.fillStyle(0xffdf75).fillRect(x-r,y,r*2+2,2).fillRect(x,y-r,2,r*2+2)
          .fillStyle(0xfff9df).fillRect(x-1,y-1,4,4)
      }
    }
  }

  draw(m:Match,t:number){
    this.danger(m,t)
    this.shade.clear()
    // Затемняем только декорации. Зоны опасности и силуэты остаются читаемыми.
    for(const a of m.fighters){
      if(!(a.player&&a.pose==='special')&&!a.finisher)continue
      const strength=a.pose==='windup'?a.progress*.35:Math.min(1,.4+a.progress*6,(1-a.progress)*3)
      this.shade.fillStyle(a.player?0x060721:0x2b061c,.51*strength).fillRect(0,0,960,540)
    }
    for(const [id,p] of this.sprites)if(!m.fighters.some(a=>a.id===id)){
      p.body.destroy();p.weapon.destroy();p.shadow.destroy();p.arc?.destroy()
      p.ghosts?.forEach(img=>img.destroy());this.sprites.delete(id)
    }
    for(const [id,p] of this.items)if(!m.items.some(a=>a.id===id)){
      p.destroy();this.items.delete(id)
    }
    for(const i of m.items)this.drawItem(i,m.cameraX,t)
    for(const a of m.fighters){
      let art=this.sprites.get(a.id)
      if(!art){
        art={body:this.scene.add.image(0,0,a.kind,'0'),
          weapon:this.scene.add.image(0,0,'item-pipe').setScale(2).setOrigin(.18,.5),
          shadow:this.scene.add.ellipse(0,0,168,18,0x08091a,.78).setDepth(-10)}
        this.sprites.set(a.id,art)
      }
      const {body,weapon,shadow}=art
      const {idx,key,root,hx,hy,lying,embedded,scaleBase,lift=0}=sample(a)
      const dir=a.dir
      const x=Math.round(a.x-m.cameraX)
      const y=Math.round(a.y-a.z-lift)
      const alpha=a.pose==='dead'?Phaser.Math.Clamp(3.2-a.progress*3.2,0,1):1
      const atlas=a.skin?key.slice(0,-1):key
      const base=this.scene.textures.getFrame(atlas,String(scaleBase??0)).height
      const scale=heights[a.kind]/base*(key.startsWith('sprint')?.92:1)
      const layer=a.y+(a.player?.3:0)+(a.vault!==undefined||a.knee?5:0)
      if(a.skin&&!this.scene.textures.exists(key))palette(this.scene,atlas,a.skin)
      body.setTexture(key,String(idx))
      const breath=a.pose==='idle'?Math.round(Math.sin(t*.005+a.id)*1.6):0
      body.setPosition(x,y-breath).setOrigin(dir===1?root:1-root,1).setFlipX(dir<0)
        .setScale(scale).setDepth(layer).setAlpha(alpha)
      if(a.flash>.78)body.setTint(0xff7662)
      else if(a.flash>.25)body.setTint(0xffae9d)
      else if(a.pose==='windup' && a.progress>.73)body.setTint(0xffb79d)
      else body.clearTint()
      shadow.setPosition(x,a.y-3).setScale((lying?1.32:1)-a.z*.002).setAlpha(alpha*.75)
      this.afterImages(a,art,layer)
      art.arc?.clear()
      const releasing=a.pose==='throw'&&a.progress>=.4
      const armed=!!(a.attackWeapon||a.weapon)&&!lying&&!releasing&&
        !['roll','special','airkick','down','dead'].includes(a.pose)
      weapon.setVisible(armed&&!embedded)
      if(weapon.visible||embedded&&a.pose==='swing'&&idx%4===2){
        const kind=a.attackWeapon??a.weaponKind
        const angle=embedded?0:heldAngle(a,kind)
        const handle=kind==='grenade'?.5:kind==='knife'?.23:.14
        weapon.setTexture('item-'+kind).setScale(kind==='pipe'?2.7:kind==='bat'?2.55:kind==='katana'?2.35:2.2)
        // В нарисованном кадре длина клинка или трубы уже задана позой.
        // Для следа используем расстояние от кисти до края этого кадра.
        if(embedded)weapon.setScale((1-hx)*body.displayWidth/(weapon.width*.82))
        const closeGrip=a.player&&kind!=='grenade'&&(key.startsWith('arms')||a.pose==='swing')
        weapon.setDepth(layer+(closeGrip?-.04:.15)).setAlpha(alpha)
          .setPosition(x+(hx-root)*body.displayWidth*dir,y-body.displayHeight*(1-hy)-breath)
          .setRotation(dir*angle).setOrigin(dir===1?handle:1-handle,.5).setFlipX(dir<0)
        if(a.pose==='swing'){
          const streak=art.arc??=this.scene.add.graphics()
          arc(streak.setDepth(layer+.1),a,weapon,kind,angle)
        }
      }
    }
  }
  private afterImages(a:Fighter,art:Look,layer:number){
    const rank=a.dashTier??0
    if(!rank&&!art.ghosts)return
    const ghosts=art.ghosts??=Array.from({length:3},()=>this.scene.add.image(0,0,a.kind,'0'))
    ghosts.forEach((g,i)=>{
      const age=(i+1)*.067
      const p=a.progress-age
      if(i>=rank||p<0||a.progress>.95){g.setVisible(false);return}
      const {key,idx,root,scaleBase,lift=0}=sample({...a,progress:p,
        finisher:a.finisher,windupPose:a.windupPose,windupShot:a.windupShot})
      const base=this.scene.textures.getFrame(key,String(scaleBase??0))
      g.setTexture(key,String(idx)).setOrigin(a.dir===1?root:1-root,1).setFlipX(a.dir<0)
        .setScale(heights[a.kind]/base.height).setPosition(art.body.x-a.dir*(i+1)*32,a.y-a.z-lift)
        .setDepth(layer-.2-i*.1).setVisible(true).setTintFill([0,0xffcb35,0x33e8ff,0xff4b24][rank])
        .setAlpha((.38-i*.092)*Math.min(1,(.95-a.progress)*6))
    })
  }
}
