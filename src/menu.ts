import { heroes, type Difficulty, type Hero } from './types'
import { bios,campaign,colors,names,number,duration,ending,weapons } from './campaign'
import type { Practice } from './practice'
import { rushTitles } from './choreography'
import { asset } from './assets'

export type Screen = 'splash'|'title'|'paused'|'playing'|'help'|'moves'|'lost'|'won'|'select'|'route'|'brief'|'loading'|'finale'|'error'
export type Options={hero:Hero; partner:Hero; friendly:boolean; arcade:boolean; muted:boolean; difficulty:Difficulty}
const challenge={easy:'Лёгкая',normal:'Обычная',hard:'Высокая'}
export type Summary={
  practice?:Practice
  points:number; time:number; stage:number; level:number; canResume:boolean; savedLevel:number
  introHero:Hero; selectingSecond:boolean; inGame:boolean; unlocked:number; best:number; coop:boolean; replay:boolean
}
const panel=document.querySelector<HTMLElement>('#panel')!
const icons:Record<string,string>={
  audio:'M2 9h4l6-5v16l-6-5H2zm13-1a5 5 0 0 1 0 8v-3a2 2 0 0 0 0-2zm2-5a10 10 0 0 1 0 18v-3a7 7 0 0 0 0-12z',
  muted:'M2 9h4l6-5v16l-6-5H2zm12 0 2-2 2 2 2-2 2 2-2 3 2 3-2 2-2-2-2 2-2-2 2-3z',
  full:'M2 2h8v3H5v5H2zM14 2h8v8h-3V5h-5zM2 14h3v5h5v3H2zM19 14h3v8h-8v-3h5z',
  pause:'M5 3h5v18H5zM14 3h5v18h-5z',
  pad:'M4 5h16v2h2v4h2v9h-5l-4-4H9l-4 4H0v-9h2V7h2zm2 3v2H4v2h2v2h2v-2h2v-2H8V8zm10 3v2h2v-2zm2-3v2h2V8z',
}
function svg(key:string){
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="'+icons[key]+'"/></svg>'
}
const btn=(action:string,text:string,cl='',tip='')=>'<button type="button" class="'+cl+'" data-action="'+action+'"'+(tip?' title="'+tip+'" aria-label="'+tip+'"':'')+'>'+text+'</button>'
const flag=(value:boolean)=>value?'ВКЛ':'ВЫКЛ'
function cards(second:boolean,hero:Hero){
  return heroes.map(k=>{
    const data=bios[k]
    return '<button type="button" class="fighter" data-action="pick-'+k+'" style="--accent:'+colors[k]+'" '+
      (second&&hero===k?'disabled':'')+'><b>'+names[k]+'</b>'+
      '<span>'+data.role+'</span><small>'+data.skills+'</small></button>'
  }).join('')
}
function route(unlocked:number){
  return campaign.map((entry,i)=>'<button type="button" data-action="route-'+i+'" '+
    (i>unlocked?'disabled':'')+'><b>'+number(i+1)+'</b>'+entry.title+'</button>').join('')
}
const rows=[
  ['Движение','W A S D','Стрелки','Стик / крестовина'],
  ['Удар, подбор','J','Num 1 / Del','X'],
  ['Прыжок','K','Num 2 / End','A'],
  ['Спецприём','L','Num 3 / PgDn','B'],
  ['Удар назад','U','Num 4 / Ins','Y'],
  ['Блок и парирование','I','Num 5 / Home','LB / RB'],
  ['Пауза','Esc','Esc','Start']
]
const tricks=[
  ['Еда','Пройди по еде, чтобы восстановить здоровье. При полной шкале она останется напарнику.'],
  ['Сильный удар','Без оружия зажми блок и удар. Увидишь вспышку — отпусти удар.'],
  ['Бросок','Подойди без оружия вплотную. Нажми удар и задай направление.'],
  ['В захвате','Блок — удар коленом, до двух раз. Прыжок — сменить сторону.'],
  ['Приземление','Когда падаешь после броска, нажми ↑ и прыжок.'],
  ['Парирование','Включи блок перед самым попаданием, чтобы отразить удар или снаряд.'],
  ['Вдвоём','Пока друг держит блок, прыгни рядом с ним и атакуй в воздухе.'],
  ['Звёзды','Каждые 2000 очков дают звезду. Потеря жизни отнимает одну.'],
  ['Удар с разбега','Без оружия дважды нажми вбок и ударь. Первая звезда даёт прорыв, вторая — двойной удар, третья — три удара с подбрасыванием.'],
  ['В воздухе','С этапа 3 добивай врага в воздухе. С этапа 6 прыгай дважды. Лев умеет прыгать дважды сразу.']
]
const bossAdvice=[
  'Волк чередует рывок и круговой удар. Перекатывайся поперёк улицы.',
  'Разделяй близнецов. Оставшись один, брат заканчивает серию апперкотом.',
  'После разгона Ротор разворачивается. Уходи с его пути по глубине сцены.',
  'Держи дистанцию от Шкипера. Прыгай через волну после его удара о землю.',
  'Атака в прыжке и спецприём пробивают блок мастера Шэня.',
  'Бей Броню в спину или сверху. Следи за зоной взрыва гранат.',
  'Парируй брошенные ножи, чтобы вернуть их Графине.',
  'Уходи в сторону от рывков Варго. Перепрыгивай волны и отражай огненные снаряды.'
]

