# Mixamo 동작 테스트 도구 (v5.25)

- 준비: `mkdir -p work/serve && cd work/serve && ln -s <저장소> game && cp motion.html . && python3 -m http.server 8765`
- `motion.html`: 캐릭터를 시간순으로 늘어놓고 찍는 쪽. `?sc=idle|start|walk|jog|run|stop|jump|roll|swing|combo|busy`, `sc=clip&c=<동작 이름>&n=10`(동작 하나를 그대로), `view=front|side|back|q`, `k=1~4`(휘두르기 종류), `nomotion=1`(예전 동작과 비교).
- `sheet.js out.png "sc=jog&view=side" "sc=jog&view=side&nomotion=1"`: 여러 장을 세로로 붙임 (주소에서 ? 뒤만 적기).
- `mgame.js "" city,dungeon,folk`: 실제 게임에서 찍음 (out/game-*.jpg). 환경변수 COLS·TW로 칸 수·크기, AZ·D로 던전 카메라.
- `bt2.js`: 대난투(봇 방)에서 서기·뛰기·점프·공격·막기·구르기.
- `perf.js`: 동작을 켠 것과 끈 것(?nomotion=1)의 프레임당 계산 시간 비교.
- Playwright는 `--use-gl=angle --use-angle=swiftshader`. 게임은 실시간 루프가 끼어드니 "신호 → sim → render"를 한 evaluate 안에서.
