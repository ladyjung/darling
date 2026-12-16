<template>
  <div class="app">
    <div class="scene" aria-hidden="true">
      <span v-for="s in stars" :key="s.i" class="star" :style="s.style"></span>
      <div class="moon"></div>
      <div class="hill far"></div>
      <div class="hill near"></div>
      <span v-for="b in bokeh" :key="b.i" class="bokeh" :style="b.style"></span>
      <div class="rain"></div>
      <div class="rain back"></div>
      <div class="eaves"><span v-for="d in 7" :key="d" class="drip" :style="{ left: `${d * 13 - 4}%`, animationDelay: `${(d * 0.73) % 3}s` }"></span></div>
      <div class="lantern"><div class="flame"></div></div>
      <div class="deck"></div>
    </div>
    <div class="grain" aria-hidden="true"></div>
    <div class="vignette" aria-hidden="true"></div>

    <header v-if="screen !== 'name'" class="hud">
      <span class="clock">{{ clock }}</span>
      <span class="dot">·</span>
      <span>비 오는 밤</span>
      <button class="sound" :aria-pressed="rainOn" @click="toggleRain">{{ rainOn ? '♪ 빗소리 끄기' : '♪ 빗소리 켜기' }}</button>
    </header>

    <!-- 이름 정하기 -->
    <section v-if="screen === 'name'" class="panel center">
      <p class="tag">rainy porch · lo-fi talks</p>
      <h1>돌의 집 툇마루</h1>
      <p class="dim">돌의 집 옆 오두막으로 이사 왔습니다.<br>밤이 되면 뒷마당 툇마루에서 이웃과 이야기할 수 있습니다.</p>
      <form @submit.prevent="startGame">
        <label for="nm">이름</label>
        <input id="nm" v-model.trim="nameInput" maxlength="8" placeholder="불릴 이름" autocomplete="off" required>
        <button class="btn" type="submit" :disabled="!nameInput">이 이름으로</button>
      </form>
    </section>

    <!-- 누구와 이야기할까 -->
    <section v-else-if="screen === 'pick'" class="panel center">
      <p class="tag">tonight on the porch</p>
      <p class="night">밤의 툇마루</p>
      <p class="dim">누구와 이야기할까요?</p>
      <div class="pick">
        <button v-for="c in characters" :key="c.id" class="who-card" :style="{ '--accent': c.color }" @click="openChat(c.id)">
          <img :src="`portraits/${c.id}.png`" alt="" draggable="false">
          <span class="pname">{{ c.short }}</span>
          <span class="dim small">{{ save.talks[c.id] ? `${save.talks[c.id]}번 이야기함` : '처음 만남' }}</span>
        </button>
      </div>
      <div class="row">
        <button class="link" @click="screen = 'book'">수첩</button>
        <button class="link" @click="nameInput = save.name; screen = 'settings'">설정</button>
      </div>
    </section>

    <!-- 대화 -->
    <section v-else-if="screen === 'chat'" class="talk">
      <div class="top">
        <button class="link" @click="screen = 'pick'">← 돌아가기</button>
        <button class="link" @click="showLog = !showLog">{{ showLog ? '기록 닫기' : '대화 기록' }}</button>
      </div>
      <div v-if="showLog" ref="log" class="log">
        <p v-for="(m, i) in save.log[who]" :key="i" :class="['msg', m.me ? 'me' : 'them']">
          <b>{{ m.me ? save.name : shortOf(who) }}</b> {{ m.text }}
        </p>
        <p v-if="!save.log[who].length" class="dim">아직 나눈 이야기가 없습니다.</p>
      </div>
      <img v-else class="portrait" :src="portraitSrc" :alt="shortOf(who)" draggable="false">
      <div class="box" :style="{ '--accent': colorOf(who) }" @click="skipType">
        <p v-if="lastMine" class="mine">{{ save.name }}: {{ lastMine }}</p>
        <p class="who">{{ shortOf(who) }}</p>
        <p :class="['line', { act: isAct }]">{{ waiting ? '…' : shown }}</p>
      </div>
      <form class="say" @submit.prevent="send">
        <input ref="input" v-model="draft" :maxlength="MAX_INPUT" :placeholder="`${shortOf(who)}에게 말 걸기`" :disabled="waiting" autocomplete="off" enterkeyhint="send">
        <button class="btn" type="submit" :disabled="waiting || !draft.trim()">말하기</button>
        <span :class="['count', { full: draft.length >= MAX_INPUT }]">{{ draft.length }}/{{ MAX_INPUT }}</span>
      </form>
    </section>

    <!-- 수첩 -->
    <section v-else-if="screen === 'book'" class="panel book">
      <h2>{{ save.name }}의 수첩</h2>
      <div v-for="c in characters" :key="c.id" class="person" :style="{ '--accent': c.color }">
        <img :src="`portraits/${c.id}.png`" alt="" class="mini">
        <div>
          <p class="pname">{{ c.short }} <span class="dim small">{{ save.talks[c.id] }}번 이야기함</span></p>
          <p class="dim small">{{ c.short }}{{ josa(c.short, '이', '가') }} 나에 대해 기억하는 것</p>
          <ul>
            <li v-for="(m, i) in save.memos[c.id]" :key="i">{{ m }} <button class="x" :aria-label="`${m} 지우기`" @click="forget(c.id, i)">×</button></li>
            <li v-if="!save.memos[c.id].length" class="dim">아직 없습니다.</li>
          </ul>
        </div>
      </div>
      <button class="btn" @click="screen = 'pick'">돌아가기</button>
    </section>

    <!-- 설정 -->
    <section v-else-if="screen === 'settings'" class="panel center">
      <h2>설정</h2>
      <form @submit.prevent="rename">
        <label for="rn">이름 바꾸기</label>
        <input id="rn" v-model.trim="nameInput" maxlength="8" autocomplete="off" required>
        <button class="btn" type="submit" :disabled="!nameInput">바꾸기</button>
      </form>
      <button class="link danger" @click="resetAll">처음부터 다시 하기 (기록이 모두 지워집니다)</button>
      <button class="btn" @click="screen = 'pick'">돌아가기</button>
    </section>
  </div>
