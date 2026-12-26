// Оригинальные спрайты «Ночного квартала». Запуск из корня проекта — node tools/loot.mjs.
// Координаты заданы в пикселях спрайта, в игре каждый пиксель занимает 2×2 точки.
import fs from 'node:fs'
import { PNG } from 'pngjs'

const ink='100e22'
const palette={
  '#':ink, D:'282139', V:'443456', B:'465e93', b:'263966', c:'7195c4',
  s:'a5cada', w:'e5ece0', W:'fff7cd', S:'f5d686', Y:'ffb931', O:'ed7927',
  a:'68302e', A:'863d2b', n:'b96132', N:'d38940', y:'e9ac56',
  d:'531735', r:'93213c', R:'db2b35', o:'ff6543', p:'ffab76',
  g:'255641', G:'71b62e', l:'c4df58', i:'3d63b6', I:'193b83', C:'3abede',
}
const sprites={}
let grid
const start=name=>{grid=sprites[name]=[]}
function rect(x,y,w,h,tone){
  if(x<0||y<0||!palette[tone])throw Error([x,y,tone])
  for(let j=y;j<y+h;j++){
    const row=grid[j]??=[]
    for(let i=x;i<x+w;i++)row[i]=tone
  }
}
function stamp(x,y,rows){
  rows.forEach((row,j)=>[...row].forEach((ch,i)=>{
    if(ch!=='.')rect(x+i,y+j,1,1,ch)
  }))
}
// Углы скругляем ступеньками, без полупрозрачных краёв.
function bevel(x,y,w,h,c,tone){
  for(let j=0;j<h;j++){
    const d=Math.max(0,c-Math.min(j,h-1-j))
    rect(x+d,y+j,w-2*d,1,tone)
  }
}
const dot=(x,y,tone)=>rect(x,y,1,1,tone)

start('crate')
// Передняя стенка, тёмный торец и верхняя плоскость.
for(let i=0;i<6;i++){
  rect(5-i,i,33,1,'N')
  rect(32+i,5-i,1,31,'a')
}
rect(0,5,32,31,'a')
for(let i=0;i<4;i++){
  const x=2+7*i
  rect(x,10,6,21,'n')
  rect(x,10,1,20,'N')
  rect(x+1,10,5,3,'A')
  rect(x+3,17+i*3%7,1,4,'A')
  rect(x+4,18-i,1,3,'N')
  for(let j=0;j<4;j++)dot(x+5-j,1+j,'A')
}
for(let i=0;i<5;i++){
  rect(32+i,6-i,1,29,i<2?'n':i===2?'a':'A')
  for(const y of [5,31]){
    rect(32+i,y-i,1,4,'n')
    dot(32+i,y+4-i,'a')
  }
}
for(const x of [0,27]){
  rect(x,6,4,29,'N')
  rect(x,6,1,29,'y')
  rect(x+3,6,1,29,'n')
}
for(let j=0;j<21;j++){
  const x=22-j
  rect(x,10+j,6,1,'a')
  rect(x,10+j,4,1,'N')
  dot(x,10+j,'y')
  dot(x+3,10+j,'n')
}
for(const y of [5,31]){
  rect(0,y,31,4,'N')
  rect(0,y,31,1,'y')
  rect(0,y+3,31,1,'n')
  rect(0,y+4,31,1,'a')
  for(const x of [1,27])stamp(x,y,['sss','c#B','BBB','bbD'])
  dot(16,y+1,'n');rect(17,y+2,3,1,'n')
}
rect(31,5,1,31,'D')
rect(36,2,1,28,'a')

