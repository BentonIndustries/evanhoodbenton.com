<template>
  <div class="gallery" :class="{ open, music: room === 'music' }">
    <canvas ref="canvas" tabindex="0" aria-label="A walkable gallery of Evan's work. Everything in it is also listed on one page."></canvas>
    <i v-if="locked" class="dot" aria-hidden="true"></i>

    <nav v-show="!locked">
      <a href="#list">See everything on one page</a>
      <!-- The signs in the room do this job; these are for keyboards and screen readers. -->
      <a v-for="l in links" :key="l.url" class="quiet" :href="l.url" target="_blank" rel="noopener">{{ l.name }}</a>
    </nav>

    <p v-if="help && !(touch && work)" class="help">
      <template v-if="touch">Drag to look around. Tap the floor or a picture to walk to it.</template>
      <template v-else-if="!locked">Click to look around with the mouse. Walk with W A S D or the arrow keys.</template>
      <template v-else>Walk with W A S D. Click a picture to go to it. Esc frees the mouse.</template>
    </p>

    <div class="caption" :class="{ raised: touch && room === 'music' }" aria-live="polite">
      <div v-if="sign !== null" class="card">
        <span v-if="locked">Click the sign to open Evan's {{ links[sign].name }}</span>
        <a v-else :href="links[sign].url" target="_blank" rel="noopener">Open Evan's {{ links[sign].name }}</a>
      </div>
      <div v-else-if="work && (work.title || work.note)" class="card">
        <strong v-if="work.title">{{ work.title }}</strong>
        <span v-if="facts">{{ facts }}</span>
        <span v-if="work.note">{{ work.note }}</span>
      </div>
    </div>

    <SongPanel v-if="room === 'music' && sound.available" class="panel" :class="{ touch }"
      :sound="sound" :tracks="tracks" :touch="touch" :locked="locked"
      @toggle="g.sound.toggle()" @next="g.sound.next()" @select="i => g.sound.select(i)" />

    <button v-if="sound.available" v-show="!locked" type="button" class="mute" @click="g.mute()">
      {{ sound.muted ? 'Turn sound on' : 'Mute' }}
    </button>
  </div>
</template>

<script setup>
import { ref, shallowRef, computed, onMounted, onUnmounted } from 'vue'
import collection from '../collection.json'
import SongPanel from './SongPanel.vue'
import { openGallery } from '../gallery/index.js'

const props = defineProps({ audio: Object })
const emit = defineEmits(['ready', 'failed', 'go'])

const { works, tracks, links } = collection
const touch = matchMedia('(pointer: coarse)').matches
const canvas = ref(null)
const open = ref(false)
const locked = ref(false)
const help = ref(true)
const room = ref('art')
const sign = ref(null)
const near = ref(null)
const sound = ref({})
const g = shallowRef(null)
const work = computed(() => near.value === null ? null : works[near.value])
const facts = computed(() => [work.value.medium, work.value.year].filter(Boolean).join(', '))
let gone = false
let timer

onMounted(async () => {
  // Arriving at the front page there was no click yet, so make the audio
  // context now; it starts with the first click or key press.
  const Ctx = window.AudioContext || window.webkitAudioContext
  const audio = props.audio || (Ctx && new Ctx())
  try {
    // Let the "opening" message paint before the heavy work starts.
    await new Promise(resolve => setTimeout(resolve, 60))
    const made = await openGallery(canvas.value, {
      works, tracks, links, audio,
      on: {
        near: i => { near.value = i },
        sign: i => { sign.value = i },
        room: r => { room.value = r },
        sound: s => { sound.value = s },
        lock: l => {
          locked.value = l
          clearTimeout(timer)
          help.value = true
          if (l) timer = setTimeout(() => { help.value = false }, 9000)
        },
        exit: () => emit('go', 'links')
      }
    })
    if (gone) return made.close()
    g.value = made
    if (import.meta.env.DEV) window.gallery = made
  } catch (e) {
    console.error(e)
    if (!gone) emit('failed') // no WebGL: show the simple page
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
.card a { color: inherit; text-underline-offset: 3px; pointer-events: auto; padding: 4px 0; }
.quiet:not(:focus) { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); }
.card span { color: #4b5a68; }
.panel { position: absolute; right: max(16px, env(safe-area-inset-right)); bottom: max(24px, env(safe-area-inset-bottom)); width: 290px; }
.panel.touch { left: 16px; right: 16px; width: auto; max-width: 480px; margin: 0 auto; bottom: max(16px, env(safe-area-inset-bottom)); }
.caption.raised { bottom: auto; top: 76px; }
</style>
