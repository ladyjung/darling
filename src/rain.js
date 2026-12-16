// 빗소리: 파일 없이 Web Audio 로 만든다 (갈색 잡음 + 저역 통과 + 가끔 처마 물방울).
let ctx = null
let master = null
let dripTimer = null

function brownNoise(ac) {
  const len = ac.sampleRate * 4
  const buf = ac.createBuffer(2, len, ac.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let last = 0
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
      d[i] = last * 3.5
    }
  }
  const src = ac.createBufferSource()
  src.buffer = buf
  src.loop = true
  return src
}

function drip(ac, out) {
  const o = ac.createOscillator()
  const g = ac.createGain()
  const t = ac.currentTime
  o.type = 'sine'
  o.frequency.setValueAtTime(900 + Math.random() * 700, t)
  o.frequency.exponentialRampToValueAtTime(300, t + 0.12)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + 0.2)
}

export function startRain() {
  if (ctx) return
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const noise = brownNoise(ctx)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 1400
  noise.connect(lp).connect(master)
  noise.start()
  master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.5)
  const loop = () => {
    drip(ctx, master)
    dripTimer = setTimeout(loop, 700 + Math.random() * 2600)
  }
  loop()
}

export function stopRain() {
  if (!ctx) return
  clearTimeout(dripTimer)
  const c = ctx
  master.gain.linearRampToValueAtTime(0, c.currentTime + 0.8)
  setTimeout(() => c.close(), 900)
  ctx = null
}
