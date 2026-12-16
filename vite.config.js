import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

// npm run dev 에서도 /api/chat 이 돌도록 서버리스 함수를 그대로 붙인다 (.env.local 의 GEMINI_API_KEY 를 읽는다)
function devApi(env) {
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use('/api/chat', async (req, res) => {
        const { POST } = await server.ssrLoadModule('/api/chat.js')
        const chunks = []
        for await (const c of req) chunks.push(c)
        const r = await POST(new Request('http://local/api/chat', { method: 'POST', body: Buffer.concat(chunks) }), { env })
        res.statusCode = r.status
        r.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(Buffer.from(await r.arrayBuffer()))
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [vue(), devApi({ ...process.env, ...loadEnv(mode, process.cwd(), '') })],
  build: { outDir: 'dist', assetsDir: 'assets' },
}))
