import { asset } from './assets'
import type { Effect } from './types'

type Cue = Effect['kind'] | 'menu' | 'start'

// Смещение и длительность фрагмента effects.wav в миллисекундах.
const clips: Record<Cue, [number, number]> = {
  menu: [0, 90], start: [100, 290], hit: [400, 330], heavy: [740, 560],
  swing: [1310, 220], jump: [1540, 320], grab: [1870, 240], heal: [2120, 310],
  break: [2440, 580], parry: [3030, 480], ko: [3520, 910],
  special: [4440, 730], clear: [5180, 520],
}

const themes = ['street', 'club', 'metro', 'harbor', 'quarter', 'factory', 'casino', 'tower']
const fade = 0.65
const musicVolume = 0.27

async function load(context: AudioContext, name: string, signal?: AbortSignal) {
  try {
    const response = await fetch(asset('audio/' + name), { signal })
    if (response.ok) return await context.decodeAudioData(await response.arrayBuffer())
  } catch {
    // Если браузер не смог открыть один файл, остальные звуки по-прежнему доступны.
  }
}

export class Sound {
  private output?: GainNode
  private effects?: Promise<AudioBuffer | undefined>
  private muted = false
  private last: Partial<Record<Cue, number>> = {}
  private theme = themes[0]
  private pending?: AbortController
  private current?: { name: string, source: AudioBufferSourceNode, volume: AudioParam }

  start(): void {
    if (this.output) {
      const context = this.output.context as AudioContext
      if (context.state !== 'running') void context.resume().catch(() => {})
      return
    }

    let context: AudioContext
    try {
      context = new AudioContext()
    } catch {
      return
    }
    const output = this.output = context.createGain()
    output.gain.value = this.muted ? 0 : 0.8
    output.connect(context.destination)
    if (context.state !== 'running') void context.resume().catch(() => {})
    this.effects = load(context, 'effects.wav')
    this.switchMusic()
  }

  setStage(level: number, boss: boolean, finale = false): void {
    const theme = finale ? 'credits' : boss ? 'boss' : themes[level] ?? themes[0]
    if (this.theme === theme) return
    this.theme = theme
    this.pending?.abort()
    this.pending = undefined
    this.switchMusic()
  }

  private async switchMusic(): Promise<void> {
    const { output, theme } = this
    if (!output || this.muted || this.pending || this.current?.name === theme) return
    const context = output.context as AudioContext
    const request = this.pending = new AbortController()
    const buffer = await load(context, theme + '.mp3', request.signal)
    // Во время декодирования игрок мог успеть сменить уровень.
    if (request.signal.aborted) return
    this.pending = undefined
    if (!buffer) return

    const now = context.currentTime
    const old = this.current
    if (old) {
      const level = old.volume.value
      old.volume.cancelScheduledValues(now)
      old.volume.setValueAtTime(level, now)
      old.volume.linearRampToValueAtTime(0, now + fade)
      old.source.stop(now + fade)
    }

    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(musicVolume, now + fade)
    source.connect(gain).connect(output)
    source.onended = () => gain.disconnect()
    source.start(now)
    this.current = { name: theme, source, volume: gain.gain }
  }

  setMuted(value: boolean): void {
    this.muted = value
    const output = this.output
    if (output) output.gain.setTargetAtTime(value ? 0 : 0.8, output.context.currentTime, 0.008)
    if (!value) this.switchMusic()
  }

  play(kind: Cue): void {
    const output = this.output
    if (this.muted || !output) return
    const context = output.context
    const time = context.currentTime
    // Один взмах может задеть сразу нескольких противников.
    if (time - (this.last[kind] ?? -1) < 0.035) return
    this.last[kind] = time
    void this.effects?.then(buffer => {
      if (!buffer || this.muted || context.currentTime - time > 0.2) return
      const sound = context.createBufferSource()
      sound.buffer = buffer
      if (kind === 'hit' || kind === 'heavy' || kind === 'swing') {
        sound.playbackRate.value = 0.94 + Math.random() * 0.12
      }
      sound.connect(output)
      const [offset, duration] = clips[kind]
      sound.start(0, offset / 1000, duration / 1000)
    })
  }
}
