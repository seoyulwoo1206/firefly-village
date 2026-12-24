// v5.30 미션을 레벨 구간 네 개(장)로 다시 짠다.
// 한 장에는 필수 미션 줄 하나가 있고, 그 안에 "새 장소 1곳 · 새 재미 1개 · 보스 1마리"만 들어간다.
// 장의 끝은 이미 있는 칭호 승급(성실한 주민 · 동네 유명인 · 마을의 별 · 반딧불 영웅)이다.
// 나머지 예전 미션은 선택 미션(side)으로 내려간다. 예전 미션 id는 그대로 써서 끝낸 기록이 이어진다.
// 이야기: 길잡이 반딧불 네 마리가 사라졌고, 장의 보스를 잡을 때마다 한 마리씩 돌아온다. 안내는 요정 루미.
// 이 파일에는 three.js도 화면도 없다. data.js도 직접 부르지 않고 QUESTS를 받아서 쓴다(모듈이 두 벌 불리지 않게).

export const CHAPTERS = [
  { n: 1, name: '새 주민', lv: [1, 5], fly: '초롱이', place: '반짝 놀이섬', fun: '날마다 행사', boss: '이끼 골렘',
    intro: '요정 루미: 길잡이 반딧불 네 마리가 사라져서 밤이 어두워졌어! 첫째 초롱이는 이끼 동굴 깊은 곳에 있대.',
    back: '이끼 골렘이 품고 있던 초롱이가 돌아왔어요. 밤의 반딧불이 늘어나요.' },
  { n: 2, name: '친구와 떠나는 모험', lv: [6, 10], fly: '포롱이', place: '방울버섯 섬', fun: '펫', boss: '왕 방울버섯',
    intro: '요정 루미: 둘째 포롱이는 포자 빛에 홀려 방울버섯 섬으로 갔대. 혼자 가지 말고 동물 친구랑 같이 가!',
    back: '포자 빛에 홀려 있던 포롱이가 돌아왔어요. 밤이 한 뼘 더 밝아졌어요.' },
  { n: 3, name: '옛 유적의 보물', lv: [11, 15], fly: '금롱이', place: '노을 모래섬', fun: '숨은 보물찾기', boss: '황금 쇠똥왕',
    intro: '요정 루미: 셋째 금롱이를 황금 쇠똥왕이 보물인 줄 알고 굴려 갔대. 옛 등불지기가 숨긴 보물이 길을 알려 줄 거야.',
    back: '황금 쇠똥왕이 굴려 간 금롱이가 돌아왔어요. 이제 한 마리 남았어요.' },
  { n: 4, name: '하늘 끝까지', lv: [16, 20], fly: '별롱이', place: '구름 하늘섬', fun: '별자리 찾기', boss: '폭풍 수호자',
    intro: '요정 루미: 막내 별롱이는 바람에 날려 구름 위까지 올라갔대. 별자리를 보면 어디 있는지 알 수 있어!',
    back: '폭풍 속에 갇혀 있던 별롱이가 돌아왔어요. 길잡이 반딧불 네 마리가 다 모였어요!' },
];
export const FINALE = { title: '🔆 반딧불 마을의 밤이 다시 환해졌어요', sub: '길잡이 반딧불 네 마리가 모두 돌아왔어요. 밤 광장 분수에 가 보세요.' };

// 장마다 한 번씩만 소개하는 네 가지 (그 장의 "새 재미")
export const INTROS = {
  event: { icon: '📅', title: '새 재미: 날마다 행사', sub: (touch) => `낮과 밤에 하나씩 열려요. ${touch ? '가방의 📅 행사 달력' : 'O 키(행사 달력)'}에서 오늘 행사를 봐요.` },
  pet: { icon: '🐾', title: '새 재미: 동물 친구', sub: () => '달맞이 공원 서쪽 꼬리별 쉼터에서 입양해요. 같이 다니면 선물을 물어 와요.' },
  treasure: { icon: '💎', title: '새 재미: 숨은 보물찾기', sub: (touch) => `땅에서 반짝이는 곳을 파요. ${touch ? '가방의 💎 보물 도감' : 'G 키(보물 도감)'}에 힌트가 있어요.` },
  stars: { icon: '🔭', title: '새 재미: 별자리 찾기', sub: () => '밤에 달맞이 공원 망원경으로 진짜 밤하늘의 별자리를 찾아요.' },
};
export const ROLE_ICON = { place: '🧭', fun: '🎉', boss: '👑', end: '🏅' };
export const ROLE_NAME = { place: '새 장소', fun: '새 재미', boss: '보스', end: '마무리' };
// 장의 보스 (kill 미션의 target) → 던전 id. 이미 정복한 던전이면 그 미션은 바로 끝난다
export const CH_BOSS_OF = { 'shroom:king': 'spore', 'beetle:gold': 'tomb', 'golem:sky': 'sky', 'slime:captain': 'cove', 'golem:wind': 'gale', 'spider:lava': 'magma' };
// 3장 "모래섬 유적의 보물": 노을 모래섬에 묻힌 보물 (js/treasure.js의 id)
export const DUNE_TREASURES = ['jar', 'ring', 'amber'];

