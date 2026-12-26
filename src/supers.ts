import type { Boss, Fighter, Hero } from './types'

const rising='super-rising', quake='super-quake', gang='super-gang', tower='super-tower', salvo='super-salvo'
export const superKeys:string[]=[rising,quake,gang,tower,salvo]

// Кадр задан относительно начала серии. Опорная точка привязана к тазу или
// опорной ноге, чтобы вытянутая рука не сдвигала персонажа назад.
type Key = [at:number,frame:number,root:number]
type Clip = {
  key:string; base:number; name:string; color:string; hot:string
  ready?:Key[]; strike:Key[]
}
type MoveId = Hero | Boss | 'uppercut' | 'grenade' | 'fire'
const clips:Record<MoveId,Clip>={
  mark:{key:rising,base:0,name:'СОЛНЕЧНЫЙ ВЗЛЁТ',color:'#ff7522',hot:'#ffe64b',
    strike:[[0,0,.5],[.09,1,.5],[.21,2,.48],[.31,3,.44],[.36,4,.4],[.49,5,.44],[.68,6,.45],[.83,7,.45],[.94,0,.5]]},
  kira:{key:rising,base:8,name:'БИРЮЗОВЫЙ ВИХРЬ',color:'#008efa',hot:'#53ffed',
    strike:[[0,0,.45],[.12,1,.52],[.24,2,.32],[.4,3,.48],[.56,4,.33],[.64,5,.35],[.79,6,.5],[.9,7,.49]]},
  boris:{key:quake,base:0,name:'РАЗЛОМ',color:'#526cff',hot:'#86edff',
    strike:[[0,0,.5],[.12,1,.5],[.23,2,.5],[.34,3,.5],[.46,4,.48],[.54,5,.46],[.72,6,.45],[.88,7,.48]]},
  lev:{key:quake,base:8,name:'АЛЫЙ МЕТЕОР',color:'#ef235a',hot:'#ff873d',
    strike:[[0,0,.5],[.1,1,.5],[.21,2,.35],[.37,3,.5],[.52,4,.34],[.61,5,.35],[.84,6,.45],[.94,7,.5]]},
  boss:{key:gang,base:0,name:'КОГТИ ВОЛКА',color:'#e13445',hot:'#ffb992',
    ready:[[0,0,.5],[.53,1,.5]],strike:[[0,1,.5],[.14,2,.4],[.48,3,.49],[.84,0,.5]]},
  twins:{key:gang,base:4,name:'ИМПУЛЬС',color:'#fb2393',hot:'#ffadef',
    ready:[[0,0,.5],[.56,1,.5]],strike:[[0,1,.5],[.13,2,.45],[.51,3,.46],[.85,0,.5]]},
  uppercut:{key:salvo,base:0,name:'ВТОРОЙ ТАКТ',color:'#fa2d9d',hot:'#ffe544',
    ready:[[0,0,.5],[.42,1,.5]],strike:[[0,1,.5],[.24,2,.39],[.65,3,.43],[.89,0,.5]]},
  rider:{key:gang,base:8,name:'ФОРСАЖ',color:'#ff4016',hot:'#ffca33',
    ready:[[0,0,.5],[.44,1,.47]],strike:[[0,1,.47],[.12,2,.48],[.62,3,.41],[.9,0,.5]]},
  captain:{key:gang,base:12,name:'ДЕВЯТЫЙ ВАЛ',color:'#3281ff',hot:'#56ffee',
    ready:[[0,0,.5],[.45,1,.5]],strike:[[0,1,.5],[.15,2,.41],[.59,3,.46],[.91,0,.5]]},
  kungfu:{key:tower,base:0,name:'ПОЛЁТ ДРАКОНА',color:'#ff4435',hot:'#ffdd58',
    ready:[[0,0,.5],[.69,1,.47]],strike:[[0,1,.47],[.24,2,.34],[.76,1,.47],[.88,3,.46]]},
  armor:{key:tower,base:4,name:'ТАРАН',color:'#e6491a',hot:'#ffaf23',
    ready:[[0,0,.5],[.51,1,.5]],strike:[[0,1,.5],[.12,2,.47],[.54,3,.41],[.88,0,.5]]},
  grenade:{key:salvo,base:4,name:'ПОДРЫВ',color:'#fa421e',hot:'#ffed68',
    ready:[[0,0,.5],[.74,1,.49]],strike:[[0,1,.49],[.4,2,.41],[.69,3,.48]]},
  lady:{key:tower,base:8,name:'СТАЛЬНОЙ ВЕЕР',color:'#ed1659',hot:'#ffe5f3',
    ready:[[0,0,.5],[.68,1,.5]],strike:[[0,1,.5],[.4,2,.41],[.7,3,.44]]},
  king:{key:tower,base:12,name:'ПРИГОВОР',color:'#d11a87',hot:'#ffbd2b',
    ready:[[0,0,.5],[.44,1,.5]],strike:[[0,1,.5],[.15,2,.4],[.61,3,.45],[.89,0,.5]]},
  fire:{key:salvo,base:8,name:'КАРА ВАРГО',color:'#e51b69',hot:'#ffca39',
    ready:[[0,0,.5],[.2,1,.5],[.39,2,.49],[.62,3,.5],[.82,4,.51]],
    strike:[[0,4,.51],[.23,5,.43],[.4,6,.39],[.73,7,.46]]}
}

