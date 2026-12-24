// 게임 데이터: 주민, 물건, 능력치, 가게, 던전, 퀘스트
import { inCity, inPark, inFarm, islandZone } from './world.js';

// ================= 주민 =================
// 겉모습은 사람이다(js/folk.js). kind는 예전 동물 모습(?classic=1)과 머리색·키를 정하는 데만 쓰고, 설명(persona)과 이모지는 지금의 사람 모습에 맞춘다.
// sched: [시각, 종류, 대상, 동작]  종류: home | work | spot | loop
export const RESIDENTS = [
  { id: 'pori', kind: 'hedgehog', emoji: '👵', name: '포리 할머니', job: '빵집 주인', cloth: '#e88fa5', acc: ['glasses'], home: 'bakery', work: 'bakery', workAnim: 'sweep',
    persona: '빵 굽는 걸 좋아하는 다정한 할머니. 흰머리에 동그란 안경을 쓰고 털실 모자를 썼다. "~구나", "~란다" 말투. 손주처럼 플레이어를 챙긴다. 포리 빵집 주인.',
    lines: ['어머, 왔구나! 갓 구운 도토리빵 냄새 나지?', '밥은 먹고 다니니? 식당 정식이 든든하단다.', '젊은이 덕분에 마을이 환해지는구나.'],
    sched: [[6.5, 'work'], [12.5, 'spot', 'plaza_bench3'], [13.5, 'work'], [18.2, 'spot', 'terrace1'], [20, 'home']] },
  { id: 'ben', kind: 'otter', emoji: '👷', name: '목수 벤', job: '목수', cloth: '#5c88b8', acc: ['hammer'], home: 'h2', work: null,
    persona: '말수 적고 무뚝뚝하지만 속은 따뜻한 목수. 갈색 머리에 작업 모자, 파란 작업복 차림. 아주 짧게 말한다. 건물과 나무 이야기를 좋아한다. 플레이어의 "내 집터" 옆 작업대에서 일한다.',
    lines: ['...왔어? 톱질 중이었어.', '집터는 비워 뒀어. 네가 짓고 싶은 걸 지어.', '나무는 서쪽 숲이 좋아. 결이 곧거든.'],
    sched: [[6, 'spot', 'forest_edge', 'work'], [10, 'spot', 'workbench', 'work'], [13, 'spot', 'terrace2'], [14, 'spot', 'workbench', 'work'], [18.5, 'spot', 'plaza_e'], [20.5, 'home']] },
  { id: 'lumi', kind: 'fairy', emoji: '🧚', name: '요정 루미', job: '반딧불 요정', cloth: '#c59bff', acc: [], home: null, work: null, speed: 3.2,
    persona: '반딧불을 몰고 다니는 장난꾸러기 요정. 민트색 머리에 보랏빛 날개로 둥둥 떠다닌다. 신난 반말, "히히" 웃음. 던전의 비밀을 조금 안다. 밤에 더 신난다.',
    lines: ['히히, 날 찾았네? 반딧불이 너 좋아한대!', '동굴 깊이 내려갈수록 반짝이는 게 많아. 무섭지만!', '등대엔 밤마다 그림자가 춤춘대. 진짜야!'],
    sched: [[5, 'spot', 'gazebo1'], [10, 'spot', 'cave_front'], [15, 'spot', 'park_play'], [19, 'spot', 'plaza_n'], [23, 'loop', 'wander']] },
  { id: 'toto', kind: 'raccoon', emoji: '🧑‍💼', name: '상인 토토', job: '토토 상회 주인', cloth: '#d9a74a', acc: [], home: 'apt', work: 'general', workAnim: 'wave',
    persona: '수다스럽고 셈이 빠른 상인. 회색 머리에 금빛 나비넥타이를 맸다. 존댓말에 "헤헤". 토토 상회에서 물약과 도구를 팔고, 물고기와 수정을 사고 싶어 한다.',
    lines: ['어서 와요, 손님! 오늘은 뭘 팔러 왔어요?', '던전 재료는 언제나 환영이에요, 헤헤.', '은행에 넣어 두면 이자가 붙는대요. 저도 넣었어요!'],
    sched: [[8.5, 'work'], [13, 'spot', 'plaza_e'], [13.8, 'work'], [20, 'spot', 'terrace3'], [21.5, 'home']] },
  { id: 'momo', kind: 'bear', emoji: '🤵', name: '모모 촌장', job: '촌장', cloth: '#2fa39a', acc: ['sash:#ffd23f'], home: 'h3', work: 'cityhall', workAnim: 'wave',
    persona: '느긋하고 호탕한 촌장. 덩치가 크고 노란 어깨띠를 둘렀다. "허허" 웃고 마을 자랑을 좋아한다. 새 주민인 플레이어가 성장하는 걸 응원한다.',
    lines: ['허허, 우리 반딧불 마을에 온 걸 환영하네!', '체육관이랑 도서관은 가 봤나? 꾸준함이 제일일세.', '칭호가 오르면 마을 회관에 들르게. 선물이 있네!'],
    sched: [[8.5, 'work'], [12, 'loop', 'stroll'], [13.5, 'work'], [18, 'spot', 'park_bench1'], [20, 'home']] },
  { id: 'daram', kind: 'squirrel', emoji: '🤓', name: '은행원 다람', job: '은행원', cloth: '#3d5a80', acc: ['glasses'], home: 'apt', work: 'bank', workAnim: 'idle',
    persona: '꼼꼼하고 숫자를 좋아하는 은행원. 키가 작고 동그란 안경을 썼다. 또박또박 존댓말. 저축과 도토리 이야기를 좋아한다.',
    lines: ['어서 오세요. 저금은 매일 조금씩이 좋습니다.', '주머니 돈은 쓰러지면 잃지만, 은행 돈은 안전합니다.', '도토리도 별조각도 모으면 든든하지요.'],
    sched: [[8.7, 'work'], [12.5, 'spot', 'terrace4'], [13.3, 'work'], [17.2, 'spot', 'pond_fish2', 'work'], [19.5, 'home']] },
  { id: 'bogeul', kind: 'frog', emoji: '🧑‍🍳', name: '요리사 보글', job: '달그락 식당 요리사', cloth: '#ffffff', acc: ['chef'], home: 'restaurant', work: 'restaurant', workAnim: 'wave',
    persona: '흥이 많은 요리사. 초록 머리에 하얀 요리사 모자를 썼다. "보글보글!" 하고 추임새를 넣는다. 음식 이야기를 하면 신난다. 일손이 모자라 알바를 반긴다.',
    lines: ['보글보글! 배고프지? 오늘은 버섯탕이 끝내줘!', '주방 일손이 모자라. 알바 한번 해 볼래?', '잘 먹어야 힘이 나는 법이야, 보글보글!'],
    sched: [[7, 'spot', 'farm_field'], [9.5, 'work'], [22, 'home']] },
  { id: 'kung', kind: 'badger', emoji: '🧑‍🏭', name: '대장장이 쿵', job: '대장장이', cloth: '#4a4a55', acc: ['goggles', 'hammer'], home: 'h4', work: 'smith', workAnim: 'work',
    persona: '목소리 크고 화끈한 대장장이. 고글을 쓰고 불꽃색 망토를 둘렀다. "쿵!" 하고 말을 끊는다. 좋은 광석을 보면 눈이 반짝인다.',
    lines: ['쿵! 검이 무디면 던전에서 고생한다!', '불씨 광석 가져오면 불꽃 검을 만들어 주지.', '갑옷도 챙겨. 아프면 손해야, 쿵!'],
    sched: [[7, 'spot', 'quarry', 'work'], [9, 'work'], [13, 'spot', 'terrace1'], [14, 'work'], [19, 'spot', 'plaza_bench1'], [21, 'home']] },
  { id: 'silbi', kind: 'sheep', emoji: '🧑‍🎨', name: '재단사 실비', job: '옷가게 주인', cloth: '#ff8fc0', acc: ['bow:#7a52cc'], home: 'h1', work: 'tailor', workAnim: 'wave',
    persona: '우아하고 상냥한 재단사. 은빛 머리에 보라 리본을 달았다. "~랍니다" 말투. 옷과 색깔 이야기를 좋아하고 플레이어 옷차림을 칭찬하거나 조언한다.',
    lines: ['어머, 그 옷도 잘 어울리지만 새 옷은 어떠세요?', '옷이 날개랍니다. 기분도 달라져요.', '오늘 하늘 색이 참 곱지요?'],
    sched: [[9.5, 'work'], [13, 'spot', 'plaza_s'], [14, 'work'], [19, 'spot', 'park_bench2'], [21, 'home']] },
  { id: 'teun', kind: 'tiger', emoji: '🏋️', name: '튼튼 관장', job: '체육관 관장', cloth: '#ff7a2f', acc: ['headband:#ffffff', 'whistle'], home: 'apt', work: 'gym', workAnim: 'exercise', speed: 5,
    persona: '에너지가 넘치는 체육관 관장. 주황 머리에 흰 머리띠를 맸다. 큰 소리로 짧게, "좋아!" "하나 더!"를 외친다. 운동과 꾸준함을 응원한다.',
    lines: ['좋아! 오늘도 운동하러 왔나!', '힘은 하루아침에 안 생겨. 하나 더!', '아침엔 연못 한 바퀴! 같이 뛸래?'],
    sched: [[5.5, 'loop', 'jog'], [8, 'work'], [12.5, 'spot', 'plaza_e'], [13.2, 'work'], [20, 'loop', 'jog'], [21.5, 'home']] },
  { id: 'bueong', kind: 'owl', emoji: '🧑‍🏫', name: '사서 부엉', job: '도서관 사서', cloth: '#6b3aa0', acc: ['glasses'], home: 'library', work: 'library', workAnim: 'idle',
    persona: '조용하고 박식한 사서. 동그란 안경에 별밤 망토를 걸쳤고, 밤을 좋아해서 별명이 "부엉"이다. 느릿한 말투, "흠..." 하고 생각한다. 책과 별 이야기를 좋아한다.',
    lines: ['흠... 책 속에 길이 있지요.', '지혜가 쌓이면 반딧불 탄도 배울 수 있답니다.', '밤 바닷가에서 보는 별이 제일 곱지요.'],
    sched: [[9, 'work'], [21, 'spot', 'beach1'], [1, 'home']] },
  { id: 'baram', kind: 'fox', emoji: '🤺', name: '바람 사범', job: '검바람 도장 사범', cloth: '#27485c', acc: ['headband:#e2533f'], home: 'dojo', work: 'dojo', workAnim: 'exercise',
    persona: '차분하고 절도 있는 검술 사범. 붉은 머리에 붉은 머리띠를 맸다. 짧고 단정한 말투. 검술과 마음가짐을 가르친다.',
    lines: ['검은 팔이 아니라 발로 쓰는 것이다.', '구르기를 익혀라. 피하는 것도 실력이다.', '수련장은 언제든 열려 있다.'],
    sched: [[6, 'spot', 'gazebo2', 'exercise'], [8, 'work'], [12, 'spot', 'plaza_bench2'], [13, 'work'], [20, 'home']] },
  { id: 'kkang', kind: 'rabbit', emoji: '🙋', name: '집배원 깡총', job: '집배원', cloth: '#d6423a', acc: ['cap:#d6423a', 'bag'], home: 'apt', work: 'post', workAnim: 'idle', speed: 3.8,
    persona: '바쁘고 명랑한 집배원. 빨간 모자에 우편 가방을 멨고, 늘 뛰어다녀서 별명이 "깡총"이다. 말이 빠르고 "깡총!" 하고 뛴다. 마을 소식을 제일 먼저 안다. 배달 알바를 소개해 준다.',
    lines: ['깡총! 편지 왔어요... 는 아니고, 안녕!', '배달 알바 할래요? 우체국으로 와요!', '오늘도 마을 한 바퀴 돌았어요. 숨차!'],
    sched: [[7.5, 'work'], [8.5, 'loop', 'mail'], [12.5, 'spot', 'terrace3'], [13.2, 'loop', 'mail'], [17.5, 'work'], [18.5, 'home']] },
  { id: 'byeol', kind: 'cat', emoji: '💁', name: '접수원 별이', job: '모험가 길드 접수원', cloth: '#e2533f', acc: ['scarf:#ffd23f'], home: 'apt', work: 'guild', workAnim: 'wave',
    persona: '새침하지만 모험가를 아끼는 길드 접수원. 고양이 귀 머리띠에 노란 목도리를 둘렀다. "~라구" 말투. 던전 정보와 의뢰를 알려 준다.',
    lines: ['의뢰 보러 왔어? 오늘 것도 쏠쏠하다구.', '던전은 3층에 보스가 있어. 무리하지 말라구.', '귀환 깃털은 꼭 챙겨. 토토네서 판다구.'],
    sched: [[8, 'work'], [14, 'spot', 'plaza_bench1'], [15, 'work'], [22, 'home']] },
  { id: 'nari', kind: 'deer', emoji: '👧', name: '꽃집 나리', job: '꽃수레 주인', cloth: '#5fbf4a', acc: ['flower'], home: 'h1', work: 'flower', workAnim: 'idle',
    persona: '수줍음 많고 다정한 꽃수레 주인. 꽃 화관을 썼다. 조용조용 말한다. 꽃말을 잘 알고, 꽃다발을 선물하면 누구나 좋아한다고 알려 준다.',
    lines: ['저... 꽃 보러 오셨어요?', '꽃다발을 선물하면 마음이 빨리 가까워져요.', '오늘은 노란 꽃이 예쁘게 폈어요.'],
    sched: [[7.5, 'work'], [19, 'spot', 'gazebo1'], [20.5, 'home']] },
  { id: 'kkwaek', kind: 'duck', emoji: '👨', name: '꽥꽥 아저씨', job: '꼬치 노점 주인', cloth: '#f0a02f', acc: ['cap:#f0a02f'], home: 'h4', work: 'skewer', workAnim: 'work',
    persona: '넉살 좋은 꼬치 노점 아저씨. 금발에 주황 모자를 썼고, 목청이 커서 별명이 "꽥꽥"이다. "껄껄!" 하고 웃는다. 꼬치 자랑과 농담을 좋아한다. 밤늦게까지 장사한다.',
    lines: ['껄껄! 갓 구운 꼬치 있어, 하나 먹고 가!', '던전 가기 전엔 든든히 먹어야지, 껄껄!', '밤 장사가 진짜 장사라니까.'],
    sched: [[7, 'spot', 'pond_fish1'], [10, 'work'], [23, 'home']] },
  { id: 'cheol', kind: 'penguin', emoji: '🚣', name: '낚시꾼 철썩', job: '낚시점 주인', cloth: '#2f9fd6', acc: ['scarf:#2f9fd6'], home: 'fishshop', work: 'fishshop', workAnim: 'idle',
    persona: '느긋한 낚시꾼. 물빛 목도리를 둘렀다. "~라네" 말투. 물고기와 날씨 이야기를 좋아한다. 연못과 부두 낚시 요령을 알려 준다.',
    lines: ['오늘은 물때가 좋다네.', '부두에선 바다 물고기가 잡힌다네. 값도 좋지.', '찌가 초록 칸에 올 때 채는 걸세.'],
    sched: [[5.5, 'spot', 'pier_end', 'work'], [9, 'work'], [21, 'home']] },
  { id: 'bori', kind: 'cow', emoji: '🧑‍🌾', name: '농부 보리', job: '농부', cloth: '#3f9a5a', acc: ['straw'], home: 'barn', work: null,
    persona: '순박하고 느긋한 농부. 밀짚모자를 썼다. "~구먼" 말투. 날씨와 농사 이야기를 좋아하고 인심이 좋다.',
    lines: ['오늘 당근이 실하게 컸구먼.', '마을 사람들은 바쁘게도 사는구먼, 허허.', '비가 좀 와야 할 텐데 말이여.'],
    sched: [[5.5, 'spot', 'farm_field', 'work'], [11, 'spot', 'street_w', 'wave'], [14, 'spot', 'farm_field', 'work'], [18.5, 'spot', 'terrace2'], [20, 'home']] },
  { id: 'kong', kind: 'chick', emoji: '🧒', name: '꼬마 콩이', job: '동네 꼬마', cloth: '#e2533f', acc: [], home: 'h2', work: null, speed: 4.6,
    persona: '호기심 많은 동네 꼬마. 노란 방울 모자를 썼고 동네에서 키가 제일 작다. 짧은 반말, "우와!"를 자주 한다. 플레이어를 "언니/형"이 아니라 "모험가님"이라 부르며 던전 이야기를 듣고 싶어 한다.',
    lines: ['우와! 모험가님이다!', '슬라임 진짜 말랑말랑해? 만져 봤어?', '나도 크면 던전 갈 거야!'],
    sched: [[8, 'loop', 'play'], [12, 'home'], [13, 'loop', 'play'], [19, 'home']] },
  { id: 'deung', kind: 'turtle', emoji: '👴', name: '등대지기 등불', job: '등대지기', cloth: '#8a5a3a', acc: ['cap:#33415a'], home: 'lighthouse', work: null, speed: 1.6,
    persona: '아주 느리고 차분한 등대지기 할아버지. 흰머리에 남색 모자를 쓰고 등딱지 모양 가방을 멨다. 말끝을 길게 늘인다. 등대 지하에 그림자 유령이 산다고 걱정한다.',
    lines: ['천천히... 가도... 다 도착한다네...', '등대 아래엔... 그림자들이 산다네... 조심하게...', '바다는... 오늘도 잔잔하구먼...'],
    sched: [[6, 'spot', 'light_front', 'sweep'], [10, 'spot', 'beach1'], [14, 'spot', 'light_front'], [18.5, 'spot', 'light_front'], [21, 'home']] },
  // 거리를 돌아다니는 이웃들
  { id: 'miru', kind: 'cat', emoji: '🏃', name: '달리는 미루', job: '달리기 선수 지망생', cloth: '#ff7a59', acc: ['cap:#ff7a59'], home: 'apt', work: null,
    persona: '달리기를 사랑하는 씩씩한 달리기 선수 지망생. 검은 머리에 주황 모자를 썼다. 짧고 힘찬 말투, "가자!"를 자주 한다. 민첩을 올리는 법과 체육관 이야기를 좋아한다.',
    lines: ['헉헉, 오늘도 열 바퀴! 같이 뛸래?', '러닝머신 꾸준히 타면 체력이 쑥쑥 늘어!', '빨리 달리려면 민첩이 최고야. 가자!'],
    sched: [[6, 'loop', 'jog'], [9.5, 'spot', 'terrace4'], [10.5, 'loop', 'shop'], [12.5, 'spot', 'terrace1'], [13.5, 'loop', 'jog'], [16, 'spot', 'park_bench2'], [17, 'loop', 'jog'], [19.5, 'home']] },
  { id: 'sol', kind: 'rabbit', emoji: '🚶', name: '여행자 솔', job: '섬 여행자', cloth: '#4fb3a5', acc: ['scarf:#ffd23f'], home: 'apt', work: null, speed: 3,
    persona: '섬 구석구석을 걸어 다니는 호기심 많은 여행자. 노란 목도리를 두르고 여행 가방을 멨다. 상냥한 존댓말. 등대, 해변, 동굴 앞 같은 명소 이야기를 들려준다.',
    lines: ['이 섬은 걸을수록 새로운 게 보여요!', '해변 부두에서 보는 노을이 정말 예뻐요.', '동굴 앞까지 가 봤는데, 안은 무서워서 못 들어갔어요.'],
    sched: [[7.5, 'loop', 'tour'], [12, 'spot', 'terrace2'], [13, 'loop', 'tour'], [19, 'spot', 'plaza_bench2'], [21, 'home']] },
  { id: 'duri', kind: 'sheep', emoji: '🧑‍🦳', name: '장바구니 두리', job: '동네 이웃', cloth: '#b98ad6', acc: ['bow:#ffd23f'], home: 'h4', work: null, speed: 2.3,
    persona: '장 보러 다니는 걸 좋아하는 수다쟁이 이웃. 은빛 머리에 노란 리본을 달았다. "~라니까요" 말투. 어느 가게가 뭘 싸게 파는지 훤하다.',
    lines: ['오늘은 빵집 다음에 꽃수레에 갈 거라니까요.', '토토 상회는 물고기를 비싸게 사 준다니까요.', '식당 버섯탕 먹으면 힘이 불끈 난다니까요.'],
    sched: [[9, 'loop', 'shop'], [12.2, 'spot', 'terrace3'], [13.2, 'loop', 'shop'], [17.5, 'loop', 'stroll'], [19.5, 'home']] },
  { id: 'haru', kind: 'bear', emoji: '🧑‍✈️', name: '산책하는 하루', job: '은퇴한 선장', cloth: '#33415a', acc: ['cap:#33415a'], home: 'h1', work: null, speed: 2,
    persona: '바다에서 은퇴한 느긋한 선장 할아버지. 덩치가 크고 남색 선장 모자를 썼다. "~하구먼" 말투로 옛 항해 이야기를 한다. 공원 산책과 연못 구경이 낙이다.',
    lines: ['허허, 바람이 좋구먼. 걷기 딱 좋은 날이야.', '젊을 땐 이 바다를 다 누볐지.', '연못 메기는 밤에 잘 문다고 하더구먼.'],
    sched: [[7, 'loop', 'wander'], [11.5, 'spot', 'park_bench2'], [12.5, 'loop', 'stroll'], [15, 'loop', 'wander'], [18.5, 'spot', 'gazebo2'], [20.5, 'home']] },
];
export const LOOPS = {
  jog: { ring: true, speed: 5.2 },
  wander: { spots: ['plaza_n', 'pond_fish1', 'gazebo1', 'park_play', 'plaza_s'], wait: 6, bubble: '✨' },
  stroll: { spots: ['plaza_s', 'plaza_e', 'plaza_n'], wait: 5, bubble: '👋' },
  play: { spots: ['plaza_s', 'park_play', 'lot_view', 'street_w', 'plaza_e', 'street_e'], wait: 4, bubble: '🎈', random: true },
  shop: { doors: ['bakery', 'general', 'flower', 'tailor', 'restaurant', 'skewer', 'bank', 'library', 'smith'], wait: 5, bubble: '🛍️', random: true },
  tour: { spots: ['plaza_n', 'park_play', 'pond_fish2', 'beach1', 'light_front', 'farm_field', 'forest_edge', 'cave_front', 'street_e', 'mine_front'], wait: 7, bubble: '📷' },
  mail: { doors: ['bank', 'gym', 'h1', 'h3', 'bakery', 'restaurant', 'general', 'home', 'smith', 'tailor', 'apt', 'guild', 'library'], wait: 2.5, bubble: '📮' },
};

