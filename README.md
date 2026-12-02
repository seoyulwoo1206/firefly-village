# 🌙 반딧불 마을 (Firefly Village)

Claude API가 이웃들의 대사와 부탁, 맞춤 건물 설계를 실시간으로 만들어 주는 3D 판타지 마을 꾸미기 + 던전 탐험 게임.

## 실행하기
ES 모듈을 쓰기 때문에 파일을 더블클릭하면 안 되고, 웹 서버로 열어야 해요.

```bash
cd firefly-village
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000
```

GitHub Pages에 이 폴더를 그대로 올려도 돌아가요(빌드 과정 없음).

## 조작
- WASD / 방향키: 이동 (Shift 달리기) · 땅 클릭/탭: 그 자리로 이동
- 드래그: 화면 회전 · 휠: 확대/축소
- E: 상호작용 (나무 베기, 돌·수정 캐기, 낚시, 대화, 동굴 출입, 잠자기)
- Space: 공격 · B: 짓기 · I: 가방 · R: 건물 회전 · Esc: 취소

## Claude 연결
⚙️ 설정에서 본인 Claude API 키를 넣으면 돼요. 키는 그 브라우저(localStorage)에만 저장되고, 코드나 저장소에는 절대 들어가지 않아요. 키가 없으면 체험 모드(미리 짜둔 대사)로 돌아가요.

Claude가 하는 일:
- 이웃 4명(포리, 벤, 루미, 토토)의 성격대로 대사, 선택지, 친밀도, 부탁(퀘스트), 선물
- "지붕에 풍차가 달린 빵집"처럼 말로 설명하면 3D 블록 설계도와 재료 비용을 만들어 줌

모델은 설정에서 Fable 5.2 / Opus 5.5(기본) / Sonnet 5.5 / Haiku 5.5 중에 고를 수 있어요.

## 파일
- `js/main.js` 게임 루프, 세계, 전투, 짓기, UI
- `js/models.js` 블록형 아바타·이웃·몬스터·나무 모델
- `js/buildings.js` 건물 목록과 설계도 → 3D 변환
- `js/ai.js` Claude API 호출(구조화된 JSON 출력)과 체험 모드
- `vendor/` three.js 0.187.0, Anthropic JS SDK 1.9.0 (브라우저용 번들)