// QUESTS(data.js)를 받아 필수 줄(MAIN)과 선택 줄(SIDE)을 만든다. powerGoal: 구름 신전 권장 전투력
export function buildQuestLine(QUESTS, powerGoal) {
  const byId = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
  const old = (id, ch, over = {}) => ({ ...byId[id], ch, ...over });
  const neu = (id, ch, title, desc, type, need, reward, over = {}) => ({ id, ch, title, desc, type, need, reward, ...over });
  const MAIN = [
    // ---------- 1장 Lv 1~5 · 새 주민: 놀이섬 / 행사 / 이끼 골렘 ----------
    old('hall', 1), old('cave', 1), old('slime', 1), old('hello', 1), old('job', 1), old('smith', 1),
    neu('c1_isle', 1, '배 타고 반짝 놀이섬에서 놀이기구 타기', '⚓ 항구에서 배를 타고 🎡 놀이섬으로. 놀이기구 앞에서 E', 'ride', 1, { coins: 60, xp: 40 }, { role: 'place', isle: 'fun' }),
    neu('c1_event', 1, '오늘의 행사에 한 번 참여하기', '낮과 밤에 하나씩 열려요. 📅 행사 달력에서 오늘 행사 보기', 'event', 1, { coins: 40, xp: 30 }, { role: 'fun', intro: 'event' }),
    old('golem', 1, { role: 'boss', desc: '이끼 동굴 3층. 초롱이를 품고 있대요. 큰 원은 점프·구르기로' }),
    neu('c1_rank', 1, '"성실한 주민" 칭호 받기', '레벨과 능력치를 올리고 🏛️ 마을 회관에서 승급', 'rank', 1, { coins: 80, xp: 60 }, { role: 'end', goal: 'cityhall' }),
    // ---------- 2장 Lv 6~10 · 친구와 떠나는 모험: 방울버섯 섬 / 펫 / 왕 방울버섯 ----------
    old('skill', 2, { title: '기술 하나 배워서 칸에 끼우기' }),
    neu('c2_pet', 2, '꼬리별 쉼터에서 동물 친구 입양하기', '달맞이 공원 서쪽 🐾 꼬리별 쉼터. 강아지·토끼는 ✨250', 'pet', 1, { coins: 50, xp: 60 }, { role: 'fun', intro: 'pet' }),
    old('isletreasure', 2, { title: '방울버섯 섬에서 섬 보물 상자 열기', desc: '⚓ 항구에서 🍄 방울버섯 섬으로. 큰 버섯을 밟고 올라가요', type: 'chestAt', target: 'shroom', role: 'place', isle: 'shroom' }),
    neu('c2_gear', 2, '검과 갑옷을 합쳐 3단계까지 올리기', '⚒️ 쿵쿵 대장간. 강철 검 1 + 가죽 조끼 1 + 하나 더. 재료는 던전에서 나와요', 'gear', 3, { coins: 40, xp: 60 }, { goal: 'smith' }),
    neu('c2_boss', 2, '포자 굴의 왕 방울버섯 물리치기', '방울버섯 섬 포자 굴 3층 (Lv 6부터). 포롱이가 거기 있대요', 'kill', 1, { coins: 160, xp: 260 }, { target: 'shroom:king', role: 'boss', goal: 'gate:spore' }),
    old('rank', 2, { role: 'end' }),
    // ---------- 3장 Lv 11~15 · 옛 유적의 보물: 노을 모래섬 / 보물찾기 / 황금 쇠똥왕 ----------
    neu('c3_gear', 3, '검과 갑옷을 합쳐 5단계까지 올리기', '⚒️ 쿵쿵 대장간. 불꽃 검이나 서리 갑옷쯤이면 돼요', 'gear', 5, { coins: 60, xp: 100 }, { goal: 'smith' }),
    neu('c3_treasure', 3, '숨은 보물 3개 찾기', '땅에서 반짝이는 곳을 파요. 💎 보물 도감에 힌트가 있어요', 'treasure', 3, { coins: 120, xp: 160 }, { role: 'fun', intro: 'treasure' }),
    neu('c3_isle', 3, '노을 모래섬 유적에서 숨은 보물 1개 찾기', '⚓ 항구에서 🏜️ 노을 모래섬으로. 기둥 유적·피라미드·선인장 골짜기', 'treasureAt', 1, { coins: 120, xp: 180 }, { role: 'place', isle: 'dune' }),
    neu('c3_boss', 3, '모래 무덤의 황금 쇠똥왕 물리치기', '노을 모래섬 모래 무덤 3층 (Lv 11부터). 금롱이를 굴려 갔대요', 'kill', 1, { coins: 280, xp: 460 }, { target: 'beetle:gold', role: 'boss', goal: 'gate:tomb' }),
    neu('c3_rank', 3, '"마을의 별" 칭호 받기', '레벨과 능력치를 올리고 🏛️ 마을 회관에서 승급', 'rank', 3, { coins: 200, xp: 300 }, { role: 'end', goal: 'cityhall' }),
    // ---------- 4장 Lv 16~20 · 하늘 끝까지: 구름 하늘섬 / 별자리 / 폭풍 수호자 ----------
    neu('c4_skills', 4, '기술 세 칸을 모두 채우기', '도장·도서관·체육관에서 배워 ✨ 기술 창에서 끼워요', 'loadout', 3, { coins: 100, xp: 200 }),
    neu('c4_stars', 4, '망원경으로 별자리 3개 찾기', '밤에 달맞이 공원 🔭 망원경. 별롱이가 있는 쪽을 알려 준대요', 'constel', 3, { coins: 150, xp: 220 }, { role: 'fun', intro: 'stars' }),
    neu('c4_sky', 4, '비행기를 몰고 구름 하늘섬에 내리기', '⚓ 항구에서 ✈️ 비행기. 구름 위 착륙장 근처에서 E로 자동 착륙', 'isleSeen', 1, { coins: 200, xp: 300 }, { target: 'sky', role: 'place', isle: 'sky' }),
    neu('c4_power', 4, `전투력 ${powerGoal}까지 올리기`, '폭풍 수호자와 맞설 준비예요. 장비 강화와 능력치 훈련으로', 'power', powerGoal, { coins: 150, xp: 250 }, { goal: 'smith' }),
    neu('c4_boss', 4, '구름 신전의 폭풍 수호자 물리치기', '구름 하늘섬 신전 3층 (Lv 20부터). 별롱이가 갇혀 있어요', 'kill', 1, { coins: 500, xp: 800 }, { target: 'golem:sky', role: 'boss', goal: 'gate:sky' }),
    neu('c4_rank', 4, '"반딧불 영웅" 칭호 받기', '레벨과 능력치를 올리고 🏛️ 마을 회관에서 승급', 'rank', 4, { coins: 1000, xp: 500, items: { '달빛 조각': 3 } }, { role: 'end', goal: 'cityhall' }),
  ];
  const side = (q) => ({ ...q, side: true });
  const SIDE = [
    // 1장: 동네 생활
    ...['eat', 'bank', 'gym', 'wood', 'study', 'bounty', 'outfit', 'hut'].map((id) => side(old(id, 1))),
    side(neu('s1_fish', 1, '물고기 한 마리 낚기', '달맞이 공원 연못이나 남쪽 부두에서 E', 'fish', 1, { coins: 15, xp: 20 }, { obj: 'fish' })),
    side(neu('s1_parkour', 1, '파쿠르 놀이터 완주하기', '공원 서쪽 🏃 파쿠르 놀이터. 끝까지 가면 번개 머리띠', 'parkour', 1, { coins: 30, xp: 40 }, { obj: 'parkour' })),
    // 2장: 큰 섬의 다른 보스와 이웃
    ...['sewer', 'ember', 'frost', 'friends', 'custom'].map((id) => side(old(id, 2))),
    side(neu('s2_pirate', 2, '해적 소굴의 선장 슬라임 물리치기', '⚓ 항구에서 🏴‍☠️ 해골 해적섬으로 (Lv 8부터)', 'kill', 1, { coins: 180, xp: 280 }, { target: 'slime:captain', goal: 'gate:cove' })),
    // 3장
    ...['light', 'isles', 'villa'].map((id) => side(old(id, 3))),
    side(neu('s3_pearl', 3, '산호 바다에서 진주 하나 캐기', '배를 직접 몰고 🤿 부표로 가서 잠수해요', 'gather', 1, { coins: 80, xp: 120 }, { target: '진주', obj: 'gather:진주' })),
    // 4장
    side(old('villa3', 4)),
    side(neu('s4_gale', 4, '바람 탑의 바람 골렘 물리치기', '⚓ 항구에서 🌸 바람꽃 언덕섬으로 (Lv 16부터)', 'kill', 1, { coins: 320, xp: 520 }, { target: 'golem:wind', goal: 'gate:gale' })),
    side(neu('s4_magma', 4, '화산 심장의 불꽃 여왕거미 물리치기', '⚓ 항구에서 🌋 불꽃 화산섬으로 (Lv 18부터)', 'kill', 1, { coins: 400, xp: 640 }, { target: 'spider:lava', goal: 'gate:magma' })),
  ];
  return { MAIN, SIDE, BY_ID: Object.fromEntries([...MAIN, ...SIDE].map((q) => [q.id, q])) };
}

// 지금 장: 필수 미션이 남은 첫 장. 다 끝냈으면 null
export function chapterOf(MAIN, done) {
  const q = MAIN.find((m) => !done.includes(m.id));
  return q ? q.ch : null;
}
// 돌아온 길잡이 반딧불 수 = 끝낸 장 보스 미션 수
export const fliesBack = (MAIN, done) => MAIN.filter((m) => m.role === 'boss' && done.includes(m.id)).length;
