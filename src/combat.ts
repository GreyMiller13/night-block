import { heroes } from './types'
import type { Controls, Difficulty, Effect, Fighter, Hazard, Hero, Item, Kind, Match, Pose, Projectile, Weapon } from './types'
import { arms, combo, counter, isBoss, rush, special, stats, tactic } from './moves'
import type { Intent, Move } from './moves'
import { escort, streets } from './waves'
import { meals } from './loot'

type Dir = 1 | -1
const W = 960, PAD = 50, TOP = 395, BOTTOM = 506, SCROLL = 320
const ENCOUNTER_X = 835
const flankers = new Set<Kind>(['punk', 'hood', 'knife', 'boxer', 'ninja', 'kick', 'agent'])
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
const sign = (v: number): Dir => v < 0 ? -1 : 1
// Сложность меняет напор и цену ошибки. Запас здоровья бойцов не зависит от режима.
const balance = {
  easy:   { damage:.83, interval:1.28, recovery:1.22, warning:1.16, energy:14, pace:.85 },
  normal: { damage:1.10, interval:1, recovery:1, warning:1, energy:10, pace:.94 },
  hard:   { damage:1.31, interval:.8, recovery:.84, warning:.9, energy:8, pace:1.05 }
}
const idle: Controls = { x: 0, y: 0, attack: false, jump: false, special: false, back: false,
  guard: false, attackHeld: false, guardHeld: false }

interface Shot extends Projectile {
  owner: Actor
  damage: number
  age: number
  speed: number
  drift: number
}
interface Zone extends Hazard {
  owner?: Actor
  damage: number
  duration: number
  hit: Set<number>
}
type GroundItem = Item & { uses?: number }

// Время отсчитывается по часам симуляции. Во время стоп-кадра таймеры не идут.
class Actor implements Fighter {
  id: number
  kind: Kind
  player: 0 | 1 | 2
  skin = 0
  x: number
  y: number
  z = 0
  dir: Dir
  hp: number
  maxHp: number
  energy = 100
  lives: number
  score = 0
  stars = 0
  weapon = 0
  weaponKind: Weapon = 'pipe'
  flash = 0
  pose: Pose = 'idle'
  progress = 0
  age = 0
  duration = 0
  move?: Move
  dashTier?: number
  signature?: boolean
  charged?: boolean
  attackWeapon?: Weapon
  hitIndex = -1
  intent?: Intent
  get windupShot(){return this.pose==='windup'?this.intent?.move.shot:undefined}
  get windupPose(){return this.pose==='windup'?this.intent?.move.pose:undefined}
  // Один и тот же сигнал на замахе и до конца удара. Сбитый замах гасит эффект сразу.
  get finisher() {
    const pose = this.windupPose ?? this.move?.pose
    switch (this.kind) {
      case 'boss': case 'captain': return pose === 'special'
      case 'twins': return pose === 'dash' || pose === 'cross'
      case 'rider': return pose === 'dash'
      case 'kungfu': return pose === 'kick'
      case 'armor': return pose === 'dash' || pose === 'throw'
      case 'lady': return pose === 'throw'
      case 'king': return pose === 'special' || pose === 'throw'
      default: return false
    }
  }
  fired = false
  entering = false
  assisted = false
  doubleJump = false
  juggles = 0
  guardReady = 0
  flankReady = 0
  flankTarget?: Actor
  flankUntil = 0
  flankY = 0
  flankDir: Dir = 1
  touched = new Set<number>()
  safeUntil = 0
  ready = 0
  walkAfter = 0
  phase2 = false
  strikes = 0
  stagger = 0
  chain = 0
  linkUntil = 0
  charge = false
  charging = 0
  vault?: number
  vaultStart = 0
  vaulted = false
  knee = false
  knees = 0
  landReady = false
  rollDir = 0
  tapX = 0
  tapY = 0
  prevX = 0
  prevY = 0
  parryUntil = 0
  parryReady = 0
  queue = { attack: 0, jump: 0, special: 0, guard: 0, back: 0 }
  vx = 0
  vy = 0
  vz = 0
  captive?: Actor
  thrownBy?: Actor
  launchedBy?: Actor

  constructor(id: number, kind: Kind, player: 0 | 1 | 2, x: number, y: number, dir: Dir) {
    this.id = id
    this.kind = kind
    this.player = player
    this.x = x
    this.y = y
    this.dir = dir
    this.hp = this.maxHp = stats[kind].hp
    this.lives = player ? 3 : 1
    if (kind === 'pipe' || kind === 'knife') {
      this.weaponKind = kind
      this.weapon = arms[kind].uses
    }
  }

  set(pose: Pose, duration = 0) {
    if (duration === 0 && this.pose === pose) return
    if (pose !== 'guard') this.charging = 0
    if (pose !== 'grab') {
      this.vault = undefined
      this.vaulted = this.knee = false
      this.knees = 0
    }
    this.landReady = false
    this.pose = pose
    this.duration = duration
    this.progress = this.age = 0
    this.move = undefined
    this.dashTier = this.signature = this.attackWeapon = this.charged = undefined
    this.hitIndex = -1
    this.fired = false
    this.touched.clear()
  }

  start(move: Move) {
    this.set(move.pose, move.duration)
    this.move = move
    this.dashTier = move.tier
    this.signature = move.signature
    this.charged = move.charged
    if (move.pose === 'swing' || (move.pose === 'throw' && this.player && this.weapon)) this.attackWeapon = this.weaponKind
  }
}

export class Combat implements Match {
  readonly practice:boolean=false
  fighters: Actor[] = []
  items: GroundItem[] = []
  projectiles: Shot[] = []
  hazards: Zone[] = []
  level: number
  stage: number
  cameraX: number
  status: Match['status'] = 'fight'
  effects: Effect[] = []
  friendlyFire: boolean
  private seq = 0
  private time = 0
  private freeze = 0
  private nextAttack = 0
  private nextHazard = 0
  private wave = 0
  private calledEscort = false

