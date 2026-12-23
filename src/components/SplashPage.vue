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
        <button type="button" class="door" :disabled="loading" @click="$emit('go', 'gallery')">
          {{ loading ? 'Opening the gallery…' : 'Walk into the gallery' }}
        </button>
        <a class="plain" href="#list">See everything on one page</a>
      </div>
    </div>
  </main>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'

const props = defineProps({ loading: Boolean })
const emit = defineEmits(['go'])

function onKey (e) {
  // Enter on a focused link or button should still do its own job.
  if (e.key !== 'Enter' || e.repeat || props.loading || e.target.closest('a, button')) return
  emit('go', 'gallery')
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
.splash {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-flow: column nowrap;
  justify-content: center;
  align-items: center;
  text-align: center;
}
.central { width: 25vw; min-width: 300px; }
.links {
  display: flex;
  justify-content: space-around;
  align-items: center;
  width: 100%;
}
#youtube { height: 50px; }
#instagram { height: 35px; }
.enter {
  margin-top: 56px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
}
.door {
  background: none;
  border: 1px solid #2c3e50;
  padding: 13px 26px;
  transition: background .25s, color .25s;
}
.door:hover:not(:disabled) { background: #2c3e50; color: #fff; }
.door:disabled { border-color: transparent; cursor: default; }
.plain { color: #5b6b7a; font-size: 14px; text-underline-offset: 3px; }
</style>
