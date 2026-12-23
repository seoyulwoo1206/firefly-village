# Back4App 잠그기: 다른 사람이 계정 목록과 저장 기록을 못 읽게

게임의 `js/cloud-config.js`에 있는 App ID와 JavaScript 키는 누구나 볼 수 있는 값이에요. 그래서 "누가 무엇을 읽고 쓸 수 있는지"는 Back4App 쪽 설정이 정해요. 막는 곳은 두 겹이에요.

- **줄마다 권한(ACL)**: 계정 한 줄을 "나만 읽고 쓰기"로. 이건 게임이 가입할 때 스스로 해요. 실패하면 5초·20초·80초 뒤, 저장을 올릴 때, 다음에 들어올 때 다시 해요(`js/cloud.js`의 `lock`). 예전에 실패해서 "누구나 읽기"로 남은 계정도 그 사람이 다시 들어오면 고쳐져요.
- **표 전체 권한(CLP)**: `User` 표를 통째로 훑는 것(목록 읽기)을 막기. 이건 Back4App 대시보드에서 한 번 직접 해야 해요. 아래 순서예요.

## 설정 순서 (5분쯤)

1. [back4app.com](https://www.back4app.com)에 로그인하고 게임이 쓰는 앱을 열어요.
2. 왼쪽 **Database**(Browser)에서 **User** 표를 눌러요. 칸 가운데 `fvSave`가 보이는지 먼저 확인해요. 안 보이면 게임에 한 번 로그인해서 저장이 올라간 뒤에 이어서 해요(4번에서 "Add field"를 끄면 새 칸을 못 만들어요).
3. 표 위쪽의 **Security**(방패 모양, 또는 Edit → Class Level Permissions)를 누르고, 톱니바퀴에서 **Simple → Advanced**로 바꿔요.
4. 체크를 이렇게 맞춰요.

   | 줄 | Get | Find | Count | Create | Update | Delete | Add field |
   |---|---|---|---|---|---|---|---|
   | **Public** (아무나) | 끔 | 끔 | 끔 | **켬** | 끔 | 끔 | 끔 |
   | **Authenticated** (로그인한 사람) | **켬** | 끔 | 끔 | 끔 | **켬** | 끔 | 끔 |

   - Public의 Create는 가입이라서 켜 둬야 해요.
   - Authenticated의 Update는 **꼭 켜 두세요.** 게임이 저장 기록을 내 계정 줄에 직접 올리기 때문이에요. Back4App 안내서는 Update도 끄라고 하지만, 그대로 하면 이 게임은 저장이 안 올라가요(시험해 봤어요). 남의 줄은 줄마다 권한(ACL)이 막아요.
   - Authenticated 줄이 안 보이면: Public에서 Find·Count·Delete·Add field만 끄고 Get·Create·Update는 켜 둬요. 이것만으로도 목록 읽기는 막혀요.
5. **Save**를 눌러요.
6. 왼쪽 **App Settings → Server Settings → Core Settings**(Edit App Details)에서 **Allow Client Class Creation**을 끄고 저장해요. 키를 아는 사람이 새 표를 마음대로 만들지 못하게 해요.
7. 게임에서 로그인, 새 닉네임으로 가입, 저장(3분 기다리거나 탭을 다른 데로 바꾸기)이 되는지 한 번 해 봐요.

마스터 키(Master Key)는 어디에도 붙여 넣지 마세요. 이 설정에는 필요 없어요.

## 잘 됐는지 확인하기

내 컴퓨터의 터미널(PowerShell)에서, `js/cloud-config.js`의 두 값을 넣어 실행해요.

```
curl.exe -H "X-Parse-Application-Id: <appId>" -H "X-Parse-Javascript-Key: <jsKey>" "https://parseapi.back4app.com/users?limit=1"
```

- `Permission denied`가 나오면 성공이에요.
- `"results":[{...}]`에 닉네임이나 `fvSave`가 보이면 아직 열려 있는 거예요. 4번을 다시 봐요.

## 시험해 본 것

저장소의 `js/cloud.js`를 그대로 불러서, 내 컴퓨터에 띄운 Parse Server(9.12, 계정을 "누구나 읽기"로 만드는 옛 방식으로 켬)에 붙여 확인했어요.

| 설정 | 가입·로그인·저장·다시 들어오기 | 아무나 계정 목록 읽기 | 남의 기록 읽기 | 남의 기록 고치기 |
|---|---|---|---|---|
| 아무 설정 없음 | 됨 | ACL을 못 바꾼 계정은 `fvSave`까지 보임 | ACL을 못 바꾼 계정만 뚫림 | 막힘 |
| 위 표대로 | 됨 | 막힘 | 막힘(로그인 안 한 사람은 전부 막힘) | 막힘 |
| Find·Count·Delete·Add field만 끔 | 됨 | 막힘 | ACL을 못 바꾼 계정은 아이디를 알면 읽힘 | 막힘 |
| 안내서대로 Update까지 끔 | **저장이 안 올라감** | 막힘 | 막힘 | 막힘 |

Back4App의 실제 서버 버전에서는 아직 확인하지 못했어요. 그래서 7번과 "잘 됐는지 확인하기"를 꼭 해 보세요.
