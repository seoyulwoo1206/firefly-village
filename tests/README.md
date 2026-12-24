# 자동 테스트

게임을 헤드리스 크롬으로 실제로 켜서 확인한다. PR을 올리면 GitHub Actions(`.github/workflows/test.yml`)가 자동으로 돌리고,
하나라도 실패하면 PR에 빨간 ✗가 뜬다.

```
npm ci                                                # 처음 한 번 (Playwright 받기)
npx playwright install --with-deps --only-shell chromium   # 처음 한 번 (크롬 받기)
npm test                                              # 전부 (2~3분), 저장소 파일 그대로
npm run test:site                                     # 배포용 폴더(_site)를 만들어 그걸로 (GitHub Actions가 돌리는 방식)
node --test --test-reporter=spec tests/smoke/03-dungeon.test.js   # 하나만
```

## tests/smoke/ : PR마다 도는 것

| 파일 | 확인하는 것 |
|---|---|
| `01-start` | 본게임·대난투 첫 화면이 오류 없이 뜨는지, 화면이 실제로 그려지는지, W 키로 걷는지 |
| `02-save` | 새로 고침 뒤 이어 하기, "새 게임", 옛 저장(v2·빠진 필드·깨진 저장) 읽기, 닉네임 계정으로 다른 기기에서 이어 하기 |
| `03-dungeon` | 모든 던전에 들어갔다 나오기, 몬스터를 잡아 계단 열기 → 2층 → 걸어 나오기 |
| `04-islands` | 부두에서 배를 타고 모든 섬에 갔다가 큰 섬으로 돌아오기 |
| `05-battle` | 대난투 봇전: 방 만들기 → 뛰어내리기 → 봇을 잡아 1등, 봇끼리 두어도 경기가 끝나는지 |
| `06-version` | 코드에 손으로 적은 `?v=`가 없는지, 같은 모듈을 두 번 받지 않는지, 배포용 폴더에서 모든 파일이 맞는 지문으로 나가는지 |
| `07-first-start` | 처음 온 사람: 첫 화면 "바로 시작"(로그인은 작은 단추), 조작 안내를 하나씩, 주민 등록 → 이끼 동굴 → 슬라임 3마리, 가입 권유 한 번. 이미 로그인한 사람·로그인 없이 하던 사람·로그아웃한 기기의 기록이 그대로인지 |
| `08-phone-layout` | 폰 화면(가로 725x280, 세로 360x672): 상태 창·미션·지도·알림·조작 단추·가방·대화창·가게 창·보스 체력이 서로 겹치거나 화면 밖으로 나가지 않는지 |

- `tests/lib/game.js`의 `openGame()`·`openBattle()`이 서버와 크롬을 띄운다. 게임 안은 `window.__game`·`window.__battle` 훅으로 움직인다.
- 화면 그리기 루프를 멈추고 `sim(초)`로만 시간을 돌려서 빠르고 결과가 늘 같다. 단, 화면 전환(`fadeTo`)과 대난투의 칼 닿는 순간·승자 확인은
  진짜 시간 타이머라서 `waitFor`로 기다려야 한다.
- 루프를 멈춰 둔 탓에 Playwright의 `waitForFunction` 기본값(rAF마다 확인)은 한 번만 확인하고 멈춘다. `openPage()`가 0.1초마다 확인하도록 바꿔 두었으니, 페이지를 직접 만들 때는 `{ polling: 100 }`을 꼭 준다.
- 바깥 서버(Back4App·Claude·PeerJS)로 가는 요청은 모두 막는다. 계정 저장은 `tests/lib/fake-cloud.js`의 가짜 서버로 본다.
- 새 기능을 넣으면 여기에 테스트를 한 줄이라도 더하기. 파일 이름은 `NN-이름.test.js`.

## tests/*.test.mjs : 브라우저 없이 도는 작은 테스트

`keystore.test.mjs`(API 키를 어디에 두는지), `cloud-acl.test.mjs`(계정 "나만 보기" 다시 시도). 모듈 하나를 node에서 바로 불러 확인한다. `npm test`에 같이 돈다.

## tests/manual/ : 손으로 돌려 보는 것

기능을 만들 때마다 쓰던 확인 스크립트를 모아 둔 곳. 숫자를 찍거나 사진을 남기는 식이라 합격·불합격이 없어서 PR에서는 돌지 않는다.
`npm run serve`로 서버(포트 8765, `/game/...` 주소도 같은 파일을 준다)를 띄운 뒤 `node tests/manual/<폴더>/<파일>`. 폴더마다 README 참고.

| 폴더 | 내용 |
|---|---|
| `battle` | 대난투 레벨·능력·몬스터·막기, 두 탭 동기화, 폰 화면, 조작 |
| `skills` | 기술 14가지 (피해·이펙트·기술 창) |
| `overlap-audit` | 화면 크기별 HUD 겹침 검사 (`audit.js`), USB로 꽂은 진짜 폰에서 같은 장면 돌리기 (`phone.mjs`) |
| `mixamo` · `tripo-skin` · `wear-fit` | 캐릭터 동작·모델·꾸미기 맞춤을 사진으로 확인 |
| `lock` | 시험 기간 잠금(lock.js) 지킴이 |
| `shared-claude` | 모두의 Claude 중계 서버(worker/) |
