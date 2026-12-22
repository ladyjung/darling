<template>
  <div :class="['app', `on-${screen}`]" :style="who && screen === 'chat' ? { '--accent': colorOf(who) } : null">
    <PorchScene />
    <div class="shade" aria-hidden="true"></div>

    <header v-if="screen !== 'name'" class="bar">
      <button v-if="screen !== 'pick'" class="text" @click="screen = 'pick'">돌아가기</button>
      <span v-else class="clock">{{ clock }}</span>
      <span class="gap"></span>
      <button v-if="screen === 'chat'" class="text" :aria-pressed="showLog" @click="showLog = !showLog">{{ showLog ? '기록 닫기' : '지난 이야기' }}</button>
      <button class="text" :aria-pressed="rainOn" @click="toggleRain">{{ rainOn ? '빗소리 끄기' : '빗소리 켜기' }}</button>
    </header>

    <!-- 이름 정하기 -->
    <main v-if="screen === 'name'" class="title">
      <h1>돌의 집 툇마루</h1>
      <p>옆 오두막으로 이사 온 첫날 밤입니다.<br>이웃에게 뭐라고 불리고 싶으세요?</p>
      <form class="field" @submit.prevent="startGame">
        <input v-model.trim="nameInput" maxlength="8" placeholder="이름" aria-label="이름" autocomplete="off" required>
        <button class="go" type="submit" :disabled="!nameInput">툇마루로 가기</button>
      </form>
    </main>

    <!-- 누구와 이야기할까 -->
    <main v-else-if="screen === 'pick'" class="pick">
      <div class="people">
        <button v-for="c in characters" :key="c.id" class="person" :style="{ '--accent': c.color }" @click="openChat(c.id)">
          <img :class="`bust-${c.id}`" :src="`portraits/${c.id}.png`" alt="" draggable="false">
          <span class="name">{{ c.short }}</span>
          <span class="met">{{ save.talks[c.id] ? `${save.talks[c.id]}번 이야기함` : '처음 만나는 이웃' }}</span>
        </button>
      </div>
      <h1>누구 옆에 앉을까요?</h1>
      <nav>
        <button class="text" @click="screen = 'book'">수첩</button>
        <button class="text" @click="nameInput = save.name; screen = 'settings'">설정</button>
      </nav>
    </main>

    <!-- 대화 -->
    <main v-else-if="screen === 'chat'" class="talk">
      <div v-if="showLog" ref="log" class="log">
        <p v-for="(m, i) in save.log[who]" :key="i" :class="{ me: m.me }">
          <b>{{ m.me ? save.name : shortOf(who) }}</b>{{ m.text }}
        </p>
        <p v-if="!save.log[who].length" class="empty">아직 나눈 이야기가 없습니다. 먼저 말을 걸어 보세요.</p>
      </div>
      <img v-else :class="['portrait', `bust-${who}`]" :src="portraitSrc" :alt="shortOf(who)" draggable="false">
      <div class="words">
        <div class="speech" @click="skipType">
          <h2 class="name">{{ shortOf(who) }}</h2>
          <p :class="['line', { act: isAct }]" aria-live="polite">{{ waiting ? '…' : shown }}</p>
        </div>
        <p class="mine">{{ lastMine ? `${save.name}: ${lastMine}` : '' }}</p>
        <form class="field" @submit.prevent="send">
          <input ref="input" v-model="draft" :maxlength="MAX_INPUT" :placeholder="`${shortOf(who)}에게 말 걸기`" :aria-label="`${shortOf(who)}에게 할 말`" :disabled="waiting" autocomplete="off" enterkeyhint="send">
          <span v-if="draft" :class="['count', { full: draft.length >= MAX_INPUT }]">{{ draft.length }}/{{ MAX_INPUT }}</span>
          <button class="go" type="submit" :disabled="waiting || !draft.trim()">말하기</button>
        </form>
      </div>
    </main>

    <!-- 수첩 -->
    <main v-else-if="screen === 'book'" class="page">
      <h1>{{ save.name }}의 수첩</h1>
      <section v-for="c in characters" :key="c.id" class="note" :style="{ '--accent': c.color }">
        <img :src="`portraits/${c.id}.png`" alt="" draggable="false">
        <div>
          <h2 class="name">{{ c.short }}</h2>
          <p class="met">{{ c.short }}{{ josa(c.short, '이', '가') }} 나에 대해 기억하는 것</p>
          <ul>
            <li v-for="(m, i) in save.memos[c.id]" :key="i">{{ m }}<button class="text" :aria-label="`${m} 지우기`" @click="forget(c.id, i)">지우기</button></li>
            <li v-if="!save.memos[c.id].length" class="empty">아직 없습니다. 이야기를 나누면 여기에 적힙니다.</li>
          </ul>
        </div>
      </section>
    </main>

    <!-- 설정 -->
    <main v-else-if="screen === 'settings'" class="page">
      <h1>설정</h1>
      <form class="field" @submit.prevent="rename">
        <input v-model.trim="nameInput" maxlength="8" aria-label="이름" autocomplete="off" required>
        <button class="go" type="submit" :disabled="!nameInput">이름 바꾸기</button>
      </form>
      <fieldset class="fonts">
        <legend>글꼴</legend>
        <label v-for="f in FONTS" :key="f.id" :class="f.id"><input v-model="font" type="radio" name="font" :value="f.id">{{ f.name }}</label>
      </fieldset>
      <div class="reset">
        <button v-if="!sure" class="text" @click="sure = true">처음부터 다시 하기</button>
        <template v-else>
          <p>이름, 대화, 수첩이 모두 지워집니다.</p>
          <button class="text danger" @click="resetAll">모두 지우기</button>
          <button class="text" @click="sure = false">그만두기</button>
        </template>
      </div>
    </main>
  </div>
</template>

<script>
import charData from '../data/characters.json'
import PorchScene from './PorchScene.vue'
import { FONTS, loadFont, applyFont } from './font.js'
import { startRain, stopRain } from './rain.js'
import { newSave, requestBody, addExchange, fallbackReply, greeting, loadSave, writeSave, clearSave } from './engine.js'

const characters = charData.characters
const TYPE_MS = 30
const MAX_INPUT = 140 // 한국어 트윗 한 개 (서버도 같은 길이로 자른다)

export default {
  components: { PorchScene },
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
      sure: false,
      FONTS,
      font: loadFont(),
    }
  },
  computed: {
    portraitSrc() {
      const f = this.reply.face && this.reply.face !== 'base' ? `-${this.reply.face}` : ''
      return `portraits/${this.who}${f}.png`
    },
    isAct() { return /^\(.*\)$/.test(this.reply.line) },
  },
  watch: {
    font: { immediate: true, handler(id) { applyFont(id) } },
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
      this.sure = false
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
