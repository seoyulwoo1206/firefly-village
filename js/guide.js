// 도시 안내: 주민이 길·물건·방법을 답할 때 근거로 삼는 사실을 게임 데이터에서 만든다.
// 던전(data.js DUNGEONS + world.js GATES)·섬(world.js ISLANDS)·가게(city.js BUILDINGS, data.js GOODS·MEALS)·
// 행사(events.js EVENTS)·펫(pets.js PET_KINDS)·기술(skills.js SKILLS)을 늘리면 여기는 고치지 않아도 안내에 들어간다.
// 플레이어 레벨에 맞는 곳만 자세히 적고, 아직 먼 곳은 이름과 레벨만 적어서 길이를 줄인다.
// Claude에게 주는 글(guideText·worldText·eventsText)과 체험 모드 주민의 답(guideAnswer)이 같은 사실을 쓴다.
import { DUNGEONS, MON_BASE, MON_VAR, ITEM_SOURCE, GOODS, MEALS, STATS, MAP_LABELS, zoneAt } from './data.js?v=5.30';
import { GATES, ISLANDS, HARBORS, SKY, REEF, landOf, islandById } from './world.js?v=5.30';
import { PLACES } from './city.js?v=5.30';
import { EVENTS, eventsOn } from './events.js?v=5.30';
import { PET_KINDS, PET_SHELTER } from './pets.js?v=5.30';
import { SKILLS, SCHOOLS, LEARNABLE, SLOT_KEYS } from './skills.js?v=5.30';

export const AHEAD = 2; // 내 레벨보다 이만큼 높은 곳까지 자세히 알려 준다
export const BEHIND = 5; // 내 레벨보다 이만큼 낮은 곳까지 자세히 알려 준다 (더 낮은 곳은 어디 있는지만)