// ================= 물건 =================
export const ICON = {
  나무: '🪵', 돌: '🪨', '빛나는 수정': '💎', '고대 목재': '🌳', 이끼: '🌿',
  '끈적 젤리': '🫧', '낡은 톱니': '⚙️', '불씨 광석': '🔥', '서리 결정': '❄️', '그림자 천': '🌑', '달빛 조각': '🌙',
  '은빛 송어': '🐟', '무지개 붕어': '🐠', '달빛 메기': '🐡', '낡은 장화': '👢', '통통 새우': '🦐', '꼬마 문어': '🐙', '모래 게': '🦀',
  '회복 물약': '🧪', 도토리빵: '🥐', '꿀 도넛': '🍩', 꼬치: '🍢', 꽃다발: '💐', '귀환 깃털': '🪶', 당근: '🥕',
  방울버섯: '🍄', '모래 장미': '🏵️', 바람꽃: '🌸', '소라 껍데기': '🐚', 진주: '🦪', '해적 금화': '🪙', 얼음꽃: '💠', '용암 구슬': '🔴', 별사탕: '🍬', 달떡: '🍡', '호박 화석': '🟠',
};
export const EDIBLE = {
  '은빛 송어': { en: 25, hp: 10 }, '무지개 붕어': { en: 35, hp: 15 }, '달빛 메기': { en: 50, hp: 25 },
  '통통 새우': { en: 30, hp: 15 }, '꼬마 문어': { en: 45, hp: 25 },
  방울버섯: { en: 20, hp: 12 }, '회복 물약': { en: 10, hp: 70 }, 별사탕: { en: 15, hp: 5 }, 달떡: { en: 30, hp: 18 }, 도토리빵: { en: 35, hp: 10 }, '꿀 도넛': { en: 25, hp: 25 }, 꼬치: { en: 30, hp: 20 }, 당근: { en: 15, hp: 8 },
};
export const SELL = {
  '은빛 송어': 6, '무지개 붕어': 9, '달빛 메기': 14, '낡은 장화': 1, '통통 새우': 10, '꼬마 문어': 18, '모래 게': 12,
  '빛나는 수정': 10, '고대 목재': 6, 이끼: 2, '끈적 젤리': 5, '낡은 톱니': 12, '불씨 광석': 16, '서리 결정': 22, '그림자 천': 26, '달빛 조각': 34, 진주: 45, 당근: 3, 방울버섯: 7, '모래 장미': 15, 바람꽃: 6, '소라 껍데기': 5, '해적 금화': 20, 얼음꽃: 30, '용암 구슬': 40, 별사탕: 8, 달떡: 24, '호박 화석': 36,
};
export const FISH = ['은빛 송어', '무지개 붕어', '달빛 메기', '통통 새우', '꼬마 문어', '모래 게'];
export const GIFTABLE = ['별사탕', '달떡', '바람꽃', '모래 장미', '꽃다발', '달빛 메기', '꼬마 문어', '무지개 붕어', '빛나는 수정', '꿀 도넛', '도토리빵', '은빛 송어', '통통 새우', '고대 목재', '이끼', '돌', '나무'];
export const GIFT_POWER = { 별사탕: 2, 달떡: 3, 바람꽃: 2, '모래 장미': 3, 꽃다발: 3, '달빛 메기': 2, '꼬마 문어': 2, '무지개 붕어': 2, '빛나는 수정': 2, '꿀 도넛': 2, 도토리빵: 2, '은빛 송어': 2, '통통 새우': 2 };
export const NPC_QUEST_ITEMS = ['나무', '돌', '빛나는 수정', '고대 목재', '이끼', '은빛 송어', '무지개 붕어', '달빛 메기', '끈적 젤리', '도토리빵', '꼬치', '꿀 도넛', '꽃다발', '통통 새우'];
// 물건을 어디서 구하는지 (주민의 안내, 할 일 목록의 힌트). go: 지도에서 안내할 곳 이름
export const ITEM_SOURCE = {
  나무: { how: '마을 밖 나무를 베면 나와요', go: '속삭임 숲' },
  돌: { how: '마을 밖 바위를 캐면 나와요', go: '돌무지 언덕' },
  '고대 목재': { how: '나무를 베다 보면 가끔 나와요', go: '속삭임 숲' },
  이끼: { how: '이끼 동굴 몬스터가 떨어뜨려요', go: '이끼 동굴' },
  '빛나는 수정': { how: '이끼 동굴에서 빛나는 수정을 캐요', go: '이끼 동굴' },
  '끈적 젤리': { how: '옛 수로(Lv 3) 몬스터가 떨어뜨려요', go: '옛 수로' },
  '낡은 톱니': { how: '옛 수로에서 캐요', go: '옛 수로' },
  '불씨 광석': { how: '불씨 광산(Lv 6)에서 캐요', go: '불씨 광산' },
  '서리 결정': { how: '서리 굴(Lv 9)에서 캐요', go: '서리 굴' },
  '그림자 천': { how: '그림자 등대(Lv 12) 몬스터가 떨어뜨려요', go: '그림자 등대' },
  '달빛 조각': { how: '그림자 등대(Lv 12)에서 캐요', go: '그림자 등대' },
  '은빛 송어': { how: '공원 연못에서 낚시해요', go: '연못 낚시터' },
  '무지개 붕어': { how: '공원 연못에서 낚시해요', go: '연못 낚시터' },
  '달빛 메기': { how: '공원 연못에서 낚시해요 (잘 안 잡혀요)', go: '연못 낚시터' },
  '통통 새우': { how: '남쪽 바다 부두에서 낚시해요', go: '바다 부두' },
  '꼬마 문어': { how: '남쪽 바다 부두에서 낚시해요', go: '바다 부두' },
  '모래 게': { how: '남쪽 바다 부두에서 낚시해요', go: '바다 부두' },
  도토리빵: { how: '포리 빵집에서 ✨5에 사요', go: '포리 빵집' },
  '꿀 도넛': { how: '포리 빵집에서 ✨8에 사요', go: '포리 빵집' },
  꼬치: { how: '광장 꽥꽥 꼬치에서 ✨6에 사요', go: '꽥꽥 꼬치' },
  꽃다발: { how: '광장 나리 꽃수레에서 ✨10에 사요', go: '나리 꽃수레' },
  '회복 물약': { how: '토토 상회에서 ✨12에 사요', go: '토토 상회' },
  '귀환 깃털': { how: '토토 상회에서 ✨15에 사요', go: '토토 상회' },
  방울버섯: { how: '배 타고 방울버섯 섬에서 따요', go: '방울버섯 섬' },
  '모래 장미': { how: '배 타고 노을 모래섬에서 캐요', go: '노을 모래섬' },
  진주: { how: '배를 직접 몰아 산호 바다에서 잠수해 조개를 열어요', go: '반딧불 항구' },
  바람꽃: { how: '배 타고 바람꽃 언덕섬에서 따요', go: '바람꽃 언덕섬' },
  '소라 껍데기': { how: '배 타고 파도소리 무인도 바닷가에서 주워요', go: '조개 해변' },
  '해적 금화': { how: '배 타고 해골 해적섬에서 주워요', go: '해골 해적섬' },
  얼음꽃: { how: '배 타고 얼음꽃 빙하섬에서 따요', go: '얼음꽃 빙하섬' },
  '용암 구슬': { how: '배 타고 불꽃 화산섬에서 주워요', go: '불꽃 화산섬' },
  별사탕: { how: '배 타고 달콤 과자섬에서 주워요', go: '달콤 과자섬' },
  달떡: { how: '배 타고 달토끼 초승달섬에서 주워요 (떡방아 마당에서 하루 한 번 찧을 수도 있어요)', go: '달토끼 초승달섬' },
  '호박 화석': { how: '배 타고 공룡 화석섬에서 주워요', go: '공룡 화석섬' },
};

