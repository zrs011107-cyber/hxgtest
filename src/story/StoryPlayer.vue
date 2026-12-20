<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { clock } from '@/story/story'
import Icon from '@/story/StoryIcon.vue'
import '@/story/cinema.css'

const { createFilm, createScore, chapters, captions, duration, title, collection } = defineProps<{
  title: string
  collection: string
  description: string
  credits: string
  englishTitle: string
  narrationUrl: string
  duration: number
  chapters: readonly { name: string; start: number; icon: string }[]
  captions: readonly [number, string][]
  createFilm: (canvas: HTMLCanvasElement) => {
    draw(t: number, cover: boolean, pointerX: number, pointerY: number): void
    resize(): void
    setResolution(maximum: number): void
    dispose(): void
  }
  createScore: () => {
    play(on: boolean, reading?: boolean): void
    update(t: number, cover: boolean): void
    dispose(): void
  }
}>()

const stage = ref<HTMLElement>()
const screen = ref<HTMLCanvasElement>()
const panel = ref<HTMLDialogElement>()
const voice = ref<HTMLAudioElement>()
const narration = ref(true)
const voiceError = ref(false)
const isCover = ref(true)
const running = ref(false)
const sound = ref(true)
const voiceOn = computed(() => sound.value && narration.value && !voiceError.value)
const voiceLabel = computed(() => voiceError.value ? '重新加载旁白' : voiceOn.value ? '关闭旁白' : '打开旁白')
const subtitles = ref(true)
const expanded = ref(false)
const ready = ref(false)
const failed = ref(false)
const controls = ref(true)
const playhead = ref(0)
const ended = computed(() => playhead.value >= duration)
const chapter = computed(() => chapters.reduce((active, item, i) => item.start <= playhead.value ? i : active, 0))
const caption = computed(() => captions.reduce((line, [t, text]) => t <= playhead.value ? text : line, ''))
const current = computed(() => chapters[chapter.value]!)
const oldTitle = document.title
let film: ReturnType<typeof createFilm> | undefined
let score: ReturnType<typeof createScore> | undefined
let raf = 0, last = 0, hideTimer = 0
let coverTime = 0, pointerX = 0, pointerY = 0, panX = 0, panY = 0
let resume = false, dirty = true
let slowFrames = 0

