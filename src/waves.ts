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
  approach: [Container, Food]
  crate: [number, number, Container, Food]
  waves: Wave[]
  supply?: [Weapon, number, number]
}

// Порядок бойцов в строю важен. Последнее место резервируется для кооператива.
const rows = {
  street: [[213,465],[70,414],[730,446],[876,493]],
  line: [[740,457],[98,482],[890,404],[230,416]],
  cross: [[92,402],[817,494],[220,481],[707,411]],
  right: [[646,471],[828,403],[895,499],[81,423]],
  split: [[870,463],[107,411],[760,400],[223,480]],
  rush: [[68,479],[887,455],[763,405],[197,401]],
  flank: [[211,408],[770,430],[88,477],[881,488]],
  rear: [[883,405],[646,474],[199,403],[78,500]],
  center: [[174,469],[851,408],[643,429],[903,490]],
  tunnel: [[902,448],[53,484],[109,407],[788,401]],
  stairs: [[782,451],[156,406],[884,484],[82,492]],
  duel: [[802,452],[74,414],[892,491],[218,483]]
} satisfies Record<string, Point[]>
const wave = (formation: keyof typeof rows, roster: Enemy[], extra?: Enemy): Wave =>
  ({ positions: rows[formation], roster, extra })

const finale = (level: number, partner: Enemy, extra: Enemy) => wave('duel', [bosses[level], partner], extra)

// Подкрепление для второй фазы, если с главарём одновременно сражаются два героя.
export const escort = ['hood','knife','biker','pipe','ninja','guard','kick','brute'] as const

