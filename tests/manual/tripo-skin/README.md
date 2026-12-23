# Tripo 캐릭터 모델 테스트 (v5.24)

준비: 빈 폴더(예: /tmp/serve)에 이 파일들을 두고 `ln -s <저장소> game`, 그 폴더에서 `python3 -m http.server 8765`.

- test.html + shot.js: 주인공 자세 7가지(가만히·걷기·달리기·점프·낙하·휘두르기·구르기). `?outs=[[옷,꾸미기],...]`로 염색, `az=3.14`로 뒷모습. `node shot.js <주소> <out.png>`
- mon2.html: 몬스터 줄 세우기. `s=slime:fire,...` 변종, `mv=1&t=1.3` 움직이는 순간, `st=tele|dash` 상태, `clean=1` 체력바·판정 원 빼기, 주소에 `classic=1`이면 예전 모델
- folk.html: 주민 24명. `ids=pori,ben` `modes=idle,walk,wave,work,sweep,sit,exercise`
- game.js <쿼리> <steps.json>: 실제 게임을 띄워 주인공·주민을 찍음 (out/ 폴더에 jpg). steps.json·rsteps.json 참고
- dgame.js moss,ember,sky@3: 던전에 들어가 몬스터 종류마다 찍고, 맞음(흰 번쩍)·쓰러짐·오류를 확인. 몬스터 좌표는 던전 묶음 안이라 getWorldPosition을 써야 함
- bt.js: 대난투를 봇 방으로 시작해 몬스터가 새 모델인지·오류가 없는지 확인

맞았을 때 슬라임 위에 보이는 반투명 반구는 원래 있던 타격 효과(예전 모델이 비치는 게 아님).
