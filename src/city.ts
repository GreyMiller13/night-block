import Phaser from 'phaser'
import { asset } from './assets'

const plates = [
  ['orbita', 'passage', 'alley', 'parking', 'hideout'],
  ['club', 'cloakroom', 'dance', 'backstage', 'lounge'],
  ['metro', 'underpass', 'platform', 'depot', 'carriage'],
  ['harbor', 'fishmarket', 'containers', 'drydock', 'deck'],
  ['market', 'dragonbridge', 'restaurant', 'teacourt', 'ring'],
  ['assembly', 'line', 'presses', 'boiler', 'foundry'],
  ['fountain', 'gallery', 'slots', 'vault', 'roulette'],
  ['lobby', 'security', 'elevator', 'penthouse', 'helipad'],
] as const
type Plate = typeof plates[number][number]
type Graphics = Phaser.GameObjects.Graphics
const width = 960
const height = 540
const travel = 320
const pan = 96
const rainy = new Set<Plate>(['orbita', 'alley', 'parking', 'hideout', 'club', 'harbor',
  'fishmarket', 'containers', 'drydock', 'deck', 'market', 'dragonbridge'])

// Координаты света и эффектов заданы в пикселях кадров, кроме трёх
// исходных сцен первого района, размеченных на холсте 960 × 540.
type Light = [x: number, y: number, w: number, h: number, color: number]
const lights: Record<Plate, Light[]> = {
  passage: [[161, 108, 136, 141, 0xff0089], [528, 115, 76, 80, 0xffb54b], [923, 76, 138, 106, 0xff9524]],
  parking: [[146, 337, 67, 37, 0xffb441], [215, 337, 50, 37, 0xff9f40],
    [455, 73, 230, 198, 0x78baff], [908, 191, 118, 135, 0x0affff]],
  cloakroom: [[194, 164, 64, 130, 0xff9932], [530, 121, 205, 122, 0xff25ca],
    [862, 164, 64, 130, 0xff9932], [991, 70, 165, 42, 0x00caff]],
  backstage: [[103, 93, 179, 62, 0xffaf3e], [282, 102, 160, 62, 0xffaf3e],
    [631, 283, 179, 98, 0xaf38ff], [848, 70, 89, 134, 0xffab42]],
  underpass: [[229, 118, 69, 84, 0xffb54a], [382, 116, 173, 66, 0x24eeff],
    [657, 116, 173, 66, 0x24eeff], [997, 251, 128, 198, 0x34adff]],
  depot: [[137, 306, 163, 63, 0xff9421], [309, 306, 163, 63, 0xff9421],
    [635, 151, 110, 110, 0x4ab6ff], [838, 69, 114, 55, 0xffb947]],
  fishmarket: [[226, 127, 202, 117, 0x00ddff], [114, 222, 155, 74, 0xff9517],
    [397, 238, 127, 76, 0xffac20], [648, 207, 89, 65, 0xffc244]],
  drydock: [[409, 271, 143, 97, 0xff9f1f], [735, 271, 143, 97, 0xff9f1f], [931, 326, 132, 119, 0x00caff]],
  dragonbridge: [[277, 87, 136, 147, 0xff3316], [748, 48, 180, 161, 0x97ceff],
    [457, 261, 70, 85, 0xffaf27], [746, 261, 70, 85, 0xffaf27]],
  teacourt: [[284, 193, 103, 137, 0xff9517], [513, 255, 147, 155, 0x1afafa], [670, 193, 103, 137, 0xff9517]],
  line: [[640, 180, 187, 143, 0x26afff], [132, 299, 76, 68, 0xff841b]],
  boiler: [[539, 234, 227, 188, 0xff5100], [339, 45, 80, 91, 0xffa721], [753, 45, 80, 91, 0xffa721]],
  gallery: [[532, 35, 285, 117, 0xffb325], [544, 188, 83, 134, 0xffb44e], [149, 239, 140, 180, 0xffb434]],
  vault: [[328, 75, 96, 93, 0xff1616], [733, 75, 96, 93, 0xff1616], [530, 225, 133, 140, 0xffb332]],
  security: [[530, 163, 377, 168, 0x00e1ff], [264, 158, 158, 125, 0x009dff], [782, 158, 158, 125, 0x009dff]],
  penthouse: [[588, 193, 249, 146, 0xff7926], [707, 244, 98, 74, 0xfecc40], [200, 145, 57, 136, 0xffb737]],
  orbita: [[220, 130, 300, 112, 0xff3d24], [170, 175, 140, 62, 0xffbb4e],
    [889, 309, 72, 42, 0xffc359], [942, 309, 72, 42, 0xffc359]],
  alley: [[172, 192, 119, 62, 0xe64bff], [753, 157, 145, 58, 0x11ffff],
    [897, 168, 80, 107, 0xff9f28], [105, 78, 70, 120, 0xffab44]],
  hideout: [[509, 79, 212, 192, 0xff1a25], [313, 224, 52, 126, 0xff2136],
    [706, 224, 52, 126, 0xff2136], [280, 95, 92, 83, 0x1acdff],
    [742, 95, 92, 83, 0x1acdff]],
  club: [[322, 55, 199, 205, 0xff1dae], [177, 42, 99, 182, 0x25c6ff], [702, 296, 64, 28, 0xffaa34]],
  dance: [[448, 63, 180, 160, 0xc653ff], [448, 253, 120, 96, 0xff29a5]],
  lounge: [[670, 17, 180, 171, 0xffd77e], [140, 143, 143, 146, 0xff8800], [857, 226, 50, 45, 0xffb763]],
  metro: [[185, 97, 135, 101, 0xff0a14], [410, 43, 210, 47, 0x7affcc], [726, 297, 60, 42, 0xffac20]],
  platform: [146, 461, 719].map(x => [x, 72, 118, 76, 0xffb630]),
  carriage: [138, 443, 754].map(x => [x, 0, 213, 97, 0x78edff]),
  harbor: [[205, 113, 78, 81, 0xffb037], [661, 183, 153, 113, 0xff9525], [824, 180, 123, 94, 0xffb428]],
  containers: [[300, 25, 167, 127, 0x8edaff], [512, 122, 74, 67, 0x77c8ff], [854, 55, 74, 82, 0x87a9ff]],
  deck: [[208, 45, 141, 118, 0x75baff], [104, 283, 77, 65, 0xffb330], [361, 282, 89, 73, 0xffb330], [791, 194, 80, 74, 0xff9816]],
  market: [[47, 87], [157, 106], [332, 48], [574, 55], [717, 14]].map(([x, y]) => [x, y, 127, 113, 0xff4212]),
  restaurant: [73, 173, 725, 826].map(x => [x, x < 100 || x > 800 ? 110 : 70, 133, 154, 0xff6804]),
  ring: [141, 449, 761].map(x => [x, 28, 116, 95, 0xffca78]),
  assembly: [[542, 215, 136, 115, 0x4abaff], [295, 88, 154, 55, 0x91ceff], [590, 87, 154, 55, 0x91ceff]],
  presses: [[448, 261, 178, 51, 0xff7c14], [161, 282, 90, 43, 0xff881a], [736, 282, 90, 43, 0xff881a]],
  foundry: [[275, 242, 260, 182, 0xff6904], [661, 162, 193, 172, 0xff5011], [573, 278, 115, 71, 0xff6a00]],
  fountain: [[151, 240, 150, 131, 0x45dfff], [561, 96, 100, 91, 0xff2010], [629, 96, 107, 107, 0xffad31]],
  slots: [64, 222, 383, 533, 691, 835].map((x, i) => [x, 191, 103, 93, [0xff163a, 0x5eff42, 0x487bff][i % 3]]),
  roulette: [[447, 50, 322, 217, 0xffbe41], [447, 207, 123, 83, 0xffb042]],
  lobby: [[402, 143, 194, 172, 0xffa90d], [709, 207, 117, 124, 0xffae33], [839, 207, 117, 124, 0xffae33]],
  elevator: [[453, 302, 342, 59, 0x329dff], [864, 156, 53, 117, 0x00baff]],
  helipad: [[505, 157, 347, 207, 0xffb461], [505, 350, 184, 71, 0xffb137]],
}

