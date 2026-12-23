<template>
  <ListView v-if="view === 'list'" @go="go" />
  <template v-else>
    <!-- Under the gallery until it's ready, and instead of it if it can't open -->
    <SplashPage v-if="view === 'links' || !ready" :loading="view === 'gallery'" :failed="broken" @go="go" />
    <GalleryView v-if="view === 'gallery'" :audio="audio" @ready="ready = true" @failed="failed" @go="go" />
  </template>
</template>

<script setup>
import { ref, defineAsyncComponent, onMounted, onUnmounted } from 'vue'
import SplashPage from './components/SplashPage.vue'

// Loaded separately, so the name and links are on screen first.
const GalleryView = defineAsyncComponent({
  loader: () => import('./components/GalleryView.vue'),
  onError: (err, retry, fail) => { console.error(err); fail(); failed() }
})
const ListView = defineAsyncComponent(() => import('./components/ListView.vue'))

// The gallery is the front page; #links is the simple page and #list the flat one.
const fromHash = () => ({ '#links': 'links', '#list': 'list' }[location.hash] || 'gallery')
const view = ref(fromHash())
const ready = ref(false)
const broken = ref(false)
let audio = null

function openAudio () {
  // Browsers only allow sound that starts from a click or key press, so when
  // there is one, the audio context is made inside it.
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!audio && Ctx) audio = new Ctx()
  audio?.resume()
}

function go (to) {
  if (to === 'gallery') openAudio()
  location.hash = to === 'gallery' ? '' : to
}
function failed () {
  broken.value = true
  location.replace('#links')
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
button { font: inherit; color: inherit; cursor: pointer; }
:focus-visible { outline: 2px solid #2c3e50; outline-offset: 4px; }
</style>
