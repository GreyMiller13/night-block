import { Combat } from './combat'
import { arms } from './moves'
import { heroes, type Hero, type Weapon, type Controls } from './types'

const equipment: (Weapon|undefined)[]=[undefined,'pipe','bat','plank','knife','katana','grenade']

// Независимый спарринг на подпольной арене. Показ приёма идёт через обычный ввод:
// те же двойное нажатие, замах, попадания и расход оружия, что и в кампании.
export class Practice extends Combat {
  private sequence=0
  previewing=false
  override readonly practice=true
  constructor(readonly hero:Hero,readonly rank=1,readonly gear?:Weapon,demo=false){
    super(hero,false,false,4,4)
    this.sequence=demo?1:0
    this.previewing=demo
    const [player,target]=this.fighters
    this.fighters=[player,target]
    this.items=[]
    player.dir=1
    player.x=320
    player.stars=rank
    if(gear){
      player.weaponKind=gear
      player.weapon=arms[gear].uses
    }
    target.dir=-1
    target.x=player.x+(gear?gear==='knife'?151:gear==='grenade'?325:190:demo?203:136)
    target.y=player.y
    target.walkAfter=Infinity
    target.hp=target.maxHp=1000
    target.skin=0
  }
  setup(key:string){
    const hero=/^Digit[1-4]$/.test(key)?heroes[Number(key.at(-1))-1]:
      key==='NextHero'?heroes[(heroes.indexOf(this.hero)+1)%heroes.length]:this.hero
    const rank=key==='KeyE'?(this.rank+1)%4:this.rank
    // При переключении звёзд освобождаем руки, чтобы сразу опробовать рывок.
    const gear=key==='KeyE'?undefined:key==='KeyQ'?equipment[(equipment.indexOf(this.gear)+1)%equipment.length]:this.gear
    return new Practice(hero,rank,gear,key==='KeyR')
  }
  override step(dt:number,controls:Controls[]){
    if(this.sequence){
      const t=this.sequence++
      const attack=t===5
      controls=[{x:!this.gear&&(t===1||t>=4)?1:0,y:0,attack,attackHeld:attack,
        jump:false,special:false,back:false,guard:false,guardHeld:false}]
      if(t===6)this.sequence=0
    }
    const [player,target]=this.fighters
    player.energy=100
    player.hp=player.maxHp
    target.hp=target.maxHp
    if(target.pose==='idle')target.dir=target.x>=player.x?-1:1
    super.step(dt,controls)
    if(!this.sequence&&!player.move&&!this.projectiles.length&&!this.hazards.length)this.previewing=false
    // Уровень звёзд в зале задаётся вручную.
    player.stars=this.rank
    if(this.gear&&!player.weapon&&player.pose==='idle'&&!this.projectiles.length&&!this.hazards.length)
      player.weapon=arms[this.gear].uses
  }
}