export function cityKeys(level: number): string[] {
  return [...plates[level]]
}

export function preloadCity(scene: Phaser.Scene, level = 0): void {
  for (const key of cityKeys(level)) {
    if (!scene.textures.exists(key)) scene.load.image(key, asset(`city/${key}.png`))
  }
}

function createHalos(scene: Phaser.Scene) {
  const key = 'city-halo'
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, 128, 128)!
    const ctx = texture.context
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    glow.addColorStop(0, '#fff')
    glow.addColorStop(0.5, 'rgba(255,255,255,0.36)')
    glow.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 128, 128)
    texture.refresh()
  }
  return Array.from({ length: Math.max(...Object.values(lights).map(group => group.length)) }, () =>
    scene.add.image(0, 0, key).setBlendMode(Phaser.BlendModes.ADD).setDepth(-999))
}

// Капля и расходящийся от неё круг живут в одном цикле.
// Фазы зависят только от времени сцены и не затрагивают генератор случайных чисел боя.
function rain(g: Graphics, t: number, near: boolean) {
  const count = near ? 8 : 123
  for (let i = 0; i < count; i++) {
    const cycle = t * (near ? 1.94 : 1.17) + i * 0.618
    const n = Math.floor(cycle)
    const phase = cycle - n
    const x = (137 * i + n * 283) % (width + (near ? travel : pan))
    const ground = (near ? 512 : 371) + (i * 43 + n * 71) % (near ? 56 : 170)
    const y = Math.round(ground - (0.77 - phase) * 750)
    if (phase < 0.77) {
      if (near && y < 105) continue
      const length = near ? 28 : 6 + i % 12
      const dx = Math.round((ground - y) * 0.047)
      g.lineStyle(1, 0xa8dfff, near ? 0.28 : 0.17 + (i % 5) * 0.04)
      g.lineBetween(x + dx, y, x + dx + length * 0.047, y - length)
    } else if (!near) {
      const age = (phase - 0.77) / 0.23
      const radius = 1 + Math.round(9 * age)
      g.fillStyle(0xbdeaff, 0.68 * (1 - age))
      g.fillRect(x - radius, ground, radius * 2, 1)
      g.fillRect(x - radius + 1, ground + 2, radius, 1)
      if (age < 0.45) {
        g.fillRect(x - radius, ground - 3, 1, 2)
        g.fillRect(x + radius, ground - 4, 2, 2)
      }
    }
  }
}

