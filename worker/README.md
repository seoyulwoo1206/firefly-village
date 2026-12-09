# ✨ 모두의 Claude 중계 서버

키가 없는 플레이어도 Claude와 이야기할 수 있게, 반딧불 시가 대신 Claude에 물어봐 주는 작은 서버예요(Cloudflare Worker, 무료 요금제).

게임은 누구나 코드를 볼 수 있는 공개 사이트라서 API 키를 게임 안에 넣으면 바로 도둑맞아요. 그래서 키는 이 서버의 **비밀 값**에만 두고, 게임은 키 없이 이 서버로 요청을 보내요.

```
게임(키 없음) ──▶ 이 서버(키를 붙임, 횟수를 셈) ──▶ Claude
```

## 크레딧을 지키는 장치
| 장치 | 기본값 | 바꾸는 곳 (`wrangler.jsonc`의 `vars`) |
|---|---|---|
| 이 주소의 게임에서 온 요청만 받기 | `https://seoyulwoo1206.github.io` | `ALLOWED_ORIGINS` |
| 모델은 서버가 정함 (보낸 쪽이 못 바꿈) | Claude Haiku 5.5 | `MODEL` |
| 답 길이·생각 깊이도 서버가 정함 | 대화·이야기 3,000토큰 / 설계 10,000토큰 | `src/index.js`의 `KINDS` |
| 반딧불 시의 요청 모양만 받기 | 시스템 글 + 한 마디 + 답 형식, 길이 제한 | `src/index.js` |
| 로그인 안 한 기기 하루 횟수 | 30번 | `PER_DEVICE_DAY` |
| 로그인한 계정 하루 횟수 | 50번 | `PER_USER_DAY` |
| 같은 인터넷 주소(학교·집 와이파이) 하루 횟수 | 200번 | `PER_IP_DAY` |
| 건물 설계 하루 횟수 | 5번 | `DESIGN_PER_DAY` |
| 하루에 쓰는 돈 | 0.6달러 | `DAILY_USD` |
| 전체 예산 (넘으면 멈춤) | 19달러 | `TOTAL_USD` |

- 횟수는 한국 시간 자정에 다시 채워져요.
- 한도에 걸리거나 크레딧이 떨어지면 게임은 오류 없이 체험 모드(미리 짜 둔 대사)로 돌아가요.
- 설정에 자기 키를 넣은 사람은 이 서버를 거치지 않고 전처럼 자기 키로 써요(횟수 제한 없음).
- 서버가 세는 돈은 어림값이에요. 진짜 사용량은 [Claude Console](https://platform.claude.com/settings/usage)에서 봐요.
- **가장 확실한 안전장치**: Console의 Billing에서 **자동 충전(auto-reload)을 꺼 두면**, 무슨 일이 있어도 넣어 둔 크레딧보다 더 나가지 않아요.

## 처음 한 번 설치하기
1. **Claude Console** ([platform.claude.com](https://platform.claude.com))
   - Billing에서 크레딧을 사고, 자동 충전(auto-reload)이 꺼져 있는지 확인해요.
   - API Keys에서 키를 새로 만들어 복사해요(이름 예: `firefly-village`). 이 키는 **채팅·코드·저장소 어디에도 붙여 넣지 않아요.** 아래 3번 칸에만 넣어요.
2. **Cloudflare** ([dash.cloudflare.com](https://dash.cloudflare.com), 무료 가입)
   - Workers & Pages → Create application → GitHub → `firefly-village` 저장소 고르기
   - 프로젝트 이름은 꼭 `firefly-claude`, Root directory(고급 설정)는 `worker` → Save and Deploy
3. 만들어진 Worker → Settings → Variables and Secrets → Add → Type을 **Secret**, 이름 `ANTHROPIC_API_KEY`, 값에 1번의 키 → Deploy
4. Worker 주소(`https://firefly-claude.<내 이름>.workers.dev`)를 `js/ai-config.js`의 `url`에 적고 main에 합치면 끝. 이 주소는 공개돼도 괜찮아요.

그 뒤로는 main에 합칠 때마다 Cloudflare가 알아서 다시 올려요. 한도를 바꾸려면 `wrangler.jsonc`의 숫자만 고쳐서 합치면 돼요.

## 끄고 싶을 때
- 잠깐 끄기: `js/ai-config.js`의 `url`을 비우거나, Cloudflare에서 `ANTHROPIC_API_KEY` 비밀 값을 지워요.
- 키가 샜다고 의심되면: Claude Console에서 그 키를 지우고 새로 만들어 3번을 다시 해요.

## 내 컴퓨터에서 시험하기
```bash
cd worker
echo 'ANTHROPIC_API_KEY=sk-ant-...' > .dev.vars     # 이 파일은 .gitignore에 있어서 올라가지 않아요
npx wrangler dev --var ALLOWED_ORIGINS:http://localhost:8000
# 다른 창에서: 저장소 폴더에서 python3 -m http.server 8000
# 브라우저: http://localhost:8000/?shared=http://localhost:8787   (?shared= 는 localhost에서만 돼요)
```