// ================= 자기계발 =================
export const STATS = {
  str: { name: '힘', icon: '💪', desc: '공격력이 오르고 나무·돌을 빨리 캐요' },
  vit: { name: '체력', icon: '❤️', desc: '최대 체력과 기운이 늘어요' },
  int: { name: '지혜', icon: '🧠', desc: '경험치를 더 받고 마법이 세져요' },
  cha: { name: '매력', icon: '💬', desc: '빨리 친해지고 알바비·파는 값이 올라요' },
  agi: { name: '민첩', icon: '🏃', desc: '빨리 달리고 치명타가 잘 나와요' },
};
export const statNeed = (lv) => 24 + (lv - 1) * 16;
export const RANKS = [
  { name: '새내기 주민', need: 0 }, { name: '성실한 주민', need: 12 }, { name: '동네 유명인', need: 22 },
  { name: '마을의 별', need: 36 }, { name: '반딧불 영웅', need: 52 },
];
export const SWORDS = [
  { name: '나무 검', dmg: 10 },
  { name: '강철 검', dmg: 16, price: 40 },
  { name: '반딧불 검', dmg: 24, price: 110, mats: { '빛나는 수정': 3 } },
  { name: '불꽃 검', dmg: 34, price: 220, mats: { '불씨 광석': 5 } },
  { name: '달그림자 검', dmg: 46, price: 400, mats: { '서리 결정': 5, '그림자 천': 3 } },
];
export const AXES = [
  { name: '낡은 도끼', power: 1 },
  { name: '철 도끼', power: 2, price: 30 },
  { name: '황금 도끼', power: 3, price: 90, mats: { '낡은 톱니': 3 } },
];
export const ARMORS = [
  { name: '평상복', def: 0 },
  { name: '가죽 조끼', def: 0.12, price: 45 },
  { name: '강철 갑옷', def: 0.24, price: 130, mats: { '끈적 젤리': 5 } },
  { name: '서리 갑옷', def: 0.36, price: 300, mats: { '서리 결정': 4 } },
];
export const RODS = [
  { name: '낡은 낚싯대' }, { name: '대나무 낚싯대', price: 35 }, { name: '별빛 낚싯대', price: 120, mats: { '빛나는 수정': 2 } },
];
export const OUTFITS = [
  { id: 'default', name: '모험가 옷', shirt: '#4f8fd6', pants: '#3b3f58', hat: '#d9a74a', scarf: '#e0574f', band: '#8a4b2e', price: 0, bonus: {} },
  { id: 'sunset', name: '노을 후드', shirt: '#ff7a3a', pants: '#4a2f3a', hat: null, scarf: '#ffd23f', price: 40, bonus: { cha: 1 } },
  { id: 'forest', name: '숲지기 옷', shirt: '#3f8a4a', pants: '#5a4a2a', hat: '#2f5a3a', scarf: '#c9e05a', band: '#c9e05a', price: 60, bonus: { agi: 1 } },
  { id: 'gym', name: '불꽃 운동복', shirt: '#e63946', pants: '#2a2a33', hat: null, scarf: '#ffffff', price: 70, bonus: { str: 1 } },
  { id: 'chef', name: '꼬마 요리사', shirt: '#ffffff', pants: '#3a3a44', hat: '#ffffff', scarf: '#e2533f', band: '#e2533f', price: 70, bonus: { vit: 1 } },
  { id: 'night', name: '밤하늘 망토', shirt: '#2a2f5a', pants: '#1a1a2a', hat: '#3a2f6a', scarf: '#9fd8ff', band: '#ffd23f', price: 90, bonus: { int: 1 } },
  { id: 'hero', name: '반딧불 영웅복', shirt: '#ffd23f', pants: '#2f3a5a', hat: '#e2533f', scarf: '#7fe0ff', band: '#ffffff', price: 250, bonus: { str: 1, agi: 1, cha: 1 } },
];
// 꾸미기: 옷 세트와 따로, 부위별로 사서 갈아 끼우는 모자·장신구 (겉모습만 바뀐다)
export const WEAR_SLOTS = [
  { id: 'hat', name: '모자', icon: '🎩', base: '세트 모자', none: '모자 벗기' },
  { id: 'face', name: '얼굴', icon: '🕶️', base: '맨얼굴' },
  { id: 'neck', name: '목', icon: '🧣', base: '세트 목수건', none: '목수건 풀기' },
  { id: 'back', name: '등', icon: '🎒', base: '모험 배낭', none: '배낭 벗기' },
];
export const WEARS = [
  { id: 'cap_red', slot: 'hat', kind: 'cap', color: '#e63946', name: '빨간 야구 모자', icon: '🧢', price: 25 },
  { id: 'cap_blue', slot: 'hat', kind: 'cap', color: '#2f6fd6', name: '파란 야구 모자', icon: '🧢', price: 25 },
  { id: 'beanie_sky', slot: 'hat', kind: 'beanie', color: '#4ab8ff', name: '하늘 방울 모자', icon: '🧶', price: 30 },
  { id: 'beanie_pink', slot: 'hat', kind: 'beanie', color: '#ff7aa8', name: '분홍 방울 모자', icon: '🧶', price: 30 },
  { id: 'straw', slot: 'hat', kind: 'straw', name: '밀짚모자', icon: '👒', price: 35 },
  { id: 'flower', slot: 'hat', kind: 'flower', name: '꽃 화관', icon: '🌸', price: 40 },
  { id: 'ears', slot: 'hat', kind: 'ears', name: '고양이 귀 머리띠', icon: '🐱', price: 45 },
  { id: 'phones', slot: 'hat', kind: 'phones', name: '분홍 헤드폰', icon: '🎧', price: 55 },
  { id: 'crown', slot: 'hat', kind: 'crown', name: '반짝 왕관', icon: '👑', price: 180 },
  { id: 'bolt', slot: 'hat', kind: 'bolt', name: '번개 머리띠', icon: '⚡', earn: '파쿠르 놀이터를 완주하면 받아요' },
  { id: 'glasses', slot: 'face', kind: 'glasses', name: '동글 안경', icon: '👓', price: 30 },
  { id: 'shades', slot: 'face', kind: 'shades', name: '선글라스', icon: '🕶️', price: 45 },
  { id: 'stache', slot: 'face', kind: 'stache', name: '멋쟁이 콧수염', icon: '🥸', price: 20 },
  { id: 'goggles', slot: 'face', kind: 'goggles', name: '탐험가 고글', icon: '🥽', earn: '던전을 하나 정복하면 받아요' },
  { id: 'long_red', slot: 'neck', kind: 'long', color: '#e63946', name: '빨간 긴 목도리', icon: '🧣', price: 30 },
  { id: 'long_mint', slot: 'neck', kind: 'long', color: '#2fd6a8', name: '민트 긴 목도리', icon: '🧣', price: 30 },
  { id: 'bow_pink', slot: 'neck', kind: 'bow', color: '#ff5fa2', name: '분홍 나비넥타이', icon: '🎀', price: 25 },
  { id: 'bow_navy', slot: 'neck', kind: 'bow', color: '#2a3a7a', name: '남색 나비넥타이', icon: '🎀', price: 25 },
  { id: 'lamp', slot: 'neck', kind: 'lamp', name: '반딧불 목걸이', icon: '💡', price: 80 },
  { id: 'cape_red', slot: 'back', kind: 'cape', color: '#e63946', name: '빨간 망토', icon: '🦸', price: 70 },
  { id: 'cape_navy', slot: 'back', kind: 'cape', color: '#2a2f6a', name: '남색 망토', icon: '🦸', price: 70 },
  { id: 'bear', slot: 'back', kind: 'bear', name: '곰돌이 가방', icon: '🧸', price: 50 },
  { id: 'wings', slot: 'back', kind: 'wings', name: '반딧불 날개', icon: '🧚', price: 150 },
  // v5.23 단짝(♥4)이 된 주민만 주는 전용 꾸미기. bond: 주는 주민
  ...[
    ['pori', 'hat', 'beanie', '#f6e6c8', '포리의 털실 모자', '🧶'], ['ben', 'hat', 'cap', '#8a5a2b', '목수 벤의 작업 모자', '🧢'], ['lumi', 'back', 'wings', '#d9b8ff', '루미의 보랏빛 날개', '🧚'],
    ['toto', 'neck', 'bow', '#e8b93a', '상인의 금빛 나비넥타이', '🎀'], ['momo', 'neck', 'sash', '#ffd23f', '명예 주민 어깨띠', '🎗️'], ['daram', 'neck', 'lamp', '#ffb02e', '황금 도토리 목걸이', '🌰'],
    ['bogeul', 'hat', 'chef', '#ffffff', '보글의 요리사 모자', '👨‍🍳'], ['kung', 'back', 'cape', '#a3402a', '대장장이의 불꽃 망토', '🔥'], ['silbi', 'hat', 'ribbon', '#ff8fc0', '실비의 분홍 리본', '🎀'],
    ['teun', 'neck', 'sash', '#ff7a2f', '챔피언 어깨띠', '🏆'], ['bueong', 'back', 'cape', '#3a2a6a', '부엉의 별밤 망토', '🌌'], ['baram', 'hat', 'band', '#e2533f', '사범의 붉은 머리띠', '🥋'],
    ['kkang', 'back', 'satchel', '#d6423a', '집배원 가방', '📮'], ['byeol', 'neck', 'long', '#ffd23f', '길드 금빛 목도리', '🧣'], ['nari', 'neck', 'lei', '#ff9ec4', '나리의 꽃목걸이', '🌺'],
    ['kkwaek', 'hat', 'cap', '#f0a02f', '꽥꽥 노점 모자', '🧢'], ['cheol', 'neck', 'long', '#2f9fd6', '철썩의 물빛 목도리', '🧣'], ['bori', 'neck', 'lamp', '#e8c36a', '보리의 황금 방울', '🔔'],
    ['kong', 'hat', 'beanie', '#ffe14a', '병아리 방울 모자', '🐥'], ['deung', 'back', 'shell', '#6fae5a', '거북 등딱지 가방', '🐢'], ['miru', 'hat', 'band', '#ff7a59', '미루의 달리기 머리띠', '🏃'],
    ['sol', 'back', 'satchel', '#4fb3a5', '여행자의 가방', '🧳'], ['duri', 'hat', 'ribbon', '#b98ad6', '두리의 보라 리본', '🎀'], ['haru', 'hat', 'cap', '#33415a', '옛 선장의 모자', '⚓'],
  ].map(([bond, slot, kind, color, name, icon]) => ({ id: `bond_${bond}`, slot, kind, color, name, icon, bond, earn: `${RESIDENTS.find((r) => r.id === bond).name}와(과) 단짝(♥4)이 되면 받아요` })),
];
// 염색: 색 하나를 사 두면 언제든 다시 바꿀 수 있다
export const DYES = [
  { id: 'top', name: '윗옷 색', icon: '👕', price: 8, colors: ['#4f8fd6', '#e63946', '#ff7a3a', '#ffd23f', '#3f8a4a', '#2fa39a', '#7a52cc', '#ff8fc0', '#ffffff', '#2a2a33'] },
  { id: 'bottom', name: '바지 색', icon: '👖', price: 8, colors: ['#3b3f58', '#2a2a33', '#5a4a2a', '#8a5a34', '#2f4f8a', '#3f6a4a', '#7a2a3a', '#b8b8c4', '#f2e2c0', '#ff8fc0'] },
  { id: 'hair', name: '머리 색', icon: '💇', price: 12, colors: ['#3d2819', '#16161e', '#8a5a2b', '#e8c36a', '#c9482f', '#ff8fc0', '#4ab8ff', '#7a52cc', '#d8d8e0', '#3fb86a'] },
];

