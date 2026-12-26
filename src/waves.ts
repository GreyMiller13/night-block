import { bosses } from './types'
import type { Boss, Weapon, gangs } from './types'
import type { Container, Food } from './loot'

type Enemy = Boss | typeof gangs[number]
type Point = [number, number]
interface Wave {
  positions: Point[]
  roster: Enemy[]
  extra?: Enemy
}
interface Scene {
  crate: [number | 'approach', number, Container, Food]
  waves: Wave[]
  supply?: [Weapon, number, number]
}

// Первая пара заходит с разных краёв. Следующие бойцы занимают соседние ряды.
const rows = {
  street: [[213,465],[730,446],[70,414],[876,493]],
  line: [[740,457],[98,482],[890,404],[230,416]],
  cross: [[92,402],[817,494],[220,481],[707,411]],
  right: [[646,471],[81,423],[828,403],[895,499]],
  split: [[870,463],[107,411],[760,400],[223,480]],
  rush: [[68,479],[887,455],[763,405],[197,401]],
  flank: [[211,408],[770,430],[88,477],[881,488]],
  rear: [[199,403],[883,405],[646,474],[78,500]],
  center: [[174,469],[851,408],[643,451],[903,494]],
  tunnel: [[902,448],[53,484],[109,407],[788,401]],
  stairs: [[782,451],[156,406],[884,484],[82,492]],
  duel: [[802,452],[74,414],[892,491],[218,483]]
} satisfies Record<string, Point[]>
const wave = (formation: keyof typeof rows, roster: Enemy[], extra?: Enemy): Wave =>
  ({ positions: rows[formation], roster, extra })

const finale = (level: number, partner: Enemy, extra: Enemy) => wave('duel', [bosses[level], partner], extra)

// Подкрепление для второй фазы, если с главарём одновременно сражаются два героя.
export const escort = ['hood','knife','biker','pipe','ninja','guard','kick','brute'] as const

