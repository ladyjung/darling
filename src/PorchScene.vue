<template>
  <!-- 그림(public/bg)이 화면을 꽉 채운다. 빗줄기는 그림의 정원 부분(…-rain.png)에만 그린다. -->
  <div class="scene" aria-hidden="true">
    <div v-for="s in shots" :key="s.id" :class="['shot', s.id]">
      <img :src="`bg/${s.id}.png`" alt="" draggable="false">
      <canvas :ref="s.id" :width="s.w" :height="s.h"></canvas>
      <i class="lamp"></i>
    </div>
  </div>
</template>

<script>
const SHOTS = [
  { id: 'wide', w: 688, h: 384, drops: 90 },
  { id: 'tall', w: 384, h: 688, drops: 70 },
]
const FRAME_MS = 60

export default {
  data() { return { shots: SHOTS } },
  mounted() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const layers = SHOTS.map((s) => {
      const mask = new Image()
      mask.src = `bg/${s.id}-rain.png`
      return {
        ...s,
        mask,
        canvas: this.$refs[s.id][0],
        rain: Array.from({ length: s.drops }, () => ({
          x: Math.random() * s.w, y: Math.random() * s.h, len: 5 + Math.random() * 9, v: 9 + Math.random() * 8, a: 0.12 + Math.random() * 0.25,
        })),
      }
    })
    let last = 0
    const draw = (now) => {
      this.raf = requestAnimationFrame(draw)
      if (now - last < FRAME_MS) return
      last = now
      for (const l of layers) {
        if (!l.canvas.offsetParent || !l.mask.complete || !l.mask.naturalWidth) continue
        const g = l.canvas.getContext('2d')
        g.globalCompositeOperation = 'source-over'
        g.clearRect(0, 0, l.w, l.h)
        for (const d of l.rain) {
          d.y += d.v
          d.x -= d.v * 0.18
          if (d.y > l.h) { d.y = -d.len; d.x = Math.random() * l.w * 1.2 }
          g.fillStyle = `rgba(190, 225, 235, ${d.a})`
          for (let i = 0; i < d.len; i++) g.fillRect(Math.round(d.x - i * 0.18), Math.round(d.y + i), 1, 1)
        }
        g.globalCompositeOperation = 'destination-in'
        g.drawImage(l.mask, 0, 0)
      }
    }
    this.raf = requestAnimationFrame(draw)
  },
  unmounted() { cancelAnimationFrame(this.raf) },
}
</script>
