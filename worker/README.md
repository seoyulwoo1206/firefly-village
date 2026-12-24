# ✨ 모두의 Claude 중계 서버

> **지금 상태: 준비 중.** 서버를 아직 올리지 않았고 `js/ai-config.js`의 주소도 비어 있어서, 게임은 키가 없으면 체험 모드로 돌아가요. 켜는 순서는 아래 "처음 한 번 설치하기"에 있어요. 이 줄은 서버를 켠 뒤에 지워요.

키가 없는 플레이어도 Claude와 이야기할 수 있게, 반딧불 마을이 대신 Claude에 물어봐 주는 작은 서버예요(Cloudflare Worker, 무료 요금제).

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
| 반딧불 마을의 요청 모양만 받기 | 시스템 글 + 한 마디 + 답 형식, 길이 제한 | `src/index.js` |
| 로그인 안 한 기기 하루 횟수 | 30번 | `PER_DEVICE_DAY` |
| 로그인한 계정 하루 횟수 | 50번 | `PER_USER_DAY` |
| 같은 인터넷 주소(학교·집 와이파이) 하루 횟수 | 200번 | `PER_IP_DAY` |
| 건물 설계 하루 횟수 | 5번 | `DESIGN_PER_DAY` |
| 하루에 쓰는 돈 | 0.6달러 | `DAILY_USD` |
| 전체 예산 (넘으면 멈춤) | 19달러 | `TOTAL_USD` |
| Claude의 답을 기다리는 시간 | 대화 30초 / 이야기 45초 / 설계 80초 | `src/index.js`의 `KINDS` |
| 키·크레딧 문제로 거절당한 뒤 꺼 두는 시간 | 10분 | `src/index.js`의 `TRIP_MS` |