// Один тайник на участок. Фрукты встречаются на подходе, сытная еда — в зоне боя.
export const streets: Scene[][] = [
  [
    { crate: ['approach',490,'crate','apple'], waves: [
      wave('street',['punk','pipe','big'],'hood'), wave('rush',['hood','punk','punk']),
      wave('right',['pipe','hood'],'punk'), wave('cross',['punk','hood'])] },
    { crate: [483,494,'cooler','pizza'], supply: ['plank',338,406], waves: [
      wave('right',['punk','hood'],'punk'), wave('flank',['pipe','punk','hood'],'pipe'),
      wave('line',['punk','hood','punk'],'pipe')] },
    { crate: ['approach',408,'barrel','banana'], supply: ['bat',323,408], waves: [
      wave('center',['hood','pipe','punk'],'big'), wave('cross',['punk','big','pipe'],'hood'),
      wave('tunnel',['big','hood'],'pipe'), wave('split',['punk','pipe'],'hood')] },
    { crate: [666,405,'barrel','burger'], waves: [
      wave('split',['pipe','hood','pipe'],'punk'), wave('rush',['big','big'],'hood'),
      wave('flank',['hood','punk'],'big')] },
    { crate: [493,403,'cooler','pizza'], waves: [
      wave('stairs',['big','punk'],'hood'), wave('line',['hood','pipe'],'big'),
      wave('rush',['punk','hood'],'pipe'), finale(0,'hood','punk')] }
  ],
  [
    { crate: [320,404,'cooler','sushi'], supply: ['bat',623,490], waves: [
      wave('line',['boxer','punk','hood'],'pipe'), wave('flank',['hood','big','boxer'],'punk'),
      wave('right',['boxer','boxer','punk'],'hood'), wave('flank',['punk','boxer','hood'],'pipe')] },
    { crate: ['approach',408,'bin','apple'], waves: [
      wave('stairs',['boxer','boxer'],'hood'), wave('rear',['big','hood','pipe'],'punk'),
      wave('tunnel',['pipe','hood'],'boxer')] },
    { crate: [643,492,'bin','pizza'], waves: [
      wave('right',['knife','pipe','punk'],'hood'), wave('cross',['boxer','knife'],'big'),
      wave('line',['pipe','hood'],'punk'), wave('rush',['hood','boxer']),
      wave('stairs',['knife','hood','boxer'],'punk')] },
    { crate: ['approach',490,'cooler','banana'], supply: ['knife',426,493], waves: [
      wave('cross',['knife','knife'],'pipe'), wave('rush',['boxer','pipe','boxer'],'big'),
      wave('split',['boxer','knife'])] },
    { crate: [458,405,'crate','pizza'], supply: ['plank',338,499], waves: [
      wave('rear',['knife','big','punk'],'hood'), wave('flank',['boxer','pipe'],'knife'),
      wave('rush',['hood','boxer'],'knife'), finale(1,'twins','boxer')] }
  ],
  [
    { crate: [736,404,'crate','burger'], supply: ['plank',261,495], waves: [
      wave('split',['biker','hood','pipe'],'punk'), wave('cross',['knife','biker','boxer'],'hood'),
      wave('tunnel',['biker','hood','biker'],'pipe'), wave('cross',['biker','punk','hood'],'pipe')] },
    { crate: ['approach',408,'case','banana'], supply: ['pipe',388,408], waves: [
      wave('line',['biker','biker'],'hood'), wave('flank',['pipe','boxer','biker'],'knife'),
      wave('split',['hood','biker'],'boxer')] },
    { crate: [492,498,'cooler','pizza'], waves: [
      wave('flank',['boxer','biker','big'],'knife'), wave('tunnel',['biker','pipe'],'hood'),
      wave('stairs',['big','knife','boxer'],'biker'), wave('line',['hood','biker']),
      wave('flank',['boxer','biker','knife'],'hood')] },
    { crate: ['approach',490,'bin','apple'], waves: [
      wave('rear',['hood','knife'],'boxer'), wave('tunnel',['biker','big','biker'],'pipe'),
      wave('right',['biker','biker'],'biker'), wave('line',['pipe','biker'],'punk')] },
    { crate: [322,413,'case','pizza'], supply: ['bat',631,499], waves: [
      wave('right',['biker','biker','boxer'],'knife'), wave('flank',['pipe','biker'],'big'),
      wave('rush',['knife','biker'],'boxer'), finale(2,'biker','hood')] }
  ],
  [
    { crate: ['approach',408,'crate','banana'], supply: ['knife',327,406], waves: [
      wave('cross',['brute','pipe','knife'],'biker'), wave('line',['boxer','big','brute'],'punk'),
      wave('split',['brute','pipe','boxer'],'knife'), wave('rush',['boxer','hood','brute'],'pipe')] },
    { crate: [526,495,'cooler','burger'], waves: [
      wave('right',['pipe','pipe','boxer'],'knife'), wave('rush',['brute','brute'],'biker'),
      wave('split',['brute','knife'],'hood')] },
    { crate: ['approach',490,'case','apple'], supply: ['grenade',490,493], waves: [
      wave('stairs',['guard','hood','biker'],'pipe'), wave('rush',['brute','knife']),
      wave('rear',['pipe','guard','hood'],'brute'), wave('split',['guard','pipe'],'boxer'),
      wave('cross',['guard','knife','biker'],'pipe')] },
    { crate: [707,409,'case','sushi'], supply: ['pipe',378,491], waves: [
      wave('stairs',['guard','knife'],'pipe'), wave('cross',['biker','brute','knife'],'guard'),
      wave('split',['guard','brute'],'boxer'), wave('flank',['guard','boxer'])] },
    { crate: [586,493,'crate','chicken'], supply: ['plank',277,414], waves: [
      wave('center',['brute','boxer','pipe'],'big'), wave('line',['guard','knife','biker'],'hood'),
      wave('stairs',['guard','hood','knife'],'biker'), finale(3,'guard','knife')] }
  ],
  [
    { crate: [732,496,'case','burger'], supply: ['katana',269,401], waves: [
      wave('rear',['kick','boxer','hood'],'knife'), wave('cross',['kick','kick','big'],'guard'),
      wave('stairs',['guard','boxer','kick'],'knife'), wave('line',['kick','hood','boxer'],'guard')] },
    { crate: ['approach',490,'crate','banana'], waves: [
      wave('right',['kick','kick'],'boxer'), wave('line',['guard','knife','boxer'],'kick'),
      wave('rush',['kick','guard'],'knife'), wave('cross',['knife','kick','boxer'],'hood')] },
    { crate: [672,415,'cooler','pizza'], waves: [
      wave('line',['ninja','knife','kick'],'hood'), wave('flank',['ninja','biker'],'boxer'),
      wave('cross',['knife','ninja','boxer'],'kick'), wave('rush',['ninja','kick']),
      wave('tunnel',['ninja','kick','guard'],'boxer')] },
    { crate: ['approach',408,'case','apple'], supply: ['bat',340,411], waves: [
      wave('tunnel',['ninja','ninja'],'guard'), wave('cross',['kick','boxer','kick'],'ninja'),
      wave('stairs',['ninja','knife'],'kick'), wave('split',['ninja','hood'],'kick')] },
    { crate: [417,489,'vase','chicken'], supply: ['katana',584,403], waves: [
      wave('right',['kick','ninja','guard'],'kick'), wave('split',['kick','boxer','kick'],'guard'),
      wave('flank',['kick','ninja','knife'],'guard'), finale(4,'ninja','kick')] }
  ],
  [
    { crate: ['approach',490,'bin','banana'], supply: ['pipe',414,490], waves: [
      wave('tunnel',['guard','brute','pipe'],'biker'), wave('flank',['boxer','guard','brute'],'hood'),
      wave('right',['pipe','guard','pipe'],'biker'), wave('stairs',['pipe','guard','biker'],'hood')] },
    { crate: [606,401,'cooler','pizza'], waves: [
      wave('flank',['biker','guard'],'pipe'), wave('stairs',['big','brute','knife'],'guard'),
      wave('right',['pipe','pipe'],'brute'), wave('rush',['knife','brute'],'biker')] },
    { crate: ['approach',408,'barrel','apple'], supply: ['grenade',291,401], waves: [
      wave('split',['knife','biker','big'],'pipe'), wave('right',['brute','guard']),
      wave('tunnel',['guard','biker','knife'],'boxer'), wave('line',['biker','pipe','brute'],'kick'),
      wave('cross',['guard','knife','boxer'],'kick')] },
    { crate: [594,493,'bin','burger'], supply: ['grenade',399,409], waves: [
      wave('cross',['brute','guard','brute'],'knife'), wave('rush',['biker','biker'],'pipe'),
      wave('split',['guard','pipe','kick'],'biker'), wave('line',['brute','biker','kick'],'pipe')] },
    { crate: [672,490,'crate','chicken'], supply: ['bat',435,406], waves: [
      wave('stairs',['guard','brute','kick'],'knife'), wave('rush',['pipe','brute','guard'],'kick'),
      wave('tunnel',['guard','kick','knife'],'biker'), finale(5,'guard','biker')] }
  ],
  [
    { crate: [287,498,'vase','pizza'], supply: ['knife',483,408], waves: [
      wave('flank',['agent','boxer','knife'],'guard'), wave('cross',['biker','agent','kick'],'hood'),
      wave('rear',['agent','guard','boxer'],'knife'), wave('line',['kick','knife'],'ninja'),
      wave('split',['kick','guard','agent'],'boxer')] },
    { crate: ['approach',490,'cooler','banana'], waves: [
      wave('right',['agent','agent'],'kick'), wave('flank',['guard','knife','agent'],'boxer'),
      wave('tunnel',['kick','ninja'],'agent'), wave('stairs',['ninja','agent','hood'],'guard')] },
    { crate: [538,402,'cooler','burger'], supply: ['katana',633,497], waves: [
      wave('center',['guard','agent','ninja'],'brute'), wave('rush',['kick','knife']),
      wave('flank',['brute','ninja','guard'],'agent'), wave('rear',['agent','biker','boxer'],'kick'),
      wave('line',['biker','boxer','ninja'],'agent')] },
    { crate: ['approach',408,'bin','apple'], supply: ['knife',327,411], waves: [
      wave('line',['agent','brute','agent'],'kick'), wave('rush',['knife','ninja'],'guard'),
      wave('stairs',['guard','agent','ninja'],'boxer'), wave('flank',['knife','kick','guard'],'agent')] },
    { crate: [793,410,'case','chicken'], supply: ['grenade',303,482], waves: [
      wave('line',['ninja','agent','guard'],'knife'), wave('cross',['boxer','knife','kick'],'agent'),
      wave('rush',['agent','ninja','boxer'],'kick'), finale(6,'agent','ninja')] }
  ],
  [
    { crate: ['approach',408,'vase','banana'], supply: ['grenade',313,401], waves: [
      wave('right',['brute','guard','agent'],'kick'), wave('flank',['boxer','biker','agent']),
      wave('split',['kick','brute','guard'],'biker'), wave('tunnel',['ninja','guard','knife']),
      wave('cross',['guard','knife','agent'],'ninja')] },
    { crate: [552,498,'cooler','pizza'], supply: ['pipe',364,406], waves: [
      wave('rear',['guard','agent','guard'],'ninja'), wave('rush',['biker','brute'],'kick'),
      wave('flank',['ninja','kick','agent'],'guard'), wave('stairs',['biker','ninja','guard'],'kick')] },
    { crate: ['approach',490,'crate','apple'], supply: ['katana',419,480], waves: [
      wave('rear',['agent','brute','guard']), wave('rush',['biker','kick','boxer'],'agent'),
      wave('stairs',['ninja','guard','agent'],'knife'), wave('cross',['guard','brute']),
      wave('split',['kick','agent','boxer'],'brute')] },
    { crate: [509,405,'case','pizza'], waves: [
      wave('tunnel',['agent','agent','kick'],'knife'), wave('split',['ninja','brute','biker'],'guard'),
      wave('cross',['guard','guard','brute'],'agent'), wave('flank',['guard','brute','ninja'],'agent')] },
    { crate: [579,494,'cooler','chicken'], supply: ['bat',281,408], waves: [
      wave('split',['agent','ninja','kick'],'brute'), wave('tunnel',['guard','boxer','knife'],'kick'),
      wave('right',['agent','brute','ninja'],'guard'), wave('rush',['ninja','knife','kick'],'guard'),
      finale(7,'guard','agent')] }
  ]
]
