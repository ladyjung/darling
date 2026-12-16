// AI 대화 — 요청 검사 · 프롬프트 만들기 · 응답 꺼내기 (Claude 와 Gemini 공통). 네트워크를 모르는 순수 함수만 둔다 (테스트용).
// 화면은 "누구와 · 내 이름 · 최근 대화 · 기억 · 방금 한 말" 만 보낸다. 캐릭터 설정은 여기서 data/voices.json 으로 붙인다.

// Google Gemini API 무료 등급. GEMINI_MODEL 환경 변수로 바꿀 수 있다
export const DEFAULT_MODEL = 'gemini-3.1-flash-lite'
export const CLAUDE_MODEL = 'claude-haiku-5-5'
export const FACES = ['base', 'excited', 'sleepy', 'grumpy', 'lonely', 'bored']
export const MAX_INPUT = 140 // 내가 한 번에 쓸 수 있는 글자 (한국어 트윗 한 개)
export const MAX_LINE = 90 // 캐릭터 대사 한 번 길이
export const MAX_HISTORY = 16 // 프롬프트에 붙이는 최근 말 수
export const MAX_MEMOS = 20 // 캐릭터가 기억하는 것 개수
const MAX_NAME = 8

const str = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

/** 요청을 검사한다. 이상하면 { error } */
export function readRequest(body, voices) {
  if (!body || typeof body !== 'object') return { error: '본문이 없습니다' }
  const who = typeof body.who === 'string' && voices.characters[body.who] ? body.who : null
  if (!who) return { error: '없는 사람입니다' }
  const name = str(body.name, MAX_NAME)
  if (!name) return { error: '이름이 없습니다' }
  const text = str(body.text, MAX_INPUT)
  if (!text) return { error: '할 말이 없습니다' }
  const history = (Array.isArray(body.history) ? body.history : [])
    .slice(-MAX_HISTORY)
    .map((h) => ({ me: h?.me === true, text: str(h?.text, MAX_INPUT) }))
    .filter((h) => h.text)
  const memos = (Array.isArray(body.memos) ? body.memos : []).slice(-MAX_MEMOS).map((m) => str(m, 60)).filter(Boolean)
  const talks = Number.isInteger(body.talks) && body.talks >= 0 ? Math.min(body.talks, 9999) : 0
  return { who, name, text, history, memos, talks }
}

/** → { system, turns: [{ me, text }] } — 마지막은 방금 한 말 */
export function buildPrompt(req, voices) {
  const v = voices.characters[req.who]
  const short = v.who.split('.')[0]
  const system = [
    `너는 ${short}다. 이웃 "${req.name}"와 밤에 툇마루에 앉아 1:1로 이야기하고 있다. ${short}로서 대답한다.`,
    `# 세계\n${voices.world}`,
    `# ${short}\n${v.who}\n말투: ${v.voice}`,
    `# ${req.name}\n옆 오두막에 사는 이웃. 지금까지 ${req.talks}번 이야기를 나눴다.${req.talks < 3 ? ' 아직 서로 잘 모르는 사이다.' : ''}`,
    req.memos.length ? `# ${short}가 ${req.name}에 대해 기억하는 것\n${req.memos.map((m) => `- ${m}`).join('\n')}` : '',
    ['# 규칙',
      `- 대사만 쓴다. 한 번에 한두 문장, ${MAX_LINE}자 이내. 길게 늘어놓지 않는다.`,
      '- 서술, 이름표, 따옴표는 붙이지 않는다. 말 대신 행동이면 짧게 괄호로. 예: (고개를 끄덕인다)',
      '- 말투 설정을 꼭 지킨다.',
      '- 잔잔한 일상 분위기. 큰 사건이나 새 설정을 지어내지 않는다. 모르는 건 모른다고 한다.',
      '- 너는 AI가 아니라 이 세계의 사람이다. 현실 세계 이야기가 나오면 이 세계 사람처럼 갸웃하거나 넘긴다.',
      `- face: 지금 표정. base(평소) excited(신남) sleepy(졸림) grumpy(언짢음) lonely(쓸쓸) bored(심드렁) 중 하나.`,
      `- memo: ${req.name}가 방금 자기에 대해 새로 알려 준 것이 있으면 한 줄(30자 이내)로, 없으면 빈 글자.`,
    ].join('\n'),
  ].filter(Boolean).join('\n\n')

  const turns = [...req.history, { me: true, text: req.text }]
  // 대화는 내 말로 시작해야 한다
  while (turns.length && !turns[0].me) turns.shift()
  return { system, turns }
}