// Удерживаем декодированные картинки при смене экранов и повторном выборе героя.
function picture(key:string,css='',alt='',priority:'high'|'auto'='high'){
  const img=new Image()
  img.className=css
  img.alt=alt
  img.fetchPriority=priority
  img.src=asset(key)
  void img.decode().catch(()=>{ /* Текст и кнопки доступны даже без иллюстрации. */ })
  return img
}

export class Menu {
  private poster=picture('city/splash.png','poster')
  private logo=picture('city/logo.svg','logo','Ночной квартал')
  readonly portraits=new Map(heroes.map(k=>[k,picture('fighters/card-'+k+'.png')] as const))
  private endingArt?:HTMLImageElement

  prepareEnding(){
    const img=this.endingArt
    if(!img||img.complete&&!img.naturalWidth){
      this.endingArt=picture('city/ending.png','ending-art','','auto')
    }else if(img.complete){
      // После длинного уровня браузер мог освободить декодированную копию.
      void img.decode().catch(()=>{})
    }
    return this.endingArt!
  }

  private focus=0
  private buttons:HTMLButtonElement[]=[]
  private fade=0
  constructor(private run:(action:string,pad?:number)=>void){
    window.addEventListener('pointermove',()=>{
      panel.classList.add('show')
      clearTimeout(this.fade)
      this.fade=window.setTimeout(()=>panel.classList.remove('show'),2000)
    })
    panel.addEventListener('click',e=>{
      const button=(e.target as Element).closest('button')
      if(button?.dataset.action)this.run(button.dataset.action)
    })
    panel.addEventListener('pointerover',e=>{
      const el=(e.target as Element).closest('button')
      if(el && this.buttons.includes(el))this.select(this.buttons.indexOf(el))
    })
  }
  private select(to:number){
    if(!this.buttons.length)return
    this.focus=(to+this.buttons.length)%this.buttons.length
    this.buttons.forEach((b,i)=>b.classList.toggle('on',i===this.focus))
  }
  key(code:string,pad?:number){
    if(!this.buttons.length)return
    const jump=this.buttons[this.focus]?.closest('.chapters')?2:1
    if(code==='ArrowUp'||code==='KeyW')this.select(this.focus-jump)
    if(code==='ArrowDown'||code==='KeyS')this.select(this.focus+jump)
    if(code==='ArrowLeft'||code==='KeyA')this.select(this.focus-1)
    if(code==='ArrowRight'||code==='KeyD'||code==='Tab')this.select(this.focus+1)
    if(code==='Enter'||code==='Space'||code==='NumpadEnter'){
      const b=this.buttons[this.focus]
      if(b?.dataset.action)this.run(b.dataset.action,pad)
    }
  }
  draw(mode:Screen,o:Options,sum:Summary,keep=false){
    const level=campaign[sum.level]
    const score=sum.points+' ОЧКОВ &nbsp;·&nbsp; '+duration(sum.time)
    const modeTitle=sum.replay?'ПОВТОР':o.arcade?'АРКАДА':'СЮЖЕТ'
    const common=btn('audio',svg(o.muted?'muted':'audio'),'icon',o.muted?'Включить звук (M)':'Выключить звук (M)')+
      btn('full',svg('full'),'icon','Полный экран (F)')
    const resume=sum.canResume&&!o.arcade?btn('continue','Продолжить · '+number(sum.savedLevel+1)):''
    const back=btn('title','В меню')
    const modal=(hint:string,title:string,content:string)=>'<div class="modal"><section><div class="eyebrow">'+hint+'</div><h1>'+title+'</h1>'+content+'</section></div>'
    let html=''
    if(mode==='splash'||mode==='title'){
      const rain=Array.from({length:64},(_,i)=>
        '<i style="left:'+(i*37%116)+'%;animation-duration:'+(630+i*7)+'ms;animation-delay:-'+((i+12)*719%1600)+'ms"></i>').join('')
      const art='<span class="rain">'+rain+'</span>'
      if(mode==='splash'){
        html='<button data-action="start" type="button" class="opening" aria-label="Ночной квартал. Начать">'+art+
          '<span class="start"><b>НАЧАТЬ</b><small>ENTER &nbsp;/&nbsp; START</small></span></button>'
      }else{
        const entry=(id:string,label:string,key='')=>btn(id,label+(key?'<kbd>'+key+'</kbd>':''))
        html='<div class="opening title-screen">'+art+'<nav class="title-menu" aria-label="Главное меню">'+
          (resume?entry('continue','Продолжить','ЭТАП '+number(sum.savedLevel+1)):'')+
          entry('solo','Один игрок','1')+entry('coop','Вдвоём','2')+entry('route','Выбор этапа')+
          entry('train','Тренировка','T')+entry('help','Управление','H')+
          '</nav><footer><nav>'+common+'</nav><span>↑ ↓ &nbsp;Выбор &nbsp; · &nbsp; Enter &nbsp;Начать</span></footer></div>'
      }
    }else if(mode==='select'){
      const p=sum.selectingSecond?2:1
      html='<div class="modal"><section class="choice"><div class="eyebrow">'+modeTitle+' / '+(sum.coop?'ДВА ИГРОКА':'ОДИН ИГРОК')+
        ' / ЭТАП '+number(sum.level+1)+'</div><h1>ГЕРОЙ '+p+'P</h1><div class="cards">'+cards(sum.selectingSecond,sum.introHero)+
        '</div><nav class="row">'+btn('return','Назад')+(sum.selectingSecond||sum.replay?'':btn('mode','Режим <strong>'+modeTitle+'</strong>'))+
        btn('difficulty','Сложность <strong>'+challenge[o.difficulty]+'</strong>')+
        '<span class="guide">Стрелки — выбор &nbsp; Enter — играть</span></nav></section></div>'
    }else if(mode==='route'){
      html=modal('РЕКОРД &nbsp; '+sum.best+' &nbsp; ОЧКОВ','ВЫБОР ЭТАПА','<div class="chapters">'+route(sum.unlocked)+
        '</div><p>Можно повторить любой открытый этап. Сохранение сюжета останется на месте.</p><nav class="row">'+
        btn('duo',sum.coop?'Два игрока':'Один игрок')+back+'</nav>')
    }else if(mode==='brief'){
      html='<div class="brief"><article><div class="eyebrow">ЭТАП '+number(sum.level+1)+' / 08 &nbsp; &nbsp; '+level.time+
        '</div><h1>'+level.title.toUpperCase()+'</h1><p>'+level.story+'</p><p class="task">'+level.task+'</p><div class="hint">'+level.tip+
        '</div><nav>'+btn('fight','В путь')+back+'</nav></article></div>'
    }else if(mode==='loading'){
      html='<section class="loading"><h1>'+level.title.toUpperCase()+'</h1><p>ЭТАП '+number(sum.level+1)+' / 08</p><progress></progress></section>'
    }else if(mode==='error'){
      html=modal('ЗАГРУЗКА','НЕТ СВЯЗИ','<p>Не удалось загрузить локацию.</p><nav>'+btn('reload','Повторить')+back+'</nav>')
    }else if(mode==='finale'){
      html='<div class="brief finale">'+
        '<article><div class="eyebrow">'+modeTitle+' / 08 ИЗ 08</div><h1>РАССВЕТ</h1><p>'+ending+'</p><div class="task">'+score+
        '</div><p>Рекорд &nbsp; '+sum.best+'</p><nav>'+back+'</nav></article></div>'
    }else if(mode==='playing'&&sum.practice){
      const {hero,gear,rank}=sum.practice
      const hint=gear==='grenade'?'Нажми удар, чтобы бросить гранату.':gear?'Ударь или брось оружие кнопкой удара назад.':'Дважды нажми вбок, затем ударь на бегу.'
      const trial=(code:string,key:string,txt:string)=>btn('try-'+code,'<small>'+key+'</small>'+txt)
      html='<aside class="practice"><nav>'+
        trial('NextHero','1–4 / L3',names[hero])+trial('KeyQ','Q / LT',gear?weapons[gear]:'БЕЗ ОРУЖИЯ')+
        trial('KeyE','E / RT','ЗВЁЗДЫ ×'+rank)+trial('KeyR','R / R3','ПОКАЗ ×0,5')+btn('pause',svg('pause'),'icon','Пауза (Esc)')+
        '</nav><p><b>'+(gear?'ОРУЖИЕ':rushTitles[rank]||'РЫВОК')+'</b> '+hint+'</p></aside>'
    }else if(mode==='playing'){
      html='<nav class="mini">'+btn('pause',svg('pause'),'icon','Пауза (Esc)')+common+'</nav>'
    }else if(mode==='paused'&&sum.practice){
      html=modal('ТРЕНИРОВКА / '+names[sum.practice.hero],'ПАУЗА','<nav class="menu">'+btn('resume','Продолжить')+
        btn('help','Управление и настройки')+btn('try-reset','Сбросить позиции')+back+'</nav>')
    }else if(mode==='paused'){
      html=modal(modeTitle+' / '+level.title.toUpperCase()+' / 0'+(sum.stage+1),'ПАУЗА','<p>Сложность · '+challenge[o.difficulty]+'</p><nav class="menu">'+btn('resume','Продолжить')+btn('help','Управление и настройки')+(o.arcade?'':btn('retry','Переиграть этап'))+back+'</nav>')
    }else if(mode==='moves'){
      const tip=sum.practice?bios[sum.practice.hero].skills:sum.inGame?bossAdvice[sum.level]:'Жёлтая шкала показывает здоровье. Когда голубая шкала полна, спецприём не тратит здоровье.'
      html='<div class="modal"><section class="details"><h1>ПРИЁМЫ</h1><div class="tricks">'+
        tricks.map(([title,text])=>'<div><b>'+title+'</b><span>'+text+'</span></div>').join('')+
        '</div><p>'+tip+'</p><nav>'+btn('help','К управлению')+btn('close','Закрыть')+'</nav></section></div>'
    }else if(mode==='help'){
      html='<div class="modal"><section class="details"><h1>УПРАВЛЕНИЕ</h1>'+
        '<table><thead><tr><th>Действие</th><th>1P</th><th>2P</th><th>Геймпад</th></tr></thead><tbody>'+
        rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+
        '<div class="hints"><b>Серия</b> — удерживай удар. Дважды вбок — бег, затем удар. Дважды вверх или вниз — перекат.<br>'+
        '<b>Захват</b> — подойди без оружия вплотную. Направление и удар — бросок. Блок в момент удара — парирование.<br>'+
        '<b>Спецприём</b> — по кругу или с рывком вбок. При неполной шкале теряешь здоровье. Удар назад бросает оружие.<br>'+
        '<b>Напарник</b> — 2 или Start на свободном геймпаде. Блок рядом с союзником усиливает его прыжок с ударом.<br>'+
        '<b>Сюжет</b> — сохранения между участками. <b>Аркада</b> — восемь этапов за одну попытку.</div>'+
        '<nav class="row">'+btn('close','Назад')+btn('moves','Приёмы')+(sum.inGame?'':btn('mode','Режим <strong>'+(o.arcade?'Аркада':'Сюжет')+'</strong>'))+
        btn('friendly','Урон союзнику <strong>'+flag(o.friendly)+'</strong>')+common+'</nav></section></div>'
    }else{
      const win=mode==='won'
      html=modal('ЭТАП '+number(sum.level+1)+'  /  '+level.title.toUpperCase(),win?'ЭТАП ПРОЙДЕН':'БОЙ ОКОНЧЕН',
        '<p>'+score+'</p><nav class="row">'+(win?btn('next','Дальше · '+campaign[sum.level+1].title):resume+btn('retry',o.arcade?'С начала':'Заново'))+back+'</nav>')
    }
    const submenu=mode==='select'||mode==='route'||(!sum.inGame&&(mode==='help'||mode==='moves'))
    panel.innerHTML=(submenu?'<div class="opening backdrop"></div>':'')+html
    const cover=panel.querySelector('.opening')
    if(cover){
      cover.prepend(this.poster)
      if(!submenu)cover.querySelector('.rain')!.after(this.logo)
    }
    if(mode==='select')for(const [k,img] of this.portraits)panel.querySelector('[data-action="pick-'+k+'"]')!.prepend(img)
    if(mode==='finale')panel.querySelector('.finale')!.prepend(this.prepareEnding())
    this.buttons=Array.from(panel.querySelectorAll('button:not(:disabled)'))
    let index=mode==='select'?this.buttons.findIndex(b=>b.dataset.action==='pick-'+(sum.selectingSecond?o.partner:o.hero)):0
    if(mode==='route')index=sum.unlocked
    if(mode!=='playing')this.select(keep?this.focus:Math.max(index,0))
  }
}