// Бочки и бак имеют общий эллиптический обод и разные материалы.
function hoop(x,y,w,tones){
  for(let i=0;i<w;i++){
    const d=Math.min(i,w-1-i)
    const up=d<1?3:d<3?2:d<6?1:0
    const stripe=i<3?1:i<6?3:i<9?4:i<w-11?2:i<w-5?1:i===w-2?3:0
    rect(x+i,y-up+3,1,4,tones[0])
    rect(x+i,y-up+4,1,2,tones[stripe])
    dot(x+i,y-up+4,tones[Math.min(4,stripe+1)])
  }
}
function lid(x,y,w,border,base){
  for(const [dy,inset] of [6,3,1,0,1,3,6].entries())rect(x+inset,y+dy,w-2*inset,1,border)
  for(const [dy,inset] of [6,3,2,4,7].entries())rect(x+inset,y+1+dy,w-2*inset,1,base)
}
start('barrel')
rect(1,4,30,40,'d')
for(const [x,w,ch] of [[2,25,'r'],[4,14,'R'],[6,3,'o'],[9,1,'p'],[10,2,'o'],[28,2,'o']]){
  rect(x,4,w,39,ch)
}
for(const y of [8,21,34]){
  rect(3,y,23,2,'r');rect(19,y-1,7,2,'d')
  rect(14,y+3,3,1,'r');dot(13,y+4,'r')
}
for(const y of [0,12,25,39])hoop(0,y,32,'Dabcs')
lid(0,0,32,'c','r')
rect(6,1,11,1,'o');rect(4,2,4,1,'R');rect(19,2,6,2,'d')
stamp(20,1,['cyy','Daa'])
stamp(9,19,[
  '...###...', '..#YYY#..', '..#Y#Y#..', '.#YY#YY#.', '.#YY#YY#.',
  '#YYYYYYY#','#YYY#YYY#','#########'
])

start('bin')
for(let y=7;y<40;y++){
  const t=y<22?0:y<33?1:2
  rect(2+t,y,28-2*t,1,'b')
  rect(3+t,y,20-t,1,'B')
  rect(5+t,y,6,1,'c')
  rect(26-t,y,2,1,'c')
}
for(let i=0;i<5;i++){
  const x=5+i*5
  rect(x,14,2,21,i>2?'D':'b')
  rect(x-1,15,1,20,i<2?'s':'c')
  dot(x,35,'b');dot(x+1,14,'B')
}
hoop(3,34,26,'DbBcs')
rect(0,13,3,6,'D');rect(29,13,3,6,'D')
rect(0,13,3,2,'s');rect(29,13,3,2,'c')
bevel(2,2,28,8,3,'B')
rect(6,3,15,2,'c');rect(7,3,6,2,'s')
hoop(0,5,32,'DbBcs')
lid(0,3,32,'c','B')
rect(5,5,14,2,'s');rect(7,5,6,1,'w')
stamp(11,0,['.########.','#cssssssB#','#cB####BB#','#cB....BB#','DBb....bbb'])
stamp(11,21,['...sssss..','..scBBccs.','.scBBcBBcs','ssBBcccBBs','scBcBcBcBs','sBBBBcBBcs','.scBBcBcs.','..scccBs..','...ssss...'])

start('case')
rect(15,0,14,5,'D');rect(17,2,10,3,'#')
rect(16,0,12,1,'c');rect(15,1,2,3,'B');rect(27,1,2,3,'B')
bevel(0,4,44,22,2,'D')
rect(2,5,39,2,'B');rect(3,5,32,1,'c')
rect(1,7,41,2,'V');rect(1,9,38,1,'#')
rect(1,10,38,14,'D')
rect(2,11,36,1,'B');rect(1,10,1,13,'c')
rect(38,9,2,15,'#');rect(41,8,2,14,'V')
rect(1,23,37,2,'b')
for(const x of [6,29]){
  rect(x-1,6,5,19,'#');rect(x,6,3,18,'V');rect(x,6,1,17,'B')
  stamp(x-1,8,['YYYYY','YSWSO','OaaaO','OYYYO','aAAAa'])
}
for(const x of [1,34]){
  stamp(x,6,['cssss','ccBBB','cB...'])
  stamp(x,21,['sB...','ccBBB','BBBBB'])
}
stamp(18,12,['..Y..','.YSY.','YSYSY','.OYO.','..O..'])

