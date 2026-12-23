# 꾸미기 맞춤·염색 마스크 테스트 도구 (v5.26)

준비: 빈 폴더(예: work/serve)에 html들을 두고 `ln -s <저장소> game`, 그 폴더에서 `python3 -m http.server 8765`. (html 안의 `?v=` 기본값은 그때 버전으로 `&v=5.26`처럼 넘긴다)

- `wear.html`: 주인공 여러 명에게 꾸미기를 하나씩 입혀 늘어놓는다. `sets=[[모자,얼굴,목,등],...]`(base=세트 그대로, null/0=벗기), `az`(도는 각도), `pose=walk|run`, `drawn=1`(칼 들기), `shirt/pants/hair`(염색), `gap/rg/y0/w/h`(칸 크기·보이는 높이), `classic=1`(예전 몸).
- `fit.html`: 한 명을 머리(on=head)나 몸통(on=torso) 기준 좌표 눈금(0.1마다)과 함께 앞·옆·뒤에서 본다. `wear={"hat":{"kind":"cap"}}`. 새 꾸미기 치수를 잡을 때 쓴다.
- `measure.html` + `node ev.js <주소>`: 새 몸의 머리·몸통 단면 치수(높이별 앞·뒤·옆 폭)를 숫자로 뽑는다.
- `node snap.js out.png <주소> [w h]`: 위 페이지를 찍는다. `node compose.js out.png "라벨=파일" ...`: 세로로 붙이고 한글 라벨.
- `node shotgame.js out/g`: 실제 게임에서 차림 4가지를 앞·뒤로 찍는다. `node modes.js`: classic·nomotion·모델 못 받음·보통 네 가지에서 오류가 없는지와 꾸미기가 맞는 치수로 만들어졌는지 확인.
- `maskdbg.mjs <원본.glb> <마스크.png> <out.png>`: 염색 마스크를 텍스처 위에 겹쳐 본다(초록=바지, 빨강=셔츠, 파랑=머리). gltf-transform·sharp 필요.

새 몸 치수(머리 그룹 좌표, 머리 크기 배율 1.818이 곱해진 뒤): 머리카락 x ±0.335 · 위 0.28 · 앞 0.23 · 뒤 -0.31, 눈 y -0.12 · z 0.2, 입 y -0.225, 귀 x ±0.3 · y -0.17.
몸통 그룹 좌표: 목 y 0.56, 어깨 y 0.52 · x ±0.25, 가슴 앞 z 0.2~0.25, 등 z -0.17, 허리띠 y 0.
