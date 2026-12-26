import type { Fighter, Hero, Weapon } from './types'
import { arms } from './moves'

// 0–15 — основной атлас, 16–23 — двуручный хват и персональные приёмы,
// 24–27 — удары в захвате и в воздухе, 28–31 — нож. Время — доля приёма.
type Sequence = [number, number][]
function frameAt(p:number, sequence:Sequence) {
  let index=sequence[0][1]
  for(const [at,frame] of sequence){
    if(p<at)break
    index=frame
  }
  return index
}

type Grip = [number,number,number]
export const grip: Record<Hero, Grip[]> = {
  mark:[[.50,.27,.15],[.50,.45,.05],[.47,.91,.46],[.5,.82,.78]],
  kira:[[.51,.31,.23],[.51,.43,.06],[.48,.91,.46],[.5,.81,.68]],
  boris:[[.5,.17,.15],[.5,.50,.05],[.47,.89,.53],[.5,.89,.64]],
  lev:[[.51,.20,.25],[.5,.39,.07],[.48,.90,.50],[.5,.90,.67]]
}
const impact: Record<Hero,number>={mark:21,kira:22,boris:21,lev:22}
const rushLead: Record<Hero,number>={mark:6,kira:9,boris:7,lev:20}
const rushPower: Record<Hero,number>={mark:22,kira:21,boris:22,lev:22}
const rushSecond: Record<Hero,number>={mark:7,kira:20,boris:22,lev:10}
const preparation: Record<Hero,number>={mark:20,kira:8,boris:17,lev:8}

function rushFrame(a:Fighter,hero:Hero){
  const first=rushLead[hero], second=rushSecond[hero], power=rushPower[hero], finish=impact[hero]
  const p=a.progress
  switch(a.dashTier){
    case 3: return frameAt(p,[[0,14],[.13,first],[.32,5],[.4,second],[.57,preparation[hero]],[.69,finish],[.87,hero==='mark'?11:finish],[.94,4]])
    case 2: return frameAt(p,[[0,14],[.18,second],[.39,5],[.55,power],[.83,4],[.94,0]])
    case 1: return frameAt(p,[[0,14],[.16,5],[.31,power],[.73,14],[.88,4]])
    default: return frameAt(p,[[0,14],[.22,5],[.32,first],[.72,4],[.91,0]])
  }
}

function signature(a:Fighter,hero:Hero){
  const p=a.progress,special=a.pose==='special'
  switch(hero){
    case 'mark':return frameAt(p,[[0,4],[.1,20],[special?.31:.25,21],[special?.49:.43,11],[.75,21],[.87,4]])
    case 'kira':return frameAt(p,special?
      [[0,8],[.13,20],[.23,9],[.39,8],[.51,21],[.59,22],[.8,20],[.94,0]]:
      [[0,8],[.12,21],[.28,22],[.69,20],[.87,8]])
    case 'boris':return frameAt(p,[[0,20],[.09,16],[.19,17],[special?.46:.31,18],[special?.53:.37,21],[.79,19],[.91,20]])
    case 'lev':return frameAt(p,special?
      [[0,20],[.1,21],[.21,10],[.4,8],[.53,22],[.79,10],[.91,20]]:
      [[0,10],[.17,25],[.26,22],[.43,25],[.52,26],[.81,8]])
  }
}