function wake() {
  controls.value = true
  clearTimeout(hideTimer)
  if (running.value) hideTimer = window.setTimeout(() => { controls.value = false }, 3200)
}
function audio() {
  const on = sound.value && (running.value || isCover.value) && !panel.value?.open
  if (!score && on && window.AudioContext) score = createScore()
  const reading = running.value && voiceOn.value
  score?.play(on, reading)
  const track = voice.value
  if (!track) return
  if (!reading) {
    if (!track.paused) {
      track.pause()
      if (!ended.value) playhead.value = track.currentTime
    }
    return
  }
  if (Math.abs(track.currentTime - playhead.value) > 0.005) track.currentTime = playhead.value
  void track.play().catch(error => {
    // A quick pause or chapter change can cancel an outstanding play request.
    if (error.name !== 'AbortError' && running.value && voiceOn.value) voiceFailed()
  })
}
function voiceFailed() {
  voiceError.value = true
  voice.value?.pause()
  score?.play(sound.value && running.value)
}
function toggleNarration() {
  narration.value = !voiceOn.value
  if (narration.value) sound.value = true
  if (voiceError.value) {
    voiceError.value = false
    voice.value?.load()
  }
  if (running.value) audio()
  wake()
}
function finish() {
  playhead.value = duration
  setRunning(false)
}
function toggleSound() {
  sound.value = !sound.value
  audio()
}
function setRunning(value: boolean) {
  running.value = value
  last = performance.now()
  dirty = true
  wake()
  audio()
}
function playAt(t: number) {
  resume = false
  if (panel.value?.open) panel.value.close()
  isCover.value = false
  playhead.value = t
  setRunning(true)
}
function togglePlay() {
  if (isCover.value || ended.value) playAt(0)
  else setRunning(!running.value)
}
function seek(t: number) {
  playhead.value = Math.max(0, Math.min(duration, t))
  if (voice.value && voiceOn.value) voice.value.currentTime = playhead.value
  if (ended.value) setRunning(false)
  last = performance.now()
  dirty = true
  wake()
}
function back() {
  setRunning(false)
  film?.setResolution(2100000)
  slowFrames = 0
  isCover.value = true
  playhead.value = 0
  coverTime = 0
}
function openMenu() {
  resume = running.value
  panel.value?.showModal()
  setRunning(false)
}
function closeMenu() {
  if (resume) setRunning(true)
  resume = false
}
async function fullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else if (document.fullscreenEnabled) await stage.value?.requestFullscreen()
}
const canFullscreen = document.fullscreenEnabled
function syncFullscreen() {
  expanded.value = Boolean(document.fullscreenElement)
}
function move(e: PointerEvent) {
  if (isCover.value && e.pointerType === 'mouse') {
    panX = e.clientX / innerWidth - 0.5
    panY = e.clientY / innerHeight - 0.5
  }
  if (!controls.value || running.value) wake()
}
function key(e: KeyboardEvent) {
  if (!ready.value || panel.value?.open || e.ctrlKey || e.altKey || e.metaKey) return
  if (e.target instanceof HTMLInputElement && e.key.startsWith('Arrow')) return
  switch (e.code) {
    case 'Space': togglePlay(); break
    case 'ArrowRight': if (!isCover.value) seek(playhead.value + 5); break
    case 'ArrowLeft': if (!isCover.value) seek(playhead.value - 5); break
    case 'KeyF': void fullscreen(); break
    case 'KeyM': toggleSound(); break
    case 'KeyN': toggleNarration(); break
    case 'KeyC': subtitles.value = !subtitles.value; break
    case 'Escape': if (!isCover.value && !expanded.value) back(); break
    default: return
  }
  e.preventDefault()
  wake()
}
function frame(now: number) {
  const dt = last ? Math.max(0, (now - last) / 1000) : 0
  last = now
  if (running.value) {
    // Lower the pixel count on sustained slow playback, ignoring isolated shader compilation stalls.
    if (dt > 0.052) slowFrames++
    else slowFrames = Math.max(0, slowFrames - 1)
    if (slowFrames === 18) film?.setResolution(1000000)
    if (slowFrames === 46) film?.setResolution(580000)
    // Follow the recording through buffering and slow renders without losing a syllable.
    playhead.value = voiceOn.value && voice.value
      ? Math.min(duration, voice.value.currentTime)
      : Math.min(duration, playhead.value + dt)
    if (ended.value) setRunning(false)
  }
  if (isCover.value && !panel.value?.open) {
    coverTime += dt
    pointerX += (panX - pointerX) * 0.044
    pointerY += (panY - pointerY) * 0.044
  }
  if (dirty || running.value || (isCover.value && !panel.value?.open)) {
    const t = isCover.value ? coverTime : playhead.value
    film?.draw(t, isCover.value, pointerX, pointerY)
    if (sound.value && (isCover.value || running.value)) score?.update(t, isCover.value)
    dirty = false
  }
  raf = requestAnimationFrame(frame)
}
function resize() {
  film?.resize()
  dirty = true
}
function visibility() {
  if (document.hidden) {
    if (running.value) setRunning(false)
    score?.play(false)
  }
  last = performance.now()
}
onMounted(() => {
  document.title = title + ' · ' + collection
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', key)
  document.addEventListener('fullscreenchange', syncFullscreen)
  document.addEventListener('visibilitychange', visibility)
  raf = requestAnimationFrame(() => {
    try {
      film = createFilm(screen.value!)
      frame(performance.now())
      ready.value = true
    } catch (error) {
      console.error(error)
      failed.value = true
    }
  })
})
onBeforeUnmount(() => {
  document.title = oldTitle
  clearTimeout(hideTimer)
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', resize)
  window.removeEventListener('keydown', key)
  document.removeEventListener('fullscreenchange', syncFullscreen)
  document.removeEventListener('visibilitychange', visibility)
  voice.value?.pause()
  score?.dispose()
  film?.dispose()
})
</script>