function moveId(a:Fighter):MoveId|undefined{
  if(a.player)return a.pose==='special'?a.kind as Hero:undefined
  if(!a.finisher)return
  const pose=a.pose==='windup'?a.windupPose:a.pose
  if(a.kind==='king'&&pose==='throw')return 'fire'
  if(a.kind==='armor'&&pose==='throw')return 'grenade'
  if(a.kind==='twins'&&pose==='cross')return 'uppercut'
  return a.kind as Boss
}

export function superName(a:Fighter):string{
  const id=moveId(a)
  return id?clips[id].name:''
}

export function superFrame(a:Fighter){
  const id=moveId(a)
  if(!id)return
  const {key,base,ready,strike}=clips[id]
  const seq=a.pose==='windup'&&ready?ready:strike
  let frame=seq[0]
  for(const entry of seq){
    if(entry[0]>a.progress)break
    frame=entry
  }
  const [,local,root]=frame
  const lift=id==='mark'?markLift(a.progress):0
  return {key,idx:base+local,root,scaleBase:base,lift}
}

const tau=Math.PI*2
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const phase=(p:number,from:number,to:number)=>clamp((p-from)/(to-from))
const hop=(p:number,from:number,to:number)=>Math.sin(Math.PI*phase(p,from,to))
const markLift=(p:number)=>hop(p,.37,.83)*36
const pixel=(n:number)=>Math.round(n/3)*3
const white='#ffffeb'