// Сближаем видимое касание кончика оружия с началом активной фазы.
export function swingPhase(a:Fighter){
  const contact=arms[a.attackWeapon??a.weaponKind].swing.hits![0]
  return a.progress-contact
}
export function actionFrame(a:Fighter){
  if(!a.player)return
  const hero=a.kind as Hero
  const p=a.progress
  if(a.knee)return frameAt(p,[[0,24],[.14,8],[.195,15]])
  if(a.charged){
    if(hero==='mark')return frameAt(p,[[0,20],[.14,5],[.25,22],[.51,7],[.78,4]])
    if(hero==='boris')return frameAt(p,[[0,20],[.23,22],[.49,7],[.73,20],[.9,0]])
    if(hero==='kira')return frameAt(p,[[0,8],[.23,21],[.53,22],[.81,20]])
    return frameAt(p,[[0,27],[.18,20],[.45,21],[.81,27]])
  }
  if(a.pose==='jump')return frameAt(p,[[0,8],[.16,25],[.46,8],[.7,25],[.91,8]])
  if(a.pose==='dash')return rushFrame(a,hero)
  if(a.signature)return signature(a,hero)
  if(a.pose==='airkick')return frameAt(p,[[0,10],[.21,26],[.49,10],[.58,25]])
  if(a.pose==='back'){
    if(hero==='mark')return frameAt(p,[[0,5],[.24,22],[.59,7],[.78,4]])
    if(hero==='boris')return frameAt(p,[[0,20],[.25,22],[.55,7],[.78,0]])
    if(hero==='kira')return frameAt(p,[[0,8],[.23,22],[.64,9],[.8,8]])
    return frameAt(p,[[0,27],[.23,20],[.65,27],[.88,0]])
  }
  if(a.pose==='grab'&&hero==='boris'&&!a.knee&&a.vault===undefined)return 20
  if(a.pose==='throw'&&!a.attackWeapon&&hero==='boris')return frameAt(p,[[0,20],[.18,17],[.37,18],[.5,19],[.8,4]])
  if(a.pose==='throw'&&!a.attackWeapon)return frameAt(p,[[0,15],[.19,7],[.48,23],[.75,4]])
  if(a.pose==='throw'&&a.attackWeapon==='knife')return frameAt(p,[[0,28],[.15,31],[.395,7],[.62,23],[.88,0]])
  if(a.pose==='throw'&&a.attackWeapon)return frameAt(p,[[0,5],[.2,16],[.32,7],[.59,23],[.84,0]])
  if(a.pose==='swing'){
    const d=swingPhase(a),w=a.attackWeapon??a.weaponKind
    if(w==='knife')return frameAt(d,[[-1,29],[-.045,30],[.29,31],[.54,28]])
    if(w==='katana')return frameAt(d,[[-1,16],[-.2,17],[-.055,18],[.12,19],[.37,18],[.51,0]])
    if(w==='bat')return frameAt(d,[[-1,16],[-.15,5],[-.06,18],[.17,19],[.38,16]])
    return frameAt(d,[[-1,16],[-.29,17],[-.07,18],[.085,19],[.31,18],[.44,16]])
  }
  if(a.pose==='idle'&&a.weapon&&a.weaponKind!=='grenade')return a.weaponKind==='knife'?28:16
}

function angleAt(p:number, keys:Sequence){
  for(let i=1;i<keys.length;i++){
    const [t0,from]=keys[i-1],[t1,to]=keys[i]
    if(p<t1)return from+(to-from)*Math.max(0,(p-t0)/(t1-t0))
  }
  return keys[keys.length-1][1]
}

const angles:Record<Weapon,Sequence>={
  pipe:[[-1,-2.36],[-.24,-2.27],[-.13,-1.80],[-.071,-1.34],[0,-.17],[.10,.64],[.25,.78],[.4,-.14],[.53,-2.3]],
  plank:[[-1,-2.55],[-.25,-2.46],[-.12,-1.8],[-.07,-1.21],[0,-.08],[.09,.58],[.25,.58],[.43,-.44],[.48,-2.3]],
  bat:[[-1,-2.36],[-.18,-2.76],[-.08,-1.26],[-.01,-.19],[.15,.42],[.25,.55],[.38,-2.25]],
  katana:[[-1,-2.4],[-.20,-2.56],[-.10,-1.52],[0,-.31],[.11,.47],[.21,.66],[.47,-.74]],
  knife:[[-1,-.38],[-.1,-.3],[0,-.04],[.36,-.07],[.6,-.64]],
  grenade:[[0,0],[1,0]]
}
export function heldAngle(a:Fighter,kind:Weapon){
  if(a.pose==='swing')return angleAt(swingPhase(a),angles[kind])
  if(a.pose==='windup')return -2.25
  if(a.pose==='throw')return angleAt(a.progress,[[0,-2.4],[.28,-2.1],[.4,-.01]])
  if(a.player&&a.pose==='idle'&&kind!=='knife'&&kind!=='grenade')return -2.36
  return kind==='grenade'?0:-.66
}
export const rushTitles=['','ПРОРЫВ','ДУПЛЕТ','УРАГАН']
export const rushColors=['#fffbee','#ffdf47','#56faff','#ff6c45']