<template>
  <section ref="stage" class="cinema" :class="{ cover: isCover, idle: !controls && running }"
    :aria-label="title + '，三维动画'" @pointermove="move" @focusin="wake">
    <audio ref="voice" :src="narrationUrl" preload="auto" @ended="finish" @error="voiceFailed"></audio>
    <canvas ref="screen" :aria-label="description"
      @click="!isCover && !ended && togglePlay()"></canvas>
    <div class="shading"></div>
    <header class="topbar">
      <RouterLink v-if="isCover" class="round" to="/" title="返回首页" aria-label="返回首页">
        <Icon name="back"/>
      </RouterLink>
      <button v-else class="round" aria-label="返回封面" title="返回封面" @click="back"><Icon name="back"/></button>
      <button class="now" v-if="!isCover && !ended" @click="openMenu">
        <span>第{{ '一二三四五六'[chapter] }}章</span>{{ current.name }}
      </button>
      <div class="tools">
        <button class="round narration" :class="{ active: voiceOn }" :aria-pressed="voiceOn"
          :aria-label="voiceLabel" :title="voiceLabel + ' (N)'" @click="toggleNarration">
          <Icon :name="voiceOn ? 'reading' : 'book'"/><span>{{ voiceError ? '重试旁白' : '旁白' }}</span>
        </button>
        <button v-if="!isCover" class="round cc" :class="{ off: !subtitles }" :aria-pressed="subtitles"
          :aria-label="subtitles ? '关闭字幕' : '打开字幕'" title="字幕 (C)" @click="subtitles = !subtitles"><Icon name="caption"/></button>
        <button class="round" :aria-label="sound ? '静音' : '打开声音'" :title="sound ? '静音 (M)' : '打开声音 (M)'"
          @click="toggleSound"><Icon :name="sound ? 'sound' : 'mute'"/></button>
        <button v-if="canFullscreen" class="round" :title="expanded ? '退出全屏 (F)' : '全屏 (F)'"
          :aria-label="expanded ? '退出全屏' : '全屏'" @click="fullscreen"><Icon :name="expanded ? 'shrink' : 'expand'"/></button>
      </div>
    </header>

    <div v-if="failed" class="notice">
      <strong>暂时无法绘制三维场景</strong>
      <p>请在浏览器中开启硬件加速，或用支持 WebGL 2 的浏览器重新打开。</p>
    </div>
    <div v-else-if="!ready" class="notice"><i class="twinkle"></i>故事即将开始</div>
    <div v-else-if="isCover" class="poster">
      <div class="eyebrow"><span></span>{{ collection }}<span></span></div>
      <h1 :aria-label="title"><slot><span>{{ title }}</span></slot></h1>
      <p class="en" lang="en">{{ englishTitle }}</p>
      <div class="actions">
        <button class="primary" @click="playAt(0)"><Icon name="play"/>开始播放</button>
        <button class="secondary" @click="openMenu"><Icon name="list"/>章节目录</button>
      </div>
    </div>
    <template v-else-if="!ended">
      <div v-if="subtitles" class="captions"><span :key="caption">{{ caption }}</span></div>
      <button v-if="!running" class="paused round" aria-label="继续播放" @click="togglePlay"><Icon name="play"/></button>
      <footer class="transport">
        <div class="progress">
          <div class="track"><div :style="{ width: (playhead / duration) * 100 + '%' }"></div></div>
          <i v-for="item in chapters.slice(1)" :key="item.start" :style="{ left: item.start / duration * 100 + '%' }"></i>
          <input type="range" min="0" :max="duration" step="0.1" aria-label="播放进度" :value="playhead"
            :aria-valuetext="clock(playhead)" @input="seek(Number(($event.target as HTMLInputElement).value))"/>
        </div>
        <div class="controls">
          <button aria-label="上一章" :disabled="chapter === 0 && playhead < 1"
            @click="playAt(chapters[Math.max(0, chapter - 1)]!.start)"><Icon name="prev"/></button>
          <button :aria-label="running ? '暂停' : '播放'" @click="togglePlay"><Icon :name="running ? 'pause' : 'play'"/></button>
          <button aria-label="下一章" :disabled="chapter === chapters.length - 1"
            @click="playAt(chapters[chapter + 1]!.start)"><Icon name="next"/></button>
          <time>{{ clock(playhead) }} <span>/ {{ clock(duration) }}</span></time>
          <button class="toc" @click="openMenu"><Icon name="list"/>章节目录</button>
        </div>
      </footer>
    </template>
    <div v-else class="finale">
      <div class="eyebrow"><span></span>剧终<span></span></div>
      <h2>{{ title }}</h2>
      <p>{{ credits }}</p>
      <div class="actions">
        <button class="primary" @click="playAt(0)"><Icon name="replay"/>重新播放</button>
        <button class="secondary" @click="back">返回封面</button>
      </div>
    </div>
    <dialog ref="panel" aria-label="章节目录" @close="closeMenu" @click.self="panel?.close()">
      <div class="contents">
        <div class="menu-title">
          <h2>章节目录</h2><time>全片 {{ clock(duration) }}</time>
          <button class="round" aria-label="关闭目录" @click="panel?.close()"><Icon name="close"/></button>
        </div>
        <button v-for="(item, index) in chapters" :key="item.start" :class="{ active: !isCover && index === chapter }"
          class="row" @click="playAt(item.start)">
          <Icon :name="item.icon"/><small>0{{ index + 1 }}</small><strong>{{ item.name }}</strong>
          <time>{{ clock(item.start) }}</time><Icon name="play"/>
        </button>
      </div>
    </dialog>
  </section>
</template>
