import type { Container, Food } from './loot'

export const heroes=['mark','kira','boris','lev'] as const
export const bosses=['boss','twins','rider','captain','kungfu','armor','lady','king'] as const
export const gangs=['punk','pipe','hood','big','knife','boxer','biker','ninja','guard','agent','brute','kick'] as const
export type Hero=typeof heroes[number]
export type Difficulty='easy'|'normal'|'hard'
export type Boss=typeof bosses[number]
export type Kind = Hero | Boss | typeof gangs[number]
export type Weapon = 'pipe'|'bat'|'knife'|'plank'|'katana'|'grenade'
export type Pose = 'idle'|'walk'|'run'|'jump'|'airkick'|'punch'|'cross'|'kick'|'back'|'special'|'dash'|'roll'|'grab'|'held'|'throw'|'hurt'|'down'|'guard'|'windup'|'swing'|'dead'
export interface Controls {
  x:number; y:number
  // Одноразовые нажатия за этот шаг симуляции
  attack:boolean; jump:boolean; special:boolean; back:boolean; guard:boolean
  // Удержание кнопок
  attackHeld:boolean; guardHeld:boolean
}
export interface Fighter {
  id:number; kind:Kind; player:0|1|2; skin:number
  x:number; y:number; z:number; dir:1|-1
  hp:number; maxHp:number; energy:number; lives:number; score:number; stars:number
  pose:Pose; progress:number; weapon:number; weaponKind:Weapon; flash:number
  charging?:number; vault?:number; knee?:boolean
  dashTier?: number; attackWeapon?: Weapon; signature?: boolean; charged?:boolean
  windupShot?: Projectile['kind']
  windupPose?: Pose; finisher?: boolean
}
export interface Item {id:number; kind:'crate'|Weapon|'food'; x:number; y:number; container?:Container; food?:Food}
export interface Projectile {id:number; kind:Weapon|'fire'|'wave'; x:number; y:number; z:number; dir:1|-1}
export interface Hazard {id:number; kind:'blast'|'steam'|'shock'|'fire'; x:number; y:number; radius:number; progress:number}
export interface Effect {kind:'hit'|'heavy'|'jump'|'swing'|'special'|'heal'|'break'|'parry'|'ko'|'clear'|'grab'; x:number; y:number; player?:number; heal?:number; food?:Food; container?:Container}
export interface Match {
  readonly practice?:boolean
  fighters:Fighter[]; items:Item[]; stage:number; cameraX:number; level:number
  projectiles:Projectile[]; hazards:Hazard[]
  status:'approach'|'fight'|'exit'|'won'|'lost'
  effects:Effect[]
  friendlyFire:boolean
  join(hero?:Hero):void
  step(dt:number, controls:Controls[]):void
}
