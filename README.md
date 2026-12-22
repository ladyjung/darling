# 돌의 집 툇마루 (darling)

멈무의 어항 파생 앱. 밤의 툇마루에서 키체, 테이와 1:1로 이야기한다.
내가 쓴 말(140자까지)에 AI(Claude Haiku 5.5 또는 Gemini)가 캐릭터 말투로 짧은 대사 한두 줄만 돌려준다.

## 실행

```
npm install
echo "ANTHROPIC_API_KEY=발급받은키" > .env.local   # 또는 GEMINI_API_KEY. 둘 다 없으면 캐릭터가 행동으로만 대답한다
npm run dev
npm test
```

## 배포 (Vercel)

- 이 레포를 Vercel 프로젝트로 연결하면 `api/chat.js` 가 서버리스 함수 `/api/chat` 으로 올라간다.
- 환경 변수 (키는 둘 중 하나):
  - `ANTHROPIC_API_KEY` 가 있으면 Claude 를 쓴다. `CLAUDE_MODEL` (선택, 기본 claude-haiku-5-5)
  - 없으면 `GEMINI_API_KEY` 로 Gemini 를 쓴다. `GEMINI_MODEL` (선택, 기본 gemini-3.1-flash-lite)
  - `CHAT_DAILY_CAP` (선택, 기본 300): 서버 인스턴스 하나가 하루에 부르는 최대 횟수

## 파일

| 파일 | 내용 |
| --- | --- |
| `data/voices.json` | 세계 설정, 캐릭터 소개와 말투 (AI 프롬프트에 들어감) |
| `data/characters.json` | 고를 수 있는 사람, 색 |
| `api/_lib/chat.js` | 프롬프트 만들기, 응답 검사 (대사 90자 제한, 표정 6종, 기억 메모) |
| `src/engine.js` | 저장(localStorage), 대화 기록, 첫인사 |
| `src/PorchScene.vue` | 배경 그림, 등불 깜빡임, 빗줄기 |
| `public/bg/` | 배경 그림(wide 는 PC, tall 은 모바일)과 비가 보이는 부분(`-rain`) |
| `public/fonts/` | 마루 부리 (OFL 1.1). 바꾸려면 `src/style.css` 의 `--font` 와 `@font-face` |
| `public/portraits/` | 어항에서 가져온 초상화와 표정 5종 |

저장은 브라우저(localStorage)에만 된다. 대화 기록은 사람마다 최근 80마디, AI 에는 최근 16마디와 "나에 대해 기억하는 것" 20줄까지 보낸다.
