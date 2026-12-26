import { bosses } from './types'
import type { Boss, Hero, Kind, Pose, Projectile, Weapon } from './types'

export const isBoss = (kind: Kind): kind is Boss => bosses.some(boss => boss === kind)
export const stats: Record<Kind, { hp: number, speed: number }> = {
  mark: { hp: 115, speed: 212 }, kira: { hp: 98, speed: 246 },
  boris: { hp: 143, speed: 175 }, lev: { hp: 90, speed: 278 },
  punk: { hp: 45, speed: 139 }, hood: { hp: 52, speed: 177 }, pipe: { hp: 55, speed: 122 },
  big: { hp: 87, speed: 106 }, knife: { hp: 46, speed: 183 }, boxer: { hp: 63, speed: 170 },
  biker: { hp: 58, speed: 154 }, ninja: { hp: 51, speed: 207 }, guard: { hp: 69, speed: 112 },
  agent: { hp: 50, speed: 156 }, brute: { hp: 99, speed: 98 }, kick: { hp: 56, speed: 179 },
  boss: { hp: 280, speed: 152 }, twins: { hp: 156, speed: 171 }, rider: { hp: 307, speed: 178 },
  captain: { hp: 332, speed: 124 }, kungfu: { hp: 326, speed: 196 }, armor: { hp: 345, speed: 132 },
  lady: { hp: 329, speed: 209 }, king: { hp: 419, speed: 161 }
}

export interface Move {
  pose: Pose
  duration: number
  damage: number
  reach: number
  push: number
  advance: number
  wide?: boolean
  leap?: number
  shot?: Projectile['kind']
  fan?: boolean
  low?: boolean
  follow?: Intent
  // Начало активных фаз по шкале progress. Толчок и полное повреждение приходятся на последнюю фазу.
  hits?: number[]
  leadDamage?: number
  signature?: boolean
  charged?: boolean
  tier?: number
}

// Длительность и перемещение хранятся вместе с ударом. Рендеру нужна только фаза позы.
function move(pose: Pose, duration: number, damage: number, reach: number, push: number, advance: number,
  flags?: Partial<Move>): Move {
  return { pose, duration, damage, reach, push, advance, ...flags }
}

export const combo: Record<Hero, Move[]> = {
  mark: [move('punch',.31,11,134,0,19), move('cross',.34,15,144,0,26),
    move('cross',.62,27,149,162,28,{ signature:true, hits:[.32] })],
  kira: [move('kick',.35,12,172,0,8), move('punch',.26,9,151,0,21),
    move('kick',.36,12,186,0,17), move('kick',.58,20,191,148,19,{ wide:true, signature:true, hits:[.32] })],
  boris: [move('punch',.42,19,127,0,20), move('cross',.74,35,147,247,26,{ low:true, signature:true, hits:[.38] })],
  lev: [move('punch',.235,7,135,0,16), move('kick',.28,10,148,0,18), move('punch',.23,7,143,0,22),
    move('airkick',.63,24,160,169,102,{ signature:true, leap:82, hits:[.31] })]
}

export const counter = move('cross',.49,40,222,174,45,{ signature:true, hits:[.28] })

// Направление меняет дистанцию спецприёма. Разворот Киры и сотрясение Бориса бьют в обе стороны.
export function special(hero: Hero, forward: boolean): Move {
  switch (hero) {
    case 'mark': return move('special',.71,forward?48:38,forward?158:147,187,forward?147:5,
      { signature:true, wide:!forward, hits:[.36] })
    case 'kira': return move('special',.84,24,192,185,forward?91:0,
      { signature:true, wide:true, hits:[.26,.62], leadDamage:14 })
    case 'boris': return move('special',1,45,forward?198:230,236,forward?96:0,
      { signature:true, wide:true, low:true, hits:[.54] })
    case 'lev': return move('special',.82,26,159,191,forward?197:28,
      { signature:true, wide:!forward, leap:112, hits:[.23,.58], leadDamage:17 })
  }
}

export const rush = [
  move('dash',.54,23,142,163,117,{ tier:0, hits:[.35] }),
  move('dash',.64,32,160,182,242,{ tier:1, hits:[.35] }),
  move('dash',.82,28,166,189,218,{ tier:2, hits:[.22,.60], leadDamage:14 }),
  move('dash',1.04,30,170,213,239,{ tier:3, hits:[.16,.43,.72], leadDamage:13 })
]

// У гранаты нет ближнего удара. Другие предметы можно бросить вместо следующего взмаха.
export const arms: Record<Weapon, { uses: number, thrown: number, swing: Move }> = {
  pipe: { uses: 5, thrown: 42, swing: move('swing',.64,35,223,174,23,{ hits:[.47] }) },
  bat: { uses: 6, thrown: 39, swing: move('swing',.53,30,209,266,25,{ hits:[.42] }) },
  knife: { uses: 8, thrown: 48, swing: move('swing',.315,18,162,0,46,{ hits:[.30] }) },
  plank: { uses: 3, thrown: 46, swing: move('swing',.77,46,213,224,14,{ hits:[.52] }) },
  katana: { uses: 7, thrown: 57, swing: move('swing',.49,33,232,112,54,{ hits:[.40] }) },
  grenade: { uses: 1, thrown: 74, swing: move('throw',.5,74,0,0,0,{ shot:'grenade', hits:[.40] }) }
}

