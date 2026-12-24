// 숨은 보물찾기 (v5.20)
// 마을·섬·바닷속·하늘섬에 보물 42개가 반쯤 묻혀 있다. 가까이 가야 ✨ 반짝임이 보이고, E로 파내면 💎 보물 도감에 실린다.
// 도감은 못 찾은 보물의 수수께끼 힌트를 보여 주고 "근처까지 안내"를 해 준다. 묶음(마을·섬·먼 곳)을 다 모으면 보상, 전부 모으면 큰 보상.
// 이웃들은 보물 소문을 하나씩 알고 있다 (키가 있으면 Claude가 자기 말투로, 없으면 정해진 말로 흘린다).
// main.js와 버전이 엇갈려도 모듈이 두 벌 불리지 않게, three.js 말고는 전부 main.js가 넘겨주는 것(A)만 쓴다.
import * as THREE from '../vendor/three.mjs';

// 묶음: 하나 찾을 때 받는 것(coins·xp)과 다 모았을 때 받는 것(reward)
export const SETS = [
  { id: 'city', icon: '🏘️', name: '반딧불 마을', coins: 50, xp: 30, reward: { coins: 500, perk: 'compass', text: '✨500 · 🧭 보물 나침반' } },
  { id: 'isle', icon: '🏝️', name: '바다 건너 섬', coins: 90, xp: 60, reward: { coins: 1000, perk: 'trail', text: '✨1000 · 👣 반짝이 발자국' } },
  { id: 'far', icon: '🌊', name: '먼바다와 하늘', coins: 150, xp: 100, reward: { coins: 1500, items: { '회복 물약': 5 }, text: '✨1500 · 🧪 회복 물약 5개' } },
  // v5.28: 나중에 생긴 섬 여섯 곳(해적·빙하·화산·과자·초승달·화석)에 두 개씩
  { id: 'new', icon: '🗺️', name: '새로 찾은 섬', coins: 120, xp: 80, reward: { coins: 1200, items: { '달빛 조각': 3 }, text: '✨1200 · 🌙 달빛 조각 3개' } },
];
const MASTER = { coins: 3000, text: '✨3000 · 💠 보석 고리' };
const PERKS = {
  compass: { icon: '🧭', name: '보물 나침반', desc: '반짝임이 두 배 멀리서 보이고, 도감이 남은 보물까지의 거리와 방향을 알려 줘요.' },
  trail: { icon: '👣', name: '반짝이 발자국', desc: '달리면 발밑에 금빛 가루가 남아요.', toggle: true },
  gems: { icon: '💠', name: '보석 고리', desc: '작은 보석 세 개가 곁을 맴돌아요.', toggle: true },
};

