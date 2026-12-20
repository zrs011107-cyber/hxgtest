<script setup lang="ts">
import StoryPlayer from '@/story/StoryPlayer.vue'
import { createFilm } from '@/story/film'
import { createScore } from '@/story/score'
import { captions, chapters, duration } from '@/story/story'
import narrationUrl from '@/story/narration.zh-CN.mp3'
</script>

<template>
  <StoryPlayer title="卖火柴的小女孩" collection="安徒生童话" english-title="The Little Match Girl"
    description="雪夜街灯下的卖火柴小女孩" credits="原著　汉斯·克里斯汀·安徒生"
    :create-film="createFilm" :create-score="createScore" :chapters="chapters" :captions="captions"
    :duration="duration" :narration-url="narrationUrl">
    <span>卖火柴的</span><span>小女孩</span>
    <svg class="stardust" viewBox="0 0 245 104" fill="none" aria-hidden="true">
      <path d="M4 94C118 86 216 43 216 33S194 18 176 22c24-8 44-3 43 10C217 53 99 92 4 94Z" fill="url(#trail)"/>
      <path d="M205 8c0 17-4 22-17 25 13 1 16 5 17 22 3-17 6-21 19-23-14-1-17-7-19-24Z" fill="#ffe7a4"/>
      <path d="M231 0q0 10-8 11 8 0 8 10 1-9 8-10-7-1-8-11ZM180 50q0 7-5 8 5 0 5 7 1-6 6-7-5-1-6-8Z" fill="#ffcf78"/>
      <g fill="#ffdd95"><circle cx="164" cy="77" r="1.5"/><circle cx="213" cy="60" r="1"/><circle cx="140" cy="73" r="1.4"/><circle cx="198" cy="18" r="1.2"/><circle cx="186" cy="43" r="1.3"/></g>
      <defs><linearGradient id="trail"><stop stop-color="#ffa340" stop-opacity="0"/><stop offset="1" stop-color="#ffe4a0"/></linearGradient></defs>
    </svg>
  </StoryPlayer>
</template>