export function drawSuper(c:CanvasRenderingContext2D,a:Fighter,x:number,y:number,t:number):void{
  const id=moveId(a)
  if(!id&&!(a.player&&(a.charged||a.dashTier===3)))return
  const p=a.progress,windup=a.pose==='windup'
  const clip=clips[id??(a.kind as Hero)]
  const twinBlue=a.kind==='twins'&&a.skin===1
  const color=twinBlue?'#2a8bff':clip.color,hot=twinBlue?'#78f8ff':clip.hot
  c.save()
  c.translate(Math.round(x),Math.round(y))
  c.scale(a.dir,1)

  // Следы и искры строятся на сетке в три пикселя, как контуры спрайтов.
  function block(x:number,y:number,w:number,h:number,tone:string,alpha=1){
    if(alpha<=0||w<=0||h<=0)return
    c.fillStyle=tone
    c.globalAlpha=Math.min(1,alpha)
    c.fillRect(pixel(x-w/2),pixel(y-h/2),Math.max(3,pixel(w)),Math.max(3,pixel(h)))
  }
  function glint(x:number,y:number,r:number){
    if(r<2)return
    block(x,y,r*1.6,6,color,.7)
    block(x,y,6,r*2,color,.7)
    block(x,y,r*1.25,3,hot)
    block(x,y,3,r*1.6,hot)
    block(x,y,r*.44,r*.44,white)
  }
  function arc(x:number,y:number,rx:number,ry:number,angle:number,length:number,width:number,alpha:number){
    if(alpha<.03)return
    const steps=Math.ceil(Math.abs(length)*Math.max(rx,ry)/5)
    for(let layer=0;layer<3;layer++){
      const tone=layer===0?color:layer===1?hot:white
      const scale=layer===0?1:layer===1?.59:.22
      for(let i=1;i<=steps;i++){
        const f=i/steps,u=angle-length*(1-f),k=width*scale*f
        if(k<1)continue
        const w=Math.max(k,5)
        block(x+rx*Math.cos(u),y+ry*Math.sin(u),w,w,tone,alpha*(layer===0?.55:.98)*Math.min(1,f*3))
      }
    }
  }
  function burst(x:number,y:number,k:number,r:number,count=15){
    if(k<=0||k>=1)return
    for(let i=0;i<count;i++){
      const d=i*2.4,radius=r*(.25+.75*k)*(.55+i%5*.11)
      const w=4+(1-k)*10
      block(x+Math.cos(d)*radius,y+Math.sin(d)*radius,w,w*.6,i%2?hot:white,1-k*k)
    }
    glint(x,y,r*(1-k)**3*.8)
  }
  function focus(cx:number,cy:number,k:number,power=1){
    const time=t/145
    for(let i=0;i<12;i++){
      const depth=(i*.382+time*.25)%1
      const angle=i*2.4+depth*.7,radius=power*(62*depth+10)
      const r=power*(7-4*depth)
      block(cx+Math.cos(angle)*radius,cy+Math.sin(angle)*radius,r,r,i%3?hot:white,(1-depth)*(.5+k))
    }
    const size=power*(10+k*16+Math.sin(time*2)*3)
    arc(cx,cy,size,size,time,4,9,.7)
    glint(cx,cy,size*1.6)
  }
  function warning(){
    // Удар по площади помечаем кругом, направленный — бегущими шевронами.
    const radius=id==='king'?204:id==='captain'?211:id==='boss'?187:0
    if(radius){
      for(let i=0;i<3;i++)arc(0,0,radius,31,i*tau/3+p*3,1.84,8,.35+p*.5)
    }else{
      for(let i=0;i<3;i++){
        const f=(t/520+i/3)%1
        for(let j=-3;j<=3;j++)block(62+f*128-Math.abs(j)*6,3*j,12,3,hot,Math.sin(f*Math.PI)*.82)
      }
    }
  }
  function crash(radius:number,hit:number){
    const k=phase(p,hit,1)
    if(!k){
      arc(12,-134,135,143,-1.24+phase(p,hit-.14,hit)*2.56,1.43,30,phase(p,hit-.16,hit))
      return
    }
    const wave=radius*(.29+.76*(1-(1-k)**3))
    if(id==='boris'){
      // Трещины расходятся от точки удара, с учётом перспективы плоскости пола.
      for(let i=0;i<8;i++){
        const direction=(i+.5)*tau/8
        let x=28,y=-10
        for(let j=0;j<20;j++){
          const angle=direction+Math.sin(j*.83+i*3)*.65
          x+=Math.cos(angle)*wave/18
          y+=Math.sin(angle)*wave/58
          block(x,y,18,8,'#0b0921',1-k)
          block(x,y-2,14,3,j%3?hot:white,1-k)
        }
      }
    }
    for(let i=0;i<4;i++)arc(0,-5,wave,12+wave*.13,i*tau/4+k*3,1.75,20*(1-k)+7,1-k*k)
    burst(id==='boris'?28:36,-18,Math.min(1,k*2),102)
    for(let i=0;i<26;i++){
      const dx=Math.cos(i*2.4)
      const rise=Math.sin(k*Math.PI)*(44+i%6*15)
      const px=dx*(wave-i%3*13),py=-7-rise
      if(id==='captain'){
        // Гребень волны и пена.
        for(let j=0;j<7;j++){
          const r=j/6
          block(px*(1-.18*r*r),py+rise*r,8+j,12,j===0?white:j<3?hot:color,(1-k)*.9)
        }
      }else{
        block(px,py,12,11,color,1-k)
        block(px,py-4,9,4,hot,1-k)
      }
    }
    if(id==='king'){
      // Зубцы короны поднимаются из ударной волны Дона Варго.
      for(let i=-3;i<=3;i++){
        const px=i*wave/3,h=hop(k,0,.94)*(i%2?175:110)
        for(let n=0;n<12;n++){
          const r=n/12
          block(px*(1+r*.27),-h*r,(1-r)*32,18,color,.57*(1-k))
          block(px*(1+r*.27),-h*r,(1-r)*11,15,hot,1-k)
        }
        glint(px*1.27,-h,20*(1-k))
      }
    }
  }
  function rush(power:number){
    for(let i=0;i<15;i++){
      const f=(i*.31+p*3)%1
      const dy=-25-(i*47)%146
      block(-41-f*174,dy,112*(1-f),i%4?4:9,i%2?color:hot,power*(1-f))
    }
  }

  if(!id){
    // Выпад после удержания удара или финал трёхзвёздочной серии.
    const finish=a.charged ? .27 : .72
    const kick=a.kind==='kira'||a.kind==='lev'
    const cx=kick?155:131,cy=kick?-120:-164
    const k=phase(p,finish-.13,finish+.26)
    arc(6,cy,kick?159:132,100,1.85-4.1*k,-1.32,20,hop(k,0,1))
    burst(cx,cy,phase(p,finish,finish+.31),74)
  }else if(windup){
    warning()
    const frame=superFrame(a)!.idx-clip.base
    const [cx,cy]=chargePoints[id]![frame]
    focus(cx,cy,p,id==='fire'||id==='king'?1.42:id==='lady'||id==='grenade'?.52:.86)
    if((id==='king'||id==='captain')&&frame===1)focus(-cx,cy,p)
    if(id==='king'||id==='fire'){
      for(let i=0;i<16;i++){
        const f=(i/16+t/870)%1
        block(Math.cos(i*2.4)*108,-f*240,6,(1-f)*32,hot,(1-f)*.85)
      }
    }
  }else switch(id){
    case 'mark':{
      if(p<.31)focus(p<.09?45:p<.21?69:58,p<.09?-170:p<.21?-108:-116,p/.31,.75)
      // Головка следа поднимается ступенями вместе с запястьем на каждом кадре.
      const angle=p<.31?1.54-1.6*phase(p,.21,.31):p<.36?-.13:p<.49?-.67:p<.68?-1.17:-1.26
      const opacity=hop(p,.21,.76),lift=markLift(p)
      const length=1.6+phase(p,.31,.52)*.95
      arc(0,-143-lift,119,124,angle,-length,33,opacity)
      arc(0,-142-lift,138,143,angle+.15,-length+.33,10,opacity)
      burst(109,-218-lift,phase(p,.35,.58),98)
      if(p>.48&&p<.73)glint(43,-262-lift,22)
      break
    }
    case 'kira':{
      for(let i=0;i<2;i++){
        const turn=(p-.26)*tau/.36+i*Math.PI
        arc(0,-111-34*i,184-i*19,42,turn,2.38,22-i*6,hop(p,.06,.94))
        arc(0,-111-34*i,193-i*16,51,turn-.47,2,7,hop(p,.06,.94))
      }
      burst(140,-149,phase(p,.25,.49),84)
      burst(132,-199,phase(p,.63,.89),112)
      break
    }
    case 'boris':
      if(p<.46)focus(p<.23?35:p<.34?21:-42,p<.12?-164:p<.23?-125:-248,p/.46,.96)
      crash(230,.54)
      break
    case 'lev':{
      rush(hop(p,.02,.78))
      const up=phase(p,.08,.23),down=phase(p,.41,.62)
      arc(9,-78,138,123,1.61-2.28*up-1.6*phase(p,.32,.45),-1.55,27,hop(p,.09,.46))
      arc(6,-92,142,120,-1.92+2.42*down+1.47*phase(p,.67,.81),1.85,35,hop(p,.39,.83))
      burst(116,-155,phase(p,.22,.46),83)
      burst(122,-28,phase(p,.6,.9),120)
      break
    }
    case 'captain':case 'king':crash(id==='king'?204:211,.15);break
    case 'boss':
      for(let i=-1;i<=1;i++)arc(0,-127+i*27,186,59,p*7.7-1.34,2.9,19,hop(p,0,.92))
      burst(132,-151,phase(p,.14,.56),92)
      break
    case 'twins':case 'uppercut':{
      const k=id==='uppercut'?phase(p,.24,.84):phase(p,.14,.91)
      const cx=id==='uppercut'?139:105,cy=id==='uppercut'?-173:-143
      if(id==='twins')rush(hop(p,0,.83))
      for(let i=0;i<2;i++)arc(cx,cy,29+k*81,29+k*81,i*Math.PI-p*8,-2.62,13,hop(k,0,1))
      burst(cx,cy,k,96)
      break
    }
    case 'rider':case 'armor':
      rush(hop(p,0,.98))
      arc(0,-101,108,97,1.17,2.56,id==='armor'?34:17,hop(p,0,.95))
      if(id==='armor')arc(0,-101,127,118,1.06,2.2,12,hop(p,0,.95))
      burst(111,-117,phase(p,.14,.56),89)
      burst(137,-142,phase(p,.55,.92),73)
      break
    case 'kungfu':
      for(let i=0;i<2;i++)arc(0,-88,153,100,(p-.27)*8+i*Math.PI,2.57,19,hop(p,0,.86))
      burst(132,-73,phase(p,.26,.81),111)
      break
    case 'lady':case 'grenade':case 'fire':{
      if(p<.4){
        const index=superFrame(a)!.idx-clip.base
        const [cx,cy]=chargePoints[id]![index]
        focus(cx,cy,1,id==='fire'?1.55:.52)
      }else{
        const k=phase(p,.4,1)
        const cx=id==='fire'?145:132,cy=id==='fire'?-183:-172
        if(id==='fire'){
          for(let i=0;i<3;i++)arc(cx,cy,28+k*63,28+k*91,i*tau/3+k*6,2.03,29,1-k)
        }else if(id==='lady'){
          for(let i=-1;i<=1;i++)block(cx+k*72,cy+i*15,(1-k)*104,4,white,1-k)
        }
        burst(cx,cy,k,id==='fire'?140:76)
      }
      break
    }
  }
  c.restore()
}

// Центр накопления энергии в локальных координатах бойца для каждого кадра замаха.
const chargePoints:Partial<Record<MoveId,[number,number][]>>={
  boss:[[0,-170],[-51,-185]],
  twins:[[43,-203],[-59,-124]],
  uppercut:[[29,-170],[-56,-116]],
  rider:[[17,-148],[23,-13]],
  captain:[[23,-146],[36,-249]],
  kungfu:[[48,-168],[59,-91]],
  armor:[[48,-201],[123,-147]],
  grenade:[[75,-179],[-72,-249]],
  lady:[[61,-212],[-87,-184]],
  king:[[14,-179],[88,-235]],
  fire:[[86,-126],[-15,-180],[73,-211],[13,-108],[-84,-118],[81,-166]]
}