start('vase')
// Полосы фарфора, золотая кромка и рисунок кобальтом.
const profile=[7,8,8,7,6,5,5,5,5,5,6,6,7,8,9,10,11,12,13,13,14,14,14,14,14,14,14,14,14,14,13,13,12,12,11,10,9,8,7,6,6,7,8,8,8]
for(const [y,r] of profile.entries()){
  const x=14-r
  const band=[0,1,2,41,43].includes(y)?'aOnY':[3,4,10,14,15,18,19,32,33,36,40,44].includes(y)?'bIic':'Bcsw'
  rect(x,y,r*2,1,band[0])
  rect(x+1,y,r*2-3,1,band[1])
  rect(x+2,y,Math.ceil(r*1.4),1,band[2])
  rect(x+3,y,Math.ceil(r*.83),1,band[3])
  dot(14+r-2,y,band[2])
}
rect(9,0,10,1,'D')
stamp(3,21,[
  '....iii......III.....',
  '...ii.ii....II.II....',
  '..ii..i....II...I...I',
  '.ii.ii....II..III..II',
  'ii.......II..II...II.',
  'i......III......III..',
  '.....iii......III...I',
  '..iiiii....IIII...III',
  'iiii....IIII....IIII.',
  'i....iii......IIII...'
])
for(const x of [3,9,15,21])rect(x,17,3,1,'i')

start('cooler')
bevel(1,7,37,26,2,'d')
rect(2,11,31,20,'r');rect(3,11,25,18,'R');rect(4,12,2,16,'o')
rect(30,11,2,18,'r');rect(35,12,2,17,'r')
rect(2,11,33,2,'d');rect(3,30,28,1,'R')
bevel(0,3,39,8,2,'B')
rect(1,6,32,4,'s');rect(1,6,31,2,'w');rect(3,4,32,2,'w')
rect(2,8,31,1,'c');rect(34,5,3,4,'c')
rect(2,1,34,2,'s');rect(3,0,32,1,'w')
rect(2,2,2,14,'w');rect(35,2,2,14,'c')
rect(12,0,14,3,'b');rect(13,0,12,1,'B')
for(const x of [1,34])stamp(x,13,['.cc.','swcB','BcBB','.bb.'])
stamp(11,15,[
 '.....w.....','.w.w.w.w.w.','..w.www.w..','.w.w.w.w.w.','....www....',
 'wwwwwwwwwww','....www....','.w.w.w.w.w.','..w.www.w..','.w.w.w.w.w.','.....w.....'
])

start('apple')
stamp(0,0,[
 '.........a..GGG','........aa.GGll','.......an.GGg..','.......a.gg....',
 '...RRR.a.RRR...','.RooooRrRRooR..','RooWpooRRRRRRr.',
 'RoWWooRRRRRRoRr','RopoRRRRRRRRRRr','RoRRRRRRRRRRRrr',
 'RRRRRRRRRRRRrrd','rRRRRRRRRRrrrd.','.rRRRRRRrrrrrd.','.rRRRrrrrrrrd..',
 '..rrrrrdrrrd...','...ddd..ddd....'
])

start('banana')
stamp(0,0,[
 '.................aa..','................aNn..','................aYN..',
 '...............YYYON.','..............YSYYYYO','a...........YSYOSYYYO',
 'nY.......YYSYYOYSYYYO','.YSYYYYSSYYYOYSYYOYOn','.YSSSSYYYYOOYSYYOYYOn',
 '..YYYYYOOOYSYYYOYYOn.','...OOOaaYSSYYOOYYOOn.','...aYSSSYYYOOOYOOna..',
 '....YYYYYOOOYYOOn....','.....OOOOaYYOOn......','......anYOOna........',
 '.......aaa...........'
])

start('sushi')
stamp(0,0,[
 '..............ooooo....','............ooWoooWo...','...........RoWoooWooR..',
 '....ooooo.RoWoooWooRRr.','..ooWoooWoRrrRRRRrrrd..','.RoWoooWooRoWWWWWWWs...',
 'RoWoooWoooRRwswWswscbb.','RoooWWoooRRrcccccccbBcB',
 '.rRrRRRrrrdDDDDDDDDDcB.', '..WWWWWWwwsDDDDDDDccB..',
 '..swWwswswcDDDDcccBB...','.BBcccccccBBcccBBbb....',
 '...cccccccccBBbb.......','.....bbbbbbbb..........'
])

