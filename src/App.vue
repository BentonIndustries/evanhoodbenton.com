<template>
  <ListView v-if="view === 'list'" @go="go" />
  <template v-else>
    <SplashPage v-if="view === 'home' || !ready" :loading="view === 'gallery'" @go="go" />
    <GalleryView v-if="view === 'gallery'" :audio="audio" @ready="ready = true" @failed="failed" @go="go" />
  </template>
</template>

<script setup>
import { ref, defineAsyncComponent, onMounted, onUnmounted } from 'vue'
import SplashPage from './components/SplashPage.vue'

// Only fetched when needed, so the front page stays tiny.
const GalleryView = defineAsyncComponent({
  loader: () => import('./components/GalleryView.vue'),
  onError: (err, retry, fail) => { fail(); go('list') }
})
const ListView = defineAsyncComponent(() => import('./components/ListView.vue'))

const fromHash = () => ({ '#gallery': 'gallery', '#list': 'list' }[location.hash] || 'home')
const view = ref(fromHash())
const ready = ref(false)
let audio = null

function openAudio () {
  // Browsers only allow sound that starts from a click or key press, so the
  // audio context is made here, inside that event, before anything loads.
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!audio && Ctx) audio = new Ctx()
  audio?.resume()
}

function go (to) {
  if (to === 'gallery') openAudio()
  location.hash = to === 'home' ? '' : to
}
function failed () {
  location.replace('#list')
}
function onHash () {
  ready.value = false
  view.value = fromHash()
  window.scrollTo(0, 0)
}
onMounted(() => window.addEventListener('hashchange', onHash))
onUnmounted(() => window.removeEventListener('hashchange', onHash))
</script>

<style>
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; background: #fff; }
#app {
  font-family: Avenir, 'Avenir Next', 'Nunito Sans', Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: #2c3e50;
}
button { font: inherit; color: inherit; cursor: pointer; }
:focus-visible { outline: 2px solid #2c3e50; outline-offset: 4px; }
</style>