export const SKILLS = {
  dash: { name: '구르기', icon: '💨', key: 'Q', cd: 0.75, en: 4, desc: '빠르게 굴러 공격을 피해요' },
  spin: { name: '회오리 베기', icon: '🌀', key: 'R', cd: 6, en: 8, at: 'dojo', price: 60, req: { str: 3 }, desc: '주변의 적을 한꺼번에 베요' },
  bolt: { name: '반딧불 탄', icon: '✨', key: 'T', cd: 3.5, en: 6, at: 'library', price: 60, req: { int: 3 }, desc: '멀리 있는 적에게 빛을 쏴요' },
};
export const MEALS = {
  restaurant: [
    { name: '든든 정식', icon: '🍱', price: 14, en: 60, hp: 40, desc: '기운 +60, 체력 +40' },
    { name: '꿀 팬케이크', icon: '🥞', price: 18, en: 90, hp: 10, desc: '기운 +90' },
    { name: '얼큰 버섯탕', icon: '🍲', price: 22, en: 40, hp: 20, buff: { id: 'atk', name: '공격 +25%', icon: '🍲', val: 0.25 }, desc: '반나절 동안 공격 +25%' },
    { name: '반짝 해물면', icon: '🍜', price: 26, en: 50, hp: 20, buff: { id: 'xp', name: '경험치 +25%', icon: '🍜', val: 0.25 }, desc: '반나절 동안 경험치 +25%' },
  ],
  bakery: [
    { name: '따뜻한 코코아', icon: '☕', price: 7, en: 25, hp: 5, buff: { id: 'spd', name: '이동 +12%', icon: '☕', val: 0.12 }, desc: '기운 +25, 반나절 발걸음 가볍게' },
  ],
};
export const GOODS = {
  general: [['회복 물약', 12], ['귀환 깃털', 15]],
  bakery: [['도토리빵', 5], ['꿀 도넛', 8]],
  skewer: [['꼬치', 6]],
  flower: [['꽃다발', 10]],
};

