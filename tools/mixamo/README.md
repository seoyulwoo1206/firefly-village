# Mixamo 동작 굽기

게임의 사람 캐릭터(주인공·주민·대난투)는 Mixamo 동작을 쓴다. 게임이 읽는 것은 `assets/anims/motions.bin` 한 파일(약 116KB)이고, 이 폴더의 `bake.mjs`가 Mixamo에서 받은 FBX를 우리 캐릭터 뼈대(`assets/chars/hero.glb`)에 맞게 옮겨서 만든다.

## 동작 받기

1. [mixamo.com](https://www.mixamo.com)에 로그인하고 동작을 검색해 고른다.
2. Download → Format **FBX Binary(.fbx)**, Skin **Without Skin**, 30 fps, Keyframe Reduction none.
3. 기준 자세로 **T-Pose**도 같은 설정으로 받는다.

지금 쓰는 동작 (`bake.mjs`의 `CLIPS`와 같은 이름):

| 게임 이름 | Mixamo 이름 | 쓰는 곳 |
| --- | --- | --- |
| idle | Breathing Idle | 서 있기 |
| walk | Walking | 걷기 |
| run | Running | 달리기 |
| jump | Jumping Up | 뛰어오를 때 |
| fall | Falling Idle | 떨어질 때 |
| land | Falling To Landing | 착지 |
| roll | Sprinting Forward Roll | 구르기 |
| slash1 | Stable Sword Inward Slash | 1타 |
| slash2 | Stable Sword Outward Slash | 2타 |
| chop | Standing Melee Attack Downward | 3타·내려찍기 |
| stab | Standing Torch Melee Attack Stab | 찌르기 |
| sit | Sitting Idle | (구워 두기만 하고 아직 안 씀) |

`Fast Run`(sprint), `Waving`(wave)은 파일이 있으면 같이 굽는다.

## 굽기

```sh
mkdir bake && cd bake && npm i three@0.187
cp <저장소>/tools/mixamo/bake.mjs .
node bake.mjs <FBX 폴더> <저장소>/assets/chars/hero.glb <저장소>/assets/anims/motions.bin
```

동작 파일을 바꿔도 `?v=` 숫자를 손으로 올릴 필요는 없다. 배포할 때 `tools/build.mjs`가 파일 내용으로 지문을 붙여서 브라우저가 새 파일을 받는다.

## 게임에서

- `js/motion.js`: 파일을 읽고, 속도·점프·착지·구르기·휘두르기에 맞춰 동작을 섞어 뼈별 회전값을 낸다.
- `js/skin.js`: 그 값을 Tripo 모델 뼈에 입힌다. 모자·칼 같은 소품은 뼈를 따라간다. 빗자루질·손 흔들기·앉기·운전·모으기처럼 다른 코드가 팔다리를 직접 움직일 때는 그 부분만 예전 동작으로 자연스럽게 넘긴다.
- 주소 뒤에 `?nomotion=1`을 붙이면 예전(코드로 만든) 동작으로 볼 수 있다. `?classic=1`(예전 모습)에서는 원래 예전 동작이다.
