import type { Controls } from './types'

export type Button = 'left'|'right'|'up'|'down'|'attack'|'jump'|'special'|'back'|'guard'|'start'
const keyboard: Record<Button,string[]>[] = [
  {left:['KeyA'],right:['KeyD'],up:['KeyW'],down:['KeyS'],attack:['KeyJ'],jump:['KeyK'],special:['KeyL'],back:['KeyU'],guard:['KeyI'],start:['Enter']},
  {left:['ArrowLeft'],right:['ArrowRight'],up:['ArrowUp'],down:['ArrowDown'],attack:['Numpad1','Delete'],jump:['Numpad2','End'],special:['Numpad3','PageDown'],back:['Numpad4','Insert'],guard:['Numpad5','Home'],start:['NumpadEnter','Digit2']}
]
const actions = Object.keys(keyboard[0]) as Button[]
type Pad = {index:number; pressed:Set<Button>}

export class Controller {
  private keys = new Set<string>()
  private pads: Pad[] = []
  private pressed = [new Set<Button>(),new Set<Button>()]
  private slots = [-1,-1]
  private extra = new Map<number,boolean[]>()
  onMenu: (code:string,pad?:number)=>void = ()=>{}
  onDisconnect = ()=>{}
  playing = false

  constructor() {
    window.addEventListener('keydown', e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return
      if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Enter','NumpadEnter','PageDown','Home','End','F1','Tab'].includes(e.code))e.preventDefault()
      if(e.repeat)return
      this.keys.add(e.code)
      keyboard.forEach((map,p)=>{
        for(const a of actions)if(map[a].includes(e.code))this.pressed[p].add(a)
      })
      this.onMenu(e.code)
    })
    window.addEventListener('keyup', e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>this.clear())
  }

  clear(){
    this.keys.clear()
    this.pressed.forEach(s=>s.clear())
  }

  assign(first?:number) {
    // Старт с клавиатуры оставляет первый подключённый геймпад свободным для напарника.
    this.slots = [first ?? -1,-1]
    this.clear()
  }
  bindSecond(index?:number){
    if(index!==undefined && index!==this.slots[0]) this.slots[1]=index
  }
  poll(coop:boolean,practice=false){
    const was=this.pads
    this.pads=[]
    for(const pad of navigator.getGamepads?.()??[]){
      if(!pad || !pad.connected)continue
      const pressed=new Set<Button>()
      const prev=was.find(p=>p.index===pad.index)
      const last=this.extra.get(pad.index)
      const buttons=[6,7,10,11].map(k=>!!pad.buttons[k]?.pressed)
      this.extra.set(pad.index,buttons)
      if(this.playing&&practice&&(this.slots[0]===pad.index||this.slots[0]===-1)){
        buttons.forEach((value,i)=>{
          if(value&&!last?.[i]){
            this.slots[0]=pad.index
            this.onMenu(['KeyQ','KeyE','NextHero','KeyR'][i],pad.index)
          }
        })
      }
      const map:Record<Button,number>={left:14,right:15,up:12,down:13,attack:2,jump:0,special:1,back:3,guard:4,start:9}
      for(const b of actions)if(pad.buttons[map[b]]?.pressed)pressed.add(b)
      if(pad.buttons[5]?.pressed)pressed.add('guard')
      if(pad.axes[0]>.46)pressed.add('right')
      if(pad.axes[0]<-.46)pressed.add('left')
      if(pad.axes[1]>.46)pressed.add('down')
      if(pad.axes[1]<-.46)pressed.add('up')
      this.pads.push({index:pad.index,pressed})
      const changed = [...pressed].filter(b=>!prev?.pressed.has(b))
      if(!changed.length)continue
      let p=this.slots.indexOf(pad.index)
      if(this.playing && p<0 && changed.includes('start')&&!coop&&!practice){
        this.onMenu('Join',pad.index)
        continue
      }
      if(this.playing && p<0){
        p=coop && this.slots[1]<0 ? 1 : this.slots[0]<0 ? 0 : -1
        if(p<0)continue
        this.slots[p]=pad.index
      }
      if(this.playing){
        for(const a of changed)this.pressed[p].add(a)
        if(changed.includes('start'))this.onMenu('Escape',pad.index)
      } else {
        const nav:Partial<Record<Button,string>>={left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',jump:'Enter',special:'Escape',start:'Enter',back:'KeyH'}
        for(const a of changed)if(nav[a])this.onMenu(nav[a]!,pad.index)
      }
    }
    for(const pad of was){
      if(this.pads.some(p=>p.index===pad.index))continue
      this.extra.delete(pad.index)
      const i=this.slots.indexOf(pad.index)
      if(i!==-1){
        this.slots[i]=-1
        if(this.playing)this.onDisconnect()
      }
    }
  }

  read():Controls[]{
    return keyboard.map((map,p)=>{
      const pad=this.pads.find(it=>it.index===this.slots[p])
      const held=(a:Button)=>map[a].some(key=>this.keys.has(key))||!!pad?.pressed.has(a)
      const tick=this.pressed[p]
      const down=(a:Button)=>Number(held(a)||tick.has(a))
      const cmd={
        x:down('right')-down('left'),y:down('down')-down('up'),
        attack:tick.has('attack'),jump:tick.has('jump'),special:tick.has('special'),
        guard:tick.has('guard'),back:tick.has('back'),
        attackHeld:held('attack'),guardHeld:held('guard')
      }
      tick.clear()
      return cmd
    })
  }
}
