<template>
  <main class="list">
    <header>
      <h1>Evan Hood Benton</h1>
      <nav>
        <a href="#">Front page</a>
        <button type="button" @click="$emit('go', 'gallery')">Walk into the gallery</button>
      </nav>
    </header>

    <section v-if="tracks.length">
      <h2>Music</h2>
      <div v-for="t in tracks" :key="t.title" class="track">
        <img v-if="t.image" :src="t.image" :alt="t.photoAlt || ''" loading="lazy">
        <p><strong>{{ t.title }}</strong><span v-if="t.year">, {{ t.year }}</span></p>
        <p v-if="t.note">{{ t.note }}</p>
        <audio controls preload="none" :src="t.url" :aria-label="t.title" @play="solo"></audio>
      </div>
    </section>

    <section>
      <h2>Art</h2>
      <figure v-for="w in works" :key="w.title">
        <img :src="w.url" :alt="w.alt || w.title" loading="lazy">
        <figcaption>
          <strong>{{ w.title }}</strong><span v-if="w.year">, {{ w.year }}</span>
          <span v-if="w.medium" class="line">{{ w.medium }}</span>
          <span v-if="w.note" class="line">{{ w.note }}</span>
        </figcaption>
      </figure>
    </section>
  </main>
</template>

<script setup>
import collection from '../collection.json'
import { paintPlaceholder, placeholderTone, trackPlaceholder } from '../gallery/placeholders.js'

defineEmits(['go'])
const works = collection.works.map((w, i) => ({
  ...w, url: w.src || paintPlaceholder(i, w.aspect || 1, 900).toDataURL('image/jpeg', 0.85)
}))
const tracks = collection.tracks.map((t, i) => ({
  ...t,
  url: t.src || placeholderTone(i),
  image: t.photo || (t.src ? '' : trackPlaceholder(i).toDataURL('image/jpeg', 0.85))
}))

function solo (e) { // one song at a time
  document.querySelectorAll('audio').forEach(a => { if (a !== e.target) a.pause() })
}
</script>

<style scoped>
.list { max-width: 820px; margin: 0 auto; padding: 48px 20px 96px; }
header { display: flex; flex-wrap: wrap; gap: 12px 32px; align-items: baseline; justify-content: space-between; }
h1 { margin: 0; font-size: 28px; }
h2 { margin: 56px 0 20px; font-size: 20px; }
nav { display: flex; gap: 24px; align-items: baseline; }
nav a, nav button { color: inherit; background: none; border: 0; padding: 6px 0; text-decoration: underline; text-underline-offset: 3px; }
figure { margin: 0 0 64px; }
img { display: block; max-width: 100%; max-height: 85vh; }
figcaption { margin-top: 14px; line-height: 1.5; }
.line { display: block; color: #5b6b7a; }
.track { margin-bottom: 40px; }
.track img { max-height: 320px; margin-bottom: 14px; }
.track p { margin: 0 0 6px; }
audio { width: 100%; max-width: 440px; margin-top: 8px; }
</style>