  constructor(hero: Hero, coop: boolean, friendlyFire: boolean, stage = 0, level = 0, second?: Hero,
    readonly difficulty: Difficulty = 'normal', private readonly walkIn = false) {
    this.level = clamp(Math.trunc(level), 0, streets.length - 1)
    this.stage = clamp(Math.trunc(stage), 0, streets[this.level].length - 1)
    this.cameraX = 0
    this.friendlyFire = friendlyFire
    this.fighters.push(new Actor(++this.seq, hero, 1, this.cameraX + (coop ? 375 : 436), 467, -1))
    if (coop) this.join(second)
    this.beginSection(true)
  }

  private get players() { return this.fighters.filter(a => a.player) }
  private get tuning() { return balance[this.difficulty] }

  join(hero?: Hero) {
    if (this.players.length > 1 || this.status === 'lost' || this.status === 'won') return
    const p = this.fighters[0]
    const x = this.time === 0 && !this.walkIn ? 532 : p.x + (p.x > this.cameraX + W / 2 ? -138 : 138)
    // Соседние слоты в списке героев образуют пары Марк/Кира и Борис/Лев.
    const partner = hero ?? heroes[heroes.indexOf(p.kind as Hero) ^ 1]
    const ally = new Actor(++this.seq, partner, 2, x, 461, 1)
    ally.safeUntil = this.time + 1.6
    this.fighters.splice(1, 0, ally)
    if (this.time > 0) this.effect('heal', ally)
  }

  private get scene() { return streets[this.level][this.stage] }

  private beginSection(initial = false) {
    const { crate: [position, y, container, food], supply } = this.scene
    // К тайнику на подходе можно вернуться даже после полного сдвига камеры.
    const x = position === 'approach' ? SCROLL + 108 + (this.stage % 3) * 34
      : this.walkIn ? Math.round(790 + position * .46) : position
    this.items.push({ id: ++this.seq, kind: 'crate', x, y, container, food })
    if (this.walkIn) {
      this.status = 'approach'
      for (const p of this.players) {
        p.x = p.player === 1 ? 144 : 270
        p.y = p.player === 1 ? 467 : 435
        p.dir = 1
      }
      // Оружие на пути к бою, вне радиуса подбора при ударе по тайнику на подходе.
      if (supply) this.item(supply[0], Math.round(565 + supply[1] * .4), supply[2])
    } else {
      if (supply) this.item(...supply)
      this.spawn(initial)
    }
  }

  private spawn(initial = false) {
    const { positions, roster, extra } = this.scene.waves[this.wave]
    const pair = this.players.filter(a => a.lives > 0).length > 1
    const enemies = pair && extra ? [...roster, extra] : roster
    const mirror = isBoss(roster[0]) && this.players.some(p => p.hp && p.x - this.cameraX > W / 2)
    this.status = 'fight'
    this.nextAttack = this.time + (initial ? 2.15 : this.wave ? 1.52 : 1.25)
    if (!this.wave) this.nextHazard = this.time + 5.8 + this.stage * .33
    enemies.forEach((kind, i) => {
      const [px, y] = positions[i]
      let x = mirror ? W - px : px
      // На переходе герои идут слева, при старте из меню оказываются в середине экрана.
      if (!initial && !this.wave && x < 300) x = this.level ? 440 + x * .6 : this.stage === 2 ? 474 : 534
      const dir = sign(W / 2 - x)
      const a = new Actor(++this.seq, kind, 0, this.cameraX + x, y, dir)
      a.walkAfter = this.time + (initial ? .95 : .32) + (a.id % 4) * .16
      a.skin = isBoss(kind) ? i : (this.stage + this.wave) % 3
      if (isBoss(kind) && pair) a.hp = a.maxHp = Math.round(a.hp * 1.52)
      if (this.wave || this.walkIn) {
        a.entering = true
        // Первая пара выходит почти вместе, остальные догоняют её по своим рядам.
        const depth = 87 + Math.floor(i / 2) * 34
        a.x = this.cameraX + (dir === 1 ? -depth : W + depth)
        a.walkAfter = this.time + (this.wave ? .36 : .1) + (i % 2) * .17 +
          Math.floor(i / 2) * (this.wave % 2 ? .62 : .43)
      }
      this.fighters.push(a)
    })
  }

  private item(kind: Item['kind'], x: number, y: number, uses?: number) {
    this.items.push({ id: ++this.seq, kind, x, y, uses })
  }

  private reinforce(boss: Actor) {
    if (this.calledEscort || this.difficulty === 'easy') return
    this.calledEscort = true
    if (this.players.filter(p => p.hp).length < 2) return
    const dir = sign(boss.x - this.cameraX - W / 2)
    const x = this.cameraX + (dir === 1 ? -87 : W + 87)
    const ally = new Actor(++this.seq, escort[this.level], 0, x, boss.y < 450 ? 490 : 408, dir)
    ally.skin = 2
    ally.entering = true
    ally.walkAfter = this.time + .52
    this.fighters.push(ally)
  }

  private effect(kind: Effect['kind'], a: Actor, dx = 0, dy = -130, player?: number) {
    this.effects.push({ kind, x: a.x + dx, y: a.y + dy - a.z, player })
  }

