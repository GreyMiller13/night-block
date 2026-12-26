import type { Effect, Fighter, Hero, Match } from './types'
import { isBoss } from './moves'
import { names,weapons,campaign,colors,duration } from './campaign'
import { heights } from './actors'
import { drawSuper,superName } from './supers'
import { containers,meals } from './loot'
import { rushColors,rushTitles } from './choreography'
import type Phaser from 'phaser'

const ink='#070815', white='#fffbea', gold='#ffda05', blue='#28f4ff'
const c=document.querySelector<HTMLCanvasElement>('#hud')!.getContext('2d')!
function box(x:number,y:number,w:number,h:number,color:string){
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
function label(value:string,x:number,y:number,size:number,color=white,align:CanvasTextAlign='center',border=3){
  c.fillStyle=color;c.strokeStyle='#050514'
  c.lineWidth=border*2;c.lineJoin='round'
  c.textAlign=align;c.textBaseline='top'
  c.font=size+'px "Press Start 2P"'
  if(border)c.strokeText(value,Math.round(x),Math.round(y+1))
  c.fillText(value,Math.round(x),Math.round(y))
}
function meter(x:number,y:number,w:number,h:number,percent:number,tone:string,reverse=false){
  box(x-3,y-3,w+6,h+6,ink)
  box(x-1,y-1,w+2,h+2,'#ced4df')
  box(x,y,w,h,'#101d33')
  const filled=Math.round((w-4)*Math.max(0,Math.min(1,percent)))
  x+=2+(reverse?w-4-filled:0)
  box(x,y+2,filled,h-4,tone)
  box(x,y+2,filled,1,'#ffffff8a')
  box(x,y+h-4,filled,2,'#34081832')
}
function star(x:number,y:number,on:boolean){
  const grid=['0001000','0011100','1111111','0111110','0011100','0110110','0100010']
  for(let i=0;i<7;i++)for(let j=0;j<7;j++)if(grid[i][j]==='1')box(x+2*j-1,y+2*i-1,4,4,ink)
  for(let i=0;i<7;i++)for(let j=0;j<7;j++)if(grid[i][j]==='1')box(x+2*j,y+2*i,2,2,on?gold:'#6d7588')
}

function bar(a:Fighter,s:Phaser.Scene,practice=false){
  const right=a.player===2
  const x=right?883:15
  box(x-3,6,68,70,ink);box(x-1,8,64,65,'#efeffc');box(x+1,10,60,61,ink)
  c.drawImage(s.textures.get('face-'+a.kind).getSourceImage() as HTMLImageElement,x+3,12,56,57)
  const name=names[a.kind as Hero]
  label(right?name+' 2P':'1P '+name,right?855:105,11,16,white,right?'right':'left')
  label(practice?'УРОН '+Math.floor(a.score/5):String(a.score).padStart(6,'0'),right?565:395,11,practice?13:16,white,right?'left':'right')
  label('×'+a.lives,right?837:82,37,15,white,'left')
  meter(right?564:128,32,268,18,a.hp/a.maxHp,a.hp/a.maxHp>.25?gold:'#ff5038',right)
  meter(right?598:162,55,200,11,a.energy/100,a.energy>=100?blue:'#27abd8',right)
  for(let i=0;i<3;i++)star((right?818:85)+i*18,56,a.stars>i)
  const sx=right?817:84
  box(sx,73,52,4,ink)
  if(!practice)box(sx+1,74,a.stars===3?50:50*(a.score%2000)/2000,2,rushColors[Math.max(1,a.stars)])
}

function spark(x:number,y:number,t:number,size:number,base:string){
  c.save();c.translate(Math.round(x),Math.round(y));c.globalAlpha=Math.min(1,(1-t)*2)
  for(let n=0;n<11;n++){
    const r=n*2.399
    const radius=size*(n%3===0?1:.6)*(.58+t)
    const inner=t*radius
    const dx=Math.cos(r),dy=Math.sin(r)
    c.fillStyle=n%2===1?base:'#fff6b8'
    c.beginPath()
    c.moveTo(dx*inner-dy*5,dy*inner+dx*5)
    c.lineTo(dx*radius,dy*radius)
    c.lineTo(dx*inner+dy*5,dy*inner-dx*5)
    c.fill()
    box(dx*radius*1.25,dy*radius*1.25,4,4,base)
  }
  if(t<.5)box(-5,-5,10,10,white)
  c.restore()
}

function technique(a:Fighter,x:number,y:number){
  const p=a.progress,rank=a.dashTier??0
  if(!(rank||a.signature))return
  const tone=rank?rushColors[rank]:colors[a.kind as Hero]
  c.save()
  c.translate(x,y)
  c.scale(a.dir,1)
  if(rank){
    const power=Math.min(1,p*8,(1-p)*6)
    for(let i=0;i<rank*4+3;i++){
      const step=(p*2.7+i*.37)%1
      const dx=-31-step*(112+rank*34),dy=-37-((i*37)%140)
      c.globalAlpha=power*(1-step)
      box(dx,dy,27+rank*17,2+i%4,tone)
      box(dx+28,dy,11,2,white)
    }
    const hits=rank===3?[.16,.43,.72]:rank===2?[.22,.6]:[.35]
    for(const beat of hits){
      const s=(p-beat)/.21
      if(s>=0&&s<1){
        c.globalAlpha=1-s
        c.strokeStyle=tone
        c.lineWidth=7-5*s
        c.beginPath();c.ellipse(82+s*36,-125,22+s*37,35+s*67,-.23,0,Math.PI*2);c.stroke()
        if(rank===3&&beat>.7){
          const [sx,sy]=a.kind==='boris'?[27,-14]:a.kind==='mark'?[65,-230]:[134,-133]
          spark(sx,sy,s,59,tone)
        }
      }
    }
  }else{
    const arc=(cx:number,cy:number,rx:number,ry:number,start:number,len:number,alpha:number)=>{
      for(let j=0;j<2;j++){
        c.globalAlpha=alpha
        c.lineWidth=j?3:10
        c.strokeStyle=j?white:tone
        c.beginPath();c.ellipse(cx,cy,rx-j*6,ry-j*5,0,start,start+len);c.stroke()
      }
    }
    if(a.kind==='mark'){
      const k=Math.max(0,Math.min(1,(p-.14)*1.58))
      arc(15,-150,114,135,2.38-k*4.85,1.52,Math.sin(k*Math.PI))
    }else if(a.kind==='boris'){
      const beat=.38
      const k=Math.max(0,(p-beat)/(1-beat))
      if(k>0){
        const w=151
        arc(56,-9,39+w*k,13+33*k,0,Math.PI*2,1-k)
        c.globalAlpha=1-k
        for(let i=0;i<22;i++){
          const dx=Math.cos(i*13.8)
          const y=Math.sin(k*Math.PI)*(44+i%6*15)
          box(dx*(42+k*w),-8-y,4+i%6,7+i%9,i%3?tone:white)
        }
      }
    }else if(a.kind==='kira'){
      const turn=p*8
      for(let i=0;i<2;i++)arc(0,-95+26*Math.cos(turn),181,47,turn+i*Math.PI,1.98,Math.sin(p*Math.PI))
    }else{
      const k=Math.min(1,p*1.52)
      arc(10,-84,133,106,k*9.5-2.6,2.48,Math.sin(k*Math.PI))
    }
  }
  c.restore()
}

function fragments(f:Effect,x:number,y:number,k:number){
  const [dark,light]=containers[f.container!]
  const wood=f.container==='crate'
  c.save()
  c.globalAlpha=Math.min(1,(1-k)*4)
  for(let i=0;i<15;i++){
    const dx=Math.cos(i*19.7)*(16+k*(84+i%6*15))
    const dy=k*54-4*k*(1-k)*(23+i*43%98)
    c.save()
    c.translate(Math.round(x+dx),Math.round(y+dy))
    c.rotate(i*9+k*(i%2?7:-9))
    const w=wood?12+i%5:6+i%6,h=wood?3:4+i%4
    box(-w,-h,w*2,h*2,ink)
    box(-w+1,-h+1,w*2-2,h*2-2,dark)
    box(-w+1,-h+1,w+2,2,light)
    c.restore()
  }
  c.restore()
}
function ribbon(a:Fighter){
  const title=superName(a)
  if(!title)return
  const boss=!a.player, right=a.player===2
  const color=boss?'#ff525a':colors[a.kind as Hero]
  const x=boss?480:right?816:144, y=boss?136:96
  // Имя приёма остаётся на экране при переходе от замаха к атаке.
  const start=!boss||a.pose==='windup'?Math.min(1,a.progress*7):1
  const end=a.pose==='windup'?1:Math.min(1,(1-a.progress)*9)
  c.save()
  c.globalAlpha=end
  c.translate(x+(right?1:-1)*56*(1-start),y)
  c.save();c.transform(1,0,-.44,1,0,0)
  box(-126,-14,252,28,'#060719ef')
  box(-126,-14,5,28,color);box(121,-14,5,28,color)
  box(-130,12,249,2,color)
  box(-135,-14,5,27,color);box(130,-14,5,27,color)
  c.restore()
  label(title,0,-6,13,color,'center',0)
  c.restore()
}
type Fx=Effect & {time:number;life:number}
export class Hud {
  private bursts:Fx[]=[]
  private chains=[{n:0,at:0},{n:0,at:0}]
  private ranks=[{value:-1,until:0},{value:-1,until:0}]
  private notice=''
  private expiry=0
  private cue=0
  constructor(private s:Phaser.Scene){c.imageSmoothingEnabled=false}
  announce(txt:string,t:number,ms=1200){
    this.notice=txt;this.expiry=t+ms
  }
  change(t:number){
    this.cue=t+400;this.bursts=[]
    for(const chain of this.chains)chain.n=0
  }
  clear(){
    this.cue=0;this.notice='';this.bursts=[]
    for(const chain of this.chains)chain.n=0
    for(const r of this.ranks){r.value=-1;r.until=0}
  }
  effect(e:Effect,t:number){
    if(e.player){
      const chain=this.chains[e.player-1]
      chain.n=t-chain.at>1150?1:chain.n+1
      chain.at=t
    }
    if(['hit','heavy','break','heal','special','parry','jump'].includes(e.kind))
      this.bursts.push({...e,time:t,life:e.heal?1080:e.container?520:360})
    if(e.kind==='heavy')this.s.cameras.main.shake(82,.004)
    if(e.kind==='parry')this.s.cameras.main.shake(50,.0025)
  }
  draw(m:Match,t:number,seconds:number){
    c.clearRect(0,0,960,540)
    this.bursts=this.bursts.filter(f=>t-f.time<f.life)
    for(const f of this.bursts){
      const x=f.x-m.cameraX,y=f.y,k=(t-f.time)/f.life
      if(f.kind==='heal'){
        c.globalAlpha=Math.min(1,4*(1-k))
        for(let i=0;i<4;i++){
          const px=x+(i%2?1:-1)*(38+12*Math.sin(k*6+i)),py=y-k*72+(i>>1)*27
          box(px-5,py-1,12,4,'#179673');box(px-1,py-5,4,12,'#179673')
          box(px-4,py-1,10,2,'#9bff99');box(px,py-5,2,10,'#9bff99')
        }
        if(f.food)label(meals[f.food].name.toUpperCase(),Math.max(58,Math.min(902,x)),y-24-k*52,11,'#b3ffb0')
        c.globalAlpha=1
      }else if(f.kind==='break'&&f.container){
        fragments(f,x,y,k)
        if(k<.34)spark(x,y,k/.34,42,gold)
      }else if(f.kind==='jump'){
        c.globalAlpha=1-k
        for(let i=0;i<12;i++){
          const dx=Math.sin(9*i)
          box(x+dx*(26+k*63),y-82*k*(1-k)*(1+Math.cos(i)),3,3,'#c7e9fc')
        }
        c.globalAlpha=1
      }else if(k<.63){
        const source=f.player&&m.fighters.find(a=>a.player===f.player)
        const stars=source?source.stars:0
        spark(x,y,k/.63,(f.kind==='heavy'?56:36)+stars*5,f.kind==='parry'?blue:rushColors[stars||1])
        for(let j=0;j<stars;j++){
          const r=(j-1)*1.15 - .39
          const dist=36+k*100
          star(x-7+Math.sin(r)*dist,y-7-Math.cos(r)*dist,true)
        }
      }
    }
    const fighters=m.fighters
    const bosses=fighters.filter(a=>isBoss(a.kind))
    const team=fighters.filter(a=>a.player&&a.hp>0)
    const tight=team.length===2&&Math.abs(team[0].x-team[1].x)<44
    for(const a of fighters){
      const x=a.x-m.cameraX
      const y=a.y-a.z
      if(a.player&&a.pose!=='special')technique(a,x,y)
      drawSuper(c,a,x,y,t)
      if(a.kind==='brute'&&a.pose==='special'){
        const p=Math.max(0,(a.progress-.15)/.85)
        if(p>0){
          c.save()
          c.globalAlpha=1-p
          for(let i=0;i<3;i++){
            const start=p*8+i*2.08
            c.beginPath()
            c.ellipse(x,y-8,90+107*p,20+23*p,0,start,start+1.6)
            c.lineWidth=11-7*p;c.strokeStyle=i===1?white:'#ff5362';c.stroke()
          }
          c.restore()
        }
      }
      if(a.charging){
        const n=a.charging
        const tone=n===1?white:gold
        for(let i=0;i<10;i++){
          const angle=t*.007+i*.63
          const r=62-n*28+Math.sin(angle*3)*11
          box(x-58*a.dir+Math.sin(angle)*r,y-172+Math.cos(angle)*r,5,5,tone)
        }
        if(n===1)spark(x-58*a.dir,y-172,.1,27,gold)
      }
      if(a.pose==='windup'){
        label('!',x,Math.max(a.finisher?162:121,y-heights[a.kind]-29),22,'#ff5538')
      }
      if(a.player && a.hp>0){
        const overBoss=bosses.length&&x>290&&x<670
        const lift=a.pose==='swing'&&a.attackWeapon!=='knife'||a.signature||a.dashTier?54:0
        const top=Math.max(overBoss?188:a.pose==='special'?154:120,y-heights[a.kind]-(a.pose==='roll'?-70:lift))
        const col=a.player===1?gold:blue
        const side=tight?((team[0].x<team[1].x)===(a.player===1)?-22:22):0
        const tagX=Math.max(24,Math.min(936,x+side))
        label(a.player+'P',tagX,top-37,16,col)
        for(let i=0;i<5;i++){
          const w=10-i*2
          box(tagX-w-2,top-18+i*2,w*2+4,5,ink)
          box(tagX-w,top-18+i*2,w*2,2,col)
        }
      } else if(!a.player && !isBoss(a.kind) && a.hp>0 && a.hp<a.maxHp && !m.practice){
        box(x-28,a.y+5,56,7,ink);box(x-26,a.y+7,52*a.hp/a.maxHp,3,'#ff5c55')
      }
    }
    const shade=c.createLinearGradient(0,0,0,102)
    shade.addColorStop(0,'#020416aa');shade.addColorStop(1,'#01011800')
    c.fillStyle=shade;c.fillRect(0,0,960,102)
    for(const p of fighters)if(p.player){
      bar(p,this.s,m.practice)
      const r=this.ranks[p.player-1]
      if(p.stars>r.value&&r.value>=0)r.until=t+2450
      if(p.stars<r.value)r.until=0
      r.value=p.stars
      if(p.pose==='special'){
        ribbon(p)
        continue
      }
      const rank=p.dashTier||0
      const hint=t<r.until&&!rank
      if(p.weapon>0&&!hint)label(weapons[p.weaponKind]+' ×'+p.weapon,p.player===2?935:24,85,11,white,p.player===2?'right':'left')
      if(rank||hint){
        const n=rank||p.stars,right=p.player===2
        const x=right?936:24,side=right?'right':'left'
        label(rushTitles[n],x,85,14,rushColors[n],side)
        if(hint)label('БЕЗ ОРУЖИЯ • БЕГ + УДАР',x,106,9,white,side,2)
      }
      const chain=this.chains[p.player-1]
      const age=t-chain.at
      if(chain.n>=3&&age<1100){
        c.globalAlpha=Math.min(1,(1100-age)/300)
        label('КОМБО ×'+chain.n,p.player===1?23:937,hint?125:rank||p.weapon?109:86,age<110?16:14,
          p.player===1?gold:blue,p.player===1?'left':'right')
        c.globalAlpha=1
      }
    }
    if(m.practice)return
    if(!fighters.some(a=>a.player===2)){
      label('2P   ВСТУПИТЬ',936,18,15,blue,'right')
      label('[2] ИЛИ START',936,45,11,white,'right')
    }
    label('ЭТАП '+(m.level+1)+' · '+(m.stage+1)+'/'+campaign[m.level].places.length,480,12,11)
    label(seconds>=100?duration(seconds):String(Math.floor(seconds)).padStart(2,'0'),480,32,
      seconds>=6000?19:seconds>=100?23:37,white,'center',4)
    if(bosses.length){
      label(campaign[m.level].boss.toUpperCase(),480,83,13,'#fff5df')
      bosses.forEach((boss,i)=>{
        const w=bosses.length===1?290:140
        meter(335+i*150,102,w,13,boss.hp/boss.maxHp,boss.hp>boss.maxHp*.5?'#ff7543':'#f52b47')
      })
    }
    const threat=bosses.find(a=>a.finisher)
    if(threat)ribbon(threat)
    if(m.status==='exit'||m.status==='approach'){
      label('ВПЕРЁД',867+Math.sin(t*.008)*5,162,17,gold)
      const x=867+Math.sin(t*.008)*5
      for(let i=0;i<=10;i++)box(x+18-2*i,187-i,2,i*2+1,gold)
      box(x-26,184,30,7,gold)
    }
    if(!bosses.length&&t<this.expiry&&this.notice&&!team.some(a=>a.pose==='special')){
      c.globalAlpha=Math.min(1,(this.expiry-t)/270)
      label(this.notice,480,90,14,white,'center',3)
      c.globalAlpha=1
    }
    if(t<this.cue){
      c.globalAlpha=(this.cue-t)/400
      box(0,0,960,540,ink);c.globalAlpha=1
    }
  }
}