function sparks(g: Graphics, t: number, x: number, y: number, spread: number) {
  for (let i = 0; i < 36; i++) {
    const age = (t + i * 0.618) % 1
    const dx = Math.sin(i * 5) * spread * age
    const dy = (0.4 + (i % 5) * 0.15) * spread * age * (2.9 - 2.8 * age)
    g.fillStyle(i % 3 ? 0xffb338 : 0xffffc0, 1 - age)
    g.fillRect(Math.round(x + dx), Math.round(y - dy), 2, 1 + i % 3)
  }
}

// Движение за окнами ограничено просветами между стойками.
function trainWindows(g: Graphics, t: number) {
  for (let i = 0; i < 7; i++) {
    const x = 896 - (t * 1180 + i * 155) % 1024
    const y = 93 + (i * 37) % 74
    for (const [left, right] of [[32, 279], [372, 427], [469, 527], [619, 861]]) {
      const start = Math.max(left, x)
      const end = Math.min(right, x + 120)
      if (end > start) {
        g.fillStyle(0xff7623, 0.33).fillRect(start, y - 3, end - start, 8)
        g.fillStyle(0xffeb93, 0.86).fillRect(start, y, end - start, 2)
      }
    }
  }
}

function effects(g: Graphics, key: Plate, t: number) {
  switch (key) {
    case 'passage':
      // Дождь виден только в открытой арке за крытым пассажем.
      for (let i = 0; i < 29; i++) {
        const y = (t * 375 + i * 41) % 141
        g.fillStyle(0x86cbff, 0.57).fillRect(450 + (i * 73) % 158, 194 + y, 1, 8)
      }
      break
    case 'parking':
    case 'fishmarket': {
      const beacon = key === 'parking' ? [723, 94] : [599, 82]
      g.fillStyle(0xff585c, Math.max(0, Math.sin(t * 3.8)) ** 4).fillCircle(beacon[0], beacon[1], 5)
      break
    }
    case 'cloakroom': {
      const x = 186 + (t * 180) % 675
      g.fillStyle(0xfcfaff, 0.65).fillRect(x, 297, 28, 2)
      break
    }
    case 'backstage':
      for (const x of [550, 618]) {
        const end = 621 + 53 * Math.sin(t * 1.7 + x)
        g.fillStyle(0x47dfff, 0.16).fillTriangle(x, 90, end - 35, 285, end + 35, 285)
      }
      break
    case 'depot':
    case 'underpass':
      if (Math.sin(t * 1.8) > 0.91 && Math.sin(t * 41) > 0) {
        if (key === 'depot') g.fillStyle(0xfff0cc, 0.53).fillRect(267, 305, 10, 9)
        else g.fillStyle(0x002542, 0.64).fillRect(322, 108, 121, 17)
      }
      break
    case 'drydock':
      sparks(g, t * 1.4, 931, 326, 50)
      break
    case 'teacourt':
      for (let i = 0; i < 25; i++) {
        const age = (t * 0.14 + i * 0.618) % 1
        const x = 60 + (i * 157) % 596 + age * 84 + Math.sin(t * 2 + i) * 17
        g.fillStyle(0xff9ec6, Math.sin(age * Math.PI)).fillRect(x, 74 + age * 289, 5, 3)
      }
      break
    case 'line':
      sparks(g, t * 1.7, 640, 180, 90)
      break
    case 'boiler':
      for (let i = 0; i < 15; i++) {
        const age = (t * 0.89 + i * 0.618) % 1
        g.fillStyle(0xffe26b, 1 - age).fillRect(480 + (i * 21) % 129, 256 - age * 72, 2, 4)
      }
      break
    case 'security':
      g.fillStyle(0x9fe5ff, 0.34).fillRect(426, 102 + (t * 61) % 116, 212, 2)
      break
    case 'gallery':
    case 'penthouse':
    case 'lounge':
    case 'roulette': {
      const x = { lounge: 671, roulette: 448, gallery: 532, penthouse: 356 }[key]
      for (let i = 0; i < 10; i++) {
        const px = x + ((i * 43) % 79 - 39) * (key === 'penthouse' ? 0.4 : 1)
        const py = (key === 'penthouse' ? 246 : 14) + (i * 53) % 34
        g.fillStyle(0xfffbe0, Math.max(0, Math.sin(t * 3 + i * 7)) ** 16)
        g.fillRect(px - 5, py, 11, 1).fillRect(px, py - 5, 1, 11)
      }
      if (key === 'roulette') {
        const angle = t * 2.5
        g.fillStyle(0xfffbea, 0.97).fillCircle(447 + Math.sin(angle) * 78, 217 + Math.cos(angle) * 16, 3)
      }
      break
    }
    case 'dance':
      for (const sign of [-1, 1]) {
        const x = 448 + sign * 205
        const end = 448 + sign * 238 * Math.sin(t * 1.8)
        g.fillStyle(sign > 0 ? 0x32d4ff : 0xff42b9, 0.13)
        g.fillTriangle(x, 12, end - 80, 317, end + 80, 317)
        g.fillEllipse(end, 317, 160, 12)
      }
      break
    case 'metro':
      for (let i = 0; i < 6; i++) {
        g.fillStyle(i % 2 ? 0x12ff75 : 0xff2e22, 0.34 + 0.26 * Math.sin(t * 4 + i))
        g.fillRect(270 + i * 73, 251, 13, 13)
      }
      break
    case 'platform': {
      const angle = Math.floor(t) * Math.PI / 30
      g.lineStyle(1.5, 0xbd3517, 0.9)
      g.lineBetween(666, 141, 666 + Math.sin(angle) * 23, 141 - Math.cos(angle) * 23)
      break
    }
    case 'carriage':
      trainWindows(g, t)
      break
    case 'deck':
      g.fillStyle(0xffdd85, 0.08 + 0.08 * Math.cos(t * 1.38))
      g.fillTriangle(74, 160, 295, 119, 295, 198)
      break
    case 'restaurant':
      for (let i = 0; i < 12; i++) {
        const phase = (t * 0.21 + i * 0.618) % 1
        const x = 512 - phase * 90 + Math.sin(t * 2 + i) * 13 + (i % 4) * 10
        g.fillStyle(0xffadcd, Math.sin(phase * Math.PI)).fillRect(x, 137 + phase * 140, 4, 2)
      }
      break
    case 'ring':
      for (let i = 0; i < 38; i++) {
        const age = (t * 0.13 + i * 0.618) % 1
        const x = 141 + i % 3 * 308 + Math.sin(i * 7 + t * 0.75) * age * 67
        g.fillStyle(0xffdfa0, 0.52 * Math.sin(age * Math.PI))
          .fillRect(Math.round(x), Math.round(41 + age * 239), 2, 2)
      }
      break
    case 'assembly':
      sparks(g, t * 1.9, 542, 215, 72)
      break
    case 'presses':
      g.fillStyle(0xff201a, 0.37 + 0.34 * Math.sin(t * 5))
      for (const x of [165, 735]) g.fillCircle(x, 119, 9)
      break
    case 'foundry':
      sparks(g, t * 1.18, 286, 259, 176)
      break
    case 'fountain':
      for (let i = 0; i < 33; i++) {
        const age = (t * 1.46 + i * 0.618) % 1
        const x = 152 + (i % 2 ? 1 : -1) * (67 - (i % 5) * 6)
        g.fillStyle(0xc9faff, 0.74 - age * 0.42).fillRect(x, 233 + age * age * 46, 1, 4)
      }
      break
    case 'lobby':
      g.fillStyle(0xfff4a1, 0.75 * Math.max(0, Math.sin(t * 1.7)) ** 8)
      for (const x of [379, 429]) g.fillEllipse(x, 135, 9, 6)
      break
    case 'elevator':
      for (const x of [25, 59, 828, 880]) {
        const y = (t * 334 + x * 17) % 308
        g.fillStyle(0x9fe5ff, 0.51).fillRect(x, y, 4, 25)
      }
      g.fillStyle(0xeeffff, 0.89).fillRect(856, 194 - Math.floor(t % 5) * 13, 5, 5)
      break
    case 'helipad':
      for (const x of [134, 259, 411, 595]) {
        g.fillStyle(0xff1a29, 0.7 * Math.max(0, Math.sin(t * 3.3))).fillCircle(x, 259, 8)
      }
      break
  }
}

