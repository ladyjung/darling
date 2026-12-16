// Vercel 서버리스 함수: POST /api/chat — 키체·테이와 1:1 AI 대화.
// 환경 변수 (README 참고):
//   ANTHROPIC_API_KEY 가 있으면 Claude (기본 claude-haiku-5-5, CLAUDE_MODEL 로 바꿈)
//   없고 GEMINI_API_KEY 가 있으면 Gemini (기본 gemini-3.1-flash-lite, GEMINI_MODEL 로 바꿈)
//   CHAT_DAILY_CAP (선택, 기본 300)
// 키가 없거나 실패하면 204 를 돌려주고, 화면은 "(엄지를 번쩍 든다)" 같은 행동으로 넘어간다.
import Anthropic from '@anthropic-ai/sdk'
import voices from '../data/voices.json' with { type: 'json' }
import {
  DEFAULT_MODEL, CLAUDE_MODEL, readRequest, buildPrompt,
  geminiRequest, readGemini, claudeRequest, readClaude, makeDailyCap,
} from './_lib/chat.js'

const allow = makeDailyCap(Number(process.env.CHAT_DAILY_CAP ?? 300))
const TIMEOUT_MS = 15000

const json = (status, body) => new Response(body == null ? null : JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
})

async function askClaude(prompt, env, makeClient) {
  const client = makeClient({ apiKey: env.ANTHROPIC_API_KEY, timeout: TIMEOUT_MS, maxRetries: 1 })
  try {
    return readClaude(await client.messages.create(claudeRequest(prompt, { model: env.CLAUDE_MODEL || CLAUDE_MODEL })))
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) console.error('chat: Claude 한도 초과')
    else if (e instanceof Anthropic.AuthenticationError) console.error('chat: ANTHROPIC_API_KEY 가 틀렸습니다')
    else if (e instanceof Anthropic.APIError) console.error('chat: Claude API 오류', e.status, e.message)
    else console.error('chat: Claude 호출 오류', e?.message ?? e)
    return null
  }
}

async function askGemini(prompt, env, fetchImpl) {
  const { url, init } = geminiRequest(prompt, { key: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || DEFAULT_MODEL })
  try {
    const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) {
      console.error('chat: Gemini API 실패', res.status, (await res.text().catch(() => '')).slice(0, 300))
      return null
    }
    return readGemini(await res.json())
  } catch (e) {
    console.error('chat: Gemini API 호출 오류', e?.message ?? e)
    return null
  }
}

export async function POST(request, { fetchImpl = fetch, env = process.env, makeClient = (o) => new Anthropic(o) } = {}) {
  const useClaude = !!env.ANTHROPIC_API_KEY
  if (!useClaude && !env.GEMINI_API_KEY) return json(204)
  let body
  try { body = await request.json() } catch { return json(400, { error: 'JSON 이 아닙니다' }) }
  const req = readRequest(body, voices)
  if (req.error) return json(400, { error: req.error })
  if (!allow()) return json(429, { error: '오늘 호출 상한에 닿았습니다' })

  const prompt = buildPrompt(req, voices)
  const reply = useClaude ? await askClaude(prompt, env, makeClient) : await askGemini(prompt, env, fetchImpl)
  return reply ? json(200, reply) : json(204)
}