  step(dt: number, controls: Controls[]) {
    this.effects.length = 0
    if (this.status === 'lost' || this.status === 'won') return
    const players = this.players
    // Буферизуем короткие нажатия даже во время удара и в конце предыдущего приёма.
    for (const p of players) {
      const c = controls[p.player - 1] ?? idle
      for (const key of ['attack', 'jump', 'special', 'back', 'guard'] as const) {
        if (c[key]) p.queue[key] = this.time + .14
      }
      if (p.pose === 'down' && c.jump) {
        p.queue.jump = 0
        if (p.z > 0 && p.vz <= 0 && c.y < 0) p.landReady = true
      }
      if (c.x !== p.prevX) {
        p.charge = c.x !== 0 && p.tapX * c.x > this.time
        if (c.x) p.tapX = c.x * (this.time + .27)
      }
      if (c.y && c.y !== p.prevY) {
        if (p.tapY * c.y > this.time && !p.duration && !p.z && p.hp > 0) {
          p.set('roll', .32)
          p.rollDir = c.y
          p.safeUntil = Math.max(p.safeUntil, this.time + .27)
        }
        p.tapY = c.y * (this.time + .27)
      }
      p.prevX = c.x
      p.prevY = c.y
    }
    if (this.freeze > 0) {
      this.freeze -= dt
      return
    }
    this.time += dt
    const live = players.filter(p => p.hp > 0)
    const rear = Math.min(...live.map(p => p.x))
    const front = Math.max(...live.map(p => p.x))
    // В бою камера ждёт отстающего. На подходе и выходе ведущий может провести обоих.
    const leaving = this.status === 'exit' && live.some(p =>
      p.x >= this.cameraX + W - PAD - 26 && controls[p.player - 1]?.x > 0)
    this.cameraX = Math.max(this.cameraX, Math.min(SCROLL, front - W * .58,
      leaving || this.status === 'approach' ? SCROLL : rear - PAD, this.cameraX + 410 * dt))
    for (const a of this.fighters) {
      a.flash = Math.max(0, a.flash - 7 * dt)
      // Контрольная точка может содержать выбывшего напарника без таймера анимации.
      if (a.player && !a.lives && a.pose === 'dead' && (!a.duration || a.progress >= 1)) {
        a.hp = 0
        a.progress = 1
        this.confine(a)
        continue
      }
      if (a.player && a.hp > 0) a.energy = Math.min(100, a.energy + dt * this.tuning.energy)
      a.age += dt
      a.progress = a.duration ? Math.min(1, a.age / a.duration) : (a.age / (a.pose === 'run' ? .33 : .55)) % 1
      if (a.entering) {
        if (this.time < a.walkAfter) continue
        a.set('walk')
        a.x += a.dir * 254 * dt
        if (a.dir > 0 ? a.x < this.cameraX + PAD : a.x > this.cameraX + W - PAD) continue
        a.entering = false
        a.walkAfter = this.time + .16
      }
      if (a.duration && a.progress >= 1 && a.pose !== 'grab') this.finish(a)
      if (a.player && (a.pose === 'jump' || a.pose === 'airkick' && !a.move?.leap) && a.doubleJump && a.queue.jump > this.time) {
        const c = controls[a.player - 1] ?? idle
        a.doubleJump = false
        a.queue.jump = 0
        a.set('jump')
        a.vx = c.x * 285
        a.vy = c.y * 140
        if (c.x) a.dir = sign(c.x)
        a.vz = Math.sqrt(Math.max(0, 153 - a.z) * 2640)
        this.effect('jump', a, 0, 0)
      }
      if (a.pose === 'dead' || a.pose === 'hurt' || a.pose === 'down') this.recoil(a, dt)
      else if (a.move) this.swing(a, dt)
      else if (a.pose === 'roll') {
        a.y += a.rollDir * 265 * dt
        if (!a.player) a.x += a.vx * dt
      }
      else if (a.pose === 'grab') this.grab(a, controls[a.player - 1] ?? idle)
      else if (!a.duration && a.pose !== 'held') {
        if (a.player) this.control(a, controls[a.player - 1] ?? idle, dt)
        else this.ai(a, live, dt)
      }
      if (a.pose === 'jump' || (a.pose === 'airkick' && !a.move?.leap)) {
        a.x += a.vx * dt
        a.y += a.vy * dt
        a.vz -= 1320 * dt
        a.z += a.vz * dt
        if (a.z <= 0) {
          a.z = 0
          a.set('idle')
        }
      }
      this.confine(a)
    }
    this.updateShots(dt)
    this.updateHazards(dt, live)
    this.separate()
    this.fighters = this.fighters.filter(a => a.player || a.hp > 0 || a.progress < 1)
    if (players.every(p => p.lives === 0 && p.progress >= 1)) this.status = 'lost'
    else if (this.status === 'approach' && live.some(p => p.hp && p.x >= ENCOUNTER_X)) {
      this.spawn(true)
    } else if (this.status === 'fight' && this.fighters.every(a => a.player) && players.some(p => p.lives)) {
      if (this.wave + 1 < this.scene.waves.length) {
        this.wave++
        this.spawn()
      } else {
        this.status = this.stage === streets[this.level].length - 1 ? 'won' : 'exit'
        this.hazards = []
        this.projectiles = []
        this.effect('clear', players[0])
      }
    } else if (leaving && this.cameraX >= SCROLL) {
      this.stage++
      this.wave = 0
      this.cameraX = 0
      this.items = []
      this.projectiles = []
      this.hazards = []
      for (const p of players) {
        p.x = p.player === 1 ? 173 : 300
        p.y = p.player === 1 ? 467 : 435
        p.dir = 1
        if (p.hp) {
          p.set('idle')
          p.z = 0
          p.charge = false
        }
      }
      this.beginSection()
    }
  }

  private confine(a: Actor) {
    a.x = clamp(a.x, this.cameraX + PAD, this.cameraX + W - PAD)
    a.y = clamp(a.y, TOP, BOTTOM)
  }

  private separate() {
    const solid = (a: Actor) => a.hp && !a.z && !a.entering && !a.captive &&
      a.pose !== 'held' && a.pose !== 'roll' && a.pose !== 'down' && a.pose !== 'dash'
    for (let i = 0; i < this.fighters.length; i++) {
      const a = this.fighters[i]
      if (!solid(a)) continue
      for (let j = i + 1; j < this.fighters.length; j++) {
        const b = this.fighters[j]
        if (!solid(b)) continue
        const dx = b.x - a.x, dy = b.y - a.y
        const allies = a.player && b.player
        const gap = allies ? 101 : 76
        if (Math.abs(dx) >= gap || Math.abs(dy) >= (allies ? 36 : 27)) continue
        const push = sign(dx) * Math.min(allies ? 1.65 : 4.5, (gap - Math.abs(dx)) / 2)
        a.x -= push
        b.x += push
        if (!!a.player === !!b.player) {
          a.y -= sign(dy) * .93
          b.y += sign(dy) * .93
        }
        this.confine(a)
        this.confine(b)
      }
    }
  }