// У края кадра видна полоса пола за пределами игровой дорожки.
// Её детали движутся наравне с предметами, дальний план — в три раза медленнее.
function floorEdge(g: Graphics, level: number, key: Plate) {
  const brass = level === 1 || level === 4 || level >= 6
  const factory = level === 3 || level === 5 || key === 'depot'
  const light = brass ? 0xffc66e : 0x94b9de
  g.clear().fillStyle(0x040614, 0.62).fillRect(0, 526, width + travel, 14)
  g.fillStyle(light, 0.45).fillRect(0, 526, width + travel, 1)
  g.fillStyle(light, 0.23).fillRect(0, 537, width + travel, 1)
  for (let x = -24; x < width + travel; x += 176) {
    if (brass) {
      // Латунный узор на мраморе.
      g.fillStyle(light, 0.48)
      g.fillRect(x + 15, 532, 147, 1)
      for (let j = -3; j <= 3; j++) {
        const half = 10 - Math.abs(j) * 3
        g.fillRect(x - half, 532 + j, half * 2 + 1, 1)
      }
    } else if (factory) {
      g.fillStyle(0xfaa42e, 0.56)
      for (let j = 0; j < 8; j++) g.fillRect(x - j, 528 + j, 25, 1)
      g.fillStyle(light, 0.4).fillRect(x + 91, 531, 4, 2)
    } else {
      // Дренажные решётки вдоль бордюра.
      g.fillStyle(0x030615, 0.87)
      g.fillRect(x, 527, 3, 13).fillRect(x + 48, 529, 81, 8)
      g.fillStyle(light, 0.37)
      for (let j = 0; j < 10; j++) g.fillRect(x + 49 + j * 8, 529, 3, 7)
    }
  }
}

