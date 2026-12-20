<script setup lang="ts">
import { clock, duration as winterTime } from '@/story/story'
import { duration as wolfTime } from '@/wolf/story'

const stories = [
  { path: '/wolf', cover: '/story/wolf-cover.webp', title: '狼来了', series: '伊索寓言', duration: wolfTime },
  { path: '/new-page', cover: '/story/match-cover.webp', title: '卖火柴的小女孩', series: '安徒生童话', duration: winterTime },
]
</script>

<template>
  <div class="theatre">
    <header class="masthead">
      <svg class="emblem" viewBox="0 0 110 65" fill="none" aria-hidden="true">
        <circle cx="55" cy="36" r="20" fill="#edab50" />
        <path d="M55 3v7m16-3-3 6m15 6-6 4m13 11-8 1M39 7l3 6m-15 6 6 4M20 34l8 1"
          stroke="#ce8539" stroke-width="2.8" stroke-linecap="round" />
        <path d="M9 31q23-3 46 15 23-18 46-15v25q-25-3-46 8Q34 53 9 56Z" fill="#315044" />
        <path d="M15 24q24 1 40 21 16-20 40-21l-1 25q-21 0-39 11-18-11-39-11Z"
          fill="#fffbed" stroke="#315044" stroke-width="2.6" stroke-linejoin="round" />
        <path d="M55 45v14M23 33q14 2 24 12m-23-5q12 2 22 10m40-17Q73 35 63 45m23-5Q74 42 64 50"
          stroke="#315044" stroke-width="1.8" stroke-linecap="round" />
      </svg>
      <h1>故事小剧场</h1>
      <p>今天想听哪个故事？</p>
    </header>
    <main class="shelf" aria-label="选择故事">
      <RouterLink v-for="story in stories" :key="story.path" :to="story.path" class="book"
        :aria-label="`打开《${story.title}》，${story.series}，${clock(story.duration)}`">
        <div class="cover">
          <img :src="story.cover" alt="" width="960" height="540" draggable="false">
          <time :datetime="`PT${story.duration}S`">{{ clock(story.duration) }}</time>
        </div>
        <div class="caption">
          <div>
            <span class="series">{{ story.series }}</span>
            <h2>{{ story.title }}</h2>
          </div>
          <span class="play" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M6 4.42c0-1.4 1.54-2.27 2.74-1.54l12.1 7.57a1.83 1.83 0 0 1 0 3.1l-12.1 7.57A1.8 1.8 0 0 1 6 19.58Z" /></svg>
          </span>
        </div>
      </RouterLink>
    </main>

    <svg class="landscape" viewBox="0 0 1600 220" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <g id="fir">
          <path d="M0 0v-87" stroke="currentColor" stroke-width="4" />
          <path fill="currentColor" d="m0-100-16 37 8-3-15 25 11-3-17 26q14-3 29-11 15 8 29 11L12-44l11 3L8-66l8 3Z" />
        </g>
        <g id="sprig" stroke="currentColor" stroke-width="2" fill="currentColor">
          <path d="M0 0q-5-36-27-58" fill="none" />
          <path d="M-8-26Q-6-53 4-56q2 21-12 30m5 14q-7-21-29-23 9 17 29 23m-13-29q-9-19-23-18 6 13 23 18" />
        </g>
      </defs>
      <path fill="#f0e7d2" d="M0 61q170 109 481 105t412 7q231 23 430-4t277-111v162H0Z" />
      <path fill="#e6dec5" d="M0 110q145-17 370 42t458 33q148-16 325-19 253-9 447-77v131H0Z" />
      <g color="#c4c4a0">
        <use href="#fir" transform="translate(63 130) scale(1.12)" />
        <use href="#fir" transform="translate(131 132) scale(.73)" />
        <use href="#fir" transform="translate(198 152) scale(1)" />
        <use href="#fir" transform="translate(227 149) scale(.56)" />
        <use href="#fir" transform="translate(1411 151) scale(.68)" />
        <use href="#fir" transform="translate(1512 129) scale(1.1)" />
        <use href="#fir" transform="translate(1553 130) scale(.63)" />
      </g>
      <path fill="#d5d6b5" d="M0 96q192 25 334 74 175 59 503 23 291-32 411-25 166-2 352-68v120H0Z" />
      <path fill="#c5cba8" d="M0 137q228 4 481 83H0Zm1600-5q-237-11-527 88h527Z" />
      <g color="#a8b28a">
        <use href="#sprig" transform="translate(87 224) scale(1.5)" />
        <use href="#sprig" transform="translate(96 227) scale(-1 1)" />
        <use href="#sprig" transform="translate(245 227) scale(.7)" />
        <use href="#sprig" transform="translate(1433 225) scale(-1.2 1.2)" />
        <use href="#sprig" transform="translate(1517 221) scale(1.5)" />
        <use href="#sprig" transform="translate(1523 225) scale(-1.9 1.9)" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