// x·z: 묻힌 자리. y: 생략하면 땅 높이('sky'는 하늘섬 풀밭). ground: 흙 색. pin: "근처까지 안내"가 가리킬 곳(생략하면 6~9m 떨어진 아무 데)
// hint: 도감의 수수께끼, story: 찾은 뒤 도감에 실리는 이야기, rumor: 이웃이 흘리는 소문
export const TREASURES = [
  // ---------- 반딧불 마을 (큰 섬) ----------
  { id: 'letter', set: 'city', icon: '✉️', name: '배달 못 한 편지', x: 19.5, z: -13.78, where: '우체국과 길드 사이 틈', hint: '빨간 우체국과 길드 사이, 어깨가 닿을 만큼 좁은 틈.', story: '주소가 번져서 끝내 배달하지 못한 편지. 봉투에는 "보고 싶어"라고만 적혀 있어요.', rumor: '우체국이랑 길드 건물 사이 좁은 틈에서 뭔가 반짝였대.' },
  { id: 'pen', set: 'city', icon: '🖋️', name: '첫 촌장의 만년필', x: -3, z: -22.4, where: '마을 회관 뒤', hint: '초록 돔 건물. 다들 앞문만 보고 뒤는 안 봐요.', story: '반딧불 마을을 세운 첫 촌장이 마을 이름을 처음 적은 만년필.', rumor: '마을 회관 뒤쪽 담 밑에 반짝이는 게 떨어져 있대.' },
  { id: 'medal', set: 'city', icon: '🏅', name: '녹슨 우승 메달', x: -44, z: -13.5, where: '체육관 옆', hint: '주황 체육관과 기와지붕 도장이 맞닿은 서쪽 모퉁이.', story: '제1회 반딧불 팔씨름 대회 우승 메달. 누가 이겼는지는 아무도 몰라요.', rumor: '체육관이랑 도장 사이 서쪽 모퉁이에 뭔가 떨어져 있대.' },
  { id: 'yoyo', set: 'city', icon: '🪀', name: '낡은 요요', x: -36.25, z: 6.5, where: '주택가 집 사이', hint: '별빛 주택가, 살구색 집과 하늘색 집 사이 샛길.', story: '동네 아이들이 돌려 가며 놀던 요요. 줄이 반쯤 닳았어요.', rumor: '주택가 살구색 집이랑 하늘색 집 사이에 누가 뭘 흘렸대.' },
  { id: 'key', set: 'city', icon: '🗝️', name: '수로지기의 열쇠', x: 47.5, z: 54, where: '공원 언덕 꼭대기', hint: '달맞이 공원에서 가장 높은 곳. 옛 수로 입구 바로 위예요.', story: '옛 수로의 문을 잠그던 열쇠. 이제 맞는 자물쇠가 없어요.', rumor: '공원 수로 입구 위 언덕 꼭대기에 반짝이는 게 있대.' },
  { id: 'bell', set: 'city', icon: '🔔', name: '송아지 방울', x: -76.5, z: 46, where: '헛간 뒤', hint: '새벽 농장의 빨간 헛간. 문 반대쪽으로 돌아가 봐요.', story: '보리네 송아지가 달고 다니던 방울. 흔들면 아직 맑은 소리가 나요.', rumor: '농장 빨간 헛간 뒤에서 딸랑 소리가 난대.' },
  { id: 'acorn', set: 'city', icon: '🌰', name: '황금 도토리', x: -88, z: 20, where: '속삭임 숲 깊은 곳', hint: '속삭임 숲, 숲길에서 남쪽으로 벗어난 나무들 사이.', story: '도토리 은행을 세운 다람쥐가 처음 저금한 도토리라는 전설이 있어요.', rumor: '속삭임 숲길에서 남쪽으로 한참 들어가면 금빛 나는 게 있대.' },
  { id: 'horn', set: 'city', icon: '🎺', name: '메아리 나팔', x: -6, z: -90, where: '바람마루 산 꼭대기', hint: '큰 섬에서 가장 높은 곳. 이끼 동굴 위로 계속 올라가요.', story: '산꼭대기에서 불면 마을 끝까지 메아리가 돌아오던 나팔.', rumor: '바람마루 산 제일 높은 꼭대기에 누가 뭘 두고 갔대.' },
  { id: 'gem', set: 'city', icon: '💎', name: '첫 번째 수정', x: 93, z: -3, where: '돌무지 언덕 꼭대기', hint: '불씨 광산이 있는 동쪽 언덕, 그 꼭대기.', story: '광부들이 처음 캐낸 수정. 행운을 빌며 꼭대기에 묻어 뒀대요.', rumor: '광산 언덕 꼭대기에 광부들이 뭘 묻어 뒀대.' },
  { id: 'lamp', set: 'city', icon: '🕯️', name: '등대지기의 등잔', x: -38.7, z: 101.8, ground: 'sand', where: '등대 뒤', hint: '등대 문 반대편, 바다를 보는 쪽.', story: '등대에 불이 들어오기 전, 등대지기가 밤마다 들고 서 있던 등잔.', rumor: '등대 뒤 바다 쪽에 반짝이는 게 있대.' },
  { id: 'compass', set: 'city', icon: '🧭', name: '선장의 나침반', x: 21.4, z: 125.6, y: 0.5, ground: 'wood', pin: [20, 114], where: '남쪽 부두', hint: '반딧불 항구의 긴 나무 부두. 배가 서 있는 곳 맞은편 가장자리.', story: '어디로 돌려도 반딧불 마을을 가리키는 이상한 나침반.', rumor: '남쪽 부두 위, 배 서는 곳 맞은편에 누가 뭘 떨어뜨렸대.' },
  { id: 'purse', set: 'city', icon: '💰', name: '해적의 금화 주머니', x: 55, z: 92, ground: 'sand', where: '모래톱 해변 동쪽', hint: '등대 반대편, 모래톱 해변 동쪽 끝 모래밭.', story: '옛날 해적이 숨겨 두고 못 찾아간 주머니. 금화는 딱 한 닢 남았어요.', rumor: '해변 동쪽 끝 모래밭에 뭔가 묻혀 있대.' },
  // ---------- 바다 건너 섬 ----------
  { id: 'ticket', set: 'isle', icon: '🎟️', name: '황금 자유이용권', x: -203, z: 22, where: '놀이섬 회전목마 뒤', hint: '반짝 놀이섬, 빙글빙글 도는 말들. 타는 곳 반대편이에요.', story: '놀이섬이 문을 연 날 딱 한 장 찍은 황금 표.', rumor: '놀이섬 회전목마 뒤쪽에 금빛 종이가 떨어져 있대.' },
  { id: 'balloon', set: 'isle', icon: '🎈', name: '놓쳐 버린 풍선', x: -227.5, z: 9, where: '놀이섬 관람차 뒤', hint: '놀이섬에서 제일 큰 바퀴, 그 뒤편 풀밭.', story: '누군가 놓친 풍선. 관람차를 한 바퀴 돌고 여기 내려앉았대요.', rumor: '놀이섬 관람차 뒤 풀밭에 뭐가 걸려 있대.' },
  { id: 'mask', set: 'isle', icon: '🎭', name: '유령의 집 가면', x: -286, z: 48, ground: 'sand', where: '놀이섬 유령의 집 옆', hint: '놀이섬 서쪽 끝, 으스스한 집 옆구리.', story: '유령 역할 알바생이 놓고 간 가면. 웃는 얼굴이라 하나도 안 무서워요.', rumor: '놀이섬 유령의 집 옆에 가면 같은 게 떨어져 있대.' },
  { id: 'cap', set: 'isle', icon: '🍄', name: '무지개 버섯 갓', x: -119.5, z: 236.5, where: '버섯섬 거인 버섯숲', hint: '방울버섯 섬, 집채만 한 버섯들 사이 깊숙이.', story: '백 년에 한 번 핀다는 무지개 버섯의 갓.', rumor: '버섯섬 거인 버섯숲 안쪽에 무지갯빛 나는 게 있대.' },
  { id: 'honey', set: 'isle', icon: '🍯', name: '포자 꿀단지', x: -42, z: 232, where: '버섯섬 오두막 뒤', hint: '버섯섬의 작은 오두막. 뒤뜰을 봐요.', story: '오두막 주인이 아껴 먹던 꿀단지. 바닥에 한 숟갈 남았어요.', rumor: '버섯 오두막 뒤뜰에 단지 하나가 묻혀 있대.' },
  { id: 'dew', set: 'isle', icon: '🔮', name: '이슬 구슬', x: -87, z: 231, where: '버섯섬 포자샘 가', hint: '버섯섬에서 물이 빛나는 곳. 물가를 따라 한 바퀴 돌아봐요.', story: '포자샘 이슬이 천 번 얼었다 녹아 생긴 구슬.', rumor: '버섯섬 포자샘 물가에 구슬 같은 게 반짝인대.' },
  { id: 'jar', set: 'isle', icon: '🏺', name: '모래 속 항아리', x: 186, z: 146, ground: 'sand', where: '모래섬 기둥 유적 옆', hint: '노을 모래섬, 잠든 돌기둥들 곁.', story: '기둥 유적 사람들이 빗물을 받던 항아리.', rumor: '모래섬 기둥 유적 옆 모래에 항아리가 반쯤 묻혀 있대.' },
  { id: 'ring', set: 'isle', icon: '💍', name: '잠든 왕의 반지', x: 240, z: 190, ground: 'sand', where: '모래섬 피라미드 뒤', hint: '모래 피라미드, 부두에서 보면 그 너머 그늘.', story: '피라미드의 주인이 끼던 반지. 안쪽에 "잘 자요"라고 새겨져 있어요.', rumor: '모래섬 피라미드 뒤쪽 그늘에서 뭔가 반짝였대.' },
  { id: 'amber', set: 'isle', icon: '🦂', name: '호박 속 전갈', x: 208, z: 121, ground: 'sand', where: '모래섬 선인장 골짜기', hint: '모래섬 북쪽, 가시투성이 골짜기 한가운데.', story: '꿀빛 호박 속에 잠든 아기 전갈. 만 년쯤 됐대요.', rumor: '모래섬 선인장 골짜기 안쪽에 꿀빛 돌이 있대.' },
  { id: 'chime', set: 'isle', icon: '🎐', name: '바람의 풍경', x: 196, z: -16, where: '바람꽃섬 꽃잎 들판', hint: '바람꽃 언덕섬, 꽃잎이 깔린 들판 끄트머리.', story: '바람이 불 때마다 다른 노래를 들려주는 풍경.', rumor: '바람꽃 섬 꽃잎 들판 끝에서 맑은 소리가 난대.' },
  { id: 'seed', set: 'isle', icon: '🌻', name: '황금 해바라기 씨', x: 236, z: -82, where: '바람꽃섬 해바라기 밭', hint: '키 큰 노란 꽃들이 모인 밭, 그 한가운데.', story: '심으면 해를 따라 걷는 해바라기가 핀다는 씨앗.', rumor: '바람꽃 섬 해바라기 밭 한가운데에 금빛 씨앗이 떨어져 있대.' },
  { id: 'kite', set: 'isle', icon: '🪁', name: '구름 연', x: 254, z: -20, where: '바람꽃섬 열기구 언덕', hint: '열기구가 떠 있는 언덕, 바구니에서 조금 떨어진 풀밭.', story: '줄이 끊어져 구름까지 올라갔다 돌아온 연.', rumor: '바람꽃 섬 열기구 언덕 풀밭에 연이 하나 떨어져 있대.' },
  // ---------- 먼바다와 하늘 ----------
  { id: 'shell', set: 'far', icon: '🐚', name: '노래하는 소라', x: 174, z: -223, ground: 'sand', where: '무인도 조개 해변', hint: '파도소리 무인도, 조개가 많은 동쪽 해변.', story: '귀에 대면 파도 대신 콧노래가 들리는 소라.', rumor: '무인도 조개 해변에 노래하는 소라가 있대.' },
  { id: 'diary', set: 'far', icon: '📜', name: '표류자의 일기', x: 130.5, z: -232.5, where: '무인도 바람 언덕', hint: '무인도에서 가장 높은 언덕 꼭대기.', story: '"오늘도 배는 안 왔다. 대신 별이 예뻤다." 마지막 장만 남은 일기.', rumor: '무인도 언덕 꼭대기에 누가 쓴 종이가 있대.' },
  { id: 'badge', set: 'far', icon: '🎖️', name: '선장의 훈장', x: -2, z: -268, ground: 'sand', sea: true, where: '산호 바다 난파선', hint: '산호 바다 밑에 가라앉은 배. 보물 상자 반대쪽 뱃전.', story: '난파선 선장이 마지막까지 가슴에 달고 있던 훈장.', rumor: '산호 바다 난파선 옆 모래에 훈장이 묻혀 있대.' },
  { id: 'trident', set: 'far', icon: '🔱', name: '바다의 삼지창', x: -24, z: -286, ground: 'sand', sea: true, where: '산호 바다 북쪽 끝', hint: '산호 바다 북쪽 가장자리의 모래 바닥. 잠수해서 찾아요.', story: '바다 임금님이 잃어버린 삼지창의 끝.', rumor: '산호 바다 북쪽 끝 바닥에 금빛 창날이 있대.' },
  { id: 'rainbow', set: 'far', icon: '🌈', name: '무지개 조각', x: -179, z: -161, y: 'sky', ground: 'cloud', where: '구름 하늘섬', hint: '구름 하늘섬 풀밭, 수정 나무들 사이.', story: '비 온 뒤 하늘섬에 걸렸다가 떨어진 무지개 한 조각.', rumor: '하늘섬 수정 나무 사이에 무지갯빛 조각이 있대.' },
  { id: 'star', set: 'far', icon: '🌠', name: '별똥별 조각', x: -180.2, z: -182.7, y: 'sky', ground: 'cloud', where: '구름 신전 뒤', hint: '구름 신전 입구 뒤쪽, 하늘섬 가장자리.', story: '밤하늘에서 떨어져 아직 따뜻한 별 조각.', rumor: '하늘섬 구름 신전 뒤쪽 가장자리에 아직 따뜻한 별 조각이 있대.' },
  // ---------- 새로 찾은 섬 (v5.28) ----------
  { id: 'hook', set: 'new', icon: '🪝', name: '선장의 갈고리', x: -278, z: 164, ground: 'sand', where: '해적섬 대포 언덕', hint: '해골 해적섬, 대포가 바다를 겨누는 언덕 아래.', story: '해적 선장이 낮잠 자다 잃어버린 갈고리. 그 뒤로는 숟가락을 달고 다녔대요.', rumor: '해적섬 대포 언덕 밑에 쇠붙이가 반짝인대.' },
  { id: 'eyepatch', set: 'new', icon: '🏴‍☠️', name: '해적 깃발 조각', x: -248, z: 169, ground: 'sand', where: '해적섬 보물 모래톱', hint: '해골 해적섬에서 부두 남쪽, 보물 모래톱 끝자락.', story: '찢어진 해적 깃발의 한 귀퉁이. 해골이 윙크하고 있어요.', rumor: '해적섬 모래톱에 검은 천 조각이 묻혀 있대.' },
  { id: 'snow', set: 'new', icon: '❄️', name: '녹지 않는 눈송이', x: 254.5, z: -161.5, where: '빙하섬 이글루 마을', hint: '얼음꽃 빙하섬, 둥근 눈집들이 모인 곳 가장자리.', story: '손바닥에 올려도 녹지 않는 눈송이. 한여름에도 시원해요.', rumor: '빙하섬 이글루 옆에 안 녹는 눈이 있대.' },
  { id: 'mitten', set: 'new', icon: '🧤', name: '탐험가의 벙어리장갑', x: 287.5, z: -161.5, where: '빙하섬 눈사람 언덕', hint: '얼음꽃 빙하섬 동쪽, 눈사람이 서 있는 언덕.', story: '처음 빙하섬에 온 탐험가가 눈사람에게 빌려주고 간 장갑 한 짝.', rumor: '빙하섬 눈사람 언덕에 장갑 한 짝이 떨어져 있대.' },
  { id: 'ember', set: 'new', icon: '🔥', name: '꺼지지 않는 불씨', x: 81, z: 281, where: '화산섬 온천 옆', hint: '불꽃 화산섬, 김이 모락모락 나는 물가.', story: '물에 담가도 꺼지지 않는 작은 불씨. 온천이 따뜻한 건 이 불씨 덕분이래요.', rumor: '화산섬 온천 옆 땅이 유난히 따뜻하대.' },
  { id: 'scale', set: 'new', icon: '🐉', name: '용의 비늘', x: 59, z: 227, where: '화산섬 흑요석 숲', hint: '불꽃 화산섬 북쪽, 검고 뾰족한 돌들 사이.', story: '화산에 용이 살았다는 옛이야기의 하나뿐인 증거. 만지면 미지근해요.', rumor: '화산섬 검은 돌 숲에서 붉은 비늘을 봤대.' },
  { id: 'lolli', set: 'new', icon: '🍭', name: '황금 막대사탕', x: -323, z: -78, where: '과자섬 막대사탕 숲', hint: '달콤 과자섬 서쪽, 키 큰 사탕들이 서 있는 숲.', story: '백 년에 하나만 열린다는 황금 사탕. 핥아도 줄지 않아요.', rumor: '과자섬 사탕 숲에 금빛 사탕이 하나 섞여 있대.' },
  { id: 'spoon', set: 'new', icon: '🥄', name: '제빵사의 은수저', x: -286, z: -107.5, where: '과자섬 과자집 골목', hint: '달콤 과자섬 남쪽, 과자로 지은 집들 뒤편.', story: '층층 케이크를 처음 구운 제빵사의 수저. 뭐든 저으면 조금 더 달아져요.', rumor: '과자섬 과자집 뒤에 은빛 수저가 떨어져 있대.' },
  { id: 'moonbell', set: 'new', icon: '🌙', name: '달토끼 은방울', x: -124.5, z: -274, where: '초승달섬 계수나무 숲', hint: '달토끼 초승달섬 남쪽, 은빛 나무들 사이.', story: '달토끼들이 떡 다 됐다고 알릴 때 흔드는 방울. 밤에만 소리가 나요.', rumor: '초승달섬 계수나무 밑에서 방울 소리가 난대.' },
  { id: 'mallet', set: 'new', icon: '🔨', name: '꼬마 떡메', x: -124, z: -320.5, where: '초승달섬 달맞이 탑 뒤', hint: '달토끼 초승달섬 언덕 위, 달맞이 탑을 돌아 북쪽으로.', story: '아기 달토끼가 처음 떡을 찧을 때 쓰던 작은 떡메.', rumor: '초승달섬 탑 뒤 언덕에 작은 망치가 있대.' },
  { id: 'tooth', set: 'new', icon: '🦷', name: '아기 공룡 이빨', x: 316, z: 90, where: '화석섬 알 둥지 옆', hint: '공룡 화석섬 동쪽, 커다란 알들이 모인 둥지 곁.', story: '아기 공룡의 첫 젖니. 베개 밑에 두면 공룡 꿈을 꿔요.', rumor: '화석섬 알 둥지 옆에 조그만 이빨이 묻혀 있대.' },
  { id: 'fern', set: 'new', icon: '🌿', name: '만 년 된 고사리 잎', x: 281.5, z: 49.5, where: '화석섬 고사리 숲', hint: '공룡 화석섬 북서쪽, 키 큰 고사리들 사이.', story: '돌이 되다 만 고사리 잎. 아직 풀 냄새가 나요.', rumor: '화석섬 고사리 숲에 돌처럼 단단한 잎이 있대.' },
];
const BY_ID = Object.fromEntries(TREASURES.map((t) => [t.id, t]));
const SET_BY_ID = Object.fromEntries(SETS.map((s) => [s.id, s]));
const GROUND = { dirt: '#8a6a48', sand: '#e3cb8c', wood: '#8a623c', cloud: '#f4f8ff' };
const RANGE = 45; // 이만큼 가까워야 반짝임이 보인다 (나침반이 있으면 두 배)
const REACH = 2.7; // 파낼 수 있는 거리

