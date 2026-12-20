type Voice = 'pipe' | 'strings' | 'pluck' | 'bell' | 'bird'
type Cue = {
  at: number
  voice: Voice
  hz: number
  endHz: number
  length: number
  level: number
  pan: number
}

function arrange() {
  const cues: Cue[] = []
  const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
  function add(at: number, voice: Voice, hz: number, length: number, level: number, endHz = hz, pan = 0) {
    cues.push({ at, voice, hz, endHz, length, level, pan })
  }

  // A shepherd's pipe in G. Each pair is a pitch and its length in beats.
  function phrase(at: number, bass: number, beat: number, ...line: [number, number][]) {
    const start = at
    for (const [pitch, beats] of line) {
      const length = beat * beats
      if (pitch) add(at, 'pipe', hz(pitch), length, 0.065)
      at += length
    }
    add(start, 'strings', hz(bass), at - start, 0.046)
  }
  phrase(0.5, 43, 0.83, [62, 1], [67, 1.5], [69, 0.5], [71, 2], [69, 1], [67, 2])
  phrase(8.1, 48, 0.9, [64, 1.5], [62, 0.5], [60, 2], [0, 0.5], [62, 1.5])
  phrase(15.8, 43, 0.63, [62, 1], [67, 1.5], [69, 0.5], [71, 1])
  phrase(36.5, 43, 0.78, [71, 1.5], [69, 0.5], [67, 1], [62, 2])
  phrase(48.5, 45, 0.66, [64, 1], [62, 1], [60, 2])
  phrase(52.7, 40, 0.62, [62, 1], [67, 1.5], [69, 0.5], [67, 1])
  phrase(76.6, 47, 0.7, [62, 1], [67, 1], [66, 2])

  // The same hurried footsteps for both false alarms, cut short the second time.
  function climb(at: number, beat: number, steps: number) {
    const pitches = [43, 50, 55, 50, 45, 52, 55, 52]
    for (let i = 0; i < steps; i++)
      add(at + i * beat, 'pluck', hz(pitches[i % pitches.length]!), beat * 1.3, i % 2 ? 0.044 : 0.071)
  }
  climb(26.5, 0.47, 17)
  climb(59.9, 0.4, 8)

  // The shepherd's last cry and the silence in the fields have no accompaniment.
  add(80.15, 'strings', hz(40), 5.4, 0.074)
  add(81.3, 'strings', hz(47), 3.8, 0.056)
  add(84.3, 'strings', hz(41), 4.7, 0.065)
  add(88.6, 'strings', hz(35), 3.2, 0.069)
  for (let i = 0, at = 83.1; at < 91.4; i++, at += 0.59 - i * 0.016) {
    const root = at < 88.6 ? 40 : 35
    add(at, 'pluck', hz(root + (i % 2 ? 7 : 0)), 0.46, i % 2 ? 0.065 : 0.108)
  }
  add(102.4, 'strings', hz(40), 4.3, 0.045)
  phrase(109.9, 45, 1.04, [60, 1], [59, 1], [57, 2])
  phrase(114.4, 40, 1.08, [55, 1], [54, 1], [52, 2])

  function bell(at: number, pitch: number, pan: number) {
    add(at, 'bell', pitch, 0.76, 0.023, pitch, pan)
    add(at, 'bell', pitch * 1.48, 0.5, 0.013, pitch * 1.48, pan)
    add(at, 'bell', pitch * 2.27, 0.27, 0.008, pitch * 2.27, pan)
  }
  for (const at of [2.6, 4.5, 12.8, 35.6, 39.9, 52.2, 64.3, 85.4, 86.2, 87.6])
    bell(at, 814, -0.36)
  for (const at of [4.86, 13.12, 37.1, 65.1, 85.78, 87.08])
    bell(at, 1032, 0.41)
  for (const at of [0.75, 6.4, 11.1, 38.1, 54.3, 66.8]) {
    add(at, 'bird', 1840, 0.15, 0.011, 2760, -0.58)
    add(at + 0.21, 'bird', 2520, 0.2, 0.009, 1730, -0.58)
  }
  return cues.sort((a, b) => a.at - b.at)
}

const cues = arrange()

export function createScore() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  let instruments = ctx.createGain()
  instruments.connect(master)
  const pipe = ctx.createPeriodicWave([0, 0, 0, 0, 0], [0, 1, 0.12, 0.24, 0.035])
  const strings = ctx.createPeriodicWave([0, 0, 0, 0, 0], [0, 1, 0.43, 0.19, 0.08])

  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const wind = ctx.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  const grass = ctx.createBiquadFilter()
  grass.type = 'bandpass'
  grass.frequency.value = 580
  const breeze = ctx.createGain()
  breeze.gain.value = 0.042
  wind.connect(grass).connect(breeze).connect(master)
  wind.start()

  function sound(cue: Cue, elapsed: number) {
    const { voice, hz, endHz, level, length, pan } = cue
    const sustained = voice === 'pipe' || voice === 'strings'
    const left = length - elapsed
    if (left < 0.04 || (!sustained && elapsed > 0.12)) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    if (voice === 'pipe') osc.setPeriodicWave(pipe)
    if (voice === 'strings' || voice === 'pluck') osc.setPeriodicWave(strings)
    osc.frequency.setValueAtTime(voice === 'pipe' ? hz * 0.988 : hz, now)
    osc.frequency.exponentialRampToValueAtTime(endHz, now + (voice === 'pipe' ? left * 0.15 : left))
    const envelope = ctx.createGain()
    const attack = { pipe: 0.09, strings: 0.46, pluck: 0.012, bell: 0.003, bird: 0.039 }[voice]
    const peak = level * Math.min(1, 2 * left / length)
    envelope.gain.setValueAtTime(0, now)
    envelope.gain.linearRampToValueAtTime(peak, now + Math.min(attack, left * 0.28))
    if (sustained) envelope.gain.linearRampToValueAtTime(peak * 0.7, now + left * 0.71)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + left)
    osc.connect(envelope)
    if (pan) {
      const position = ctx.createStereoPanner()
      position.pan.value = pan
      envelope.connect(position).connect(instruments)
    } else envelope.connect(instruments)
    osc.start(now)
    osc.stop(now + left)
  }

  let last = -1, next = 0, wasCover = false
  return {
    play(on: boolean, narrating = false) {
      if (on) void ctx.resume()
      else last = -1
      master.gain.setTargetAtTime(on ? (narrating ? 0.22 : 0.62) : 0, ctx.currentTime, 0.04)
    },
    update(t: number, cover: boolean) {
      if (cover) t %= 15
      const jump = last < 0 || t < last || t - last >= 0.75 || cover !== wasCover
      if (jump) {
        // Fade tails from the previous shot, then pick up any held notes at the new time.
        instruments.gain.setTargetAtTime(0, ctx.currentTime, 0.015)
        instruments = ctx.createGain()
        instruments.connect(master)
        next = 0
      }
      while (next < cues.length && cues[next]!.at <= t) {
        const cue = cues[next++]!
        sound(cue, t - cue.at)
      }
      if (jump || Math.floor(t * 2) !== Math.floor(last * 2)) {
        const danger = t >= 80 && t < 92
        const gust = danger ? 0.105 : 0.044 + Math.sin(t * 0.75) * 0.013
        grass.frequency.setTargetAtTime(danger ? 280 : 550 + 90 * Math.sin(t), ctx.currentTime, 0.6)
        breeze.gain.setTargetAtTime(gust * Math.min(1, (120 - t) / 3), ctx.currentTime, 0.35)
      }
      last = t
      wasCover = cover
    },
    dispose() { void ctx.close() },
  }
}