// ================= 던전 =================
export const DUNGEONS = {
  moss: { name: '이끼 동굴', emoji: '🕳️', lv: 1, tier: 1, layout: 'cave', floorC: '#3f3b44', wallC: '#58535c', fog: '#0d0c12', light: '#ffb25a', patch: '#3f6b3a', glow: '#b48cff',
    node: { item: '빛나는 수정', color: '#8fd8ff', em: '#3fa9ff' }, mobs: [['slime', 4], ['bat', 3], ['spider', 3]], boss: 'golem', drop: '이끼', intro: '' },
  sewer: { name: '옛 수로', emoji: '🚰', lv: 3, tier: 1.7, layout: 'maze', floorC: '#34443f', wallC: '#66756f', fog: '#06100e', light: '#8affc0', patch: '#2a6a5a', glow: '#7dff9a',
    node: { item: '낡은 톱니', color: '#d9c08a', em: '#7a5a1a' }, mobs: [['slime:toxic', 4], ['shroom', 3], ['bat', 2], ['beetle', 2]], boss: 'slime:king', drop: '끈적 젤리', hazard: 'poison', intro: '🟢 독 웅덩이' },
  ember: { name: '불씨 광산', emoji: '⛏️', lv: 6, tier: 2.6, layout: 'cave', floorC: '#4a332c', wallC: '#6e4a3c', fog: '#140705', light: '#ff8a4a', patch: '#2a1a16', glow: '#ff7a2a',
    node: { item: '불씨 광석', color: '#ffae6a', em: '#ff4a00' }, mobs: [['slime:fire', 3], ['beetle', 4], ['spider:ember', 2], ['bat:fire', 2]], boss: 'golem:magma', drop: '불씨 광석', hazard: 'lava', intro: '🔥 용암 조심' },
  frost: { name: '서리 굴', emoji: '❄️', lv: 9, tier: 3.6, layout: 'cave', floorC: '#5f84a6', wallC: '#a8cfe8', fog: '#08121e', light: '#9fd8ff', patch: '#cfeaff', glow: '#7fd8ff',
    node: { item: '서리 결정', color: '#dff6ff', em: '#4fc0ff' }, mobs: [['slime:ice', 3], ['bat:ice', 3], ['spider:ice', 3], ['wisp:ice', 2]], boss: 'spider:queen', drop: '서리 결정', hazard: 'ice', intro: '🧊 미끄러운 바닥' },
  light: { name: '그림자 등대', emoji: '🗼', lv: 12, tier: 4.8, layout: 'tower', floorC: '#39314a', wallC: '#5f5278', fog: '#0a0612', light: '#c9a0ff', patch: '#241c33', glow: '#c9a0ff',
    node: { item: '달빛 조각', color: '#fff3b0', em: '#ffd84a' }, mobs: [['wisp', 4], ['bat:shadow', 3], ['spider:shadow', 2], ['shroom:shadow', 2]], boss: 'wisp:keeper', drop: '그림자 천', intro: '✨ 빛 탄환 조심' },
  // 바다 건너 섬 던전 (배 타고 가는 곳)
  boo: { name: '유령의 집', emoji: '👻', lv: 2, tier: 1.3, layout: 'maze', floorC: '#4a3a5a', wallC: '#7a5a8a', fog: '#0e0814', light: '#ff9ad0', patch: '#2a1f38', glow: '#ff9ad0',
    node: { item: '달빛 조각', color: '#fff3b0', em: '#ffd84a' }, mobs: [['wisp', 3], ['bat:shadow', 2], ['slime', 3]], boss: 'wisp:boo', drop: '그림자 천', intro: '👻 놀이섬의 유령의 집' },
  spore: { name: '포자 굴', emoji: '🍄', lv: 6, tier: 2.8, layout: 'cave', floorC: '#3a3550', wallC: '#5a4a7a', fog: '#0a0814', light: '#7fffe0', patch: '#2f6a5a', glow: '#3fffe0',
    node: { item: '방울버섯', color: '#c79aff', em: '#8f3aff' }, mobs: [['shroom', 3], ['shroom:glow', 3], ['slime:toxic', 2], ['bat', 2]], boss: 'shroom:king', drop: '방울버섯', hazard: 'poison', intro: '🟢 포자 웅덩이' },
  tomb: { name: '모래 무덤', emoji: '🏺', lv: 11, tier: 4.4, layout: 'maze', floorC: '#8a6a44', wallC: '#c9a26a', fog: '#140c04', light: '#ffcf7a', patch: '#6a4a2a', glow: '#ffcf5a',
    node: { item: '모래 장미', color: '#ffb39a', em: '#ff7a5a' }, mobs: [['beetle:sand', 5], ['spider:ember', 3], ['wisp', 2], ['bat', 2]], boss: 'beetle:gold', drop: '모래 장미', intro: '🏺 무덤의 황금 딱정벌레' },
  gale: { name: '바람 탑', emoji: '🌀', lv: 16, tier: 6.0, layout: 'tower', floorC: '#5a7a8a', wallC: '#a8c8d6', fog: '#08141a', light: '#bfffee', patch: '#3a5a66', glow: '#7fffe0',
    node: { item: '바람꽃', color: '#ff9ad0', em: '#ff5fc8' }, mobs: [['bat:wind', 5], ['wisp:wind', 4], ['spider:ice', 4]], boss: 'golem:wind', drop: '바람꽃', intro: '🌀 바람 탑 꼭대기의 골렘' },
  sky: { name: '구름 신전', emoji: '☁️', lv: 20, tier: 7.6, layout: 'tower', floorC: '#8a9ac8', wallC: '#e8eefc', fog: '#101830', light: '#ffe9a0', patch: '#5a6aa8', glow: '#ffe27a',
    node: { item: '달빛 조각', color: '#fff3b0', em: '#ffd84a' }, mobs: [['bat:wind', 6], ['wisp:wind', 5], ['spider:ice', 4], ['beetle:sand', 3]], boss: 'golem:sky', drop: '달빛 조각', intro: '☁️ 하늘 끝의 폭풍 수호자' },
  // v5.16 새 던전: 큰 섬 2곳(뿌리 굴·별빛 수정굴) + 새 섬 3곳(해적 소굴·얼음 궁전·화산 심장)
  root: { name: '뿌리 굴', emoji: '🌳', lv: 4, tier: 2.0, layout: 'cave', floorC: '#3d3528', wallC: '#5e4a34', fog: '#0b0a06', light: '#d8ff9a', patch: '#3a5f2c', glow: '#9dff6a',
    node: { item: '고대 목재', color: '#c9a070', em: '#6a4a1a' }, mobs: [['beetle:leaf', 4], ['spider:moss', 3], ['shroom', 2], ['bat', 2]], boss: 'beetle:stag', drop: '고대 목재', intro: '🌳 큰 나무 뿌리 밑의 왕사슴벌레' },
  cove: { name: '해적 소굴', emoji: '🏴‍☠️', lv: 8, tier: 3.3, layout: 'maze', floorC: '#3a4652', wallC: '#6b6f7a', fog: '#060c12', light: '#ffd98a', patch: '#24384a', glow: '#5fd8ff',
    node: { item: '해적 금화', color: '#ffe27a', em: '#ffb000' }, mobs: [['slime:sea', 4], ['beetle:crab', 3], ['wisp:ghost', 3], ['bat', 2]], boss: 'slime:captain', drop: '해적 금화', intro: '🏴‍☠️ 선장 슬라임의 보물 창고' },
  crystal: { name: '별빛 수정굴', emoji: '💎', lv: 10, tier: 4.0, layout: 'cave', floorC: '#2e2a4a', wallC: '#4f4a78', fog: '#07061a', light: '#b8c8ff', patch: '#3a2f6a', glow: '#8fd8ff',
    node: { item: '빛나는 수정', color: '#8fd8ff', em: '#3fa9ff' }, mobs: [['slime:crystal', 3], ['spider:crystal', 3], ['wisp:star', 3], ['bat:shadow', 2]], boss: 'golem:crystal', drop: '빛나는 수정', intro: '💎 수정 골렘이 잠든 굴' },
  glacier: { name: '얼음 궁전', emoji: '🧊', lv: 13, tier: 5.0, layout: 'tower', floorC: '#6f9cc0', wallC: '#bfe0f4', fog: '#061220', light: '#a8f0ff', patch: '#d8f0ff', glow: '#7ff0ff',
    node: { item: '얼음꽃', color: '#e8fbff', em: '#5fd0ff' }, mobs: [['slime:ice', 4], ['bat:ice', 4], ['spider:ice', 3], ['wisp:ice', 3]], boss: 'wisp:aurora', drop: '얼음꽃', hazard: 'ice', intro: '🧊 미끄러운 궁전의 오로라 정령' },
  magma: { name: '화산 심장', emoji: '🌋', lv: 18, tier: 6.8, layout: 'cave', floorC: '#3a2622', wallC: '#5a3a30', fog: '#160604', light: '#ff9a4a', patch: '#1e1210', glow: '#ff6a1a',
    node: { item: '용암 구슬', color: '#ff9a5a', em: '#ff3a00' }, mobs: [['slime:fire', 4], ['spider:ember', 4], ['bat:fire', 4], ['beetle:lava', 3]], boss: 'spider:lava', drop: '용암 구슬', hazard: 'lava', intro: '🔥 용암 한가운데의 불꽃 여왕거미' },
  arena: { name: '도장 수련장', emoji: '🥋', lv: 1, tier: 1, layout: 'arena', floorC: '#c9b48a', wallC: '#8a2a22', fog: '#1a1410', light: '#ffe2a0', patch: '#b9a070', glow: '#ffd23f',
    node: null, mobs: [['slime', 3], ['bat', 2], ['beetle', 2], ['spider', 2]], boss: null, drop: null, intro: '3판 버티기!' },
};
export const MON_BASE = {
  slime: { name: '슬라임', hp: 30, dmg: 5, speed: 2.2, xp: 6, coin: 2, ai: 'melee' },
  bat: { name: '박쥐', hp: 18, dmg: 3, speed: 4, xp: 5, coin: 3, ai: 'melee' },
  spider: { name: '돌거미', hp: 50, dmg: 7, speed: 3.2, xp: 12, coin: 6, ai: 'melee' },
  shroom: { name: '버섯돌이', hp: 60, dmg: 6, speed: 1.5, xp: 10, coin: 5, ai: 'melee', spore: true },
  beetle: { name: '뿔딱정벌레', hp: 45, dmg: 8, speed: 2.4, xp: 12, coin: 6, ai: 'charge' },
  wisp: { name: '도깨비불', hp: 26, dmg: 5, speed: 2.6, xp: 10, coin: 5, ai: 'ranged' },
  golem: { name: '이끼 골렘', hp: 300, dmg: 13, speed: 1.6, xp: 80, coin: 40, ai: 'slam', boss: true },
};
export const MON_VAR = {
  'slime:toxic': { name: '독 슬라임' }, 'slime:fire': { name: '불 슬라임' }, 'slime:ice': { name: '얼음 슬라임' },
  'slime:king': { name: '왕 슬라임', hp: 320 / 30, dmg: 2.2, xp: 80 / 6, coin: 20, boss: true, ai: 'slam', speed: 0.8 },
  'bat:fire': { name: '불박쥐' }, 'bat:ice': { name: '서리박쥐' }, 'bat:shadow': { name: '그림자박쥐' },
  'spider:ember': { name: '불거미' }, 'spider:ice': { name: '서리거미' }, 'spider:shadow': { name: '그림자거미' },
  'spider:queen': { name: '서리 여왕거미', hp: 6, dmg: 1.5, xp: 80 / 12, coin: 7, boss: true, speed: 1.05, summon: 'spider:ice' },
  'spider:mini': { name: '새끼 거미', hp: 0.35, dmg: 0.5, xp: 0.3, coin: 0.3 },
  'shroom:shadow': { name: '그림자 버섯' },
  'wisp:ice': { name: '서리 도깨비불' },
  'wisp:keeper': { name: '등대지기 유령', hp: 11, dmg: 1.7, xp: 12, coin: 12, boss: true, ai: 'ranged', burst: true },
  'golem:magma': { name: '용암 골렘', lava: true },
  'shroom:glow': { name: '빛 버섯돌이' }, 'shroom:king': { name: '왕 방울버섯', hp: 5.5, dmg: 1.8, xp: 10, coin: 10, boss: true, ai: 'slam', speed: 1.1 },
  'beetle:sand': { name: '모래 딱정벌레' }, 'beetle:gold': { name: '황금 쇠똥왕', hp: 6, dmg: 1.4, xp: 9, coin: 10, boss: true, ai: 'charge', speed: 1.15 },
  'bat:wind': { name: '바람박쥐' }, 'wisp:wind': { name: '바람 도깨비불' },
  'wisp:boo': { name: '놀이섬 유령', hp: 7, dmg: 1.3, xp: 6, coin: 6, boss: true, ai: 'ranged', burst: true },
  'golem:wind': { name: '바람 골렘', hp: 1.2, dmg: 0.8, xp: 1.8, coin: 1.6 },
  'golem:sky': { name: '폭풍 수호자', hp: 1.5, dmg: 0.9, xp: 2.4, coin: 2.2, speed: 1.15 },
  // v5.16 새 던전 몬스터
  'beetle:leaf': { name: '나뭇잎 딱정벌레' }, 'spider:moss': { name: '이끼거미' },
  'beetle:stag': { name: '왕사슴벌레', hp: 6.2, dmg: 1.4, xp: 9, coin: 9, boss: true, ai: 'charge', speed: 1.15 },
  'slime:sea': { name: '바다 슬라임' }, 'beetle:crab': { name: '집게 딱정벌레' }, 'wisp:ghost': { name: '해적 유령불' },
  'slime:captain': { name: '선장 슬라임', hp: 11, dmg: 2.2, xp: 13, coin: 22, boss: true, ai: 'slam', speed: 0.85 },
  'slime:crystal': { name: '수정 슬라임' }, 'spider:crystal': { name: '수정거미' }, 'wisp:star': { name: '별빛 도깨비불' },
  'golem:crystal': { name: '수정 골렘', hp: 1.1, dmg: 0.8, xp: 1.5, coin: 1.4 },
  'wisp:aurora': { name: '오로라 정령', hp: 12, dmg: 1.7, xp: 13, coin: 13, boss: true, ai: 'ranged', burst: true },
  'beetle:lava': { name: '용암 딱정벌레' },
  'spider:lava': { name: '불꽃 여왕거미', hp: 6.5, dmg: 1.5, xp: 7, coin: 8, boss: true, speed: 1.1, summon: 'spider:ember', lava: true },
};