  private finish(a: Actor) {
    if (a.pose === 'dead') {
      if (!a.player || a.lives === 0) return
      a.hp = a.maxHp
      a.energy = 100
      a.x = this.cameraX + (a.player === 1 ? 390 : 570)
      a.y = 465
      a.safeUntil = this.time + 2.25
      this.effect('heal', a)
    }
    if (a.pose === 'down') a.safeUntil = this.time + (a.player ? .75 : .13)
    if (a.pose === 'windup') {
      this.enemyAttack(a)
      return
    }
    if (!a.player && a.move) {
      a.z = 0
      if (a.move.follow) {
        const closest = this.players.filter(p => p.hp).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0]
        if (closest) {
          a.dir = sign(closest.x - a.x)
          this.windup(a, a.move.follow)
          return
        }
      }
      if (a.kind === 'ninja' || a.kind === 'lady' || a.kind === 'agent') {
        a.set('roll', .29)
        a.rollDir = a.y < 450 ? 1 : -1
        a.vx = a.dir * (a.kind === 'ninja' ? 485 : -291)
        a.safeUntil = this.time + .16
        return
      }
    }
    if (a.pose === 'back') a.dir = sign(-a.dir)
    a.vx = a.vy = a.vz = a.z = 0
    a.thrownBy = a.launchedBy = undefined
    a.set('idle')
  }

  private control(a: Actor, c: Controls, dt: number) {
    const q = a.queue
    const attack = q.attack > this.time || c.attackHeld
    const wrestler = a.kind === 'boris', acrobat = a.kind === 'lev'
    if (a.pose === 'jump') {
      if (attack) {
        q.attack = 0
        const damage = acrobat ? 21 : wrestler ? 26 : 23
        a.start({ pose: 'airkick', duration: 1.1, damage: damage + (a.assisted ? 30 : 0),
          reach: acrobat ? 181 : 161, push: a.assisted ? 229 : 138, advance: 0,
          ...(acrobat ? { signature:true, hits:[0,.28,.54], leadDamage:a.assisted?18:11 } : {}) })
        this.effect('swing', a)
      }
      return
    }
    const near = (i: Item) => Math.abs(i.x - a.x) < 64 && Math.abs(i.y - a.y) < 33
    const food = this.items.find(i => i.kind === 'food' && near(i))
    if (food && a.hp < a.maxHp) {
      const meal = food.food ?? 'burger'
      const heal = Math.min(a.maxHp - a.hp, meals[meal].hp)
      a.hp += heal
      this.items.splice(this.items.indexOf(food), 1)
      this.effects.push({ kind: 'heal', x: a.x, y: a.y - 130, heal, food: meal })
    }
    if (c.x && (q.back <= this.time || a.weapon)) a.dir = sign(c.x)
    const hpCost = a.energy === 100 ? 0 : Math.round(15 - a.energy / 10)
    if (q.special > this.time && a.hp > hpCost) {
      q.special = 0
      a.energy = 0
      a.hp -= hpCost
      const move = special(a.kind as Hero, !!c.x)
      a.safeUntil = Math.max(a.safeUntil, this.time + move.duration * .8)
      a.start(move)
      this.effect('special', a)
    } else if (q.jump > this.time) {
      q.jump = 0
      a.set('jump')
      const partner = this.fighters.find(b => b !== a && b.player && b.hp && !b.z &&
        (b.pose === 'guard' || (!b.duration && b.queue.guard > this.time)) &&
        Math.abs(b.x - a.x) < 169 && Math.abs(b.y - a.y) < 46)
      a.assisted = !!partner
      a.doubleJump = acrobat || this.level >= 5
      a.vx = c.x * (a.charge || partner ? 400 : acrobat ? 310 : 245)
      a.vy = c.y * 116
      a.vz = partner ? 641 : acrobat ? 618 : wrestler ? 475 : a.kind === 'kira' ? 569 : 535
      if (partner) {
        partner.energy = Math.min(100, partner.energy + 12)
        this.effect('special', partner)
      }
      this.effect('jump', a, 0, 0)
    } else if (q.back > this.time) {
      q.back = 0
      if (a.weapon) {
        a.start({ pose: 'throw', duration: .49, damage: arms[a.weaponKind].thrown,
          reach: 0, push: 0, advance: 0, shot: a.weaponKind, hits:[.40] })
      } else {
        a.dir = sign(-a.dir)
        a.start({ pose: 'back', duration: .36, damage: 18, reach: 152, push: 112, advance: 4 })
      }
    } else if (a.charging === 1 && !c.attackHeld) {
      q.attack = q.guard = 0
      a.chain = 0
      const kick = acrobat || a.kind === 'kira'
      a.start({ pose: kick ? 'kick' : 'cross', duration: wrestler ? .5 : .41, charged:true,
        damage: wrestler ? 56 : kick ? 42 : 46, reach: kick ? 186 : 168, push: 231, advance: 46 })
    } else if (c.guardHeld || q.guard > this.time) {
      if (a.pose !== 'guard' && this.time >= a.parryReady) {
        a.parryUntil = this.time + .15
        a.parryReady = this.time + .56
      }
      a.set('guard')
      if (c.guardHeld && c.attackHeld && !a.weapon) {
        q.attack = 0
        a.charging = Math.min(1, a.charging + dt / .4)
        if (a.charging > 1 - 1e-8) a.charging = 1
      } else a.charging = 0
    } else if (attack) {
      const weapon = !a.weapon && this.items.find(i => i.kind in arms && near(i))
      q.attack = 0
      if (weapon) {
        this.items.splice(this.items.indexOf(weapon), 1)
        a.weaponKind = weapon.kind as Weapon
        a.weapon = weapon.uses ?? arms[a.weaponKind].uses
        a.set('grab', .16)
        this.effect('grab', a, 0, -40)
      } else if (a.weapon) {
        a.charge = false
        a.start(arms[a.weaponKind].swing)
      } else if (a.charge) {
        a.charge = false
        a.start(rush[a.stars])
        if (a.stars) a.safeUntil = Math.max(a.safeUntil, this.time + .17 + .065 * a.stars)
      } else {
        const chain = combo[a.kind as Hero]
        if (this.time > a.linkUntil) a.chain = 0
        a.start(chain[a.chain])
        a.linkUntil = this.time + chain[a.chain].duration + .29
        a.chain = (a.chain + 1) % chain.length
      }
    } else {
      const speed = stats[a.kind].speed * (a.charge ? 1.68 : 1)
      a.x += c.x * speed * dt
      a.y += c.y * 151 * dt
      a.set(a.charge ? 'run' : (c.x || c.y) ? 'walk' : 'idle')
      if (c.x && !a.charge && !a.weapon) {
        const victim = this.fighters.find(b => !b.player && !b.entering && !isBoss(b.kind) && b.hp > 0 &&
          b.safeUntil <= this.time && (b.pose === 'idle' || b.pose === 'walk' || b.pose === 'hurt' ||
          b.pose === 'guard' || (wrestler && b.pose === 'windup')) &&
          Math.abs(a.y - b.y) < (wrestler ? 35 : 23) && (b.x - a.x) * a.dir >= 0 && Math.abs(a.x - b.x) < (wrestler ? 118 : 80))
        if (victim) {
          a.captive = victim
          a.set('grab', 1)
          victim.set('held')
          this.effect('grab', victim)
          this.grab(a, c)
        }
      }
    }
  }

  private grab(a: Actor, c: Controls) {
    const b = a.captive
    if (!b) {
      if (a.progress >= 1) a.set('idle')
      return
    }
    if (a.vault !== undefined) {
      // У края сцены сдвигаем точку опоры, оставляя место для приземления.
      const t = a.vault = Math.min(1, a.age / .38)
      const u = .5 - .5 * Math.cos(t * Math.PI)
      const start = a.vaultStart + a.dir * 83
      const pivot = clamp(start, this.cameraX + PAD + 83, this.cameraX + W - PAD - 83)
      b.x = start + (pivot - start) * u
      a.x = b.x + a.dir * (2 * u - 1) * 83
      a.z = Math.sin(t * Math.PI) * 128
      b.dir = sign(a.x - b.x)
      if (t >= 1) {
        a.vault = undefined
        a.dir = sign(-a.dir)
        a.z = 0
      }
      return
    }
    a.x = clamp(a.x, this.cameraX + PAD + (a.dir < 0 ? 83 : 0), this.cameraX + W - PAD - (a.dir > 0 ? 83 : 0))
    b.x = a.x + a.dir * 83
    b.y = a.y + 2
    b.dir = sign(-a.dir)
    this.confine(b)
    if (a.knee && a.age >= .23) a.knee = false
    if (a.age < .11 || a.knee) return
    if (!a.vaulted && a.queue.jump > this.time) {
      a.queue.jump = 0
      a.age = a.progress = 0
      a.vaulted = true
      a.vault = 0
      a.vaultStart = a.x
      this.effect('jump', a, 0, 0)
      return
    }
    if (a.knees < 2 && a.queue.guard > this.time) {
      a.queue.guard = 0
      a.age = a.progress = 0
      a.knee = true
      a.knees++
      this.damage(a, b, a.kind === 'boris' ? 16 : 10, 0, a.dir, 'knee')
      return
    }
    if (a.progress < 1 && a.queue.attack <= this.time && !c.attackHeld) return
    a.queue.attack = 0
    a.captive = undefined
    a.dir = sign(c.x || -a.dir)
    a.set('throw', .36)
    a.safeUntil = Math.max(a.safeUntil, this.time + .31)
    b.x = a.x + a.dir * 51
    this.damage(a, b, a.kind === 'boris' ? 68 : 32, a.kind === 'boris' ? 465 : 358, a.dir)
    b.thrownBy = a
    b.vy = c.y * 191
  }

  // Для обхода нужен напарник впереди и свободное место по другую сторону героя.
  private canFlank(a: Actor, target: Actor, distance: number) {
    let covered = false
    for (const b of this.fighters) {
      if (b === a || b.player || !b.hp || b.entering || b.pose === 'held' || b.pose === 'down') continue
      if (b.flankUntil > this.time && b.flankTarget === target) return false
      const gap = (target.x - b.x) * a.dir
      if (gap < 0 && gap > -220) return false
      if (gap > 0 && gap < distance - 20 && b.flankUntil <= this.time) covered = true
    }
    return covered
  }

  private ai(a: Actor, players: Actor[], dt: number) {
    const targets = players.filter(p => p.hp && p.pose !== 'down')
    if (!targets.length || this.time < a.walkAfter) {
      a.set('idle')
      return
    }
    const distance = (p: Actor) => Math.abs(p.x - a.x) + 2 * Math.abs(p.y - a.y)
      + (p.player === 1 + a.id % 2 ? 0 : 98)
    // Во время обхода напарник может оказаться ближе. Заканчиваем манёвр у выбранного героя.
    const target = a.flankTarget && a.flankUntil > this.time && targets.includes(a.flankTarget)
      ? a.flankTarget : targets.reduce((best, p) => distance(p) < distance(best) ? p : best)
    const dx = target.x - a.x, dy = target.y - a.y
    if (dx) a.dir = sign(dx)
    const ready = this.time >= a.ready
    const plan = tactic(a.kind, a.strikes, a.phase2, a.skin, a.weapon > 0)
    const speed = stats[a.kind].speed * this.tuning.pace * (a.phase2 ? 1.28 : 1)
    // Агент держит дистанцию, пока готовится бросить нож.
    if (this.difficulty !== 'easy' && flankers.has(a.kind) && !plan.move.shot) {
      const room = (dir: Dir) => dir > 0 ? this.cameraX + W - PAD - target.x : target.x - this.cameraX - PAD
      if (this.time >= a.flankReady && Math.abs(dx) > 110 && Math.abs(dx) < 315 && room(a.dir) > 110 &&
        this.canFlank(a, target, Math.abs(dx))) {
        a.flankTarget = target
        a.flankUntil = this.time + 2.4
        a.flankReady = this.time + 5.2
        a.flankY = target.y < 450 ? BOTTOM : TOP
        a.flankDir = a.dir
      }
      if (a.flankTarget === target && this.time < a.flankUntil && room(a.flankDir) >= 95 &&
        dx * a.flankDir > -95 && Math.abs(a.flankY - target.y) > 34) {
        const offset = a.flankY - a.y
        a.dir = a.flankDir
        if (Math.abs(dx) > 85 || Math.abs(dy) > 32)
          a.x += a.dir * speed * (Math.abs(offset) > 34 ? .67 : 1.49) * dt
        if (Math.abs(offset) > 3) a.y += sign(offset) * speed * .95 * dt
        a.set('run')
        return
      }
      a.flankTarget = undefined
      a.flankUntil = 0
    }
    // Враг блокирует видимое продолжение серии. Захват или удар в прыжке обходят блок.
    const defensive = a.kind === 'boxer' || a.kind === 'guard' || a.kind === 'kungfu' || a.kind === 'agent'
    if (this.difficulty !== 'easy' && defensive && this.time >= a.guardReady &&
        target.move && target.chain !== 1 && target.dir !== a.dir && Math.abs(dx) < 191 && Math.abs(dy) < 38) {
      a.set('guard')
      return
    }
    // Общий интервал между замахами даёт герою окно для ответа даже в окружении.
    if (ready && this.time >= this.nextAttack && Math.abs(dx) <= plan.range && Math.abs(dy) < 27 && target.z < 45) {
      this.windup(a)
      return
    }
    if ((a.kind === 'guard' || a.kind === 'kungfu') && (!ready || this.time < this.nextAttack) && this.time >= a.guardReady &&
      Math.abs(dx) < 190 && Math.abs(dy) < 33 && this.time + .6 > a.ready) {
      a.set('guard')
      return
    }
    const ranged = plan.range > 300
    const gap = Math.abs(dx) - (ready ? plan.range - 17 : ranged ? 239 : plan.range + 47)
    const walk = gap > 2 || (gap < -18 && !ready)
    if (walk) a.x += a.dir * sign(gap) * speed * dt
    if (Math.abs(dy) > 8) a.y += sign(dy) * speed * .55 * dt
    a.set(walk || Math.abs(dy) > 8 ? 'walk' : 'idle')
  }

  private windup(a: Actor, follow?: Intent) {
    a.intent = follow ?? tactic(a.kind, a.strikes++, a.phase2, a.skin, a.weapon > 0)
    a.stagger = 0
    a.set('windup', a.intent.windup * this.tuning.warning)
    const pause = this.players.filter(p => p.hp).length > 1 ? .44 : .72
    this.nextAttack = this.time + (pause - this.level * .015) * this.tuning.interval
  }

  private enemyAttack(a: Actor) {
    const plan = a.intent ?? tactic(a.kind, a.strikes, a.phase2, a.skin, a.weapon > 0)
    a.start(plan.move)
    if (plan.move.wide) this.effect('special', a)
    a.ready = this.time + plan.move.duration + plan.recovery * this.tuning.recovery * (a.phase2 ? .77 : .93)
  }

  private canHit(a: Actor | undefined, b: Actor) {
    if (a === b || b.entering || b.hp <= 0 || b.safeUntil > this.time) return false
    return !a || !!a.player !== !!b.player || (!!a.player && this.friendlyFire)
  }

  private launch(a: Actor, move: Move) {
    const kind = move.shot!
    const wave = kind === 'wave', grenade = kind === 'grenade'
    let speed = wave ? 423 : a.player ? 737 : 512
    let drift = 0
    if (grenade) {
      // Точка падения фиксируется при броске. После него можно уйти из зоны взрыва.
      const target = this.fighters.filter(b => this.canHit(a, b) && (b.x - a.x) * a.dir > 0 &&
        Math.abs(b.x - a.x) < 510 && Math.abs(b.y - a.y) < 47)
        .sort((b, c) => Math.abs(b.x - a.x) - Math.abs(c.x - a.x))[0]
      speed = (target ? Math.max(57, Math.abs(target.x - a.x)) : 332) / .64
      drift = target ? (target.y - a.y) / .64 : 0
    }
    for (const spread of move.fan ? [-87,0,87] : [0]) {
      this.projectiles.push({ id: ++this.seq, kind, owner: a, damage: move.damage, age: 0,
        x: a.x, y: a.y, z: wave ? 22 : 120, dir: a.dir, speed, drift: drift + spread })
    }
    if (a.player) a.weapon = 0
    a.fired = true
  }

  private updateShots(dt: number) {
    this.projectiles = this.projectiles.filter(s => {
      s.age += dt
      s.x += s.dir * s.speed * dt
      s.y += s.drift * dt
      if (s.kind === 'grenade') {
        s.x = clamp(s.x, this.cameraX + PAD, this.cameraX + W - PAD)
        const t = s.age / .64
        s.z = 120 + 245 * t - 365 * t * t
        if (t < 1) return true
        this.hazards.push({ id: ++this.seq, kind: 'blast', x: s.x, y: clamp(s.y, TOP, BOTTOM),
          radius: 155, progress: 0, owner: s.owner, damage: s.damage, duration: .66, hit: new Set() })
        return false
      }
      if (s.x < this.cameraX - 40 || s.x > this.cameraX + W + 40 || s.y < TOP - 31 || s.y > BOTTOM + 31) return false
      for (const b of this.fighters) {
        if (!this.canHit(s.owner, b) || b.pose === 'down' || Math.abs(b.x - s.x) > 47 ||
          Math.abs(b.y - s.y) > 26 || s.z < b.z || s.z > b.z + 209) continue
        const reflect = b.pose === 'guard' && b.dir !== s.dir && b.parryUntil > this.time
        this.damage(s.owner, b, s.damage, s.kind === 'knife' ? 0 : 155, s.dir, 'shot')
        if (!reflect) return false
        s.dir = b.dir
        s.owner = b
        s.drift *= -1
        return true
      }
      return true
    })
  }

  private updateHazards(dt: number, live: Actor[]) {
    if (!this.practice && this.status === 'fight' && this.level >= 2 && this.time >= this.nextHazard && live.length) {
      const kinds = ['shock','blast','fire','steam','shock','fire'] as const
      const p = live[(this.wave + this.stage) % live.length]
      this.hazards.push({ id: ++this.seq, kind: kinds[this.level - 2], x: p.x, y: p.y, radius: 113,
        progress: 0, damage: 8 + Math.floor(this.level / 2), duration: 1.84, hit: new Set() })
      this.nextHazard = this.time + (10.3 - this.level * .35) * this.tuning.interval
    }
    this.hazards = this.hazards.filter(zone => {
      const warning = zone.progress < .75
      zone.progress += dt / zone.duration
      if (zone.progress < .75) return true
      if (warning) this.effects.push({ kind: 'break', x: zone.x, y: zone.y - 20 })
      for (const b of this.fighters) {
        if (!this.canHit(zone.owner, b) || b.z > 46 || b.pose === 'down' || zone.hit.has(b.id)) continue
        if (Math.hypot(b.x - zone.x, (b.y - zone.y) * 2.45) > zone.radius) continue
        zone.hit.add(b.id)
        const amount = !zone.owner && !b.player ? zone.damage * 2 : zone.damage
        this.damage(zone.owner, b, amount, zone.owner ? 185 : 79, sign(b.x - zone.x), 'hazard')
      }
      return zone.progress < 1
    })
  }

  private swing(a: Actor, dt: number) {
    const m = a.move!
    const air = m.pose === 'airkick' && !m.leap
    const start = m.hits?.[0] ?? (air ? 0 : m.pose === 'dash' || m.pose === 'special' ? .15 : m.pose === 'throw' ? .4 : .27)
    const end = air ? 1 : m.wide || m.pose === 'dash' || m.leap ? .83 : .69
    // За активный отрезок удара проходим ровно заданную дистанцию.
    const advance = (p: number) => clamp(p / end, 0, 1)
    let step = m.advance * (advance(a.progress) - advance(a.progress - dt / m.duration))
    if (a.player && (m.advance < 70 || (m.tier ?? 0) >= 2 || m.signature && !m.wide)) {
      for (const b of this.fighters) {
        const gap = (b.x - a.x) * a.dir
        if (!b.player && b.hp && !b.entering && gap > 0 && Math.abs(b.y - a.y) < 32)
          step = Math.min(step, Math.max(0, gap - 88))
      }
    }
    a.x += a.dir * step
    if (m.leap) a.z = Math.sin(a.progress * Math.PI) * m.leap
    if (a.progress < start || a.progress > end) return
    // У каждого контакта отдельное окно. Цель может получить удар один раз за каждую фазу.
    const hits = m.hits
    let index = 0
    if (hits) {
      while (index + 1 < hits.length && hits[index + 1] <= a.progress) index++
      if (hits.length > 1 && a.progress - hits[index] > .17) return
    }
    if (a.hitIndex !== index) {
      a.hitIndex = index
      a.touched.clear()
      if (start || index > 0) this.effect('swing', a, a.dir * 80)
    }
    const finisher = !hits || index === hits.length - 1
    if (m.shot && !a.fired) this.launch(a, m)
    if (!m.reach) return
    const reaches = (target: Actor | Item) => {
      const x = (target.x - a.x) * a.dir
      const depth = m.wide ? (a.kind === 'boris' ? 73 : 52) : m.pose === 'swing' ?
        (a.attackWeapon === 'knife' ? 29 : a.attackWeapon === 'katana' ? 53 : 42) : 34
      return !a.touched.has(target.id) && x >= (m.wide ? -m.reach : m.tier === 1 ? -86 : -18) && x <= m.reach &&
        Math.abs(target.y - a.y) < depth
    }
    const contact = (id: number) => {
      if (a.player && m.pose === 'swing' && a.touched.size === 0 && --a.weapon === 0) this.effect('break', a)
      a.touched.add(id)
    }
    for (const b of this.fighters) {
      if (!this.canHit(a, b) || !reaches(b)) continue
      if (b.pose === 'down' && !(b.z > 0 && b.launchedBy && a.player && b.juggles < 2 &&
        (b.launchedBy !== a || (this.level >= 2 && !b.juggles)))) continue
      if (b.z - a.z > (m.low ? 28 : 84) || a.z - b.z > (air ? 160 : m.leap ? 122 : 94)) continue
      if (b.pose === 'held' && b === a.captive) continue
      contact(b.id)
      // Первый звёздный рывок меняет сторону. На следующих ступенях герой удерживает цель до финишера.
      const direction = m.tier === 1 ? sign(-a.dir) : m.wide ? sign(b.x - a.x) : a.dir
      this.damage(a, b, finisher ? m.damage : m.leadDamage ?? m.damage, finisher ? m.push : 0, direction)
      if (a.move !== m) return
    }
    if (!a.player || a.z > 57) return
    for (const i of this.items) {
      if (i.kind !== 'crate' || !reaches(i)) continue
      contact(i.id)
      i.kind = 'food'
      this.effects.push({ kind: 'break', x: i.x, y: i.y - 44, container: i.container, food: i.food })
    }
  }

  private release(a: Actor) {
    if (a.captive) {
      a.captive.set('hurt', .28)
      a.captive = undefined
    }
    if (a.pose === 'held') {
      const holder = this.fighters.find(b => b.captive === a)
      if (holder) {
        holder.captive = undefined
        // Если напарник выбил цель во время переворота, герой завершает дугу самостоятельно.
        if (holder.vault !== undefined && holder.z > 0) {
          holder.vx = holder.dir * 166
          holder.vy = 0
          holder.vz = (.5 - holder.vault) * 523
          holder.assisted = holder.doubleJump = false
          holder.set('jump')
        } else holder.set('idle')
      }
    }
  }

  private damage(a: Actor | undefined, b: Actor, damage: number, push: number, dir: Dir,
    source: 'melee' | 'shot' | 'hazard' | 'body' | 'knee' = 'melee') {
    if (b.player && !a?.player) damage = Math.round(damage * this.tuning.damage)
    const pierce = a && (a.pose === 'airkick' || a.pose === 'special' || a.pose === 'dash' ||
      a.attackWeapon === 'plank' || a.attackWeapon === 'pipe')
    if (b.pose === 'guard' && b.dir !== dir && source !== 'hazard' &&
      (b.player || (!pierce && source === 'melee'))) {
      this.effect('parry', b, 49 * b.dir)
      this.freeze = .035
      if (!b.player) {
        b.guardReady = this.time + 1.65
        if (b.kind === 'kungfu' || (b.kind === 'boxer' && this.time >= b.ready)) this.windup(b)
        else b.set('idle')
      } else if (b.parryUntil > this.time) {
        b.parryUntil = 0
        b.energy = Math.min(100, b.energy + 20)
        b.safeUntil = Math.max(b.safeUntil, this.time + .38)
        if (a && source === 'melee') {
          a.set('hurt', .78)
          a.vx = -dir * 115
          a.vy = a.vz = a.z = 0
          if (b.kind === 'mark' && !b.weapon && !a.player) {
            b.start(counter)
            b.chain = 0
          }
        }
        this.freeze = .074
      } else {
        b.x += dir * 22
        this.confine(b)
      }
      return
    }
    const keepHold = source === 'knee' && b.hp > damage
    if (!keepHold) this.release(b)
    const boss = isBoss(b.kind)
    // Тяжеловес выдерживает один лёгкий удар на замахе. Сильный удар сразу срывает замах.
    const braced = (b.kind === 'brute' || b.kind === 'big') && b.pose === 'windup' &&
      !b.stagger && !push && this.difficulty !== 'easy' && source === 'melee'
    if (braced) b.stagger++
    const armor = boss && (b.pose === 'windup' || !!b.move)
    const shield = b.kind === 'armor' && !b.phase2 && b.dir !== dir && source === 'melee' && !pierce
    const points = Math.min(b.hp, shield ? Math.ceil(damage * .52) : armor ? Math.ceil(damage * .65) : damage)
    b.hp -= points
    b.flash = 1
    b.chain = 0
    b.flankTarget = undefined
    b.flankUntil = 0
    b.charge = false
    b.thrownBy = undefined
    if (b.weapon) {
      this.item(b.weaponKind, clamp(b.x - dir * 46, this.cameraX + PAD, this.cameraX + W - PAD), b.y, b.weapon)
      b.weapon = 0
    }
    if (a?.player && !b.player) {
      const score = a.score + points * 5 + (!b.hp ? boss ? 1500 : 125 : 0)
      const earned = Math.floor(score / 2000) - Math.floor(a.score / 2000)
      a.stars = Math.min(3, a.stars + earned)
      a.score = score
      if (a.pose !== 'special') a.energy = Math.min(100, a.energy + 1)
    }
    if (boss && !b.phase2 && b.hp > 0 && b.hp <= b.maxHp / 2) {
      b.phase2 = true
      b.ready = this.time
      this.effect('special', b)
      this.reinforce(b)
    }
    if (!b.hp) {
      if (b.kind === 'twins') {
        const twin = this.fighters.find(f => f.kind === 'twins' && f.hp)
        if (twin && !twin.phase2) {
          twin.phase2 = true
          twin.ready = this.time
          this.effect('special', twin)
          this.reinforce(twin)
        }
      }
      b.lives = Math.max(0, b.lives - 1)
      b.stars = Math.max(0, b.stars - 1)
      this.effect('ko', b)
    }
    const falling = push > 0 || !b.hp || b.z > 0
    this.freeze = Math.max(this.freeze, falling ? .074 : .036)
    const stab=source==='melee' && a?.attackWeapon==='knife'
    this.effect(falling ? 'heavy' : 'hit', b, dir * (stab ? 8 : -27), stab ? -164 : -130, a?.player && !b.player ? a.player : undefined)
    if (keepHold || ((armor || braced) && b.hp)) return
    b.dir = sign(-dir)
    // Даже при поочерёдных сериях двух героев босс успевает ответить.
    if (boss && b.hp && ++b.stagger >= 3) {
      b.z = 0
      this.windup(b)
      return
    }
    b.juggles = b.pose === 'down' ? b.juggles + 1 : 0
    b.launchedBy = falling ? a : undefined
    b.set(!b.hp ? 'dead' : falling ? 'down' : 'hurt', !b.hp ? .88 : falling ? .73 : b.player ? .26 : .4)
    b.vx = dir * (falling ? Math.max(push, 98) * (boss ? 1.6 : 3.17) : 87)
    b.vy = 0
    b.vz = falling ? (push > 300 ? 467 : a?.player && this.level >= 2 ? 394 : 328) : 0
    // С третьего уровня завершающий удар серии поднимает противника почти вертикально.
    if (b.hp && push && a?.player && source === 'melee' && (
      a.dashTier === 3 || a.kind === 'mark' && a.signature ||
      this.level >= 2 && (a.pose === 'kick' || a.pose === 'cross') && a.kind !== 'boris')) {
      b.vx = dir * 96
      b.vz = a.dashTier === 3 || a.kind === 'mark' ? 470 : 408
    }
    if (b.player) b.safeUntil = Math.max(b.safeUntil, this.time + .51)
  }

  private recoil(a: Actor, dt: number) {
    const drag = Math.max(0, 1 - a.age / .64)
    a.x += a.vx * drag * dt
    a.y += a.vy * dt * drag
    a.vz -= 1440 * dt
    a.z = Math.max(0, a.z + a.vz * dt)
    if (a.landReady && a.z === 0) {
      this.finish(a)
      this.effect('parry', a, 0, -13)
      return
    }
    // Враг в полёте может сбить нескольких противников. Каждого учитываем один раз.
    const owner = a.thrownBy
    if (!owner || a.z <= 0) return
    for (const b of this.fighters) {
      if (a === b || !this.canHit(owner, b) || a.touched.has(b.id) ||
        b.pose === 'down' || Math.abs(b.x - a.x) > 78 || Math.abs(b.y - a.y) > 38) continue
      a.touched.add(b.id)
      this.damage(owner, b, owner.kind === 'boris' ? 47 : 21, 136, sign(a.vx), 'body')
    }
  }
}