const DIRS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
// 광장(0, 0)에서 본 방향. 지도 위쪽(-z)이 북쪽이다
export const dirOf = (x, z) => DIRS[(Math.round(Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8];
const monName = (key) => MON_VAR[key]?.name ?? MON_BASE[String(key).split(':')[0]]?.name ?? '';
const uniq = (a) => [...new Set(a.filter(Boolean))];
const hours = (open) => (open ? `${open[0]}~${open[1]}시` : '');
// 여는 시각 [열기, 닫기]. 닫는 시각이 더 작으면 자정을 넘겨서 연다
const isOpenAt = ([from, to], h) => (from <= to ? h >= from && h < to : h >= from || h < to);
const closeAt = ([from, to]) => (to <= from ? to + 24 : to);
const nearestHarborTo = (x, z) => HARBORS.reduce((b, H) => (Math.hypot(H.land.x - x, H.land.z - z) < Math.hypot(b.land.x - x, b.land.z - z) ? H : b));
const PLACE_BY_NAME = Object.fromEntries(Object.values(PLACES).map((p) => [p.name, p]));

// ---------- 게임 데이터 → 안내 항목 ----------
// 던전: 입구(GATES)가 있는 곳만. 하늘섬의 던전은 SKY.gate가 입구다
export const DUNGEON_GUIDE = Object.entries(DUNGEONS).map(([id, T]) => {
  const g = id === SKY.id ? SKY.gate : GATES[id];
  if (!g) return null; // 입구가 없는 곳(도장 수련장)은 던전 안내에 넣지 않는다
  const isle = id === SKY.id ? SKY : islandById(landOf(g.x, g.z));
  return {
    kind: 'dungeon', id, name: T.name, lv: T.lv, isle: isle?.name ?? '',
    where: isle ? isle.name : `큰 섬 ${zoneAt(g.x, g.z)}(광장에서 ${dirOf(g.x, g.z)}쪽)`,
    boss: monName(T.boss), dig: T.node?.item ?? '', drop: T.drop ?? '', warn: T.hazard ? T.intro.replace(/^\S+\s/, '') : '',
  };
}).filter(Boolean).sort((a, b) => a.lv - b.lv);

// 섬: 배로 가는 섬들 + 비행기로 가는 하늘섬. items: 그 섬(이나 섬의 명소)에서 구하는 물건
export const ISLE_GUIDE = [
  ...ISLANDS.map((I) => {
    const duns = DUNGEON_GUIDE.filter((d) => d.isle === I.name);
    const spots = new Set([I.name, ...I.pois.map((p) => p.name)]);
    return {
      kind: 'isle', id: I.id, name: I.name, desc: I.desc, dir: dirOf(I.x, I.z), harbor: nearestHarborTo(I.land.x, I.land.z).name, by: '배',
      dungeons: duns, lv: duns.length ? Math.min(...duns.map((d) => d.lv)) : 0, pois: I.pois.map((p) => p.name),
      items: Object.entries(ITEM_SOURCE).filter(([, s]) => spots.has(s.go)).map(([k]) => k),
    };
  }),
  (() => {
    const duns = DUNGEON_GUIDE.filter((d) => d.isle === SKY.name);
    return { kind: 'isle', id: SKY.id, name: SKY.name, desc: '하늘에 떠 있는 섬', dir: dirOf(SKY.x, SKY.z), harbor: nearestHarborTo(SKY.x, SKY.z).name, by: '비행기', dungeons: duns, lv: duns.length ? Math.min(...duns.map((d) => d.lv)) : SKY.lv, pois: [], items: [] };
  })(),
].sort((a, b) => a.lv - b.lv);

// 가게와 시설: 남의 집은 빼고, 여는 시각·하는 일(about)·파는 물건(GOODS·MEALS)·배우는 기술(skills.js)을 모은다
export const PLACE_GUIDE = Object.values(PLACES).filter((p) => !p.home || p.id === 'home').map((p) => {
  const school = SCHOOLS.find((s) => s.at === p.id);
  const learn = LEARNABLE.filter((id) => SKILLS[id].at === p.id);
  return {
    kind: 'place', id: p.id, name: p.name, zone: zoneAt(p.x, p.z), open: p.open, about: p.about ?? '',
    sells: [...(GOODS[p.id] ?? []).map(([n, c]) => [n, c]), ...(MEALS[p.id] ?? []).map((m) => [m.name, m.price])],
    school: school && learn.length ? `${school.name} 기술 ${learn.length}가지 배우기` : '',
  };
});
const SHELTER = { kind: 'shelter', id: 'shelter', name: PET_SHELTER.name, where: PET_SHELTER.where };
// 섬의 명소(관람차, 별장 터…): 어느 섬에 있는지 알려 줄 때 쓴다
const POI_GUIDE = ISLANDS.flatMap((I) => I.pois.map((p) => ({ kind: 'poi', name: p.name, isle: I.name })));

const inReach = (lv, level) => lv <= level + AHEAD;
const isleNear = (I, level) => !I.dungeons.length || inReach(I.lv, level);
const skillNeed = (s) => Math.max(0, ...Object.values(s.req ?? {}));
const reqText = (s) => Object.entries(s.req ?? {}).map(([k, v]) => `${STATS[k]?.name ?? k} ${v}`).join('·');
const petLock = (k, level) => [k.lv > level ? `Lv ${k.lv}부터` : '', k.isle ? `${islandById(k.isle)?.name ?? '섬'}에 다녀온 뒤` : ''].filter(Boolean).join(', ');
const PETS = PET_KINDS.filter((k) => !k.special && k.price);

// ---------- Claude에게 주는 글 ----------
// 모든 프롬프트 앞에 붙는 짧은 세계 소개 (숫자와 이름은 데이터에서 센다)
export function worldText() {
  const shops = PLACE_GUIDE.filter((p) => p.zone !== '달맞이 공원' && p.id !== 'home').map((p) => p.name);
  const lands = MAP_LABELS.map((l) => l[0]).filter((n) => !['반딧불 광장', '내 집터'].includes(n) && !/거리|주택가|상점가/.test(n));
  const main = DUNGEON_GUIDE.filter((d) => !d.isle).length;
  return `"반딧불 시"는 바다 위 섬에 있는 아기자기한 판타지 도시다. 밤이면 반딧불과 가로등이 거리를 밝히고, 노란 전차가 순환로를 돈다.
도시에는 ${shops.join(', ')}이(가) 있고, 도시 둘레에는 ${lands.join(', ')}이(가) 있다.
큰 섬에 던전이 ${main}곳 있고, 바다 건너에는 배로 가는 섬 ${ISLANDS.length}곳과 비행기로 가는 ${SKY.name}이 있다. 던전마다 3층에 보스가 산다.
플레이어는 이 도시에 막 이사 온 새내기 주민으로, 알바하고 운동하고 공부하며 자라고, 던전과 섬을 탐험하고, "내 집터"에 원하는 건물을 짓는다. 화폐는 "별조각"이다.
기존 게임이나 작품의 캐릭터·지명·이름은 쓰지 않는다.`;
}

function placeLine(p) {
  const bits = [hours(p.open), p.about, p.sells.map(([n, c]) => `${n} ${c}`).join('·'), p.school].filter(Boolean);
  return `${p.name}(${bits.join(', ')})`;
}
const shortWhere = (d) => d.where.replace('큰 섬 ', '').replace('광장에서 ', '광장 '); // 글자를 아끼려고 짧게
function dungeonLine(d, level, full) {
  if (!full && d.lv < level - BEHIND) return `${d.name} Lv${d.lv}(${[shortWhere(d), uniq([d.dig, d.drop]).join('·')].filter(Boolean).join(', ')})`; // 한참 지난 곳은 어디 있는지와 나는 물건만
  const loot = d.dig && d.drop && d.dig !== d.drop ? `캐면 ${d.dig}, 몬스터는 ${d.drop}` : `${d.dig || d.drop} 나옴`;
  return `${d.name} Lv${d.lv}(${shortWhere(d)}, 보스 ${d.boss}, ${loot}${d.warn ? `, ${d.warn}` : ''})`;
}
function isleLine(I) {
  const bits = [`${I.dir}쪽`, I.desc.replace(/ · /g, '·'), I.items.length ? `${I.items.join('·')} 나옴` : '', I.dungeons.length ? `던전 ${I.dungeons.map((d) => `${d.name} Lv${d.lv}`).join('·')}` : ''].filter(Boolean);
  return `${I.name}(${bits.join(', ')})`;
}

// 플레이어 레벨에 맞춘 도시 안내. 레벨 숫자를 글에 적지 않아서, 내용이 같은 레벨끼리는 글자 하나 다르지 않다(프롬프트 캐시가 그대로 맞는다)
const textCache = new Map();
// full: 레벨로 거르지 않고 다 적는다 (평가 도구가 "거르지 않으면 얼마나 긴지" 잴 때만 쓴다)
export function guideText(level = 1, full = false) {
  const lv = full ? Infinity : Math.max(1, Math.floor(level) || 1);
  if (textCache.has(lv)) return textCache.get(lv);
  const L = [];
  L.push('[도시 안내] 길·물건·방법을 물으면 아래 사실로만 답해. 여기 없는 건 지어내지 말고 "잘 모르겠어, 지도(M)에서 찾아봐"처럼 말해. 플레이어 레벨에 맞는 곳만 자세히 적혀 있어. "아직 이른" 곳은 이름과 레벨만 알려 주고 레벨을 올리고 오라고 해.');

  // 가게와 시설: 동네별로 묶는다. 숫자는 값(별조각)
  const zones = uniq(PLACE_GUIDE.map((p) => p.zone));
  L.push(`- 가게와 시설(여는 시각, 하는 일, 물건 값): ${zones.map((z) => `${z}에 ${PLACE_GUIDE.filter((p) => p.zone === z).map(placeLine).join(', ')}`).join(' / ')}`);

  // 던전
  const near = DUNGEON_GUIDE.filter((d) => inReach(d.lv, lv)); const far = DUNGEON_GUIDE.filter((d) => !inReach(d.lv, lv));
  L.push(`- 던전(입구에서 E, 3층에 보스. 플레이어 레벨이 던전 레벨보다 낮으면 못 들어가): ${near.map((d) => dungeonLine(d, lv, full)).join(' / ')}`);
  if (far.length) L.push(`- 아직 이른 던전(이름·레벨·캐는 것만): ${far.map((d) => `${d.name} Lv${d.lv}${d.dig ? `(${d.dig})` : ''}`).join(', ')}`);

  // 섬
  const iNear = ISLE_GUIDE.filter((I) => I.by === '배' && isleNear(I, lv)); const iFar = ISLE_GUIDE.filter((I) => I.by === '배' && !isleNear(I, lv));
  const sky = ISLE_GUIDE.find((I) => I.by === '비행기');
  L.push(`- 섬(큰 섬의 항구 ${HARBORS.map((H) => (H.name.startsWith(H.side) ? H.name : `${H.name}(${H.side})`)).join('·')} 어디서든 배가 공짜고 섬 구경은 레벨과 상관없어. 배를 직접 몰거나 비행기도 탈 수 있어): ${iNear.map(isleLine).join(' / ')}`);
  const farBits = iFar.map((I) => `${I.name}(던전 Lv${I.lv})`);
  if (sky) farBits.push(inReach(sky.lv, lv) ? `${sky.name}(비행기로만 감, 던전 ${sky.dungeons.map((d) => `${d.name} Lv${d.lv}`).join('·')})` : `${sky.name}(비행기로만 감, 던전 Lv${sky.lv})`);
  farBits.push(`${REEF.name}(배를 직접 몰고 가서 잠수)`);
  L.push(`- 그 밖의 섬과 바다: ${farBits.join(', ')}`);

  // 물건: 위에 이미 적힌 것(가게 물건, 던전에서 나는 것, 섬에서 나는 것)은 빼고, 아직 먼 곳의 물건도 뺀다
  const shown = new Set([...PLACE_GUIDE.flatMap((p) => p.sells.map((s) => s[0])), ...near.flatMap((d) => [d.dig, d.drop]), ...far.map((d) => d.dig), ...iNear.flatMap((I) => I.items)]);
  const farSpots = new Set([...far.map((d) => d.name), ...iFar.flatMap((I) => [I.name, ...I.pois])]);
  const byHow = new Map();
  for (const [item, s] of Object.entries(ITEM_SOURCE)) { if (shown.has(item) || farSpots.has(s.go)) continue; byHow.set(s.how, [...(byHow.get(s.how) ?? []), item]); }
  if (byHow.size) L.push(`- 그 밖의 물건 구하는 법: ${[...byHow].map(([how, items]) => `${items.join('·')}: ${how}`).join(' / ')}`);

  // 펫
  const pNear = PETS.filter((k) => inReach(k.lv, lv)); const pFar = PETS.filter((k) => !inReach(k.lv, lv));
  L.push(`- 펫(K): ${SHELTER.where} ${SHELTER.name}에서 입양해 이름을 지어 줘. ${pNear.map((k) => `${k.name} ${k.price}(${[k.trait, petLock(k, lv)].filter(Boolean).join(', ')})`).join(', ')}${pFar.length ? `. 아직 이른 펫: ${pFar.map((k) => `${k.name} Lv${k.lv}`).join(', ')}` : ''}`);

  // 기술: 지금 능력치로 넘볼 만한 것 가운데 비싼(센) 쪽 여섯 개
  const sk = LEARNABLE.map((id) => SKILLS[id]).filter((s) => inReach(skillNeed(s), lv)).sort((a, b) => b.price - a.price).slice(0, full ? 99 : 4).reverse();
  L.push(`- 기술(N): ${SCHOOLS.map((s) => `${s.name}은 ${PLACES[s.at]?.name ?? s.where}`).join(', ')}에서 배워. 배운 것 중 ${SLOT_KEYS.length}개만 ${SLOT_KEYS.join('·')} 칸에 끼워 쓰고 던전 안에서는 못 바꿔. 지금 배울 만한 것: ${sk.map((s) => `${s.name}(${PLACES[s.at]?.name ?? ''} ${s.price}, ${reqText(s)})`).join(', ')}`);

  // 행사: 오늘·내일 것은 [오늘의 행사]에 따로 온다
  L.push(`- 행사(달력은 O): 날마다 낮 행사와 밤 행사가 하나씩 열려. 종류는 ${EVENTS.map((E) => E.name).join(', ')}. 오늘과 내일 것만 [오늘의 행사]에 적혀 있으니 다른 날 것은 행사 달력을 보라고 해.`);

  // 아래 세 줄은 데이터에 없는 요령이라 손으로 적어 둔다
  L.push('- 놀 거리: 파쿠르 놀이터(도시 남서쪽), 연못과 부두 낚시, 내 집터에 건물 짓기(B), 내 집터 옆 빨간 차, 도시를 도는 전차, 밤에 달맞이 공원 망원경으로 별자리 잇기, 숨은 보물 찾기(도감은 G).');
  L.push('- 돈 벌기: 우체국 배달, 식당 주방 알바, 물고기와 던전 재료 팔기, 길드 의뢰.');
  L.push('- 친해지기: 자주 말 걸기, 선물하기(꽃다발이 최고), 부탁 들어주기.');
  const text = L.join('\n');
  textCache.set(lv, text);
  return text;
}

const eventsOf = (day) => eventsOn(day).map((id) => EVENTS.find((E) => E.id === id)).filter(Boolean);
// 오늘 행사에서 할 일과 내일의 행사 (날마다 바뀌므로 시스템 프롬프트가 아니라 그때그때 보내는 글에 넣는다).
// 오늘 무엇이 열리는지는 게임(events.js summary)이 "오늘:" 줄로 따로 준다
export function eventsText(day = 1) {
  const today = eventsOf(day); const next = eventsOf(day + 1);
  return `하는 법: ${today.map((E) => `${E.name}: ${E.how}`).join(' / ') || '없음'}\n내일: ${next.map((E) => `${E.name}(${hours([E.from, E.to])}, ${E.where})`).join(' / ') || '없음'}`;
}

// [안내할 수 있는 곳]에서 아직 먼 곳의 이름을 뺀다 (먼 던전, 먼 섬의 명소, 거기서만 나는 물건)
export function trimPlaces(places, level = 1) {
  const far = new Set();
  for (const d of DUNGEON_GUIDE) if (!inReach(d.lv, level)) far.add(d.name);
  for (const I of ISLE_GUIDE) if (!isleNear(I, level)) for (const p of I.pois) far.add(p);
  for (const [item, s] of Object.entries(ITEM_SOURCE)) if (far.has(s.go) || ISLE_GUIDE.some((I) => !isleNear(I, level) && I.name === s.go)) far.add(item);
  return places.filter((n) => !far.has(n));
}

// ---------- 체험 모드 주민의 답 ----------
// polite: 높임말을 쓰는 주민이면 true. [반말, 높임말] 두 벌로 적어 둔다
const ends = (polite, casual, formal) => (polite ? formal : casual);
// 받침이 있으면 첫째, 없으면 둘째 조사 (은/는, 이/가, 을/를)
const josa = (word, a, b) => { const c = String(word).charCodeAt(String(word).length - 1); return c >= 0xac00 && c <= 0xd7a3 ? ((c - 0xac00) % 28 ? a : b) : a; };
const NICK = [ // 이름을 다 말하지 않아도 알아듣게: 낱말 → 항목을 고르는 함수
  [new RegExp(`펫|애완|입양|쉼터|키우|${PET_KINDS.map((k) => k.name).filter((n) => n.length >= 2).join('|')}`), () => SHELTER],
  [/비행기|하늘섬/, () => ISLE_GUIDE.find((I) => I.by === '비행기')],
];
// 이름 하나에만 나오는 낱말 (여러 이름에 나오는 "해변", "언덕" 같은 말로는 곳을 고르지 않는다)
const WORD_COUNT = new Map();
for (const n of uniq([...DUNGEON_GUIDE, ...ISLE_GUIDE, ...PLACE_GUIDE, ...POI_GUIDE].map((e) => e.name).concat(MAP_LABELS.map((l) => l[0])))) for (const w of new Set(n.split(' '))) WORD_COUNT.set(w, (WORD_COUNT.get(w) ?? 0) + 1);
function findEntry(message) {
  const all = [...DUNGEON_GUIDE, ...ISLE_GUIDE, ...PLACE_GUIDE, SHELTER];
  let best = null; let score = 0;
  for (const e of all) {
    if (message.includes(e.name)) { if (e.name.length + 10 > score) { best = e; score = e.name.length + 10; } continue; }
    for (const w of e.name.split(' ')) if (w.length >= 2 && !/^(섬|굴|집|탑|동굴)$/.test(w) && message.includes(w) && w.length > score) { best = e; score = w.length; }
    // "놀이공원 같은 섬"처럼 섬 이름의 앞머리만 말해도 알아듣는다
    if (e.kind === 'isle' && message.includes('섬')) for (const w of e.name.split(' ')) { const stem = w.replace(/섬$/, ''); if (stem !== w && stem.length >= 2 && message.includes(stem) && stem.length > score) { best = e; score = stem.length; } }
  }
  if (best) return best;
  for (const [re, get] of NICK) if (re.test(message)) return get() ?? null;
  // 섬의 명소: 이름을 다 말하거나, 그 이름에만 있는 낱말을 말했을 때
  for (const e of POI_GUIDE) if (message.includes(e.name) || e.name.split(' ').some((w) => w.length >= 2 && WORD_COUNT.get(w) === 1 && message.includes(w))) return e;
  return null;
}
// 행사를 물었을 때의 답: 이름을 댄 행사(언제·어디서·어떻게)와 내일의 행사. 오늘 것을 그냥 물으면 null (게임이 준 오늘 목록으로 답한다)
const EVENT_STOP = new Set(['오는', '뜨는', '축제', '대행진']);
export function eventAnswer(message, day, polite = false) {
  const P = (c, f) => ends(polite, c, f); const msg = String(message);
  const cue = /행사|축제|이벤트|언제|어떻게|뭐 해|뭘 해|어디서|하는/.test(msg);
  const E = EVENTS.find((x) => msg.includes(x.name)) ?? (cue ? EVENTS.find((x) => x.name.split(' ').map((w) => w.replace(/의$/, '')).some((w) => w.length >= 2 && !EVENT_STOP.has(w) && msg.includes(w))) : null);
  if (E) {
    const on = eventsOf(day).includes(E);
    return `${E.name}${josa(E.name, '은', '는')} ${hours([E.from, E.to])}에 ${E.where}에서 ${P('해', '해요')}. ${E.how} ${on ? P('마침 오늘 열려!', '마침 오늘 열려요!') : P('오늘은 아니야, 행사 달력을 봐.', '오늘은 아니에요, 행사 달력을 보세요.')}`;
  }
  if (/모레|글피|다음 ?주|주말|요일/.test(msg) && /행사|축제|이벤트/.test(msg)) return P('나는 오늘이랑 내일 것만 알아. 다른 날은 행사 달력을 봐!', '저는 오늘이랑 내일 것만 알아요. 다른 날은 행사 달력을 보세요!');
  if (/내일/.test(msg) && /행사|축제|이벤트/.test(msg)) {
    const list = eventsOf(day + 1);
    if (list.length) return `내일은 ${list.map((x) => `${x.name}(${hours([x.from, x.to])}, ${x.where})`).join(', ')}${P('이 열려', '이 열려요')}. 행사 달력도 ${P('봐 봐', '보세요')}!`;
  }
  return null;
}

// 길·던전·섬·행사·펫을 물었을 때의 답. 모르는 말이면 null (그러면 원래 하던 대로 답한다)
// 돌려주는 것: { line, go(안내할 곳 이름, 없으면 '') }
export function guideAnswer(message, { level = 1, places = [], polite = false, hour = null } = {}) {
  const P = (c, f) => ends(polite, c, f);
  const go = (name) => (places.includes(name) ? name : '');
  const msg = String(message);
  // 지금 문 연 가게
  if (hour !== null && /문 ?(을 )?(연|열|닫)|열었|열려 ?있|영업|연 (곳|가게|데)/.test(msg) && !findEntry(msg)) {
    const open = PLACE_GUIDE.filter((p) => p.open && isOpenAt(p.open, hour));
    if (!open.length) return { line: P('지금은 가게가 다 문을 닫았어. 아침에 다시 와 봐.', '지금은 가게가 다 문을 닫았어요. 아침에 다시 와 보세요.'), go: '' };
    const late = [...open].sort((x, y) => closeAt(y.open) - closeAt(x.open)).slice(0, 3);
    return { line: `지금은 ${late.map((p) => `${p.name}(${hours(p.open)})`).join(', ')}${josa(hours(late[late.length - 1].open), '이', '가')} 열려 ${P('있어', '있어요')}.`, go: go(late[0].name) };
  }
  // 섬에 가는 법
  if (/섬/.test(msg) && /어떻게|가는 법|가려면|배\b|타/.test(msg) && !findEntry(msg)) {
    return { line: `섬은 항구에서 배를 타면 ${P('돼', '돼요')}. 배는 ${P('공짜야', '공짜예요')}! 항구는 ${HARBORS.map((H) => H.side).join('·')}에 ${P('있어', '있어요')}.`, go: go(HARBORS[0].name) };
  }
  // 던전을 그냥 물으면 지금 레벨에 맞는 곳을 알려 준다
  const top = /제일|가장|최고/.test(msg) && /던전|동굴/.test(msg) ? (/어려|센|세\b|강한|높|무서/.test(msg) ? DUNGEON_GUIDE[DUNGEON_GUIDE.length - 1] : /쉬운|쉽|약한|낮/.test(msg) ? DUNGEON_GUIDE[0] : null) : null;
  const e = top ?? findEntry(msg) ?? (/던전|동굴|모험|사냥/.test(msg) ? [...DUNGEON_GUIDE].reverse().find((d) => d.lv <= level && !d.isle) ?? DUNGEON_GUIDE[0] : null);
  if (!e) return null;
  if (e.kind === 'poi') {
    const I = ISLE_GUIDE.find((x) => x.name === e.isle);
    return { line: `${e.name}${josa(e.name, '은', '는')} ${e.isle}에 ${P('있어', '있어요')}. ${I.harbor}에서 배를 타면 ${P('가까워', '가까워요')}.`, go: go(e.name) || go(e.isle) || go(I.harbor) };
  }
  if (e.kind === 'dungeon') {
    const ride = ISLE_GUIDE.find((I) => I.name === e.isle)?.by ?? '배';
    const where = e.isle ? `${e.isle}에 ${P('있어', '있어요')}. 항구에서 ${ride}를 ${P('타', '타세요')}` : `${e.where}에 ${P('있어', '있어요')}`;
    if (top && e.lv > level) return { line: `${e.name}${josa(e.name, '이', '가')} ${P('제일 어려워', '제일 어려워요')}. Lv ${e.lv}부터 들어갈 수 있고 ${e.isle || e.where}에 ${P('있어', '있어요')}.`, go: '' };
    if (e.lv > level) return { line: `${e.name}${josa(e.name, '은', '는')} Lv ${e.lv}부터 들어갈 수 ${P('있어', '있어요')}. 아직은 ${P('일러', '일러요')}, 레벨을 더 ${P('올리고 와', '올리고 오세요')}!`, go: '' };
    return { line: `${e.name}${josa(e.name, '은', '는')} ${where}. Lv ${e.lv}부터 들어가고 3층에 보스 ${e.boss}${josa(e.boss, '이', '가')} ${P('살아', '살아요')}.`, go: go(e.name) || go(ISLE_GUIDE.find((I) => I.name === e.isle)?.harbor ?? '') };
  }
  if (e.kind === 'isle') {
    const how = e.by === '비행기' ? `항구에서 비행기를 타야 갈 수 ${P('있어', '있어요')}` : `${e.harbor}에서 배를 타면 ${P('가까워', '가까워요')}. 배는 ${P('공짜야', '공짜예요')}`;
    const extra = e.items.length ? ` ${e.items.join('·')}${josa(e.items[e.items.length - 1], '이', '가')} ${P('나', '나요')}.` : e.dungeons.length ? ` 던전 ${e.dungeons[0].name}${josa(e.dungeons[0].name, '은', '는')} Lv ${e.dungeons[0].lv}${P('부터야', '부터예요')}.` : '';
    return { line: `${e.name}? ${how}.${extra}`, go: go(e.name) || go(e.harbor) };
  }
  if (e === SHELTER) {
    const can = PETS.filter((k) => k.lv <= level && !k.isle).slice(0, 3);
    return { line: `펫은 ${SHELTER.where} ${SHELTER.name}에서 ${P('입양해', '입양해요')}. ${can.map((k) => `${k.name} ${k.price}`).join(', ')} ${P('별조각이야', '별조각이에요')}.`, go: go(SHELTER.name) };
  }
  // 가게와 시설
  const sells = e.sells.length ? ` ${e.sells.slice(0, 2).map(([n, c]) => `${n} ${c}`).join(', ')} 별조각${P('이야', '이에요')}.` : '';
  return { line: `${e.name}${josa(e.name, '은', '는')} ${e.zone}에 ${P('있어', '있어요')}.${e.open ? ` ${hours(e.open)}에 ${P('열어', '열어요')}.` : ''}${e.about ? ` ${e.about} 하면 ${P('여기야', '여기예요')}.` : ''}${sells} 파란 빛기둥을 ${P('따라가 봐', '따라가 보세요')}.`, go: go(e.name) };
}

// 평가 도구(tools/talk-eval)가 쓰는 정답표: 이름으로 항목 찾기
export const guideEntry = (name) => [...DUNGEON_GUIDE, ...ISLE_GUIDE, ...PLACE_GUIDE, SHELTER].find((e) => e.name === name) ?? null;
export { PLACE_BY_NAME };
