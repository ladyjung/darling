// 저장 상태와 대화 기록. 화면(Vue)과 떨어져 있어서 node --test 로 바로 시험할 수 있다.

export const SAVE_VERSION = 2
export const KEEP_LOG = 80 // 사람마다 남겨 두는 말 수 (화면 기록용)
export const SEND_HISTORY = 16 // 서버로 보내는 최근 말 수
export const KEEP_MEMOS = 20

export function newSave(name, characters) {
  const per = (f) => Object.fromEntries(characters.map((c) => [c.id, f()]))
  return { v: SAVE_VERSION, name, talks: per(() => 0), log: per(() => []), memos: per(() => []) }
}

/** 내가 한 말 → 서버로 보낼 본문 */
export function requestBody(save, who, text) {
  return {
    who,
    name: save.name,
    text,
    history: save.log[who].slice(-SEND_HISTORY).map(({ me, text }) => ({ me, text })),
    memos: save.memos[who],
    talks: save.talks[who],
  }
}

/** 주고받은 한 번을 저장 상태에 넣는다. reply = { face, line, memo } */
export function addExchange(save, who, text, reply) {
  const s = JSON.parse(JSON.stringify(save)) // Vue 반응형 객체는 structuredClone 이 안 된다
  s.log[who].push({ me: true, text }, { me: false, text: reply.line, face: reply.face })
  s.log[who] = s.log[who].slice(-KEEP_LOG)
  s.talks[who] += 1
  const memo = reply.memo?.trim()
  if (memo && !s.memos[who].includes(memo)) s.memos[who] = [...s.memos[who], memo].slice(-KEEP_MEMOS)
  return s
}

// AI 가 대답을 못 할 때 (키 없음, 한도, 오류) 쓰는 행동
export const FALLBACK = {
  khice: [{ face: 'sleepy', line: '(하품을 하더니) …미안, 잠깐 멍했어. 다시 말해 줄래?' }, { face: 'base', line: '(대답 대신 별을 올려다본다)' }],
  tei: [{ face: 'base', line: '(고개를 깊이 끄덕인다)' }, { face: 'base', line: '(엄지를 번쩍 든다)' }],
}
export function fallbackReply(who, rand = Math.random) {
  const list = FALLBACK[who] ?? [{ face: 'base', line: '(고개를 갸웃한다)' }]
  return { ...list[Math.floor(rand() * list.length) % list.length], memo: '', fallback: true }
}

/** 다시 왔을 때 첫마디 (AI 를 부르지 않는다) */
export function greeting(save, who) {
  const n = save.name
  const first = save.talks[who] === 0
  if (who === 'tei') return first ? { face: 'base', line: '(허리를 아주 깊이 숙여 인사한다) …테이입니다.' } : { face: 'excited', line: `(옆자리를 손으로 톡톡 친다) …오셨습니까, ${n}님.` }
  return first ? { face: 'base', line: '아, 옆집에 새로 온 사람이지? 나는 키체야. 앉아.' } : { face: 'excited', line: `${n}, 왔구나. 오늘은 무슨 얘기 할래?` }
}

const KEY = 'darling-save'
export function loadSave(storage = globalThis.localStorage) {
  try {
    const s = JSON.parse(storage?.getItem(KEY) ?? 'null')
    return s?.v === SAVE_VERSION ? s : null
  } catch { return null }
}
export function writeSave(save, storage = globalThis.localStorage) { storage?.setItem(KEY, JSON.stringify(save)) }
export function clearSave(storage = globalThis.localStorage) { storage?.removeItem(KEY) }