export const REPLY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    face: { type: 'STRING', enum: FACES },
    line: { type: 'STRING' },
    memo: { type: 'STRING' },
  },
  required: ['face', 'line'],
}

// 캐릭터가 지난번에 한 말은 대답 형식(JSON) 그대로 보여 줘야 모델이 형식을 따라 한다
const asReply = (text) => JSON.stringify({ face: 'base', line: text, memo: '' })

/** generateContent 요청 → { url, init }. 키는 헤더로만 보낸다 */
export function geminiRequest({ system, turns }, { key, model = DEFAULT_MODEL }) {
  const contents = turns.map((t) => ({ role: t.me ? 'user' : 'model', parts: [{ text: t.me ? t.text : asReply(t.text) }] }))
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { responseMimeType: 'application/json', responseSchema: REPLY_SCHEMA, maxOutputTokens: 300, temperature: 0.9 },
      }),
    },
  }
}

/** Gemini 응답 JSON → { face, line, memo } | null */
export function readGemini(res) {
  const cand = res?.candidates?.[0]
  if (!cand || cand.finishReason !== 'STOP') return null
  return readReplyText((cand.content?.parts ?? []).map((p) => p.text ?? '').join(''))
}

/** Claude Messages API 요청 본문 */
export function claudeRequest({ system, turns }, { model = CLAUDE_MODEL } = {}) {
  return {
    model,
    max_tokens: 2000,
    system,
    // 생각은 짧게: 대사 한 줄이면 된다
    output_config: {
      effort: 'low',
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: { face: { type: 'string', enum: FACES }, line: { type: 'string' }, memo: { type: 'string' } },
          required: ['face', 'line', 'memo'],
          additionalProperties: false,
        },
      },
    },
    messages: turns.map((t) => ({ role: t.me ? 'user' : 'assistant', content: t.me ? t.text : asReply(t.text) })),
  }
}

/** Claude 응답 → { face, line, memo } | null */
export function readClaude(res) {
  if (res?.stop_reason !== 'end_turn') return null
  return readReplyText((res.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join(''))
}

export function readReplyText(text) {
  let p
  try { p = JSON.parse(String(text).trim().replace(/^```(?:json)?\s*|\s*```$/g, '')) } catch { return null }
  const line = str(p?.line, 400).replace(/^["'“”]+|["'“”]+$/g, '')
  if (!line) return null
  return {
    face: FACES.includes(p.face) ? p.face : 'base',
    line: line.length > MAX_LINE ? cut(line) : line,
    memo: str(p.memo, 40),
  }
}

// 너무 길면 문장 끝에서 자른다
function cut(line) {
  const head = line.slice(0, MAX_LINE)
  const end = Math.max(head.lastIndexOf('.'), head.lastIndexOf('?'), head.lastIndexOf('!'), head.lastIndexOf('…'), head.lastIndexOf(')'))
  return end > 20 ? head.slice(0, end + 1) : head
}

/** 하루 호출 상한 (서버 인스턴스 안에서만 센다) */
export function makeDailyCap(limit, now = () => Date.now()) {
  let day = null
  let used = 0
  return () => {
    const d = Math.floor(now() / 86400000)
    if (d !== day) { day = d; used = 0 }
    if (used >= limit) return false
    used += 1
    return true
  }
}