start('burger')
stamp(0,0,[
 '......YYYYYY......','....YYYYSSYYYY....','..YYWSYYYYYYWYO...',
 '.YYYYYYYWSYYYYOO..','.YYSYYYYYYYYSYYO..','nYYYYYYYYYYYYYYOOn',
 'nOOOOOOOOOOOOOOOOn','.ggGlllgGllGGggGg.','GlGGggGlGGgGlgggGG',
 '.RooRRRRRooRRRRrr.','dYYSSYYYYYYYSYYYnd','anYYYYYYOnaaaYYana',
 'aananaaYYaaaaaAaad','daAaaaAAaAddDdddda','.NYYOOOOOOOOOOONn.',
 '.nNYYYYYYOOOOOOnn.','..nnnnnnnnnnnnna..'
])

start('pizza')
stamp(0,0,[
 '............nNn....','..........nNYYYOn..','........nNYYYOOOnn.',
 '......nNYOOOOaYYOn.','....nNYOOnYYrrrYYOn','...nYYOnYYSRooRrYOn',
 '...nOnYYrrYRRoRrYOn','..nONYSRooRYrrrYYO.','..nOYYYRRrYYYYYYOn.',
 '.nOYSgYYrYYYSYYOn..','.nYYYoYYYSrrYYOn...','.OYYrrrYYRooROn....',
 'nYYRooRrYRrrOn.....','nYYRRoRrYOOYn......','OYYSrrYYOn.Y.......',
 'OYSSYYOn...O.......','OYYYOn.............','OYOn...............','nn.................'
])

start('chicken')
stamp(0,0,[
 '......................ww.w.','.....................wWWWWw','....................wWWwws.',
 '..........NNNNn....nNwws...','.......NYYYNNNNn..nNOna....',
 '.....NYYSSYNNNnnnNNOnn.....','....NYSYNNNNNnnnNNnna......',
 '...NYYYNNNNNnnnnnnaa.......','..NYNNNNnnnnaaaaaannn......',
 '..NNNNnnnnnaNYNNNNnnnn.....','.nNNnnnnnaNYYSSYNNNnnna....',
 '.nnnnnnnaNYYNNNNNnnnnaa....','sannnnnnNNNNNnnnnaaaaaws...',
 'wsaaaaannnnnnaaaawwwwccsw..','cswwwaaaaawwWWwwcccssswcc..',
 '.BccswwwwwscccccsswwcccB...','..BccccssswwwwsscccccBB....',
 '....BBccccccccccccBBB......','.......bbbbbbbbbbb.........'
])

// Общий однопиксельный контур и прозрачный отступ у каждого кадра.
const frames={}
const sheet=new PNG({width:6*52,height:2*54})
for(const [i,[name,pixels]] of Object.entries(sprites).entries()){
  const x=i%6*52+2,y=Math.floor(i/6)*54+2
  const w=Math.max(...pixels.map(row=>row?.length??0))+2,h=pixels.length+2
  if(w>48||h>50)throw Error('Слишком большой кадр '+name)
  for(let v=-1;v<h-1;v++)for(let u=-1;u<w-1;u++){
    let color=pixels[v]?.[u]
    if(!color){
      if(![pixels[v]?.[u-1],pixels[v]?.[u+1],pixels[v-1]?.[u],pixels[v+1]?.[u]].some(Boolean))continue
      color='#'
    }
    const offset=((y+1+v)*sheet.width+x+1+u)*4
    sheet.data.writeUInt32BE(parseInt(palette[color]+'ff',16),offset)
  }
  frames[name]={frame:{x,y,w,h},rotated:false,trimmed:false,sourceSize:{w,h},spriteSourceSize:{x:0,y:0,w,h}}
}
const dest='public/fighters/loot'
fs.writeFileSync(dest+'.png',PNG.sync.write(sheet))
fs.writeFileSync(dest+'.json',JSON.stringify({frames,meta:{image:'loot.png',scale:1}})+'\n')