// ================= 지역 이름 =================
export function zoneAt(x, z) {
  const iz = islandZone(x, z); if (iz) return iz;
  if (Math.hypot(x, z) > 132) return '반짝 바다';
  if (Math.hypot(x, z) < 13) return '반딧불 광장';
  if (inCity(x, z)) {
    if (x < -24) return z < 0 ? '단련 거리' : '별빛 주택가';
    if (x > 24) return z < 0 ? '노을 상점가' : '내 집터';
    return z < 0 ? '마을 회관 앞' : '냠냠 골목';
  }
  if (Math.hypot(x + 40, z - 50) < 19) return '파쿠르 놀이터';
  if (inPark(x, z)) return '달맞이 공원';
  if (inFarm(x, z) || (x < -52 && z > 30 && z < 64)) return '새벽 농장';
  if (z < -34) return '바람마루 산';
  if (x < -54) return '속삭임 숲';
  if (x > 54) return '돌무지 언덕';
  if (z > 84) return '모래톱 해변';
  return '반딧불 들판';
}
export const MAP_LABELS = [
  ['반딧불 광장', 0, 0], ['단련 거리', -36, -14], ['별빛 주택가', -36, 14], ['노을 상점가', 36, -14], ['내 집터', 36, 14],
  ['달맞이 공원', 14, 47], ['파쿠르 놀이터', -40, 66], ['새벽 농장', -68, 60], ['속삭임 숲', -82, 0], ['돌무지 언덕', 82, 10], ['바람마루 산', 30, -84], ['모래톱 해변', -2, 98],
];