- 횟수는 한국 시간 자정에 다시 채워져요.
- 한도에 걸리거나 크레딧이 떨어지면 게임은 오류 없이 체험 모드(미리 짜 둔 대사)로 돌아가요.
- 돈은 부르기 전에 "이 요청이 가장 비싸게 먹힐 때" 값을 먼저 잡아 두고, 답이 오면 진짜 쓴 값으로 고쳐요. 그래서 한꺼번에 몰려도 예산을 요청 한 번 값보다 더 넘지 않아요.
- Claude 쪽 문제(과부하·서버 오류·답 없음)로 답을 못 받으면 그 사람의 하루 횟수는 돌려줘요. 같은 인터넷 주소 횟수는 돌려주지 않아서, 고장 났을 때 끝없이 두드릴 수는 없어요.
- Claude가 키가 틀렸다거나 크레딧이 없다고 하면 10분 동안 꺼 둬요. 그동안 들어온 사람은 알림 없이 처음부터 체험 모드로 보여요.
- 설정에 자기 키를 넣은 사람은 이 서버를 거치지 않고 전처럼 자기 키로 써요(횟수 제한 없음).
- 서버가 세는 돈은 어림값이에요. 진짜 사용량은 [Claude Console](https://platform.claude.com/settings/usage)에서 봐요.
- **가장 확실한 안전장치**: Console의 Billing에서 **자동 충전(auto-reload)을 꺼 두면**, 무슨 일이 있어도 넣어 둔 크레딧보다 더 나가지 않아요.

## 처음 한 번 설치하기
키는 **3번의 Secret 칸에만** 넣어요. 채팅·코드·저장소·메모 어디에도 붙여 넣지 않아요.

1. **Claude Console** ([platform.claude.com](https://platform.claude.com))
   - [Billing](https://platform.claude.com/spending/billing)에서 **Buy credits**로 크레딧을 사요(20달러).
   - 같은 화면의 Credit balance에 **Manage auto-reload**가 보이면 자동 충전이 켜진 거예요. 눌러서 **Turn off**를 두 번 눌러 꺼요. **Set up auto-reload**라고 보이면 이미 꺼져 있으니 그대로 둬요.
   - [API keys](https://platform.claude.com/settings/keys)에서 **Create key**로 키를 만들어요(이름 예: `firefly-village`). 키는 만들 때 한 번만 보여요. 복사해서 바로 3번으로 가요.
2. **Cloudflare** ([dash.cloudflare.com](https://dash.cloudflare.com), 무료 가입)
   - **Workers & Pages** → **Create application** → **GitHub** → `firefly-village` 저장소 고르기
   - 프로젝트 이름은 꼭 `firefly-claude`(`wrangler.jsonc`의 `name`과 다르면 올리다 실패해요), **Root directory**는 `worker`, 나머지는 그대로 두고 **Save and Deploy**
3. 만들어진 Worker → **Settings** → **Variables and Secrets** → **Add** → Type을 **Secret**, 이름 `ANTHROPIC_API_KEY`, 값에 1번의 키 → **Deploy**
4. Worker 주소(`https://firefly-claude.<내 이름>.workers.dev`)를 브라우저로 열어 "반딧불 마을 · 모두의 Claude 중계 서버예요."가 보이는지 확인해요.
5. 그 주소를 `js/ai-config.js`의 `url`에 적고(`index.html`·`main.js`의 `?v=` 숫자도 올려요) main에 합치면 끝. 이 주소는 공개돼도 괜찮아요.
6. 켠 뒤: 이 파일 맨 위의 "준비 중" 줄과 큰 `README.md`의 "준비 중"을 지우고, 게임에서 주민에게 말을 걸어 ✨ 배지와 남은 횟수가 보이는지 확인해요. 며칠 동안 [Billing](https://platform.claude.com/spending/billing)의 남은 크레딧이 하루 0.6달러(`DAILY_USD`)보다 빨리 줄지 않는지 봐요. 더 빨리 줄면 서버가 세는 값이 실제보다 적은 거니 `src/index.js`의 `PRICE`를 확인해요.

그 뒤로는 main에 합칠 때마다 Cloudflare가 알아서 다시 올려요. 한도를 바꾸려면 `wrangler.jsonc`의 숫자만 고쳐서 합치면 돼요. 세어 둔 횟수와 쓴 돈은 다시 올려도 남아요.

## 끄고 싶을 때
- 잠깐 끄기: `js/ai-config.js`의 `url`을 비우거나, Cloudflare에서 `ANTHROPIC_API_KEY` 비밀 값을 지워요.
- 키가 샜다고 의심되면: Claude Console에서 그 키를 지우고 새로 만들어 3번을 다시 해요.

## 켜기 전에 가짜 Claude로 시험하기
진짜 키도 돈도 쓰지 않아요. `test/fake-claude.mjs`가 Claude인 척 답하고, 오류도 흉내 내요.

```bash
npm i --prefix /tmp/wr wrangler          # 처음 한 번
export WRANGLER=/tmp/wr/node_modules/.bin/wrangler
node worker/test/meter-days.mjs          # 날이 바뀌면 횟수·하루 돈이 다시 채워지는지, 전체 예산은 남는지 (1초)
node worker/test/run.mjs --slow          # 하루 횟수 · 하루 돈 · 전체 예산 · 한꺼번에 몰릴 때 · Claude 오류 9가지 (2분)
node worker/test/game.mjs                # 진짜 게임 화면에서 막히거나 고장 났을 때 체험 모드로 돌아가는지 (7분, playwright 필요)
```

`worker/`나 `js/ai.js`의 모두의 Claude 부분을 고치면 셋 다 다시 돌려요.

## 내 컴퓨터에서 진짜 키로 해 보기
```bash
cd worker
echo 'ANTHROPIC_API_KEY=sk-ant-...' > .dev.vars     # 이 파일은 .gitignore에 있어서 올라가지 않아요
npx wrangler dev --var ALLOWED_ORIGINS:http://localhost:8000
# 다른 창에서: 저장소 폴더에서 python3 -m http.server 8000
# 브라우저: http://localhost:8000/?shared=http://localhost:8787   (?shared= 는 localhost에서만 돼요)
```