export function createCity(scene: Phaser.Scene) {
  const backdrop = scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(-1000)
  const halos = createHalos(scene)
  const street = scene.add.graphics().setDepth(-998)
  const details = scene.add.graphics().setDepth(-997)
  const edge = scene.add.graphics().setDepth(-996)
  const front = scene.add.graphics().setDepth(800)
  let current: Plate | undefined

  function update(stage: number, timeMs: number, cameraX: number, level = 0) {
    const key = plates[level][stage]
    const t = timeMs / 1000
    const camera = Phaser.Math.Clamp(cameraX, 0, travel)
    const offset = -Math.round(camera / travel * pan)
    const top = key === 'hideout' ? -16 : -Math.round(pan * height / width / 2)
    if (current !== key || backdrop.texture !== scene.textures.get(key)) {
      if (!scene.textures.exists(key)) return
      current = key
      backdrop.setTexture(key)
      backdrop.texture.setFilter(Phaser.Textures.FilterMode.LINEAR)
      backdrop.setScale((width + pan) / backdrop.width)
      const base = key === 'orbita' || key === 'alley' || key === 'hideout' ? width : backdrop.width
      details.setScale((width + pan) / base)
      floorEdge(edge, level, key)
      halos.forEach((halo, i) => {
        const light = lights[key][i]
        halo.setVisible(!!light)
        if (light) halo.setDisplaySize(light[2], light[3]).setTint(light[4])
      })
    }
    const scale = details.scaleX
    backdrop.setPosition(offset, top)
    details.clear().setPosition(offset, top)
    effects(details, key, t)
    street.clear().setX(offset)
    edge.setX(-Math.round(camera))
    front.clear().setX(-Math.round(camera))
    const wet = rainy.has(key)
    if (wet) {
      rain(street, t, false)
      rain(front, t, true)
    }
    lights[key].forEach(([x, y, w, , color], i) => {
      let glow = 0.22 + Math.sin(t * 3 + i) * 0.066 + Math.sin(t * 14 + i * 3) * 0.038
      if (key === 'vault' && i < 2) glow = 0.28 + 0.28 * Math.sin(t * 6)
      if (key === 'slots') glow = 0.29 + Math.cos(t * 8 - i * 1.8) * 0.27
      halos[i].setPosition(offset + x * scale, top + y * scale).setAlpha(glow)
      if (!wet) return
      // Короткие блики в лужах под источником света.
      for (let j = 0; j < 17; j++) {
        const k = i * 131 + j * 47
        const shimmer = Math.sin(t * 6 + k)
        const px = x * scale + (k % 39 - 20) * Math.max(0.55, w / 153) + shimmer * 3
        street.fillStyle(color, glow * (1 + shimmer))
        street.fillRect(Math.round(px), 382 + k % 158, 3 + k % 12, 1 + k % 2)
      }
    })
  }

  const initial = plates.findIndex(group => scene.textures.exists(group[0]))
  if (initial >= 0) update(0, 0, 0, initial)
  return { update }
}
