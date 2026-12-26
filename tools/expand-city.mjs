// Из двух сцен на монтажном листе получаем два кадра с запасом на сдвиг камеры.
// Пример запуска из корня проекта — node tools/expand-city.mjs 1 streets.png
import { readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

// Индивидуальная высота обрезки оставляет свободным пол от y=395.
const rows = {
  1: [['passage', 100], ['parking', 710]],
  2: [['cloakroom', 8], ['backstage', 710]],
  3: [['underpass', 54], ['depot', 738]],
  4: [['fishmarket', 8], ['drydock', 726]],
  5: [['dragonbridge', 25], ['teacourt', 710]],
  6: [['line', 99], ['boiler', 775]],
  7: [['gallery', 48], ['vault', 713]],
  8: [['security', 6], ['penthouse', 710]],
}
const [level, file] = process.argv.slice(2)
if (!file || !Object.hasOwn(rows, level)) throw Error('Укажите номер района 1…8 и путь к листу PNG')
const sheet = PNG.sync.read(readFileSync(file))
if (sheet.width !== 1115 || sheet.height !== 1411) throw Error('Нужен монтажный лист 1115 × 1411')
for (const [name, top] of rows[level]) {
  const tile = new PNG({ width: 1056, height: 594 })
  PNG.bitblt(sheet, tile, 29, top, tile.width, tile.height, 0, 0)
  writeFileSync(`public/city/${name}.png`, PNG.sync.write(tile, { colorType: 2 }))
}
