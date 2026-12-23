<template>
  <div class="gallery" :class="{ open, music: room === 'music' }">
    <canvas ref="canvas" tabindex="0" aria-label="A walkable gallery of Evan's work. Everything in it is also listed on one page."></canvas>
    <i v-if="locked" class="dot" aria-hidden="true"></i>

    <nav v-show="!locked">
      <a href="#">Leave</a>
      <a href="#list">See everything on one page</a>
    </nav>

    <p v-if="help" class="help">
      <template v-if="touch">Drag to look around. Tap the floor or a picture to walk to it.</template>
      <template v-else-if="!locked">Click to look around with the mouse. Walk with W A S D or the arrow keys.</template>
      <template v-else>Walk with W A S D. Click a picture to go to it. Esc frees the mouse.</template>
    </p>

    <div class="caption" aria-live="polite">
      <div v-if="work" class="card">
        <strong>{{ work.title }}</strong>
        <span v-if="facts">{{ facts }}</span>
        <span v-if="work.note">{{ work.note }}</span>
      </div>
      <div v-else-if="room === 'music' && sound.available" class="card">
        <strong>{{ sound.track.title }}<template v-if="sound.track.year">, {{ sound.track.year }}</template></strong>
        <span v-if="sound.track.note">{{ sound.track.note }}</span>
        <span class="buttons">
          <button type="button" @click="g.sound.toggle()">{{ sound.playing ? 'Pause' : 'Play' }}<kbd v-if="!touch">P</kbd></button>
          <button v-if="tracks.length > 1" type="button" @click="g.sound.next()">Next<kbd v-if="!touch">N</kbd></button>
        </span>
      </div>
    </div>

    <button v-if="sound.available" v-show="!locked" type="button" class="mute" @click="g.mute()">
      {{ sound.muted ? 'Turn sound on' : 'Mute' }}
    </button>
  </div>
</template>

<script setup>
import { ref, shallowRef, computed, onMounted, onUnmounted } from 'vue'
import collection from '../collection.json'
import { openGallery } from '../gallery/index.js'

const props = defineProps({ audio: Object })
const emit = defineEmits(['ready', 'failed', 'go'])

const { works, tracks } = collection
const touch = matchMedia('(pointer: coarse)').matches
const canvas = ref(null)
const open = ref(false)
const locked = ref(false)
const help = ref(true)
const room = ref('main')
const near = ref(null)
const sound = ref({})
const g = shallowRef(null)
const work = computed(() => near.value === null ? null : works[near.value])
const facts = computed(() => [work.value.medium, work.value.year].filter(Boolean).join(', '))
let gone = false
let timer

onMounted(async () => {
  // Arriving straight on #gallery there was no click yet, so make the audio
  // context now; it starts with the first click or key press.
  const Ctx = window.AudioContext || window.webkitAudioContext
  const audio = props.audio || (Ctx && new Ctx())
  try {
    // Let the "opening" message paint before the heavy work starts.
    await new Promise(resolve => setTimeout(resolve, 60))
    const made = await openGallery(canvas.value, {
      works, tracks, audio,
      on: {
        near: i => { near.value = i },
        room: r => { room.value = r },
        sound: s => { sound.value = s },
        lock: l => {
          locked.value = l
          clearTimeout(timer)
          help.value = true
          if (l) timer = setTimeout(() => { help.value = false }, 9000)
        },
        exit: () => emit('go', 'home')
      }
    })
    if (gone) return made.close()
    g.value = made
    if (import.meta.env.DEV) window.gallery = made
  } catch (e) {
    console.error(e)
    if (!gone) emit('failed') // no WebGL: show the one-page version
    return
  }
  emit('ready')
  open.value = true
  canvas.value.focus({ preventScroll: true })
  if (touch) timer = setTimeout(() => { help.value = false }, 12000)
})
onUnmounted(() => {
  gone = true
  clearTimeout(timer)
  g.value?.close()
})
</script>

<style scoped>
.gallery { position: fixed; inset: 0; opacity: 0; background: #fff; transition: opacity 1.4s ease; }
.gallery.open { opacity: 1; }
.gallery:not(.open) { pointer-events: none; }
canvas { display: block; width: 100%; height: 100%; touch-action: none; outline: none; cursor: pointer; -webkit-user-select: none; user-select: none; }
canvas:focus-visible { outline: none; }
.dot { position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1px rgba(44, 62, 80, .55); pointer-events: none; }
nav, .mute, .help, .card { background: rgba(255, 255, 255, .93); }
nav { position: absolute; left: max(16px, env(safe-area-inset-left)); top: max(16px, env(safe-area-inset-top)); display: flex; }
nav a { padding: 12px 16px; color: inherit; font-size: 15px; text-underline-offset: 3px; }
.mute { position: absolute; right: max(16px, env(safe-area-inset-right)); top: max(16px, env(safe-area-inset-top)); border: 0; padding: 12px 16px; font-size: 15px; }
.help { position: absolute; left: 50%; top: 76px; transform: translateX(-50%); width: max-content; max-width: calc(100vw - 32px); margin: 0; padding: 12px 18px; font-size: 15px; line-height: 1.4; text-align: center; pointer-events: none; }
.caption { position: absolute; left: 0; right: 0; bottom: max(24px, env(safe-area-inset-bottom)); display: flex; justify-content: center; pointer-events: none; }
.card { max-width: min(480px, calc(100vw - 32px)); padding: 14px 20px; font-size: 15px; line-height: 1.45; }
.card > * { display: block; }
.card span { color: #4b5a68; }
.card .buttons { display: flex; gap: 10px; margin-top: 10px; pointer-events: auto; }
.buttons button { border: 1px solid #2c3e50; background: none; padding: 9px 16px; }
kbd { font: inherit; opacity: .6; margin-left: 8px; }
</style>
