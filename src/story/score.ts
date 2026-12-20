// D minor lullaby. Each phrase starts on a film cue, with a held bass under
// the melody. Zero leaves a beat empty. The last phrase returns an octave lower.
const phrases: [start: number, bass: number, ...melody: number[]][] = [
  [0.5, 38, 65, 64, 62],
  [11.8, 46, 62, 60, 58],
  [17.5, 43, 58, 57, 55],
  [24.4, 45, 57, 0, 55, 52],
  // Let the wind return alone as each flame fades.
  [36.8, 38, 62, 64, 65],
  [42.6, 46, 65, 0, 62, 60],
  [56.2, 43, 62, 60, 58],
  [62.8, 38, 57, 0, 65, 64, 62],
  [78.8, 46, 62, 65, 64, 62],
  [85.4, 43, 58, 57],
  [94.6, 38, 65, 0, 64, 62],
  // Leave the girl's plea and the first light of morning unaccompanied.
  [109.1, 46, 62, 60],
  [123.3, 43, 58, 57, 55],
  [128.5, 38, 57, 0, 53, 50],
  [145.2, 45, 64, 61, 57],
  [150.1, 38, 53, 52, 50],
]
const beat = 1.2
const notes = phrases.flatMap(([start, bass, ...melody]) => [
  { start, midi: bass, volume: 0.061, length: (melody.length - 1) * beat + 2.4, attack: 0.52 },
  ...melody.flatMap((midi, i) => midi ? [
    { start: start + i * beat, midi, volume: i ? 0.071 : 0.083, length: 2.4, attack: 0.13 },
  ] : []),
])
const strikes = [35.9, 55.1, 77.7, 107.7, 122.3]

export function createScore() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const strings = ctx.createPeriodicWave([0, 0, 0, 0, 0], [0, 1, 0.27, 0.09, 0.035])
  let music = ctx.createGain()
  music.connect(master)

  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const wind = ctx.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  const tone = ctx.createBiquadFilter()
  tone.type = 'bandpass'
  tone.Q.value = 1.5
  tone.frequency.value = 400
  const breeze = ctx.createGain()
  breeze.gain.value = 0.09
  wind.connect(tone).connect(breeze).connect(master)
  wind.start()

  function note(midi: number, volume: number, length: number, attack: number, bus = master) {
    const now = ctx.currentTime
    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(0.0001, now)
    envelope.gain.linearRampToValueAtTime(volume, now + Math.min(attack, length * 0.25))
    envelope.gain.exponentialRampToValueAtTime(volume * 0.36, now + length * 0.52)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + length)
    envelope.connect(bus)
    const oscillator = ctx.createOscillator()
    if (bus === music) oscillator.setPeriodicWave(strings)
    oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    oscillator.connect(envelope)
    oscillator.start(now)
    oscillator.stop(now + length)
  }

  function scratch() {
    const now = ctx.currentTime
    const strike = ctx.createBufferSource()
    strike.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 1600
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0, now)
    amp.gain.linearRampToValueAtTime(0.068, now + 0.043)
    amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)
    strike.connect(filter).connect(amp).connect(master)
    strike.start(now, 0, 0.52)
    note(74, 0.015, 0.65, 0.05)
  }

  let last = -1
  let wasCover = false
  return {
    play(on: boolean, narrating = false) {
      if (on) void ctx.resume()
      else last = -1
      const level = narrating ? 0.22 : 0.63
      master.gain.setTargetAtTime(on ? level : 0, ctx.currentTime, 0.04)
    },
    update(t: number, cover: boolean) {
      if (cover) t %= 32
      const jump = last < 0 || t < last || t - last >= 0.75 || wasCover !== cover
      if (jump) {
        // Release the previous chord quickly when seeking or changing chapters.
        music.gain.setTargetAtTime(0, ctx.currentTime, 0.018)
        music = ctx.createGain()
        music.connect(master)
      }
      if (!cover && !jump && strikes.some(cue => last < cue && t >= cue))
        scratch()
      if (!cover && !jump && t > 6 && t < 11 && Math.floor(t * 6) !== Math.floor(last * 6)) {
        note(Math.floor(t * 2.5) % 2 ? 43 : 40, 0.11, 0.15, 0.006)
        note(55, 0.05, 0.081, 0.014)
      }
      for (const { start, midi, volume, length, attack } of notes) {
        if (start > t) break
        if (!jump && start <= last) continue
        const remaining = start + length - t
        if (remaining > 0.1)
          note(midi, volume * (remaining / length) ** 2, remaining, attack, music)
      }
      if (jump || Math.floor(t * 2) !== Math.floor(last * 2)) {
        const warmth = !cover && ((t > 36 && t < 50) || (t > 55 && t < 72)
          || (t > 78 && t < 90) || (t > 108 && t < 136))
        tone.frequency.setTargetAtTime(370 + Math.sin(t * 0.62) * 110, ctx.currentTime, 0.55)
        breeze.gain.setTargetAtTime(warmth ? 0.028 : 0.088 + Math.sin(t) * 0.022, ctx.currentTime, 0.44)
      }
      last = t
      wasCover = cover
    },
    dispose() { void ctx.close() },
  }
}
