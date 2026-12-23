<template>
  <section class="songs" aria-label="Music">
    <p class="now">
      <strong>{{ sound.track.title }}</strong>
      <span v-if="sound.track.year">{{ sound.track.year }}</span>
      <span v-if="sound.track.note">{{ sound.track.note }}</span>
    </p>
    <div v-if="!locked" class="buttons">
      <button type="button" @click="$emit('toggle')">{{ sound.playing ? 'Pause' : 'Play' }}</button>
      <button v-if="many" type="button" @click="$emit('next')">Next</button>
      <button v-if="many && touch" type="button" :aria-expanded="open" @click="open = !open">{{ open ? 'Hide songs' : 'Songs' }}</button>
    </div>
    <ol v-if="many && open && !locked">
      <li v-for="(t, i) in tracks" :key="i">
        <button type="button" :aria-current="i === sound.index || null" @click="$emit('select', i)">
          <span class="n">{{ i + 1 }}</span>{{ t.title }}
        </button>
      </li>
    </ol>
    <p v-if="many && !touch" class="keys">
      Press 1 to {{ Math.min(9, tracks.length) }}, N for next, P to pause, or click a record on the wall.
    </p>
  </section>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({ sound: Object, tracks: Array, touch: Boolean, locked: Boolean })
defineEmits(['toggle', 'next', 'select'])
const many = props.tracks.length > 1
const open = ref(!props.touch)
</script>

<style scoped>
.songs { background: rgba(255, 255, 255, .93); padding: 16px 18px; font-size: 15px; line-height: 1.45; pointer-events: auto; }
p { margin: 0; }
.now > * { display: block; }
.now span, .keys { color: #4b5a68; }
.buttons { display: flex; gap: 8px; margin-top: 10px; }
.buttons button { border: 1px solid #2c3e50; background: none; padding: 9px 14px; }
ol { list-style: none; margin: 14px -18px 0; padding: 0; max-height: 34vh; overflow-y: auto; }
li button { display: flex; width: 100%; border: 0; background: none; padding: 9px 18px; text-align: left; line-height: 1.35; }
li button:hover { background: rgba(44, 62, 80, .08); }
li button[aria-current] { background: #2c3e50; color: #fff; }
li button:focus-visible { outline-offset: -3px; }
.n { flex: 0 0 26px; opacity: .65; font-variant-numeric: tabular-nums; }
.keys { margin-top: 12px; font-size: 13px; }
</style>