</template>

<script>
import charData from '../data/characters.json'
import { startRain, stopRain } from './rain.js'
import { newSave, requestBody, addExchange, fallbackReply, greeting, loadSave, writeSave, clearSave } from './engine.js'

const characters = charData.characters
const TYPE_MS = 30
const MAX_INPUT = 140 // 한국어 트윗 한 개 (서버도 같은 길이로 자른다)

export default {
  data() {
    const save = loadSave()
    return {
      MAX_INPUT,
      characters,
      save,
      screen: save ? 'pick' : 'name',
      nameInput: save?.name ?? '',
      who: null,
      reply: { face: 'base', line: '' },
      lastMine: '',
      draft: '',
      waiting: false,
      showLog: false,
      shown: '',
      timer: null,
      rainOn: false,
      clock: '',
      clockTimer: null,
      bokeh: Array.from({ length: 9 }, (_, i) => ({
        i,
        style: { left: `${(i * 41.7) % 100}%`, top: `${58 + ((i * 17) % 22)}%`, width: `${10 + (i * 7) % 26}px`, height: `${10 + (i * 7) % 26}px`, animationDelay: `${i * 1.3}s` },
      })),
      stars: Array.from({ length: 40 }, (_, i) => ({
        i,
        style: { left: `${(i * 37.3) % 100}%`, top: `${4 + (i * 53.7) % 38}%`, animationDelay: `${(i % 7) * 0.6}s`, opacity: 0.3 + ((i * 13) % 7) / 10 },
      })),
    }
  },
  computed: {
    portraitSrc() {
      const f = this.reply.face && this.reply.face !== 'base' ? `-${this.reply.face}` : ''
      return `portraits/${this.who}${f}.png`
    },
    isAct() { return /^\(.*\)$/.test(this.reply.line) },
  },
  mounted() {
    const tick = () => { this.clock = new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit' }).format(new Date()) }
    tick()
    this.clockTimer = setInterval(tick, 15000)
  },
  unmounted() { clearInterval(this.clockTimer); stopRain() },
  methods: {
    toggleRain() {
      this.rainOn = !this.rainOn
      this.rainOn ? startRain() : stopRain()
    },
    shortOf(id) { return characters.find((c) => c.id === id)?.short ?? id },
    colorOf(id) { return characters.find((c) => c.id === id)?.color ?? '#ccc' },
    josa(word, withB, withoutB) {
      const ch = word.charCodeAt(word.length - 1)
      return ch >= 0xac00 && ch <= 0xd7a3 && (ch - 0xac00) % 28 !== 0 ? withB : withoutB
    },
    startGame() {
      this.save = newSave(this.nameInput, characters)
      writeSave(this.save)
      this.screen = 'pick'
    },
    rename() {
      this.save = { ...this.save, name: this.nameInput }
      writeSave(this.save)
      this.screen = 'pick'
    },
    resetAll() {
      clearSave()
      this.save = null
      this.nameInput = ''
      this.screen = 'name'
    },
    forget(id, i) {
      const s = JSON.parse(JSON.stringify(this.save))
      s.memos[id].splice(i, 1)
      this.save = s
      writeSave(s)
    },
    openChat(id) {
      this.who = id
      this.lastMine = ''
      this.showLog = false
      this.screen = 'chat'
      this.show(greeting(this.save, id))
      this.$nextTick(() => this.$refs.input?.focus())
    },
    show(reply) {
      this.reply = reply
      clearInterval(this.timer)
      this.shown = ''
      let i = 0
      this.timer = setInterval(() => {
        i += 1
        this.shown = reply.line.slice(0, i)
        if (i >= reply.line.length) clearInterval(this.timer)
      }, TYPE_MS)
    },
    skipType() {
      clearInterval(this.timer)
      this.shown = this.reply.line
    },
    async send() {
      const text = this.draft.trim()
      if (!text || this.waiting) return
      this.draft = ''
      this.lastMine = text
      this.waiting = true
      const who = this.who
      let reply = null
      try {
        const res = await fetch('api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody(this.save, who, text)),
        })
        if (res.status === 200) reply = await res.json()
      } catch { /* 네트워크 오류 */ }
      reply ??= fallbackReply(who)
      // 대답을 못 한 건 기록에 남기지 않는다 (다음 대화에서 AI 가 따라 하지 않게)
      if (!reply.fallback) {
        this.save = addExchange(this.save, who, text, reply)
        writeSave(this.save)
      }
      this.waiting = false
      this.show(reply)
      this.$nextTick(() => {
        this.$refs.input?.focus()
        if (this.$refs.log) this.$refs.log.scrollTop = this.$refs.log.scrollHeight
      })
    },
  },
}
</script>