const CSS = `
#treasurePanel .panel-head { background: linear-gradient(#b0792a, #7d4f14); }
#treasurePanel .panel-head h2 small { font-size: .9rem; font-weight: 800; opacity: .9; margin-left: 6px; }
.tre-top { background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 14px; padding: 9px 12px; margin-bottom: 4px; }
.tre-top p { margin: 0; font-size: .84rem; font-weight: 600; line-height: 1.45; }
.tre-bar { height: 10px; border-radius: 6px; background: rgba(0,0,0,.12); overflow: hidden; margin-top: 7px; }
.tre-bar div { height: 100%; border-radius: 6px; background: linear-gradient(90deg, #ffd23f, #ff9a3f); }
.tre-set { display: flex; align-items: center; gap: 6px; margin: 13px 0 6px; flex-wrap: wrap; }
.tre-set b { font-size: 1rem; }
.tre-set i { font-style: normal; font-weight: 800; font-size: .85rem; color: var(--muted, #7a6a58); }
.tre-set span { margin-left: auto; font-size: .74rem; font-weight: 800; padding: 3px 8px; border-radius: 10px; background: #f1e4c4; color: #6a4a12; white-space: nowrap; }
.tre-set span.got { background: #ffd23f; color: #5a3a00; }
.tre-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.tre-tile { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; min-width: 0; aspect-ratio: 1 / .92; padding: 4px 2px; font-size: 1.55rem; line-height: 1.1; border: 2px solid var(--line, #e6d3aa); border-radius: 12px; background: #fff8e8; color: var(--ink, #3d2f22); box-shadow: 0 3px 0 var(--line, #e6d3aa); cursor: pointer; }
.tre-tile small { font-size: .6rem; font-weight: 800; line-height: 1.15; text-align: center; word-break: keep-all; overflow: hidden; max-height: 2.3em; }
.tre-tile.todo { background: #e9dfcc; border-style: dashed; box-shadow: none; filter: saturate(.4); }
.tre-tile.todo { color: #a8946e; font-weight: 900; }
.tre-tile.todo small { color: var(--muted, #7a6a58); letter-spacing: .1em; }
.tre-tile.sel { border-color: #b0792a; border-style: solid; background: #ffe9b8; box-shadow: 0 3px 0 #b0792a; filter: none; }
.tre-detail { grid-column: 1 / -1; background: #fffdf4; border: 2px solid #b0792a; border-radius: 12px; padding: 9px 11px; display: flex; flex-direction: column; gap: 4px; }
.tre-detail b { font-size: .98rem; }
.tre-detail p { margin: 0; font-size: .86rem; font-weight: 600; line-height: 1.45; }
.tre-detail small { font-size: .76rem; font-weight: 700; color: var(--muted, #7a6a58); }
.tre-detail button { align-self: flex-start; margin-top: 3px; font-size: .84rem; padding: 6px 12px; }
.tre-perks { display: flex; flex-direction: column; gap: 5px; margin-top: 4px; }
.tre-perk { display: grid; grid-template-columns: 28px 1fr auto; gap: 0 8px; align-items: center; background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 12px; padding: 6px 10px; }
.tre-perk i { font-style: normal; font-size: 1.2rem; grid-row: span 2; text-align: center; }
.tre-perk b { font-size: .9rem; grid-column: 2; }
.tre-perk small { font-size: .74rem; font-weight: 600; color: var(--muted, #7a6a58); line-height: 1.3; grid-column: 2; }
.tre-perk button { grid-row: 1 / span 2; grid-column: 3; font-size: .78rem; padding: 5px 10px; }
.banner.b-tre { font-size: 1.9rem; color: #fff1b8; text-shadow: 0 3px 0 #8a5200, 0 0 24px rgba(255,200,80,.85), 0 6px 20px rgba(0,0,0,.5); }
.banner.b-tre small { font-size: .95rem; }
@media (max-width: 720px), (max-height: 520px) { .tre-tile { font-size: 1.3rem; } .tre-grid { grid-template-columns: repeat(6, 1fr); } .tre-tile small { font-size: .55rem; } }
@media (max-width: 520px) { .tre-grid { grid-template-columns: repeat(4, 1fr); } }
`;

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const DIRS = ['북쪽', '북동쪽', '동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽'];

