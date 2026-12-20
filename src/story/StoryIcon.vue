<script setup lang="ts">
defineProps<{ name: string }>()
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path v-if="name === 'play'" fill="currentColor" stroke="none" d="M5 4.3c0-1.6 1.4-2.3 2.8-1.5l12.4 7.6c1.3.8 1.3 2.4 0 3.2L7.8 21.2C6.4 22 5 21.3 5 19.7z"/>
    <path v-else-if="name === 'pause'" fill="currentColor" stroke="none" d="M5 4Q5 3 6 3H9Q10 3 10 4V20Q10 21 9 21H6Q5 21 5 20ZM14 4Q14 3 15 3H18Q19 3 19 4V20Q19 21 18 21H15Q14 21 14 20Z"/>
    <path v-else-if="name === 'back'" d="M20 12H4m7-7-7 7 7 7"/>
    <path v-else-if="name === 'close'" d="m6 6 12 12M6 18 18 6"/>
    <path v-else-if="name === 'next'" d="M5 5v14l11-7ZM19 5v14"/>
    <path v-else-if="name === 'prev'" d="M19 5v14L8 12Zm-14 0v14"/>
    <path v-else-if="name === 'replay'" d="M4 11a8.2 8.2 0 1 1 1.4 6M4 4v7h6"/>
    <path v-else-if="name === 'list'" d="M3 5h.9M3 12h.9M3 19h.9M8 5h13M8 12h13M8 19h13" stroke-width="2"/>
    <path v-else-if="name === 'expand'" d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/>
    <path v-else-if="name === 'shrink'" d="M8 4v5H3m18 0h-5V4M8 20v-5H3m18 0h-5v5"/>
    <g v-else-if="name === 'sound' || name === 'mute'">
      <path d="M3 9h4l5-4.5v15L7 15H3z"/>
      <path v-if="name === 'sound'" d="M15.8 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>
      <path v-else d="m16.3 9.4 5.3 5.3m0-5.3-5.3 5.3"/>
    </g>
    <g v-else-if="name === 'caption'">
      <rect x="2" y="4.5" width="20" height="15" rx="2.6"/>
      <path d="M6 11h4m3 0h5M6 15h7m3 0h2"/>
    </g>
    <g v-else-if="name === 'reading'">
      <path d="M3 10v4m4.5-8v12M12 3v18m4.5-14v10M21 10v4" stroke-width="2"/>
    </g>
    <g v-else-if="name === 'book'">
      <path d="M12 7Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 2v13"/>
      <path d="m6 9 2 .5M16 9.5l2-.5"/>
    </g>
    <path v-else-if="name === 'snow'" d="M12 1v22M3 6l18 12M3 18 21 6M9 3l3 3 3-3M9 21l3-3 3 3M3 10l4-1-1-4M18 19l-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1"/>
    <path v-else-if="name === 'flame'" d="M12 22c-7 0-10-7-6-13 0 3 2 3 2 3 4-3 4-6 3-10 7 5 9 10 8 14-1 4-3 6-7 6ZM9.7 21c-2.6-3.5 2.3-5.7 2.1-8.2 1.8 1.1 4 5.3 2.6 8.2"/>
    <path v-else-if="name === 'feast'" d="M2 18h20M4 16a8 8 0 0 1 16 0M5 21h14M12 8V5m-1.2-.5a1.2 1.2 0 1 1 2.4 0 1.2 1.2 0 1 1-2.4 0"/>
    <path v-else-if="name === 'tree'" d="m12 2-6 8h3l-5 5h3l-4 4h18l-4-4h3l-5-5h3zM12 19v3"/>
    <path v-else-if="name === 'stars'" d="M10 4c1 7 2 8 8 9-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-9Zm9-3v6m-3-3h6m-2 13v4m-2-2h4"/>
    <path v-else-if="name === 'sunrise' || name === 'sunset'" d="M2 17h20M5 21h14M6 17a6 6 0 1 1 12 0M12 3v4M4 6l2.5 3M20 6l-2.5 3M2 12l1.5.5m17 0L22 12"/>
    <path v-else-if="name === 'meadow'" d="M2 19c5-6 11-9 20-6M2 22c6-5 13-7 20-6M14 7a3 3 0 1 1 6 0 3 3 0 1 1-6 0Z"/>
    <path v-else-if="name === 'call'" d="m3 10 4-1 9-5v15l-9-5H3zM7 14l1 6h3l-2-5M19 8q4 3 0 7"/>
    <path v-else-if="name === 'wolf'" d="m3 4 7 5h4l7-5-1 11-8 7-8-7zM7 12l3 2m7-2-3 2m-4 3h4l-2 2z"/>
    <path v-else-if="name === 'sheep'" d="M6 15a4 4 0 0 1-2-7 4 4 0 0 1 6-3 4 4 0 0 1 6 2 4 4 0 0 1 3 1l3 1-1 5-4 1-2-4m-1 5H7m0 0v4m7-4v4"/>
  </svg>
</template>