:global(body:has(.theatre) #__vue-devtools-container__) { display: none; }

.theatre {
  --ink: #273f36;
  --paper: #faf4e6;
  --serif: 'Songti SC', 'Noto Serif CJK SC', STSong, SimSun, serif;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  padding: max(30px, 5svh, env(safe-area-inset-top)) 5vw max(88px, 14svh, env(safe-area-inset-bottom));
  background: radial-gradient(ellipse at 50% 34%, #fffdf6 0, transparent 75%), var(--paper);
  color: var(--ink);
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
.masthead {
  display: grid;
  justify-items: center;
  margin-bottom: clamp(24px, 5svh, 54px);
}
.emblem {
  width: clamp(64px, 9svh, 94px);
  margin-bottom: 9px;
}
h1, h2 {
  line-height: 1.25;
  font-weight: 700;
}
h1 {
  display: flex;
  align-items: center;
  gap: .51em;
  font: 700 clamp(38px, 4.25vw, 64px) / 1.25 'STKaiti', 'KaiTi', var(--serif);
  letter-spacing: .095em;
}
h1::before, h1::after {
  content: '';
  width: 1.62em;
  height: .21em;
  background: linear-gradient(90deg, transparent, #b88646) left center / calc(100% - .34em) 1px no-repeat,
    #be8a4900 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='%23b88646' d='M6 0q1 5 6 6-5 1-6 6-1-5-6-6 5-1 6-6'/%3E%3C/svg%3E") right center / .21em .21em no-repeat;
}
h1::after { transform: scaleX(-1); margin-left: -.095em; }
.masthead p {
  margin-top: .66em;
  font-size: clamp(14px, 1.13vw, 17px);
  color: #716349;
  padding-left: .75em;
  letter-spacing: .17em;
}
.shelf {
  width: min(100%, 1140px);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(24px, 3.3vw, 52px);
}
.shelf .book {
  --accent: #386348;
  display: block;
  position: relative;
  background: #fffdf7;
  color: var(--ink);
  padding: clamp(7px, .71vw, 11px);
  border: 1px solid #ded5be;
  border-radius: 20px;
  box-shadow: 0 3px 0 -1px #f1e9d7, 0 4px 0 -1px #dcceb5, 0 13px 32px -14px #68481948;
  transition: translate .25s ease, box-shadow .25s ease;
  -webkit-tap-highlight-color: transparent;
}
.shelf .book:nth-child(2) { --accent: #405379; }
.cover {
  position: relative;
  aspect-ratio: 16/9;
  overflow: hidden;
  background: #d8dec7;
  border-radius: 13px;
}
.book:nth-child(2) .cover { background: #283150; }
.cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform .5s ease;
}
.cover time {
  position: absolute;
  bottom: 13px;
  right: 14px;
  color: #fffdf7;
  background: rgb(12 22 27 / 74%);
  border: 1px solid #fff3;
  border-radius: 6px;
  padding: 3px 8px;
  letter-spacing: .05em;
  font: 500 13px/1.4 'Segoe UI', sans-serif;
  font-variant-numeric: tabular-nums;
}
.caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: clamp(16px, 1.5vw, 24px) clamp(12px, 1.36vw, 23px) clamp(10px, 1.04vw, 17px);
  gap: 8px;
}
.series {
  display: block;
  margin-bottom: .36em;
  color: #806441;
  line-height: 1.35;
  font-size: clamp(12px, .98vw, 15px);
  letter-spacing: .145em;
}
h2 {
  font-family: var(--serif);
  font-size: clamp(23px, 2.42vw, 36px);
  letter-spacing: .055em;
}
.play {
  flex: none;
  width: clamp(46px, 4.1vw, 62px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--accent);
  display: grid;
  place-items: center;
}
.play svg { width: 47%; fill: #fffcf0; }
.book:focus-visible { outline: 3px solid var(--accent); outline-offset: 6px; }
.book:active { translate: 0 2px; }
.landscape {
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 100%;
  height: min(24svh, 15vw);
  pointer-events: none;
  z-index: -1;
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .book:hover {
    translate: 0 -5px;
    box-shadow: 0 3px 0 -1px #f1e9d7, 0 4px 0 -1px #dcceb5, 0 18px 37px -15px #68481964;
  }
  .book:hover img { transform: scale(1.025); }
}
@media (max-width: 720px) {
  .theatre { padding: max(26px, env(safe-area-inset-top)) 5.4vw 82px; }
  .shelf { max-width: 460px; grid-template-columns: 1fr; gap: 23px; }
  .emblem { width: 58px; margin-bottom: 5px; }
  h1 { font-size: clamp(31px, 8.5vw, 40px); }
  h1::before, h1::after { width: 1.15em; }
  .masthead { margin-bottom: 24px; }
  .masthead p { font-size: 13px; margin-top: 6px; }
  h2 { font-size: clamp(21px, 6vw, 28px); }
  .caption { padding: 14px 11px 9px; }
  .cover time { bottom: 9px; right: 10px; padding: 2px 6px; font-size: 12px; }
  .landscape { width: 150%; left: -25%; height: 85px; }
}
@media (min-width: 721px) and (max-height: 740px) {
  .theatre { padding-block: 25px 66px; }
  .emblem { width: 56px; }
  h1 { font-size: 42px; }
  .masthead { margin-bottom: 24px; }
  .shelf { max-width: 1024px; }
  .landscape { height: 105px; }
}
</style>
