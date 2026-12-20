<script setup lang="ts">
import StoryPlayer from '@/story/StoryPlayer.vue'
import { createFilm } from '@/wolf/film'
import { createScore } from '@/wolf/score'
import { captions, chapters, duration } from '@/wolf/story'
import narrationUrl from '@/wolf/narration.zh-CN.mp3'
import '@/wolf/wolf.css'
</script>

<template>
  <StoryPlayer class="wolf-story" title="狼来了" collection="伊索寓言"
    english-title="The Boy Who Cried Wolf" description="牧童和羊群站在山坡上，山下是村庄和农田。"
    credits="伊索寓言" :create-film="createFilm" :create-score="createScore"
    :chapters="chapters" :captions="captions" :duration="duration" :narration-url="narrationUrl" />
</template>