// На подходе — небольшой перекус, на месте боя — второй тайник. Оружие можно взять до первой волны.
export const streets: Scene[][] = [
  [
    { approach: ['crate','apple'], crate: [637,401,'bin','burger'], waves: [wave('street',['punk','pipe','big'],'hood'),
      wave('rush',['hood','punk','punk']), wave('right',['pipe','hood'],'punk')] },
    { approach: ['bin','banana'], crate: [483,494,'cooler','pizza'], supply: ['plank',338,406], waves: [
      wave('right',['punk','hood'],'punk'), wave('flank',['pipe','punk','hood'],'pipe')] },
    { approach: ['barrel','apple'], crate: [724,490,'crate','sushi'], supply: ['bat',323,408], waves: [wave('center',['hood','pipe','punk'],'big'),
      wave('cross',['punk','big','pipe'],'hood'), wave('tunnel',['big','hood'],'pipe')] },
    { approach: ['cooler','banana'], crate: [666,405,'barrel','burger'], waves: [
      wave('split',['pipe','hood','pipe'],'punk'), wave('rush',['big','big'],'hood')] },
    { approach: ['bin','apple'], crate: [493,403,'cooler','pizza'], waves: [wave('stairs',['big','punk'],'hood'),
      wave('line',['hood','pipe'],'big'), finale(0,'hood','punk')] }
  ],
  [
    { approach: ['case','banana'], crate: [320,404,'cooler','sushi'], supply: ['bat',623,490], waves: [
      wave('line',['boxer','punk','hood'],'pipe'), wave('flank',['hood','big','boxer'],'punk'),
      wave('right',['boxer','boxer','punk'],'hood')] },
    { approach: ['bin','apple'], crate: [534,493,'case','burger'], waves: [
      wave('stairs',['boxer','boxer'],'hood'), wave('rear',['big','hood','pipe'],'punk')] },
    { approach: ['crate','banana'], crate: [643,492,'bin','pizza'], waves: [
      wave('right',['knife','pipe','punk'],'hood'), wave('cross',['boxer','knife'],'big'),
      wave('line',['pipe','hood'],'punk'), wave('rush',['hood','boxer'])] },
    { approach: ['cooler','apple'], crate: [667,408,'barrel','sushi'], supply: ['knife',426,493], waves: [
      wave('cross',['knife','knife'],'pipe'), wave('rush',['boxer','pipe','boxer'],'big')] },
    { approach: ['case','banana'], crate: [458,405,'crate','pizza'], supply: ['plank',338,499], waves: [
      wave('rear',['knife','big','punk'],'hood'), wave('flank',['boxer','pipe'],'knife'), finale(1,'twins','boxer')] }
  ],
  [
    { approach: ['barrel','apple'], crate: [736,404,'crate','burger'], supply: ['plank',261,495], waves: [
      wave('split',['biker','hood','pipe'],'punk'), wave('cross',['knife','biker','boxer'],'hood'),
      wave('tunnel',['biker','hood','biker'],'pipe')] },
    { approach: ['case','banana'], crate: [687,497,'bin','sushi'], supply: ['pipe',388,408], waves: [
      wave('line',['biker','biker'],'hood'), wave('flank',['pipe','boxer','biker'],'knife')] },
    { approach: ['crate','apple'], crate: [492,498,'cooler','pizza'], waves: [
      wave('flank',['boxer','biker','big'],'knife'), wave('tunnel',['biker','pipe'],'hood'),
      wave('stairs',['big','knife','boxer'],'biker'), wave('line',['hood','biker'])] },
    { approach: ['bin','banana'], crate: [570,403,'barrel','burger'], waves: [
      wave('rear',['hood','knife'],'boxer'), wave('tunnel',['biker','big','biker'],'pipe'),
      wave('right',['biker','biker'],'biker')] },
    { approach: ['barrel','apple'], crate: [322,413,'case','pizza'], supply: ['bat',631,499], waves: [
      wave('right',['biker','biker','boxer'],'knife'), wave('flank',['pipe','biker'],'big'), finale(2,'biker','hood')] }
  ],
  [
    { approach: ['crate','banana'], crate: [694,483,'barrel','sushi'], supply: ['knife',327,406], waves: [
      wave('cross',['brute','pipe','knife'],'biker'), wave('line',['boxer','big','brute'],'punk'),
      wave('split',['brute','pipe','boxer'],'knife')] },
    { approach: ['barrel','apple'], crate: [526,495,'cooler','burger'], waves: [
      wave('right',['pipe','pipe','boxer'],'knife'), wave('rush',['brute','brute'],'biker')] },
    { approach: ['case','banana'], crate: [420,403,'crate','pizza'], supply: ['grenade',490,493], waves: [
      wave('stairs',['guard','hood','biker'],'pipe'), wave('rush',['brute','knife']),
      wave('rear',['pipe','guard','hood'],'brute'), wave('split',['guard','pipe'],'boxer')] },
    { approach: ['cooler','apple'], crate: [707,409,'case','sushi'], supply: ['pipe',378,491], waves: [
      wave('stairs',['guard','knife'],'pipe'), wave('cross',['biker','brute','knife'],'guard'),
      wave('split',['guard','brute'],'boxer')] },
    { approach: ['barrel','banana'], crate: [586,493,'crate','chicken'], supply: ['plank',277,414], waves: [
      wave('center',['brute','boxer','pipe'],'big'), wave('line',['guard','knife','biker'],'hood'), finale(3,'guard','knife')] }
  ],
  [
    { approach: ['vase','apple'], crate: [732,496,'case','burger'], supply: ['katana',269,401], waves: [
      wave('rear',['kick','boxer','hood'],'knife'), wave('cross',['kick','kick','big'],'guard'),
      wave('stairs',['guard','boxer','kick'],'knife')] },
    { approach: ['crate','banana'], crate: [477,406,'vase','sushi'], waves: [
      wave('right',['kick','kick'],'boxer'), wave('line',['guard','knife','boxer'],'kick'),
      wave('rush',['kick','guard'],'knife')] },
    { approach: ['vase','apple'], crate: [672,415,'cooler','pizza'], waves: [
      wave('line',['ninja','knife','kick'],'hood'), wave('flank',['ninja','biker'],'boxer'),
      wave('cross',['knife','ninja','boxer'],'kick'), wave('rush',['ninja','kick'])] },
    { approach: ['case','banana'], crate: [695,498,'crate','sushi'], supply: ['bat',340,411], waves: [
      wave('tunnel',['ninja','ninja'],'guard'), wave('cross',['kick','boxer','kick'],'ninja'),
      wave('stairs',['ninja','knife'],'kick')] },
    { approach: ['cooler','apple'], crate: [417,489,'vase','chicken'], supply: ['katana',584,403], waves: [
      wave('right',['kick','ninja','guard'],'kick'), wave('split',['kick','boxer','kick'],'guard'), finale(4,'ninja','kick')] }
  ],
  [
    { approach: ['bin','banana'], crate: [658,408,'barrel','burger'], supply: ['pipe',414,490], waves: [
      wave('tunnel',['guard','brute','pipe'],'biker'), wave('flank',['boxer','guard','brute'],'hood'),
      wave('right',['pipe','guard','pipe'],'biker')] },
    { approach: ['case','apple'], crate: [606,401,'cooler','pizza'], waves: [
      wave('flank',['biker','guard'],'pipe'), wave('stairs',['big','brute','knife'],'guard'),
      wave('right',['pipe','pipe'],'brute')] },
    { approach: ['barrel','banana'], crate: [381,496,'case','sushi'], supply: ['grenade',291,401], waves: [
      wave('split',['knife','biker','big'],'pipe'), wave('right',['brute','guard']),
      wave('tunnel',['guard','biker','knife'],'boxer'), wave('line',['biker','pipe','brute'],'kick')] },
    { approach: ['crate','apple'], crate: [594,493,'bin','burger'], supply: ['grenade',399,409], waves: [
      wave('cross',['brute','guard','brute'],'knife'), wave('rush',['biker','biker'],'pipe'),
      wave('split',['guard','pipe','kick'],'biker')] },
    { approach: ['barrel','banana'], crate: [672,490,'crate','chicken'], supply: ['bat',435,406], waves: [
      wave('stairs',['guard','brute','kick'],'knife'), wave('rush',['pipe','brute','guard'],'kick'), finale(5,'guard','biker')] }
  ],
  [
    { approach: ['case','apple'], crate: [287,498,'vase','pizza'], supply: ['knife',483,408], waves: [
      wave('flank',['agent','boxer','knife'],'guard'), wave('cross',['biker','agent','kick'],'hood'),
      wave('rear',['agent','guard','boxer'],'knife'), wave('line',['kick','knife'],'ninja')] },
    { approach: ['cooler','banana'], crate: [596,410,'case','sushi'], waves: [
      wave('right',['agent','agent'],'kick'), wave('flank',['guard','knife','agent'],'boxer'),
      wave('tunnel',['kick','ninja'],'agent')] },
    { approach: ['vase','apple'], crate: [538,402,'cooler','burger'], supply: ['katana',633,497], waves: [
      wave('center',['guard','agent','ninja'],'brute'), wave('rush',['kick','knife']),
      wave('flank',['brute','ninja','guard'],'agent'), wave('rear',['agent','biker','boxer'],'kick')] },
    { approach: ['bin','banana'], crate: [477,496,'vase','pizza'], supply: ['knife',327,411], waves: [
      wave('line',['agent','brute','agent'],'kick'), wave('rush',['knife','ninja'],'guard'),
      wave('stairs',['guard','agent','ninja'],'boxer')] },
    { approach: ['vase','apple'], crate: [793,410,'case','chicken'], supply: ['grenade',303,482], waves: [
      wave('line',['ninja','agent','guard'],'knife'), wave('cross',['boxer','knife','kick'],'agent'), finale(6,'agent','ninja')] }
  ],
  [
    { approach: ['vase','banana'], crate: [431,496,'crate','burger'], supply: ['grenade',313,401], waves: [
      wave('right',['brute','guard','agent'],'kick'), wave('flank',['boxer','biker','agent']),
      wave('split',['kick','brute','guard'],'biker'), wave('tunnel',['ninja','guard'])] },
    { approach: ['case','apple'], crate: [552,498,'cooler','pizza'], supply: ['pipe',364,406], waves: [
      wave('rear',['guard','agent','guard'],'ninja'), wave('rush',['biker','brute'],'kick'),
      wave('flank',['ninja','kick','agent'],'guard')] },
    { approach: ['crate','banana'], crate: [657,408,'vase','sushi'], supply: ['katana',419,480], waves: [
      wave('rear',['agent','brute','guard']), wave('rush',['biker','kick','boxer'],'agent'),
      wave('stairs',['ninja','guard','agent'],'knife'), wave('cross',['guard','brute'])] },
    { approach: ['cooler','apple'], crate: [509,405,'case','pizza'], waves: [
      wave('tunnel',['agent','agent','kick'],'knife'), wave('split',['ninja','brute','biker'],'guard'),
      wave('cross',['guard','guard','brute'],'agent')] },
    { approach: ['vase','banana'], crate: [579,494,'cooler','chicken'], supply: ['bat',281,408], waves: [
      wave('split',['agent','ninja','kick'],'brute'), wave('tunnel',['guard','boxer','knife'],'kick'),
      wave('right',['agent','brute','ninja'],'guard'), finale(7,'guard','agent')] }
  ]
]
