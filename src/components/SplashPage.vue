<template>
  <main class="splash">
    <div class="central">
      <h1>Evan Hood Benton</h1>
      <div class="links">
        <a target="_blank" rel="noopener" href="https://www.youtube.com/user/CrystalSkillet/featured">
          <img id="youtube" alt="YouTube" src="../assets/youtube.png"/>
        </a>
        <a target="_blank" rel="noopener" href="https://www.instagram.com/evanhoodbenton/">
          <img id="instagram" alt="Instagram" src="../assets/instagram.png"/>
        </a>
      </div>
      <div class="enter">
        <span v-if="loading">Opening the gallery…</span>
        <span v-else-if="failed">The 3D gallery can't open in this browser.</span>
        <button v-else type="button" class="door" @click="$emit('go', 'gallery')">Walk into the gallery</button>
        <a class="plain" href="#list">See everything on one page</a>
      </div>
    </div>
  </main>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'

const props = defineProps({ loading: Boolean, failed: Boolean })
const emit = defineEmits(['go'])

function onKey (e) {
  // Enter on a focused link or button should still do its own job.
  if (e.key !== 'Enter' || e.repeat || props.loading || props.failed || e.target.closest('a, button')) return
  emit('go', 'gallery')
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
.door {
  background: none;
  border: 1px solid #2c3e50;
  padding: 13px 26px;
  transition: background .25s, color .25s;
}
.door:hover { background: #2c3e50; color: #fff; }
.plain { color: #5b6b7a; font-size: 14px; text-underline-offset: 3px; }
</style>
