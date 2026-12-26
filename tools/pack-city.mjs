// Импорт трёх фонов уровня из вертикального монтажного листа.
// Пример запуска из корня проекта — node tools/pack-city.mjs 2 club.png
import { readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

// Подбираем верх каждого кадра так, чтобы передний край декораций
// находился выше самой дальней линии движения бойцов.
const rows = {
  2: [['club', 54], ['dance', 597], ['lounge', 1172]],
  3: [['metro', 49], ['platform', 596], ['carriage', 1191]],
  4: [['harbor', 44], ['containers', 587], ['deck', 1170]],
  5: [['market', 50], ['restaurant', 593], ['ring', 1164]],
  6: [['assembly', 68], ['presses', 620], ['foundry', 1192]],
  7: [['fountain', 31], ['slots', 590], ['roulette', 1165]],
  8: [['lobby', 12], ['elevator', 637], ['helipad', 1164]],
}
const [level, file] = process.argv.slice(2)
if (!file || !Object.hasOwn(rows, level)) throw Error('Укажите номер уровня 2…8 и путь к листу PNG')
const sheet = PNG.sync.read(readFileSync(file))
if (sheet.width !== 910 || sheet.height !== 1728) throw Error('Нужен монтажный лист 910 × 1728')
for (const [name, top] of rows[level]) {
  const tile = new PNG({ width: 896, height: 504 })
  PNG.bitblt(sheet, tile, 7, top, tile.width, tile.height, 0, 0)
  writeFileSync(`public/city/${name}.png`, PNG.sync.write(tile, { colorType: 2 }))
}
