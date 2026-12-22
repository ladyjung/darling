import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readRequest, buildPrompt, readReplyText, claudeRequest, geminiRequest, MAX_LINE } from '../api/_lib/chat.js'
import { POST } from '../api/chat.js'
import { newSave, requestBody, addExchange, greeting } from '../src/engine.js'

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)))
const voices = read('../data/voices.json')
const { characters } = read('../data/characters.json')

test('요청 검사', () => {
  assert.ok(readRequest({ who: 'momo', name: '마', text: 'hi' }, voices).error)
  assert.ok(readRequest({ who: 'tei', name: '', text: 'hi' }, voices).error)
  const r = readRequest({ who: 'tei', name: '마', text: 'x'.repeat(500), history: [{ me: false, text: '…' }] }, voices)
  assert.equal(r.text.length, 140)
})

test('프롬프트는 user 로 시작하고 방금 한 말로 끝난다', () => {
  const r = readRequest({ who: 'khice', name: '마', text: '배고파', history: [{ me: false, text: '왔구나' }, { me: true, text: '응' }, { me: false, text: '앉아' }], memos: ['고양이를 키운다'] }, voices)
  const prompt = buildPrompt(r, voices)
  const { system } = prompt
  const contents = JSON.parse(geminiRequest(prompt, { key: 'k' }).init.body).contents
  assert.equal(contents[0].role, 'user')
  assert.equal(contents.at(-1).parts[0].text, '배고파')
  const c = claudeRequest(prompt)
  assert.equal(c.model, 'claude-haiku-5-5')
  assert.equal(c.messages[0].role, 'user')
  assert.equal(c.messages[1].role, 'assistant')
  assert.equal(c.messages.at(-1).content, '배고파')
  assert.match(system, /고양이를 키운다/)
  assert.match(system, /키체/)
})

test('응답 꺼내기: 표정 보정, 길이 자르기', () => {
  assert.equal(readReplyText('nope'), null)
  const r = readReplyText(JSON.stringify({ face: 'angry', line: '"안녕."' }))
  assert.deepEqual(r, { face: 'base', line: '안녕.', memo: '' })
  const long = readReplyText(JSON.stringify({ face: 'base', line: '가나다라마바사. '.repeat(20) }))
  assert.ok(long.line.length <= MAX_LINE)
})

test('서버 함수: 키 없으면 204, 있으면 Gemini 대답을 돌려준다', async () => {
  const req = () => new Request('http://x/api/chat', { method: 'POST', body: JSON.stringify({ who: 'tei', name: '마', text: '안녕하세요' }) })
  assert.equal((await POST(req(), { env: {} })).status, 204)
  const fetchImpl = async () => new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"face":"excited","line":"(엄지를 든다)","memo":""}' }] } }] }))
  const res = await POST(req(), { env: { GEMINI_API_KEY: 'k' }, fetchImpl })
  assert.equal(res.status, 200)
  assert.equal((await res.json()).line, '(엄지를 든다)')
})

test('저장: 주고받기, 기억, 첫인사', () => {
  let s = newSave('마', characters)
  assert.match(greeting(s, 'tei').line, /테이입니다/)
  s = addExchange(s, 'khice', '나 고양이 키워', { face: 'excited', line: '정말?', memo: '고양이를 키운다' })
  s = addExchange(s, 'khice', '응', { face: 'base', line: '좋겠다.', memo: '고양이를 키운다' })
  assert.equal(s.talks.khice, 2)
  assert.deepEqual(s.memos.khice, ['고양이를 키운다'])
  assert.equal(requestBody(s, 'khice', '또').history.length, 4)
  assert.match(greeting(s, 'khice').line, /마, 왔구나/)
})

test('서버 함수: ANTHROPIC_API_KEY 가 있으면 Claude 를 쓴다', async () => {
  const req = () => new Request('http://x/api/chat', { method: 'POST', body: JSON.stringify({ who: 'khice', name: '마', text: '안녕' }) })
  let sent = null
  const makeClient = () => ({ messages: { create: async (body) => { sent = body; return { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"face":"base","line":"왔구나.","memo":""}' }] } } } })
  const res = await POST(req(), { env: { ANTHROPIC_API_KEY: 'a', GEMINI_API_KEY: 'g' }, makeClient, fetchImpl: () => { throw new Error('gemini 부르면 안 됨') } })
  assert.equal(res.status, 200)
  assert.equal((await res.json()).line, '왔구나.')
  assert.equal(sent.output_config.effort, 'low')
  const refused = () => ({ messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } })
  assert.equal((await POST(req(), { env: { ANTHROPIC_API_KEY: 'a' }, makeClient: refused })).status, 204)
})

test('글꼴: 고른 글꼴이 저장되고 모르는 값이면 기본', async () => {
  const { loadFont, applyFont } = await import('../src/font.js')
  const m = new Map()
  const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
  const root = { dataset: {} }
  assert.equal(loadFont(storage), 'hahmlet')
  applyFont('pretendard', storage, root)
  assert.equal(root.dataset.font, 'pretendard')
  assert.equal(loadFont(storage), 'pretendard')
  m.set('darling-font', 'x')
  assert.equal(loadFont(storage), 'hahmlet')
})