export interface Intent {
  range: number
  windup: number
  recovery: number
  move: Move
}

const plan = (range: number, windup: number, recovery: number, move: Move): Intent =>
  ({ range, windup, recovery, move })

// Противник выбирает рисунок до замаха. Внутри серии цель меняется только перед следующим замахом.
export function tactic(kind: Kind, count: number, phase: boolean, skin: number, armed: boolean): Intent {
  const second = count % 2 === 1
  const third = count % 3 === 2
  const slam = move('special',.55,17,197,158,0,{ wide: true, low: true })
  const uppercut = plan(142,.19,1.08,move('cross',.34,11,158,96,23))
  const wheel = plan(183,.26,1.04,move('kick',.39,13,181,125,34,{ wide: true }))
  switch (kind) {
    case 'pipe':
      if (armed) return plan(180,.4,1.04,move('swing',.54,14,210,130,33,{ hits:[.47] }))
      break
    case 'hood': return plan(125,.35,1.18,move('kick',.34,9,147,0,33))
    case 'big': return plan(141,.61,1.04,move('cross',.48,15,163,130,33))
    case 'knife':
      if (armed) return plan(182,.39,.86,move('swing',.31,11,129,0,98,{ hits:[.30] }))
      break
    case 'boxer': return plan(125,.37,1,move('punch',.24,6,137,0,24,{ follow: uppercut }))
    case 'biker': return plan(312,.61,1.33,move('dash',.54,13,117,185,277))
    case 'ninja':
      return second ? plan(145,.31,.89,move('back',.35,11,147,124,39,{ wide: true })) :
        plan(235,.45,1.04,move('kick',.53,13,140,111,172,{ leap: 95 }))
    case 'guard': return plan(136,.53,1.17,move('cross',.46,14,155,119,23))
    case 'agent':
      return second ? plan(165,.38,1.04,move('kick',.37,11,169,113,22)) :
        plan(452,.62,1.42,move('throw',.41,10,0,0,0,{ shot: 'knife' }))
    case 'brute': return plan(155,.72,1.28,slam)
    case 'kick': return second ? plan(160,.42,.89,move('kick',.39,12,174,128,27,{ low: true })) :
      plan(170,.35,.95,move('kick',.36,10,183,0,35))
    case 'boss':
      return plan(164,phase ? .4 : .61,phase ? .46 : .71,
        move(second ? 'special' : 'dash',.48,phase ? 22 : 17,187,130,second ? 0 : phase ? 196 : 130,{ wide: second }))
    case 'twins':
      // Близнецы меняются ролями. Оставшийся в одиночку начинает завершать серии апперкотом.
      if ((count + skin) % 2) return plan(242,phase ? .37 : .51,.94,move('dash',.44,13,141,133,163))
      return plan(148,.36,.78,move('punch',.26,9,158,0,25,{ follow: phase ? uppercut : undefined }))
    case 'rider':
      return second ? plan(172,.47,1.02,move('kick',.49,15,188,144,31,{ wide: true })) :
        plan(407,.72,1.42,move('dash',.64,17,132,205,408,{ follow: phase ?
          plan(392,.41,1.51,move('dash',.6,15,131,160,346)) : undefined }))
    case 'captain':
      if (second) return plan(140,.55,1.12,move('throw',.47,19,162,315,38))
      return plan(phase ? 315 : 174,.79,1.29,{ ...slam, damage: 20, reach: 211, shot: phase ? 'wave' : undefined })
    case 'kungfu':
      if (second) return plan(141,.33,.94,move('cross',.29,11,142,0,34,{ follow: wheel }))
      return plan(243,phase ? .36 : .53,.9,move('kick',.58,15,153,132,185,{ leap: 116, follow: phase ? wheel : undefined }))
    case 'armor':
      if (phase && second) return plan(483,.49,.8,move('throw',.43,20,0,0,0,{ shot: 'grenade' }))
      return plan(327,phase ? .49 : .76,1.4,move('dash',.59,19,136,226,314))
    case 'lady':
      return second ? plan(220,.39,.78,move('dash',.36,13,138,0,158,{ follow: phase ? wheel : undefined })) :
        plan(510,.57,.97,move('throw',.42,13,0,0,0,{ shot: 'knife', fan: phase }))
    case 'king':
      if (third) return plan(485,.64,1.21,move('throw',.49,17,0,0,0,{ shot: 'fire', fan: phase }))
      if (second) return plan(176,.53,1.04,move('special',.54,18,204,193,0,{ wide: true, shot: phase ? 'wave' : undefined }))
      return plan(272,phase ? .38 : .51,.95,move('dash',.48,16,158,129,205,{ follow: phase ? uppercut : undefined }))
  }
  return plan(125,.47,1.18,move('punch',.34,9,147,0,33))
}