// ================= 퀘스트 =================
// v5.32: 처음 5분 안에 짧은 전투를 해 보게 순서를 바꿨다 (주민 등록 → 이끼 동굴 → 슬라임, 그다음에 마을 생활).
// 끝낸 미션은 id로 기억하므로(save.quest.done) 순서를 바꿔도 하던 기록은 그대로다.
export const QUESTS = [
  { id: 'hall', title: '마을 회관에서 주민 등록하기', desc: '광장 북쪽 🏛️ 마을 회관 문 앞에서 E', type: 'do', target: 'register', need: 1, reward: { coins: 20, xp: 10 }, goal: 'cityhall' },
  { id: 'cave', title: '이끼 동굴 들어가기', desc: '마을 회관 뒤 북쪽 길 끝 동굴 입구에서 E (폰은 ✋)', type: 'enter', target: 'moss', need: 1, reward: { coins: 5, xp: 15 }, goal: 'gate:moss' },
  { id: 'slime', title: '슬라임 3마리 물리치기', desc: '동굴 1층의 슬라임을 공격! 빨간 바닥은 피해요', type: 'kill', target: 'slime', need: 3, reward: { coins: 15, xp: 30, items: { '회복 물약': 1 } }, goal: 'gate:moss' },
  { id: 'hello', title: '이웃 3명과 인사하기', desc: '거리의 주민에게 다가가 E (폰은 ✋)', type: 'meet', need: 3, reward: { coins: 10, xp: 15 } },
  { id: 'eat', title: '식당에서 밥 사 먹기', desc: '광장 남서쪽 🍜 달그락 식당', type: 'eat', need: 1, reward: { coins: 10, xp: 10 }, goal: 'restaurant' },
  { id: 'job', title: '배달 알바 한 번 하기', desc: '📮 우체국에서 소포를 받아 배달', type: 'job', need: 1, reward: { coins: 15, xp: 20 }, goal: 'post' },
  { id: 'bank', title: '은행에 30 저금하기', desc: '🏦 도토리 은행. 저금한 돈은 쓰러져도 안전!', type: 'deposit', need: 30, reward: { coins: 10, xp: 15 }, goal: 'bank' },
  { id: 'gym', title: '체육관에서 운동하기', desc: '💪 튼튼 체육관에서 힘이나 체력 훈련', type: 'train', need: 1, reward: { coins: 10, xp: 20 }, goal: 'gym' },
  { id: 'wood', title: '나무 6개 모으기', desc: '마을 밖 숲에서 나무를 클릭 (폰은 ⚔️)', type: 'gather', target: '나무', need: 6, reward: { coins: 10, xp: 15 } },
  { id: 'smith', title: '대장간에서 장비 사기', desc: '⚒️ 쿵쿵 대장간에서 검이나 갑옷', type: 'buy', target: 'smith', need: 1, reward: { coins: 15, xp: 20 }, goal: 'smith' },
  { id: 'floor2', title: '이끼 동굴 2층 내려가기', desc: '몬스터를 잡으면 아래층 계단이 열려요', type: 'floor', target: 'moss', need: 2, reward: { coins: 20, xp: 30 }, goal: 'gate:moss' },
  { id: 'study', title: '도서관에서 공부하기', desc: '📚 부엉이 도서관에서 지혜 훈련', type: 'train', target: 'int', need: 1, reward: { coins: 10, xp: 20 }, goal: 'library' },
  { id: 'bounty', title: '길드 의뢰 하나 끝내기', desc: '⚔️ 모험가 길드에서 오늘의 의뢰 보상 받기', type: 'bounty', need: 1, reward: { coins: 20, xp: 30 }, goal: 'guild' },
  { id: 'outfit', title: '옷가게에서 새 옷 사기', desc: '🧵 실과 바늘에서 마음에 드는 옷', type: 'outfit', need: 1, reward: { coins: 10, xp: 20 }, goal: 'tailor' },
  { id: 'hut', title: '내 집터에 건물 짓기', desc: 'B(🔨)를 눌러 골라서 집터에 짓기', type: 'build', need: 1, reward: { coins: 20, xp: 30 } },
  { id: 'golem', title: '보스 이끼 골렘 물리치기', desc: '이끼 동굴 3층. 큰 원은 점프·구르기로', type: 'kill', target: 'golem', need: 1, reward: { coins: 60, xp: 100 }, goal: 'gate:moss' },
  { id: 'skill', title: '기술 하나 배우기', desc: '도장(힘 3)이나 도서관(지혜 3)에서', type: 'learn', need: 1, reward: { coins: 20, xp: 40 } },
  { id: 'sewer', title: '옛 수로의 왕 슬라임 물리치기', desc: '공원 동쪽 수로 입구 (Lv 3부터)', type: 'kill', target: 'slime:king', need: 1, reward: { coins: 90, xp: 150 }, goal: 'gate:sewer' },
  { id: 'custom', title: '나만의 건물 짓기', desc: 'B → Claude에게 설계 부탁 → 짓기', type: 'buildCustom', need: 1, reward: { coins: 20, xp: 40 } },
  { id: 'rank', title: '"동네 유명인" 칭호 받기', desc: '레벨과 능력치를 올리고 마을 회관에서 승급', type: 'rank', need: 2, reward: { coins: 40, xp: 60 }, goal: 'cityhall' },
  { id: 'ember', title: '불씨 광산의 용암 골렘 물리치기', desc: '동쪽 언덕 광산 입구 (Lv 6부터)', type: 'kill', target: 'golem:magma', need: 1, reward: { coins: 140, xp: 220 }, goal: 'gate:ember' },
  { id: 'friends', title: '이웃 6명과 친해지기', desc: '친밀도 ♥♥ 이상 (대화·선물·부탁)', type: 'friends', need: 6, reward: { coins: 60, xp: 100 } },
  { id: 'frost', title: '서리 굴의 여왕거미 물리치기', desc: '북서쪽 산 서리 굴 (Lv 9부터)', type: 'kill', target: 'spider:queen', need: 1, reward: { coins: 200, xp: 320 }, goal: 'gate:frost' },
  { id: 'light', title: '그림자 등대의 유령 물리치기', desc: '남쪽 바닷가 등대 (Lv 12부터)', type: 'kill', target: 'wisp:keeper', need: 1, reward: { coins: 300, xp: 500 }, goal: 'gate:light' },
  { id: 'isles', title: '배 타고 새 섬 3곳 가 보기', desc: '가까운 ⚓ 항구(동·서·남·북)에서 배를 타요', type: 'island', need: 3, reward: { coins: 60, xp: 120 } },
  { id: 'isletreasure', title: '섬 보물 상자 하나 열기', desc: '버섯 위·유적 꼭대기·바람개비 위에 있어요', type: 'isleChest', need: 1, reward: { coins: 40, xp: 80 } },
  { id: 'villa', title: '무인도에 내 별장 짓기', desc: '⚓ 항구에서 🏝️ 파도소리 무인도로 가서 별장 터에서 E', type: 'villa', need: 1, reward: { coins: 60, xp: 120 } },
  { id: 'villa3', title: '별장을 이층으로 키우기', desc: '별장 문 앞에서 E → 재료와 ✨로 한 단계씩', type: 'villa', need: 3, reward: { coins: 150, xp: 260 } },
];
// 순서를 바꾸기 전(v5.31까지)의 미션 순서. 번호(idx)만 적혀 있던 옛 저장을 옮길 때만 쓴다
export const QUEST_ORDER_V1 = ['hall', 'hello', 'eat', 'job', 'bank', 'gym', 'wood', 'smith', 'cave', 'slime', 'floor2', 'study', 'bounty', 'outfit', 'hut', 'golem', 'skill', 'sewer', 'custom', 'rank', 'ember', 'friends', 'frost', 'light', 'isles', 'isletreasure', 'villa', 'villa3'];