export function createTreasure(A) {
  const { scene, village, save, player, P, heightAt, SEA_Y, SKY, sfx, makeLabel, isTouch } = A;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  document.head.appendChild(el('style', null, CSS));

  function state() {
    const s = (save.treasure ??= {});
    s.found ??= {}; s.sets ??= {}; s.opt ??= {};
    return s;
  }
  const has = (id) => Boolean(state().found[id]);
  const count = (set = null) => TREASURES.filter((t) => (!set || t.set === set) && has(t.id)).length;
  const total = (set = null) => (set ? TREASURES.filter((t) => t.set === set).length : TREASURES.length);
  const perk = (id) => (id === 'gems' ? Boolean(state().master) : Boolean(state().sets[SETS.find((s) => s.reward.perk === id)?.id]));
  const perkOn = (id) => perk(id) && state().opt[id] !== false;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // 조금 뒤에 할 일 (게임 시간 기준이라 sim으로 돌려도 똑같이 흐른다)
  const timers = [];
  const later = (sec, fn) => timers.push({ t: sec, fn });

  // ---------- 모양: 반쯤 묻힌 작은 상자 + 가끔 반짝이는 별빛 ----------
  const starTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,170,.55)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    x.fillStyle = 'rgba(255,255,255,.95)';
    for (const [w, h] of [[30, 2.2], [2.2, 30]]) { x.beginPath(); x.ellipse(32, 32, w, h, 0, 0, Math.PI * 2); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
  const woodMat = M('#8a5a2b'); const goldMat = M('#ffc93f', { metalness: 0.5, roughness: 0.3, emissive: '#a86a00', emissiveIntensity: 0.5 });
  const shineMat = new THREE.MeshBasicMaterial({ color: '#fff3b0' });
  const bodyGeo = new THREE.BoxGeometry(0.5, 0.28, 0.34); const bandGeo = new THREE.BoxGeometry(0.07, 0.3, 0.36);
  const lidGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.5, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2); // 반원통: 둥근 쪽이 위
  const lidBandGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.07, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  const lockGeo = new THREE.BoxGeometry(0.1, 0.12, 0.04); const shineGeo = new THREE.SphereGeometry(0.15, 10, 8);
  const moundGeo = new THREE.SphereGeometry(0.62, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const moundMats = Object.fromEntries(Object.entries(GROUND).map(([k, c]) => [k, M(c, { roughness: 1 })]));

  function makeChest(t) {
    const g = new THREE.Group();
    const mound = new THREE.Mesh(moundGeo, moundMats[t.ground ?? 'dirt']); mound.scale.set(1, 0.2, 0.9); mound.receiveShadow = true; g.add(mound);
    const box = new THREE.Group(); box.position.y = 0.02; box.rotation.set(-0.1, (hash(t.id) % 628) / 100, 0.24); g.add(box);
    const body = new THREE.Mesh(bodyGeo, woodMat); body.position.y = 0.14; body.castShadow = true; box.add(body);
    for (const sx of [-0.16, 0.16]) { const b = new THREE.Mesh(bandGeo, goldMat); b.position.set(sx, 0.14, 0); box.add(b); }
    const lock = new THREE.Mesh(lockGeo, goldMat); lock.position.set(0, 0.22, 0.18); box.add(lock);
    const lid = new THREE.Group(); lid.position.set(0, 0.28, -0.17); box.add(lid);
    const top = new THREE.Mesh(lidGeo, woodMat); top.position.z = 0.17; top.castShadow = true; lid.add(top);
    for (const sx of [-0.16, 0.16]) { const b = new THREE.Mesh(lidBandGeo, goldMat); b.position.set(sx, 0, 0.17); lid.add(b); }
    const shine = new THREE.Mesh(shineGeo, shineMat); shine.position.y = 0.26; shine.scale.set(1.3, 0.5, 0.9); shine.visible = false; box.add(shine);
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: '#fff6c8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glint.position.y = 0.62; glint.renderOrder = 6; g.add(glint);
    return { g, box, lid, shine, glint };
  }

  const spots = []; // 아직 못 찾은 보물의 모양
  function build() {
    for (const t of TREASURES) {
      t.py = t.y === 'sky' ? SKY.y : (t.y ?? heightAt(t.x, t.z));
      t.seed = (hash(t.id) % 1000) / 1000 * 6.28;
      if (has(t.id)) continue;
      const m = makeChest(t); m.g.position.set(t.x, t.py, t.z); m.g.visible = false; village.add(m.g);
      spots.push({ t, ...m, anim: -1, spark: 0, label: null });
    }
  }
  function removeSpot(s) {
    village.remove(s.g); s.glint.material.dispose();
    if (s.label) { scene.remove(s.label); s.label.material.map?.dispose(); s.label.material.dispose(); }
    const i = spots.indexOf(s); if (i >= 0) spots.splice(i, 1);
  }

  // ---------- 찾기 ----------
  function dig(s) {
    const t = s.t;
    if (has(t.id) || s.anim >= 0) return false;
    const st = state(); const S = SET_BY_ID[t.set]; const first = count() === 0;
    st.found[t.id] = save.day;
    s.anim = 0;
    P.facing = Math.atan2(t.x - player.position.x, t.z - player.position.z);
    sfx.chest();
    A.addCoins(S.coins); A.gainXp(S.xp);
    A.banner(`💎 보물 발견! ${t.icon} ${t.name}`, `보물 도감 ${count()}/${total()} · ✨+${S.coins}`, 'tre');
    if (first) later(2.8, () => A.toast(`📖 ${isTouch ? '🎒 가방 → 💎 보물 도감' : '보물 도감(G)'}에서 찾은 보물과 남은 힌트를 볼 수 있어요.`));
    if (!st.sets[S.id] && count(S.id) === total(S.id)) later(3.3, () => finishSet(S));
    A.persist(); refresh();
    return true;
  }
  function finishSet(S) {
    const st = state();
    if (st.sets[S.id]) return;
    st.sets[S.id] = save.day;
    A.addCoins(S.reward.coins); sfx.levelUp();
    for (const [name, qty] of Object.entries(S.reward.items ?? {})) A.addItem(name, qty, true);
    A.banner(`🎁 ${S.icon} ${S.name} 보물 완성!`, S.reward.text, 'tre');
    A.burst(player.position.clone().add(V(0, 2.4, 0)), '#ffd23f', 30, 8);
    A.ringFx(player.position.clone(), '#ffd23f', 7);
    if (SETS.every((x) => st.sets[x.id]) && !st.master) later(3.4, master);
    A.persist(); refresh();
  }
  function master() {
    const st = state();
    if (st.master) return;
    st.master = save.day;
    A.addCoins(MASTER.coins); sfx.levelUp(); sfx.quest();
    A.banner('👑 전설의 보물 사냥꾼', `보물 ${total()}개를 모두 찾았어요! ${MASTER.text}`, 'tre');
    for (let i = 0; i < 4; i++) later(i * 0.4, () => A.burst(player.position.clone().add(V((Math.random() - 0.5) * 6, 3 + Math.random() * 3, (Math.random() - 0.5) * 6)), ['#ff5f7a', '#5fa8ff', '#5fe08a', '#ffd23f'][i], 22, 8));
    A.persist(); refresh();
  }

  // E 안내: 가까운 반짝임
  function targets(x, z, consider) {
    const py = player.position.y;
    for (const s of spots) {
      if (s.anim >= 0) continue;
      const t = s.t; const d = Math.hypot(t.x - x, t.z - z);
      if (d < REACH && Math.abs(py - t.py) < (t.sea ? 3.8 : 2.4)) consider(d - 1.4, { kind: 'treasure', pos: { x: t.x, y: t.py + 1.5, z: t.z }, run: () => dig(s), label: '✨ 반짝이는 곳 파 보기' });
    }
  }

  // ---------- 보상 꾸밈: 반짝이 발자국, 보석 고리 ----------
  const TRAIL_N = 40;
  const trail = { pts: null, life: new Float32Array(TRAIL_N), i: 0, t: 0, last: V(0, 0, 0) };
  function trailBuild() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 3), 3));
    trail.pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: starTex, size: 0.55, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    trail.pts.frustumCulled = false; scene.add(trail.pts);
  }
  function trailStep(dt) {
    const on = perkOn('trail');
    if (!on && !trail.pts) return;
    if (!trail.pts) trailBuild();
    const pos = trail.pts.geometry.attributes.position; const col = trail.pts.geometry.attributes.color;
    const p = player.position; const sp = Math.hypot(p.x - trail.last.x, p.z - trail.last.z) / Math.max(dt, 1e-4);
    trail.last.copy(p); trail.t -= dt;
    if (on && sp > 3.5 && sp < 40 && P.onGround && !P.ride && !A.diving() && trail.t <= 0) {
      trail.t = 0.07; const i = trail.i; trail.i = (i + 1) % TRAIL_N;
      pos.setXYZ(i, p.x + (Math.random() - 0.5) * 0.5, p.y + 0.12 + Math.random() * 0.25, p.z + (Math.random() - 0.5) * 0.5); trail.life[i] = 1;
    }
    let any = false;
    for (let i = 0; i < TRAIL_N; i++) {
      const k = Math.max(0, trail.life[i] -= dt * 1.1); if (k > 0) any = true;
      col.setXYZ(i, k, k * 0.82, k * 0.35); pos.setY(i, pos.getY(i) + dt * 0.35);
    }
    pos.needsUpdate = true; col.needsUpdate = true; trail.pts.visible = any;
  }
  const gems = { g: null };
  function gemsStep(t) {
    const on = perkOn('gems');
    if (!on) { if (gems.g) gems.g.visible = false; return; }
    if (!gems.g) {
      gems.g = new THREE.Group(); const geo = new THREE.OctahedronGeometry(0.11, 0);
      for (const c of ['#ff5f7a', '#5fa8ff', '#5fe08a']) { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.1, roughness: 0.2 })); m.scale.y = 1.5; gems.g.add(m); }
      scene.add(gems.g);
    }
    gems.g.visible = player.visible !== false;
    gems.g.position.copy(player.position);
    gems.g.children.forEach((m, i) => { const a = t * 1.5 + i * 2.094; m.position.set(Math.cos(a) * 0.85, 1.25 + Math.sin(t * 2 + i * 2) * 0.16, Math.sin(a) * 0.85); m.rotation.y = t * 2.2 + i; });
  }

  // ---------- 매 프레임 ----------
  let pingCd = 0;
  function update(dt, tm) {
    pingCd -= dt;
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
    trailStep(dt); gemsStep(tm);
    if (P.area !== 'city') return;
    const p = player.position; const range = RANGE * (perk('compass') ? 2 : 1); const night = A.isNight() ? 1.25 : 1;
    for (let i = spots.length - 1; i >= 0; i--) {
      const s = spots[i]; const t = s.t;
      if (s.anim >= 0) { animate(s, dt); continue; }
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      s.g.visible = d < 150;
      if (!s.g.visible) continue;
      // 별빛: 4초에 한 번쯤 반짝 하고, 가까울수록 또렷하다
      const k = Math.min(1, Math.max(0, (range - d) / 12));
      const tw = Math.pow(Math.max(0, Math.sin(tm * 1.6 + t.seed)), 8);
      const near = Math.min(1, Math.max(0, (14 - d) / 8));
      s.glint.material.opacity = k * Math.min(1, 0.12 + near * 0.3 + tw) * 0.95;
      const sc = (0.45 + tw * 1.25 + near * 0.25) * night * (1 + Math.min(1.6, d / 30)); s.glint.scale.set(sc, sc, 1);
      s.glint.material.rotation = tm * 0.6 + t.seed;
      // 가까이 가면 금빛 가루가 피어오른다
      if (d < 9 && Math.abs(p.y - t.py) < 8) { s.spark -= dt; if (s.spark <= 0) { s.spark = 0.5 + Math.random() * 0.4; A.burst(V(t.x + (Math.random() - 0.5) * 0.5, t.py + 0.35, t.z + (Math.random() - 0.5) * 0.5), '#ffe9a0', 2, 1.7); } }
      // 근처에 오면 하루에 한 번 "띠링" (도감 없이도 눈치챌 수 있게)
      if (d < 15 && Math.abs(p.y - t.py) < 6 && t.pingDay !== save.day && pingCd <= 0 && A.canAct() && !P.ride && A.introduced?.() !== false) { t.pingDay = save.day; pingCd = 20; sfx.crystal(); A.toast('✨ 가까운 곳에서 뭔가 반짝여요.'); }
    }
  }
  // 파낸 뒤: 상자가 솟아 뚜껑이 열리고, 보물 이름이 떠오른 다음 사라진다
  function animate(s, dt) {
    const t = s.t; const a0 = s.anim; s.anim += dt; const a = s.anim;
    const up = Math.min(1, a / 0.45); const e = 1 - (1 - up) * (1 - up);
    s.g.visible = true;
    s.box.position.y = 0.02 + e * 0.42; s.box.rotation.x = -0.1 * (1 - e); s.box.rotation.z = 0.24 * (1 - e);
    s.lid.rotation.x = -2.0 * Math.min(1, Math.max(0, (a - 0.25) / 0.3));
    s.shine.visible = a > 0.3;
    s.glint.material.opacity = Math.max(0, 1 - a / 1.2); s.glint.scale.setScalar(1.2 + a * 3);
    if (a0 < 0.45 && a >= 0.45) {
      const top = V(t.x, t.py + 0.8, t.z);
      sfx.quest(); A.burst(top, '#ffe68a', 22, 6); A.burst(top, '#ffffff', 8, 8); A.ringFx(V(t.x, t.py, t.z), '#ffd23f', 4.5);
      s.label = makeLabel(`${t.icon} ${t.name}`, '#fff6c8', 'rgba(60,34,6,0.78)');
      s.label.scale.set(2.8, 0.7, 1); s.label.position.set(t.x, t.py + 1.5, t.z); s.label.renderOrder = 13; scene.add(s.label);
    }
    if (s.label) { s.label.position.y = t.py + 1.5 + Math.min(1, (a - 0.45) / 0.8) * 1.1; s.label.material.opacity = Math.min(1, Math.max(0, (3.1 - a) / 0.5)); }
    if (a > 2.7) s.g.scale.setScalar(Math.max(0.01, 1 - (a - 2.7) / 0.4));
    if (a > 3.1) removeSpot(s);
  }

  // ---------- 근처까지 안내 ----------
  const blocked = (x, z) => A.colliders().some((c) => !c.off && !(c.ref && !c.ref.alive) && (c.hw !== undefined ? Math.abs(x - c.x) < c.hw + 0.6 && Math.abs(z - c.z) < c.hd + 0.6 : Math.hypot(x - c.x, z - c.z) < c.r + 0.6));
  function pinSpot(t) {
    if (t.pin) return { x: t.pin[0], z: t.pin[1] };
    if (t.sea || t.y === 'sky') return { x: t.x, z: t.z }; // 바닷속·하늘섬은 가는 것부터가 모험이라 그 자리를 가리킨다
    const h = hash(`pin${t.id}`); const a0 = (h % 628) / 100; const r = 6 + (h % 31) / 10;
    for (let i = 0; i < 12; i++) {
      const a = a0 + i * 0.524; const x = t.x + Math.cos(a) * r; const z = t.z + Math.sin(a) * r;
      if (heightAt(x, z) > SEA_Y + 0.2 && Math.abs(heightAt(x, z) - t.py) < 3.5 && !blocked(x, z)) return { x, z };
    }
    return { x: t.x, z: t.z };
  }
  function guide(id) {
    const t = BY_ID[id]; if (!t || has(id)) return false;
    A.setPin({ name: '보물 단서', emoji: '💎', ...pinSpot(t) });
    A.toast(`💎 ${t.hint}`);
    toggle(false);
    return true;
  }

  // ---------- 이웃이 아는 소문 (날마다, 이웃마다 다르다) ----------
  function rumor(npc) {
    const left = TREASURES.filter((t) => !has(t.id));
    if (!left.length) return null;
    const cityLeft = left.filter((t) => t.set === 'city'); const pool = cityLeft.length ? cityLeft : left;
    return pool[hash(`${npc?.id ?? ''}:${save.day}`) % pool.length].rumor;
  }
  const summary = (npc) => ({ found: `${count()}/${total()}`, rumor: rumor(npc) });

  // ---------- 보물 도감 ----------
  let sel = null;
  const panel = el('aside', 'panel side-panel hidden'); panel.id = 'treasurePanel';
  const head = el('div', 'panel-head'); const h2 = el('h2', null, '💎 보물 도감'); const cnt = el('small'); h2.appendChild(cnt);
  const xBtn = el('button', 'x', '✕'); xBtn.type = 'button'; xBtn.addEventListener('click', () => toggle(false));
  head.append(h2, xBtn); const body = el('div'); panel.append(head, body);
  document.body.appendChild(panel);
  // 가방 메뉴에 단추 하나
  const menu = document.querySelector('#invPanel .inv-menu');
  if (menu) {
    const b = el('button', 'mbtn', '💎'); b.type = 'button'; b.id = 'treasureBtn'; b.appendChild(el('span', null, '보물 도감'));
    b.addEventListener('click', () => toggle());
    const mapBtn = document.getElementById('mapBtn');
    if (mapBtn) mapBtn.after(b); else menu.appendChild(b);
  }
  const isOpen = () => !panel.classList.contains('hidden');
  function toggle(show) { A.togglePanel('treasurePanel', show); if (isOpen()) { sel = null; renderBook(); } }
  function refresh() { if (isOpen()) renderBook(); }
  function whereFrom(t) {
    const p = player.position; const d = Math.hypot(t.x - p.x, t.z - p.z);
    const dir = DIRS[Math.round(((Math.atan2(t.x - p.x, -(t.z - p.z)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
    return d < 20 ? '바로 근처예요!' : `여기서 ${dir}으로 약 ${Math.round(d / 10) * 10}m`;
  }
  function renderBook() {
    const st = state(); const n = count(); const N = total();
    cnt.textContent = `${n}/${N}`;
    body.replaceChildren();
    const top = el('div', 'tre-top');
    top.appendChild(el('p', null, st.master && n === N ? '👑 보물을 모두 찾았어요. 전설의 보물 사냥꾼!' : n === 0 ? `마을과 섬 곳곳에 보물 ${N}개가 숨어 있어요. ✨ 반짝이는 곳을 찾아 ${isTouch ? '말풍선을 눌러' : 'E로'} 파 보세요.` : '? 칸을 누르면 힌트가 나와요. 이웃에게 "보물" 소문을 물어봐도 좋아요.'));
    const bar = el('div', 'tre-bar'); const f = el('div'); f.style.width = `${(n / N) * 100}%`; bar.appendChild(f); top.appendChild(bar);
    body.appendChild(top);
    for (const S of SETS) {
      const list = TREASURES.filter((t) => t.set === S.id);
      const hd = el('div', 'tre-set');
      hd.append(el('b', null, `${S.icon} ${S.name}`), el('i', null, `${count(S.id)}/${list.length}`), el('span', st.sets[S.id] ? 'got' : null, st.sets[S.id] ? `✅ ${S.reward.text}` : `🎁 다 모으면 ${S.reward.text}`));
      body.appendChild(hd);
      const grid = el('div', 'tre-grid');
      for (const t of list) {
        const got = has(t.id);
        const b = el('button', `tre-tile ${got ? 'found' : 'todo'}${sel === t.id ? ' sel' : ''}`, got ? t.icon : '?'); b.type = 'button';
        b.title = got ? t.name : '아직 못 찾은 보물';
        b.appendChild(el('small', null, got ? t.name : '???'));
        b.addEventListener('click', () => { sel = sel === t.id ? null : t.id; renderBook(); });
        grid.appendChild(b);
      }
      const t = list.find((x) => x.id === sel);
      if (t) {
        const d = el('div', 'tre-detail');
        if (has(t.id)) d.append(el('b', null, `${t.icon} ${t.name}`), el('p', null, t.story), el('small', null, `📍 ${t.where} · ${st.found[t.id]}일차에 발견`));
        else {
          d.append(el('b', null, '🔎 아직 못 찾은 보물'), el('p', null, t.hint));
          if (perk('compass') && P.area === 'city') d.appendChild(el('small', null, `🧭 ${whereFrom(t)}`));
          const go = el('button', null, '📍 근처까지 안내'); go.type = 'button'; go.addEventListener('click', () => guide(t.id)); d.appendChild(go);
        }
        grid.appendChild(d);
      }
      body.appendChild(grid);
    }
    const mine = Object.keys(PERKS).filter(perk);
    if (mine.length || !st.master) {
      const hd = el('div', 'tre-set');
      hd.append(el('b', null, '👑 전부 모으면'), el('span', st.master ? 'got' : null, st.master ? `✅ ${MASTER.text}` : `🎁 ${MASTER.text}`));
      body.appendChild(hd);
    }
    if (mine.length) {
      const box = el('div', 'tre-perks');
      for (const id of mine) {
        const K = PERKS[id]; const row = el('div', 'tre-perk');
        row.append(el('i', null, K.icon), el('b', null, K.name));
        if (K.toggle) { const on = st.opt[id] !== false; const b = el('button', on ? null : 'ghost', on ? '켜짐' : '꺼짐'); b.type = 'button'; b.addEventListener('click', () => { st.opt[id] = !on; A.persist(); renderBook(); }); row.appendChild(b); }
        row.appendChild(el('small', null, K.desc));
        box.appendChild(row);
      }
      body.appendChild(box);
    }
  }

  build();
  return {
    update, targets, toggle, rumor, summary, guide, renderBook,
    // 테스트·확인용
    list: TREASURES, spots, state, has, count, total, pinSpot,
    find(id) { const s = spots.find((x) => x.t.id === id); return s ? dig(s) : false; },
  };
}
