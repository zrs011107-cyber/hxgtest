// A small music box, with a lower string voice and filtered wind.
const chords = [
  [50, 57, 62, 65], [46, 53, 58, 62], [41, 48, 57, 60], [48, 55, 60, 64],
  [43, 50, 58, 62], [45, 52, 57, 61], [50, 57, 62, 65], [45, 52, 57, 64],
]
const melody = [
  74, 0, 77, 76, 74, 69, 70, 0, 74, 0, 72, 0,
  69, 0, 72, 77, 76, 0, 67, 0, 64, 0, 0, 0,
  70, 0, 69, 0, 67, 65, 64, 0, 69, 0, 73, 0,
  74, 0, 77, 0, 81, 0, 76, 0, 73, 0, 0, 0,
]

export function createScore() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const wash = ctx.createDelay()
  wash.delayTime.value = 0.32
  const feedback = ctx.createGain()
  feedback.gain.value = 0.23
  wash.connect(feedback).connect(wash)
  feedback.connect(master)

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

  function note(midi: number, volume: number, length: number, attack = 0.014) {
    const now = ctx.currentTime
    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(0.0001, now)
    envelope.gain.exponentialRampToValueAtTime(volume, now + attack)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + length)
    envelope.connect(master)
    envelope.connect(wash)
    const oscillator = ctx.createOscillator()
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
    note(93, 0.023, 1.7)
  }

  let beat = -1
  let last = -1
  return {
    play(on: boolean, narrating = false) {
      if (on) void ctx.resume()
      const level = narrating ? 0.22 : 0.63
      master.gain.setTargetAtTime(on ? level : 0, ctx.currentTime, 0.04)
    },
    update(t: number, cover: boolean) {
      const step = Math.floor(t / 0.41)
      if (!cover && t - last < 0.75 && [35.9, 55.1, 77.7, 107.7, 122.3].some(cue => last < cue && t >= cue))
        scratch()
      if (!cover && t > 6 && t < 11 && Math.floor(t * 6) !== Math.floor(last * 6)) {
        note(step % 2 ? 43 : 40, 0.11, 0.15, 0.006)
        note(55, 0.05, 0.081)
      }
      last = t
      if (beat === step) return
      beat = step
      const chord = chords[Math.floor(step / 6) % 8]!
      const pitch = melody[step % melody.length]!
      const high = t > 77 && t < 136
      if (pitch) {
        note(pitch, 0.087, 2.7)
        note(pitch + 12, high ? 0.031 : 0.018, 1.6)
        note(pitch + 28, 0.006, 0.24)
      }
      if (step % 2 === 0) note(chord[(step / 2) % 3]!, 0.062, 2.7, 0.075)
      if (step % 6 === 0) note(chord[0]! - 12, 0.102, 3.7, 0.34)
      if (high && step % 2) note(12 + chord[step % 4]!, 0.023, 1.6)
      tone.frequency.setTargetAtTime(370 + Math.sin(t * 0.62) * 110, ctx.currentTime, 0.55)
      breeze.gain.setTargetAtTime(high ? 0.028 : 0.088 + Math.sin(t) * 0.022, ctx.currentTime, 0.44)
    },
    dispose() { void ctx.close() },
  }
}
