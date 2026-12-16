// Vercel 서버리스 함수: POST /api/chat — 키체·테이와 1:1 AI 대화 (Google Gemini API 무료 등급).
// 설정: Vercel 프로젝트 환경 변수 GEMINI_API_KEY (필수), GEMINI_MODEL (선택), CHAT_DAILY_CAP (선택, 기본 300).
// 키가 없거나 실패하면 204 를 돌려주고, 화면은 "(대답 대신 고개를 갸웃한다)" 같은 행동으로 넘어간다.
import voices from '../data/voices.json' with { type: 'json' }
import { DEFAULT_MODEL, readRequest, buildPrompt, geminiRequest, readGemini, makeDailyCap } from './_lib/chat.js'

const allow = makeDailyCap(Number(process.env.CHAT_DAILY_CAP ?? 300))
const TIMEOUT_MS = 10000

const json = (status, body) => new Response(body == null ? null : JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
})

export async function POST(request, { fetchImpl = fetch, env = process.env } = {}) {
  const key = env.GEMINI_API_KEY
  if (!key) return json(204)
  let body
  try { body = await request.json() } catch { return json(400, { error: 'JSON 이 아닙니다' }) }
  const req = readRequest(body, voices)
  if (req.error) return json(400, { error: req.error })
  if (!allow()) return json(429, { error: '오늘 호출 상한에 닿았습니다' })

  const { url, init } = geminiRequest(buildPrompt(req, voices), { key, model: env.GEMINI_MODEL || DEFAULT_MODEL })
  try {
    const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) {
      console.error('chat: Gemini API 실패', res.status, (await res.text().catch(() => '')).slice(0, 300))
      return json(204)
    }
    const reply = readGemini(await res.json())
    return reply ? json(200, reply) : json(204)
  } catch (e) {
    console.error('chat: Gemini API 호출 오류', e?.message ?? e)
    return json(204)
  }
}
