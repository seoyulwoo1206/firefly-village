// 배경음악: 음원 파일 없이 Web Audio로 직접 연주한다 (전부 이 게임을 위해 새로 쓴 곡).
// 장소마다 곡이 다르고, 장소를 옮기면 앞 곡이 잦아들면서 다음 곡이 이어진다.
//
// 악보 적는 법
//  - key: 으뜸음(MIDI 번호), scale: 음계. 음은 음계의 몇 번째 음인지로 적는다 (0 = 으뜸음, 7 = 한 옥타브 위).
//  - chords: 마디마다 화음의 밑음. '+' 7화음, '^' 3음 올림, ',' 한 마디에 화음 둘.
//  - 파트 t: 'mel' 가락(음계 자리) · 'arp' 화음 음을 하나씩(0 밑음, 1 3음, 2 5음, 3 위 밑음…) · 'chord' 화음 한꺼번에(x) · 'drum' 타악기.
//  - 칸: '.' 쉼, '_' 앞 음 늘이기. 한 마디에 적은 칸 수만큼 마디를 똑같이 나눈다.
//  - on: 몇 번째 돌림에 연주할지 ('1101' = 세 번째 돌림엔 쉰다). min/max: 긴장도(전투·보스 단계)에 따라 켜지는 파트.

const MAJ = [0, 2, 4, 5, 7, 9, 11];
const MIN = [0, 2, 3, 5, 7, 8, 10];
const DOR = [0, 2, 3, 5, 7, 9, 10];
const LYD = [0, 2, 4, 6, 7, 9, 11];
const PHR = [0, 1, 3, 5, 7, 8, 10];
const PHD = [0, 1, 4, 5, 7, 8, 10]; // 사막 느낌 (프리지안 도미넌트)
const HAR = [0, 2, 3, 5, 7, 8, 11]; // 화성 단음계

export const TRACKS = {
  // ---------- 도시 ----------
  city_day: {
    name: '아침 거리', gain: 1.4, bpm: 108, key: 62, scale: MAJ, rev: 0.22,
    chords: '0 5 3 4 0 5 1 4 3 4 2 5 3 4 0 0',
    parts: [
      { t: 'mel', inst: 'marimba', vol: 0.95, on: '1101', bars: [
        '4 . 2 4 7 _ 4 .', '5 . 7 5 9 _ 7 .', '5 _ 7 5 7 8 7 5', '6 _ 4 6 8 _ . .',
        '4 . 2 4 7 _ 9 .', '9 8 7 5 7 _ 5 .', '5 _ 3 5 8 _ 5 3', '4 _ 6 _ 8 _ . .',
        '7 . 7 5 3 _ 5 .', '8 . 8 6 4 _ 6 .', '9 _ 6 9 11 _ 9 .', '7 _ 9 7 5 _ . .',
        '5 7 10 7 5 7 10 _', '11 _ 8 6 8 _ 6 4', '7 _ . 4 7 9 7 _', '_ _ . . . . . .'] },
      { t: 'mel', inst: 'flute', vol: 0.5, on: '0110', pan: 0.25, bars: [
        '2 _ _ _ 4 _ _ _', '7 _ _ _ 5 _ _ _', '5 _ _ _ 7 _ _ _', '6 _ _ _ 8 _ _ _',
        '4 _ _ _ 2 _ _ _', '5 _ _ _ 7 _ 9 _', '8 _ _ _ 5 _ _ _', '6 _ _ _ 4 _ _ _',
        '7 _ _ _ 10 _ _ _', '8 _ _ _ 11 _ _ _', '9 _ _ _ 6 _ _ _', '7 _ _ _ 9 _ _ _',
        '10 _ _ _ 7 _ _ _', '8 _ _ _ 6 _ _ _', '7 _ _ _ _ _ _ _', '. . . . . . . .'] },
      { t: 'arp', inst: 'pizz', vol: 0.5, oct: -1, pan: -0.3, bars: '0 2 1 2 0 2 1 2' },
      { t: 'arp', inst: 'bass', vol: 0.8, oct: -2, bars: '0 _ . 0 . . 2 .' },
      { t: 'chord', inst: 'pad', vol: 0.3, bars: 'x _ _ _' },
      { t: 'drum', vol: 0.7, on: '0111', kit: { k: 'x.....x.x.......', r: '....x.......x...', c: 'o.x.o.x.o.x.o.x.' } },
    ],
  },
  city_dusk: {
    name: '노을 지는 거리', bpm: 84, key: 63, scale: MAJ, rev: 0.3, swing: 0.2,
    chords: '0+ 5+ 1+ 4+ 2+ 5+ 1+ 4+',
    parts: [
      { t: 'mel', inst: 'flute', vol: 0.7, on: '10', bars: [
        '. . 4 6 9 _ _ 8', '7 _ _ _ . 5 7 9', '8 _ _ 7 5 _ _ .', '6 _ 8 _ 10 _ 8 _',
        '9 _ _ 8 6 _ 4 _', '5 _ 7 9 7 _ _ .', '5 _ 3 5 8 _ 7 5', '4 _ _ _ . . . .'] },
      { t: 'mel', inst: 'bell', vol: 0.5, on: '01', pan: 0.2, bars: [
        '9 . 6 . 4 . 6 .', '9 . 7 . 5 . 7 .', '8 . 5 . 3 . 5 .', '8 . 6 . 4 . 6 8',
        '11 . 8 . 6 . 8 .', '9 . 7 . 5 . 7 .', '7 . 5 . 3 . 5 7', '8 _ _ _ . . . .'] },
      { t: 'chord', inst: 'ep', vol: 0.6, pan: -0.15, bars: 'x _ _ x _ _ . .' },
      { t: 'arp', inst: 'bass', vol: 0.8, oct: -2, bars: '0 _ _ . 0 . 2 .' },
      { t: 'drum', vol: 0.5, kit: { k: 'x.......x.x.....', r: '....x.......x...', h: '..o...o...o...o.' } },
    ],
  },
  city_night: {
    name: '가로등 아래', bpm: 70, key: 65, scale: MAJ, rev: 0.34, swing: 0.3,
    chords: '3+ 2+ 1+ 0+ 3+ 2+ 1+ 4+',
    parts: [
      { t: 'mel', inst: 'bell', vol: 0.5, on: '110', bars: [
        '. . 9 _ 7 _ 5 _', '8 _ _ _ 6 _ 4 _', '7 _ 5 _ 3 _ 5 _', '4 _ _ _ _ _ . .',
        '. . 5 _ 7 _ 9 _', '8 _ 6 _ 8 _ 11 _', '10 _ 8 _ 7 _ 5 _', '6 _ _ _ 8 _ _ _'] },
      { t: 'chord', inst: 'ep', vol: 0.6, bars: 'x _ _ _ . x _ _' },
      { t: 'chord', inst: 'glass', vol: 0.25, voice: [0, 2], bars: 'x _ _ _' },
      { t: 'arp', inst: 'bass', vol: 0.75, oct: -2, bars: '0 _ _ _ . . 0 .' },
      { t: 'drum', vol: 0.45, kit: { k: 'x.........x.....', r: '....x.......x...', h: 'o.o.o.o.o.o.o.o.' } },
    ],
  },
  // ---------- 섬 바깥 자연 ----------
  meadow: {
    name: '들판 산책', gain: 1.08, bpm: 112, beats: 3, key: 67, scale: MAJ, rev: 0.3,
    chords: '0 0 3 0 5 3 4 4 0 0 3 0 5 1 4 0',
    parts: [
      { t: 'mel', inst: 'flute', vol: 0.65, on: '110', bars: [
        '4 _ _ _ 7 _', '9 _ _ _ 7 _', '10 _ 9 _ 7 _', '9 _ _ _ . .',
        '7 _ _ _ 9 _', '12 _ _ _ 10 _', '11 _ _ _ 8 _', '8 _ _ _ . .',
        '4 _ _ _ 7 _', '9 _ _ _ 11 _', '12 _ 10 _ 7 _', '9 _ _ _ . .',
        '7 _ 9 _ 12 _', '10 _ _ _ 8 _', '8 _ 6 _ 8 _', '7 _ _ _ . .'] },
      { t: 'arp', inst: 'harp', vol: 0.6, oct: -1, pan: -0.2, bars: '0 2 3 4 3 2' },
      { t: 'arp', inst: 'bass', vol: 0.6, oct: -2, bars: '0 _ _ _ _ _' },
      { t: 'chord', inst: 'pad', vol: 0.22, bars: 'x _ _' },
      { t: 'drum', vol: 0.5, prob: 0.16, amb: true, rev: 0.5, kit: { w: 'x..x.x' } },
    ],
  },
  wild_night: {
    name: '별 헤는 밤', gain: 0.95, bpm: 56, key: 64, scale: MAJ, rev: 0.45,
    chords: '0 3 5 3 0 3 1 4',
    parts: [
      { t: 'mel', inst: 'bell', vol: 0.5, on: '101', bars: [
        '4 _ . . 9 _ _ _', '7 _ . 5 _ _ . .', '9 _ . . 7 _ 9 _', '7 _ _ _ . . 5 _',
        '4 _ . 7 _ . 9 _', '12 _ _ _ 10 _ . .', '8 _ . 5 _ . 7 _', '8 _ _ _ . . . .'] },
      { t: 'arp', inst: 'harp', vol: 0.4, oct: -1, pan: 0.25, bars: '0 . 2 . 3 . 2 .' },
      { t: 'chord', inst: 'glass', vol: 0.4, bars: 'x _ _ _' },
      { t: 'arp', inst: 'bass', vol: 0.45, oct: -2, bars: '0 _ _ _ _ _ _ _' },
      { t: 'drum', vol: 0.5, prob: 0.3, amb: true, kit: { q: 'x..x..x.' } },
    ],
  },
  // ---------- 가게·놀이 ----------
  shop: {
    name: '가게 구경', gain: 0.95, bpm: 126, key: 60, scale: MAJ, rev: 0.18,
    chords: '0+ 0+ 1+ 4+ 0+ 5+ 1+ 4+',
    parts: [
      { t: 'mel', inst: 'marimba', vol: 0.85, on: '1011', bars: [
        '. 4 6 4 9 _ 8 _', '6 _ 4 _ . . . .', '. 5 7 5 10 _ 8 _', '8 _ 6 _ . . . .',
        '. 4 6 9 11 _ 9 _', '9 _ 7 _ 5 _ 7 _', '8 _ 7 5 3 _ 5 _', '4 _ _ _ . . 6 8'] },
      { t: 'chord', inst: 'ep', vol: 0.55, pan: 0.2, bars: 'x . . x . . x . . . x . . x . .' },
      { t: 'arp', inst: 'bass', vol: 0.8, oct: -2, bars: '0 _ _ 2 2 _ _ 0' },
      { t: 'drum', vol: 0.55, kit: { r: 'x..x..x...x.x...', c: 'x.o.x.o.x.o.x.o.', k: 'x.....x.x.....x.' } },
    ],
  },
  mini: {
    name: '두근두근 한 판', gain: 1.3, bpm: 140, key: 67, scale: MAJ, rev: 0.14,
    chords: '0 3 0 4 0 3 4 0',
    parts: [
      { t: 'mel', inst: 'chip', vol: 0.5, bars: [
        '4 4 7 . 4 4 7 .', '5 5 7 . 5 7 10 .', '9 . 7 . 4 . 7 .', '8 6 4 6 8 . . .',
        '4 4 7 . 4 4 7 .', '5 5 7 . 10 . 7 .', '8 . 6 . 8 11 . .', '7 . 7 . 7 . . .'] },
      { t: 'chord', inst: 'pizz', vol: 0.5, oct: -1, bars: '. x . x . x . x' },
      { t: 'arp', inst: 'bass', vol: 0.8, oct: -2, bars: '0 . 2 . 0 . 2 .' },
      { t: 'drum', vol: 0.6, kit: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' } },
    ],
  },
  parkour: {
    name: '발판 위로!', gain: 1.3, bpm: 144, key: 57, scale: MIN, rev: 0.16,
    chords: '0 5 2 6 0 5 2 6',
    parts: [
      { t: 'mel', inst: 'lead', vol: 0.5, on: '1101', bars: [
        '7 _ 4 7 9 _ 7 4', '9 _ 7 9 12 _ 9 7', '11 _ 9 11 13 _ 11 9', '10 _ 8 10 13 _ 10 8',
        '14 _ 11 _ 9 _ 7 _', '12 _ 9 _ 7 _ 5 _', '9 _ 11 _ 13 _ 11 _', '10 _ _ 8 10 _ . .'] },
      { t: 'arp', inst: 'chip', vol: 0.28, oct: 1, pan: 0.3, on: '0111', bars: '0 1 2 3 2 1 0 1 2 3 2 1 0 1 2 3' },
      { t: 'arp', inst: 'sbass', vol: 0.75, oct: -1, bars: '0 0 0 0 0 0 0 2' },
      { t: 'chord', inst: 'pad', vol: 0.25, bars: 'x _ _ _' },
      { t: 'drum', vol: 0.75, kit: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.oxx.oxx.oxx.ox' } },
    ],
  },
  // ---------- 바다와 섬 ----------
  voyage: {
    name: '뱃노래', gain: 1.35, bpm: 62, beats: 2, key: 62, scale: MAJ, rev: 0.3, nightMod: true,
    chords: '0 3 0 4 0 3 0,4 0',
    parts: [
      { t: 'mel', inst: 'reed', vol: 0.5, on: '110', bars: [
        '4 _ 4 7 _ 9', '10 _ 9 7 _ 5', '4 _ 7 9 _ 7', '8 _ _ 6 _ 4',
        '4 _ 4 7 _ 9', '10 _ 12 10 _ 7', '9 _ 7 8 _ 6', '7 _ _ _ . .'] },
      { t: 'arp', inst: 'harp', vol: 0.6, oct: -1, pan: -0.2, bars: '0 2 3 4 3 2' },
      { t: 'arp', inst: 'bass', vol: 0.7, oct: -2, bars: '0 _ _ 2 _ _' },
      { t: 'drum', vol: 0.5, kit: { t: 'x.....', c: '..o.xo' } },
    ],
  },
  isle_shroom: {
    name: '통통 버섯숲', gain: 1.6, bpm: 118, key: 60, scale: LYD, rev: 0.24, swing: 0.3, nightMod: true,
    chords: '0 1 0 1 5 1 0 0',
    parts: [
      { t: 'mel', inst: 'bell', vol: 0.55, on: '1101', bars: [
        '4 . 7 . 9 7 4 .', '5 . 8 . 10 8 5 .', '9 . 7 . 4 . 2 .', '3 . 5 . 8 _ . .',
        '9 . 7 9 12 _ 9 .', '10 . 8 10 12 _ 10 .', '11 9 7 . 9 7 4 .', '7 _ . . . . . .'] },
      { t: 'chord', inst: 'marimba', vol: 0.4, pan: 0.25, bars: '. x . x . x . x' },
      { t: 'arp', inst: 'pizz', vol: 0.8, oct: -2, bars: '0 . 2 . 0 . 2 .' },
      { t: 'chord', inst: 'glass', vol: 0.2, bars: 'x _ _ _' },
      { t: 'drum', vol: 0.55, kit: { k: 'x.......x.......', b: '..x.x.....x.x...', c: 'o.x.o.x.o.x.o.x.' } },
    ],
  },
  isle_dune: {
    name: '모래바람 장터', gain: 1.16, bpm: 96, key: 62, scale: PHD, rev: 0.26, nightMod: true,
    chords: '0 0 1 0 3 3 1 0',
    parts: [
      { t: 'mel', inst: 'harp', vol: 0.8, bars: [
        '4 _ 5 4 2 _ 1 0', '0 _ 2 _ 4 _ . .', '5 _ 6 5 3 _ 1 _', '2 1 0 _ . . 4 _',
        '7 _ 8 7 5 _ 3 _', '5 6 7 _ 10 _ 7 _', '8 _ 7 6 5 _ 3 1', '0 _ _ _ . . . .'] },
      { t: 'mel', inst: 'flute', vol: 0.45, on: '01', pan: 0.2, bars: [
        '4 _ _ _ _ _ _ _', '2 _ _ _ 4 _ _ _', '5 _ _ _ 3 _ _ _', '4 _ _ _ _ _ . .',
        '7 _ _ _ 5 _ _ _', '7 _ _ _ 10 _ _ _', '8 _ _ _ 5 _ _ _', '7 _ _ _ . . . .'] },
      { t: 'chord', inst: 'pad', vol: 0.24, oct: -1, voice: [0, 2], bars: 'x _ _ _' },
      { t: 'arp', inst: 'bass', vol: 0.7, oct: -2, bars: '0 _ _ 0 _ _ 0 _' },
      { t: 'drum', vol: 0.65, kit: { B: 'x.......x.......', b: '..x...x.....x...', c: '....o.....o...o.' } },
    ],
  },
  isle_wind: {
    name: '바람꽃 언덕', gain: 1.07, bpm: 84, key: 67, scale: MAJ, rev: 0.36, nightMod: true,
    chords: '0 4 5 3 0 4 3 0',
    parts: [
      { t: 'mel', inst: 'flute', vol: 0.65, on: '110', bars: [
        '4 _ 7 _ 9 _ 8 7', '8 _ _ _ 4 _ 8 _', '9 _ 7 _ 5 _ 7 9', '7 _ _ _ 5 _ . .',
        '4 _ 7 _ 9 _ 11 _', '11 _ 8 _ 8 _ 9 8', '7 _ 5 _ 7 _ 9 _', '7 _ _ _ _ _ . .'] },
      { t: 'arp', inst: 'harp', vol: 0.45, oct: -1, pan: -0.25, bars: '0 2 3 4 3 2 0 2 3 4 3 2 0 2 3 2' },
      { t: 'arp', inst: 'bell', vol: 0.3, oct: 1, pan: 0.4, prob: 0.5, bars: '. . 2 . . 1 . . 3 . . . 1 . . .' },
      { t: 'chord', inst: 'glass', vol: 0.25, bars: 'x _ _ _' },
      { t: 'arp', inst: 'bass', vol: 0.55, oct: -2, bars: '0 _ _ _ _ _ 2 _' },
      { t: 'drum', vol: 0.4, kit: { c: '..o...o...o...o.' } },
    ],
  },
  isle_fun: {
    name: '반짝 놀이섬', gain: 2, bpm: 152, beats: 3, key: 60, scale: MAJ, rev: 0.22, nightMod: true,
    chords: '0 0 4 4 4 4+ 0 0 0 0 3 3 4 4+ 0 0',
    parts: [
      { t: 'mel', inst: 'bell', vol: 0.6, on: '1101', bars: [
        '4 _ 7 _ 9 _', '11 _ _ _ 9 _', '8 _ 6 _ 4 _', '8 _ _ _ . .',
        '4 _ 6 _ 8 _', '10 _ _ _ 8 _', '9 _ 7 _ 4 _', '7 _ _ _ . .',
        '9 _ 9 8 9 _', '11 _ _ _ 9 _', '12 _ 12 11 12 _', '14 _ _ _ 12 _',
        '11 _ 10 _ 8 _', '6 _ 8 _ 10 _', '9 _ 7 _ 4 _', '7 _ _ _ . .'] },
      { t: 'mel', inst: 'reed', vol: 0.3, on: '0110', pan: 0.25, bars: [
        '2 _ _ _ _ _', '4 _ _ _ _ _', '4 _ _ _ _ _', '6 _ _ _ _ _',
        '6 _ _ _ _ _', '8 _ _ _ _ _', '7 _ _ _ _ _', '4 _ _ _ . .',
        '4 _ _ _ _ _', '7 _ _ _ _ _', '7 _ _ _ _ _', '5 _ _ _ _ _',
        '6 _ _ _ _ _', '8 _ _ _ _ _', '7 _ _ _ _ _', '4 _ _ _ . .'] },
      { t: 'chord', inst: 'marimba', vol: 0.45, pan: -0.2, bars: '. x x' },
      { t: 'arp', inst: 'pizz', vol: 0.85, oct: -2, bars: ['0 . .', '2 . .'] },
      { t: 'drum', vol: 0.55, kit: { k: 'x..', h: '.xo', c: 'oxxoxx' } },
    ],
  },
  // ---------- 던전 (적이 덤비면 타악기가 더해진다) ----------
  dun_moss: {
    name: '이끼 동굴', gain: 1.2, bpm: 96, key: 57, scale: DOR, rev: 0.4,
    chords: '0 0 3 0 0 6 3 0',
    parts: [
      { t: 'mel', inst: 'harp', vol: 0.6, on: '101', bars: [
        '. . 4 _ 7 _ 6 4', '4 _ 2 _ 0 _ . .', '. . 5 _ 7 _ 8 7', '4 _ _ _ . . . .',
        '. . 4 _ 7 _ 9 _', '8 _ 6 _ 10 _ 8 _', '7 _ 5 _ 3 _ 5 _', '4 _ _ _ _ _ . .'] },
      { t: 'arp', inst: 'pizz', vol: 0.55, oct: -1, pan: -0.25, bars: '0 . 2 3 . 2 1 .' },
      { t: 'chord', inst: 'glass', vol: 0.3, bars: 'x _ _ _' },
      { t: 'arp', inst: 'bass', vol: 0.7, oct: -1, bars: '0 _ _ _ _ _ 0 .' },
      { t: 'drum', vol: 0.5, prob: 0.3, amb: true, rev: 0.6, kit: { d: 'x..x.x..' } },
      { t: 'drum', vol: 0.7, min: 1, kit: { t: 'x..x..x...x.x...', h: 'x.o.x.o.x.o.x.o.' } },
      { t: 'arp', inst: 'sbass', vol: 0.5, oct: -1, min: 1, bars: '0 0 . 0 0 . 0 0' },
    ],
  },
  dun_sewer: {
    name: '옛 수로', gain: 1.17, bpm: 104, key: 55, scale: PHR, rev: 0.5,
    chords: '0 0 1 0 0 6 1 0',
    parts: [
      { t: 'mel', inst: 'ep', vol: 0.55, on: '110', bars: [
        '4 _ _ _ 2 _ 4 _', '7 _ _ _ . . 4 _', '5 _ _ _ 3 _ 5 _', '4 _ _ _ . . . .',
        '7 _ 9 _ 7 _ 4 _', '8 _ _ _ 6 _ 8 _', '8 _ 5 _ 3 _ 1 _', '0 _ _ _ . . . .'] },
      { t: 'arp', inst: 'harp', vol: 0.5, pan: 0.25, bars: '0 2 3 2 4 2 3 2' },
      { t: 'arp', inst: 'bass', vol: 0.75, oct: -1, bars: '0 . . 0 . . 0 .' },
      { t: 'chord', inst: 'glass', vol: 0.22, bars: 'x _ _ _' },
      { t: 'drum', vol: 0.55, prob: 0.4, amb: true, rev: 0.7, kit: { d: 'x.x..x.x' } },
      { t: 'drum', vol: 0.7, min: 1, kit: { k: 'x..x..x.x..x..x.', h: '..x...x...x...x.', r: '....x.......x...' } },
    ],
  },
  dun_ember: {
    name: '불씨 광산', gain: 1.6, bpm: 120, key: 52, scale: MIN, rev: 0.28,
    chords: '0 0 5 4^ 0 3 5 4^',
    parts: [
      { t: 'mel', inst: 'reed', vol: 0.42, on: '1011', bars: [
        '0 _ _ 2 4 _ _ .', '7 _ _ 6 4 _ _ .', '5 _ _ 7 9 _ _ .', '8 _ 6# _ 4 _ . .',
        '7 _ _ 9 11 _ _ .', '10 _ 9 _ 7 _ 5 _', '5 _ 7 _ 9 _ 7 _', '6# _ _ _ 4 _ . .'] },
      { t: 'arp', inst: 'sbass', vol: 0.7, oct: -1, bars: '0 . 0 0 . 0 . 0' },
      { t: 'chord', inst: 'pad', vol: 0.26, bars: 'x _ _ _' },
      { t: 'drum', vol: 0.5, kit: { m: '....x.......x..o', t: 'x.........x.....' } },
      { t: 'drum', vol: 0.75, min: 1, kit: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx' } },
    ],
  },
  dun_frost: {
    name: '서리 굴', bpm: 88, beats: 3, key: 59, scale: MIN, rev: 0.5,
    chords: '0 5 2 6 0 5 3 4^',
    parts: [
      { t: 'mel', inst: 'flute', vol: 0.5, on: '011', bars: [
        '4 _ _ _ 7 _', '9 _ _ _ 7 _', '6 _ _ _ 4 _', '8 _ _ _ _ _',
        '7 _ _ _ 9 _', '12 _ _ _ 9 _', '10 _ 9 _ 7 _', '8 _ _ _ 6# _'] },
      { t: 'arp', inst: 'bell', vol: 0.42, oct: 1, pan: 0.2, bars: '0 2 3 4 3 2' },
      { t: 'chord', inst: 'glass', vol: 0.4, bars: 'x _ _' },
      { t: 'arp', inst: 'bass', vol: 0.6, oct: -1, bars: '0 _ _ _ _ _' },
      { t: 'drum', vol: 0.7, min: 1, kit: { t: 'x.....', b: '..x.x.', c: 'xoxoxo' } },
      { t: 'arp', inst: 'sbass', vol: 0.5, oct: -1, min: 1, bars: '0 . 0 . 0 .' },
    ],
  },
  dun_light: {
    name: '그림자 등대', gain: 1.19, bpm: 84, key: 60, scale: HAR, rev: 0.46,
    chords: '0 6 0 5 3 1 4 4+',
    parts: [
      { t: 'mel', inst: 'flute', vol: 0.5, on: '101', bars: [
        '7 _ _ _ 4 _ 2 _', '6 _ _ _ 8 _ 10 _', '9 _ _ _ 7 _ 4 _', '5 _ _ _ . . . .',
        '7 _ _ _ 10 _ 12 _', '12 _ 10 _ 8 _ 5 _', '6 _ _ _ 8 _ 11 _', '10 _ _ _ 8 _ . .'] },
      { t: 'arp', inst: 'bell', vol: 0.36, oct: 1, pan: -0.3, bars: '0 . 2 . 1 . 3 .' },
      { t: 'chord', inst: 'reed', vol: 0.2, oct: -1, voice: [0, 2], bars: 'x _ _ _' },
      { t: 'arp', inst: 'bass', vol: 0.65, oct: -2, bars: '0 _ _ _ _ _ _ _' },
      { t: 'drum', vol: 0.7, min: 1, kit: { t: 'x..x..x.x..x..x.', h: '..x...x...x...x.' } },
      { t: 'arp', inst: 'sbass', vol: 0.5, oct: -2, min: 1, bars: '0 . 0 0 . 0 0 .' },
    ],
  },
  dun_boo: {
    name: '유령의 집', gain: 1.5, bpm: 100, key: 57, scale: HAR, rev: 0.42,
    chords: '0 0 3 0 5 3 4 4',
    parts: [
      { t: 'mel', inst: 'flute', vol: 0.5, on: '110', bars: [
        '4 _ _ 2 4 _ _ .', '7 _ 6 _ 4 _ . .', '5 _ _ 3 5 _ _ .', '4 _ 2 _ 0 _ . .',
        '9 _ _ 7 9 _ _ .', '10 _ 9 _ 7 _ 5 _', '8 _ 6 _ 4 _ 6 _', '8 _ _ _ . . . .'] },
      { t: 'arp', inst: 'bell', vol: 0.3, oct: 1, pan: 0.3, bars: '. 2 . 1 . 2 . 3' },
      { t: 'arp', inst: 'pizz', vol: 0.7, oct: -1, bars: '0 . 2 . 0 . 2 .' },
      { t: 'chord', inst: 'glass', vol: 0.26, bars: 'x _ _ _' },
      { t: 'drum', vol: 0.7, min: 1, kit: { t: 'x.....x.x.......', r: '....x.......x...', h: '..x...x...x...x.' } },
      { t: 'arp', inst: 'sbass', vol: 0.5, oct: -1, min: 1, bars: '0 . 0 . 0 . 0 0' },
    ],
  },
  dun_spore: {
    name: '포자 굴', gain: 1.65, bpm: 108, key: 61, scale: DOR, rev: 0.4, swing: 0.25,
    chords: '0 3 0 3 0 6 3 0',
    parts: [
      { t: 'mel', inst: 'bell', vol: 0.5, on: '101', bars: [
        '7 . 4 . 2 . 4 .', '7 . 5 . 3 . 5 .', '9 . 7 . 4 . 7 .', '10 _ _ _ . . 7 _',
        '11 . 9 . 7 . 4 .', '10 . 8 . 6 . 8 .', '7 . 5 . 7 . 10 .', '9 _ _ _ . . . .'] },
      { t: 'arp', inst: 'marimba', vol: 0.6, oct: -1, pan: -0.25, bars: '0 . 2 0 . 3 2 .' },
      { t: 'chord', inst: 'glass', vol: 0.3, bars: 'x _ _ _' },
      { t: 'arp', inst: 'pizz', vol: 0.7, oct: -2, bars: '0 . . . 0 . 2 .' },
      { t: 'drum', vol: 0.45, prob: 0.3, amb: true, rev: 0.6, kit: { d: 'x..x.x..' } },
      { t: 'drum', vol: 0.7, min: 1, kit: { k: 'x.....x.x.......', b: '..x.x.....x.x...', h: 'x.o.x.o.x.o.x.o.' } },
      { t: 'arp', inst: 'sbass', vol: 0.5, oct: -2, min: 1, bars: '0 . 0 0 . 0 . 0' },
    ],
  },
  dun_tomb: {
    name: '모래 무덤', gain: 1.15, bpm: 80, key: 57, scale: PHD, rev: 0.45,
    chords: '0 0 1 0 0 6 1 0',
    parts: [
      { t: 'mel', inst: 'flute', vol: 0.55, on: '110', bars: [
        '0 _ _ _ 2 _ 1 0', '4 _ _ _ . . . .', '5 _ _ _ 3 _ 1 _', '2 _ 1 _ 0 _ . .',
        '4 _ _ _ 7 _ 8 7', '8 _ 6 _ 10 _ 8 _', '8 _ 7 6 5 _ 3 _', '2 _ _ _ 0 _ . .'] },
      { t: 'arp', inst: 'harp', vol: 0.45, oct: -1, pan: 0.25, bars: '0 . . 2 . . 3 .' },
      { t: 'chord', inst: 'pad', vol: 0.3, oct: -1, voice: [0, 2], bars: 'x _ _ _' },
      { t: 'arp', inst: 'bass', vol: 0.7, oct: -1, bars: '0 _ _ _ _ _ _ _' },
      { t: 'drum', vol: 0.45, kit: { B: 'x.....x.........', b: '............x.o.' } },
      { t: 'drum', vol: 0.7, min: 1, kit: { t: 'x.......x.x.....', b: '..x.x.....x...x.', c: 'x.x.x.x.x.x.x.x.' } },
    ],
  },
  dun_gale: {
    name: '바람 탑', gain: 1.1, bpm: 116, key: 62, scale: DOR, rev: 0.36,
    chords: '0 6 3 0 0 6 2 4',
    parts: [
      { t: 'mel', inst: 'flute', vol: 0.55, on: '011', bars: [
        '7 _ _ 4 7 _ 9 _', '8 _ _ 6 8 _ 10 _', '12 _ 10 _ 7 _ 10 _', '11 _ _ _ 9 _ . .',
        '7 _ _ 4 7 _ 9 _', '13 _ _ 10 8 _ 10 _', '11 _ 9 _ 6 _ 9 _', '8 _ _ _ 11 _ . .'] },
      { t: 'arp', inst: 'harp', vol: 0.5, pan: -0.25, bars: '0 1 2 3 2 1 0 1 2 3 2 1 0 1 2 1' },
      { t: 'chord', inst: 'glass', vol: 0.28, bars: 'x _ _ _' },
      { t: 'arp', inst: 'bass', vol: 0.65, oct: -2, bars: '0 _ _ 0 _ _ 0 _' },
      { t: 'drum', vol: 0.35, kit: { c: 'xoxoxoxoxoxoxoxo' } },
      { t: 'drum', vol: 0.7, min: 1, kit: { k: 'x.....x.x.....x.', T: '....x.......x.oo' } },
    ],
  },
  dun_arena: {
    name: '도장 수련장', bpm: 128, key: 62, scale: MIN, rev: 0.2,
    chords: '0 0 6 0 0 5 6 0',
    parts: [
      { t: 'mel', inst: 'harp', vol: 0.75, bars: [
        '7 _ 4 _ 7 9 7 4', '2 _ 4 _ 7 _ . .', '6 _ 8 _ 10 _ 8 6', '7 _ _ _ . . 4 _',
        '9 _ 7 _ 9 11 9 7', '12 _ 9 _ 7 _ 5 _', '10 _ 8 _ 6 _ 8 _', '7 _ _ _ . . . .'] },
      { t: 'mel', inst: 'flute', vol: 0.4, on: '01', pan: 0.2, bars: [
        '4 _ _ _ _ _ _ _', '2 _ _ _ 4 _ _ _', '6 _ _ _ _ _ _ _', '4 _ _ _ _ _ . .',
        '4 _ _ _ 7 _ _ _', '5 _ _ _ 7 _ _ _', '6 _ _ _ 8 _ _ _', '7 _ _ _ . . . .'] },
      { t: 'arp', inst: 'sbass', vol: 0.65, oct: -2, bars: '0 . 0 . 0 . 0 2' },
      { t: 'drum', vol: 0.85, kit: { t: 'x..x..x.x..x..x.', T: '......x.......xo', r: '....x.......x...' } },
    ],
  },
  boss: {
    name: '결전', gain: 1.23, bpm: 156, key: 60, scale: MIN, rev: 0.18, urgent: true, tempo: { 3: 1.07 },
    chords: '0 0 5 6 0 0 3 4^',
    parts: [
      { t: 'mel', inst: 'lead', vol: 0.5, bars: [
        '7 _ 7 4 7 _ 9 _', '11 _ 9 _ 7 _ 4 _', '12 _ 12 9 12 _ 14 _', '13 _ 10 _ 8 _ 10 _',
        '7 _ 7 4 7 _ 9 _', '11 _ 14 _ 11 _ 9 _', '10 _ 12 _ 14 _ 12 10', '11 _ _ _ 13# _ _ _'] },
      { t: 'arp', inst: 'sbass', vol: 0.8, oct: -2, bars: '0 0 3 0 0 3 0 0' },
      { t: 'chord', inst: 'pad', vol: 0.3, bars: 'x _ _ _ _ _ x _' },
      { t: 'arp', inst: 'chip', vol: 0.24, oct: 1, pan: 0.3, min: 2, bars: '0 2 1 2 3 2 1 2 0 2 1 2 3 2 1 2' },
      { t: 'mel', inst: 'chip', vol: 0.2, oct: 1, pan: -0.3, min: 3, bars: [
        '7 _ 7 4 7 _ 9 _', '11 _ 9 _ 7 _ 4 _', '12 _ 12 9 12 _ 14 _', '13 _ 10 _ 8 _ 10 _',
        '7 _ 7 4 7 _ 9 _', '11 _ 14 _ 11 _ 9 _', '10 _ 12 _ 14 _ 12 10', '11 _ _ _ 13# _ _ _'] },
      { t: 'drum', vol: 0.85, max: 1, kit: { k: 'x.....x.x.....x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' } },
      { t: 'drum', vol: 0.9, min: 2, kit: { k: 'x..x..x.x..x..x.', s: '....x.......x..o', h: 'xoxoxoxoxoxoxoxo', t: ['................', '..............xx'] } },
    ],
  },
  // ---------- 온라인 대전 ----------
  battle_lobby: {
    name: '대기실', gain: 1.2, bpm: 104, key: 65, scale: MAJ, rev: 0.2,
    chords: '0+ 5+ 3+ 4 0+ 5+ 1+ 4',
    parts: [
      { t: 'mel', inst: 'marimba', vol: 0.85, on: '1101', bars: [
        '9 _ 7 9 . 7 4 _', '7 _ 5 7 . 5 9 _', '10 _ 9 7 . 5 7 _', '8 _ _ _ 6 _ 4 _',
        '9 _ 7 9 . 11 9 _', '12 _ 11 9 . 7 9 _', '10 _ 8 10 . 8 5 _', '4 _ 6 _ 8 _ . .'] },
      { t: 'chord', inst: 'ep', vol: 0.55, pan: 0.2, bars: '. x . . x . . x' },
      { t: 'arp', inst: 'bass', vol: 0.8, oct: -2, bars: '0 _ . 0 2 _ . .' },
      { t: 'drum', vol: 0.6, kit: { k: 'x.....x...x.....', r: '....x.......x...', h: 'o.x.o.x.o.x.o.x.' } },
    ],
  },
  battle: {
    name: '별똥섬 대난투', gain: 1.4, bpm: 138, key: 64, scale: MIN, rev: 0.18, urgent: true,
    chords: '0 6 5 6 0 6 5 4^',
    parts: [
      { t: 'mel', inst: 'lead', vol: 0.5, oct: -1, on: '1101', bars: [
        '4 _ 7 _ 9 _ 7 4', '6 _ 8 _ 10 _ 8 6', '7 _ 9 _ 12 _ 9 7', '10 _ _ _ 8 _ 6 _',
        '11 _ 9 _ 7 _ 9 11', '13 _ 10 _ 8 _ 10 _', '12 _ 9 _ 7 _ 9 _', '8 _ _ _ 11 _ 13# _'] },
      { t: 'arp', inst: 'sbass', vol: 0.75, oct: -2, bars: '0 . 0 0 . 0 0 .' },
      { t: 'chord', inst: 'pad', vol: 0.28, bars: 'x _ _ _' },
      { t: 'arp', inst: 'chip', vol: 0.24, pan: 0.3, min: 1, bars: '0 2 1 2 3 2 1 2 0 2 1 2 3 2 1 2' },
      { t: 'drum', vol: 0.8, max: 0, kit: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' } },
      { t: 'drum', vol: 0.85, min: 1, kit: { k: 'x..x..x.x..x..x.', s: '....x.......x...', h: 'xoxoxoxoxoxoxoxo', T: ['................', '............x.xo'] } },
    ],
  },
};

// ================= 악보 → 음 =================
function degMidi(tr, d) { const n = tr.scale.length; const o = Math.floor(d / n); return tr.key + tr.scale[d - o * n] + 12 * o; }
function chordOf(tr, tok) {
  const m = /^(-?\d+)([+^v]*)$/.exec(tok);
  if (!m) throw new Error(`화음을 읽을 수 없어요: ${tok}`);
  const d = Number(m[1]); const fl = m[2];
  const tones = [degMidi(tr, d), degMidi(tr, d + 2) + (fl.includes('^') ? 1 : fl.includes('v') ? -1 : 0), degMidi(tr, d + 4)];
  if (fl.includes('+')) tones.push(degMidi(tr, d + 6));
  return tones;
}
function prep(tr) {
  if (tr._ok) return tr;
  tr.beats ??= 4;
  tr._chords = tr.chords.trim().split(/\s+/).map((bar) => bar.split(',').map((c) => chordOf(tr, c)));
  for (const p of tr.parts) {
    if (p.t === 'drum') p._kit = Object.entries(p.kit).map(([k, v]) => [k, Array.isArray(v) ? v : [v]]);
    else p._bars = (Array.isArray(p.bars) ? p.bars : [p.bars]).map((b) => b.trim().split(/\s+/));
  }
  tr._ok = true;
  return tr;
}
const NOTE = /^(-?\d+)([#b]?)$/;
// n번째 마디에 울릴 음들: { pi 파트, p 마디 안 위치(박), d 길이(박), m 음높이 또는 k 타악기, v 세기 }
function barEvents(tr, n, st, rnd = Math.random) {
  const L = tr._chords.length; const bar = n % L; const loop = Math.floor(n / L); const beats = tr.beats;
  const ch = tr._chords[bar]; const ev = [];
  tr.parts.forEach((p, pi) => {
    if ((p.min ?? 0) > st.intensity || (p.max ?? 9) < st.intensity) return;
    if (p.on && p.on[loop % p.on.length] === '0') return;
    if (p.t === 'drum') {
      if (st.night && !p.amb) return; // 밤에는 북을 쉰다
      for (const [k, pats] of p._kit) {
        const s = pats[n % pats.length]; const step = beats / s.length;
        for (let i = 0; i < s.length; i++) {
          const c = s[i];
          if (c === '.' || (p.prob && rnd() > p.prob)) continue;
          ev.push({ pi, p: i * step, d: step, k, v: c === 'X' ? 1.3 : c === 'o' ? 0.5 : 1 });
        }
      }
      return;
    }
    const seq = p._bars[n % p._bars.length]; const nxt = p._bars[(n + 1) % p._bars.length]; const step = beats / seq.length;
    const up = 12 * (p.oct ?? 0) + (st.shift ?? 0);
    for (let i = 0; i < seq.length; i++) {
      const tok = seq[i];
      if (tok === '.' || tok === '_') continue;
      let len = 1; while (i + len < seq.length && seq[i + len] === '_') len++;
      let d = len * step;
      if (i + len === seq.length) { let j = 0; while (j < nxt.length && nxt[j] === '_') j++; d += j * (beats / nxt.length); } // 다음 마디까지 늘인 음
      if (p.prob && rnd() > p.prob) continue;
      const pos = i * step; const c = ch[Math.min(ch.length - 1, Math.floor((pos / beats) * ch.length))];
      if (p.t === 'mel') {
        const m = NOTE.exec(tok); if (!m) throw new Error(`음을 읽을 수 없어요: ${tok}`);
        ev.push({ pi, p: pos, d, m: degMidi(tr, Number(m[1])) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + up, v: 1 });
      } else if (p.t === 'arp') {
        const idx = Number(tok); const oc = Math.floor(idx / c.length);
        ev.push({ pi, p: pos, d, m: c[idx - oc * c.length] + 12 * oc + up, v: 1 });
      } else {
        // 화음은 한 옥타브 안으로 모아서 마디가 바뀌어도 부드럽게 이어지게
        const base = tr.key - 5; const ms = [];
        for (const vi of p.voice ?? [0, 1, 2, 3]) if (vi < c.length) ms.push(base + ((((c[vi] - base) % 12) + 12) % 12));
        for (let x = 0; x < ms.length; x++) if (ms.some((y) => y - ms[x] === 1)) ms[x] += 12; // 반음으로 딱 붙은 두 음은 떼어 놓는다 (탁하게 들려서)
        for (const m of ms) ev.push({ pi, p: pos, d, m: m + up, v: 0.8 });
      }
    }
  });
  if (tr.swing) for (const e of ev) { const f = e.p % 1; if (Math.abs(f - 0.5) < 0.01) e.p += tr.swing * 0.5; }
  ev.sort((a, b) => a.p - b.p);
  return ev;
}

// ================= 악기 =================
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function osc(a, type, f, t, end, detune = 0) {
  const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (detune) o.detune.setValueAtTime(detune, t);
  o.start(t); o.stop(end);
  return o;
}
// 톡 치고 잦아드는 소리
function pluckEnv(a, t, peak, dec, att = 0.004) {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec);
  return g;
}
// 누르고 있는 동안 이어지는 소리
function holdEnv(a, t, d, peak, att, rel, sus = 1, decTc = 0.2) {
  const g = a.createGain(); att = Math.min(att, d * 0.5);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + att);
  if (sus < 1) g.gain.setTargetAtTime(peak * sus, t + att, decTc);
  g.gain.setTargetAtTime(0, t + Math.max(d, att + 0.01), rel / 3);
  return g;
}
function lowpass(a, f, q = 0.7) { const n = a.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = q; return n; }
function vibrato(a, o, f, t, end, depth = 0.006, rate = 5.2) {
  const l = osc(a, 'sine', rate, t, end); const lg = a.createGain();
  lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * depth, t + 0.35);
  l.connect(lg).connect(o.frequency);
}

const VOICE = {
  marimba(a, out, f, t, d, v) {
    const dec = Math.min(0.9, 0.3 + 90 / f);
    const g = pluckEnv(a, t, v, dec, 0.003); osc(a, 'sine', f, t, t + dec + 0.05).connect(g).connect(out);
    const g2 = pluckEnv(a, t, v * 0.3, 0.07, 0.002); osc(a, 'sine', f * 4, t, t + 0.12).connect(g2).connect(out);
  },
  bell(a, out, f, t, d, v) {
    const end = t + 1.7; const c = osc(a, 'sine', f, t, end); const m = osc(a, 'sine', f * 3.51, t, end);
    const mg = a.createGain(); mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.3);
    m.connect(mg).connect(c.frequency);
    c.connect(pluckEnv(a, t, v * 0.8, 1.6, 0.002)).connect(out);
  },
  ep(a, out, f, t, d, v) {
    const end = t + d + 0.8; const c = osc(a, 'sine', f, t, end); const m = osc(a, 'sine', f, t, end);
    const mg = a.createGain(); mg.gain.setValueAtTime(f * 1.3, t); mg.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.35);
    m.connect(mg).connect(c.frequency);
    c.connect(holdEnv(a, t, d, v * 0.8, 0.006, 0.5, 0.35, 0.3)).connect(out);
  },
  pad(a, out, f, t, d, v) {
    const end = t + d + 1.6; const lp = lowpass(a, Math.min(2400, 500 + f * 2.2));
    osc(a, 'sawtooth', f, t, end, -7).connect(lp); osc(a, 'sawtooth', f, t, end, 7).connect(lp);
    lp.connect(holdEnv(a, t, d, v * 0.3, Math.min(0.7, d * 0.4), 0.9)).connect(out);
  },
  glass(a, out, f, t, d, v) {
    const end = t + d + 3; const g = holdEnv(a, t, d, v * 0.55, Math.min(1.1, d * 0.45), 2);
    osc(a, 'sine', f, t, end).connect(g); osc(a, 'triangle', f, t, end, 6).connect(g);
    const g2 = a.createGain(); g2.gain.value = 0.25; osc(a, 'sine', f * 2, t, end, -4).connect(g2).connect(g);
    g.connect(out);
  },
  flute(a, out, f, t, d, v) {
    const end = t + d + 0.5; const o = osc(a, 'triangle', f, t, end); vibrato(a, o, f, t, end);
    const g = holdEnv(a, t, d, v * 0.75, 0.07, 0.3); o.connect(g);
    const g2 = a.createGain(); g2.gain.value = 0.2; osc(a, 'sine', f * 2, t, end).connect(g2).connect(g);
    g.connect(out);
  },
  reed(a, out, f, t, d, v) {
    const end = t + d + 0.4; const lp = lowpass(a, Math.min(3200, 900 + f * 3));
    const o = osc(a, 'square', f, t, end); vibrato(a, o, f, t, end, 0.004, 5.6); o.connect(lp);
    osc(a, 'sawtooth', f, t, end, 9).connect(lp);
    lp.connect(holdEnv(a, t, d, v * 0.28, 0.04, 0.25)).connect(out);
  },
  bass(a, out, f, t, d, v) {
    const end = t + d + 0.3; const lp = lowpass(a, 700); const g = holdEnv(a, t, d, v * 0.7, 0.01, 0.15, 0.7, 0.25);
    osc(a, 'triangle', f, t, end).connect(lp);
    const sg = a.createGain(); sg.gain.value = 0.3; osc(a, 'sawtooth', f, t, end).connect(sg).connect(lp);
    lp.connect(g).connect(out);
  },
  sbass(a, out, f, t, d, v) {
    const end = t + d + 0.2; const lp = lowpass(a, 1600, 3);
    lp.frequency.setValueAtTime(1600, t); lp.frequency.setTargetAtTime(320, t, 0.07);
    osc(a, 'sawtooth', f, t, end).connect(lp);
    lp.connect(holdEnv(a, t, Math.min(d, 0.28), v * 0.5, 0.006, 0.1)).connect(out);
  },
  lead(a, out, f, t, d, v) {
    const end = t + d + 0.3; const lp = lowpass(a, 3200, 1.2);
    const o = osc(a, 'square', f, t, end); vibrato(a, o, f, t, end, 0.005, 6); o.connect(lp);
    osc(a, 'sawtooth', f, t, end, 11).connect(lp);
    lp.connect(holdEnv(a, t, d * 0.92, v * 0.3, 0.012, 0.18, 0.8, 0.15)).connect(out);
  },
  chip(a, out, f, t, d, v) {
    const dd = Math.min(d * 0.8, 0.22);
    osc(a, 'square', f, t, t + dd + 0.2).connect(holdEnv(a, t, dd, v * 0.3, 0.003, 0.08)).connect(out);
  },
  pizz(a, out, f, t, d, v) {
    const lp = lowpass(a, 2600); lp.frequency.setValueAtTime(2600, t); lp.frequency.setTargetAtTime(480, t, 0.05);
    osc(a, 'sawtooth', f, t, t + 0.4).connect(lp).connect(pluckEnv(a, t, v * 0.7, 0.3, 0.003)).connect(out);
  },
  harp(a, out, f, t, d, v) {
    const lp = lowpass(a, 4200); lp.frequency.setValueAtTime(4200, t); lp.frequency.setTargetAtTime(900, t, 0.14);
    const g = pluckEnv(a, t, v * 0.75, 1.2, 0.003);
    osc(a, 'triangle', f, t, t + 1.3).connect(lp);
    const sg = a.createGain(); sg.gain.value = 0.3; osc(a, 'sawtooth', f, t, t + 1.3).connect(sg).connect(lp);
    lp.connect(g).connect(out);
  },
};

// ---------- 타악기 ----------
function noiseOf(a) {
  if (!a._fvNoise) {
    const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    a._fvNoise = b;
  }
  return a._fvNoise;
}
function nz(a, out, t, dur, vol, type, freq, q = 0.7, att = 0.001) {
  const s = a.createBufferSource(); s.buffer = noiseOf(a); s.loop = true;
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = pluckEnv(a, t, vol, dur, att);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 1.5); s.stop(t + att + dur + 0.02);
}
function sweep(a, out, t, f0, f1, dur, vol, type = 'sine') {
  const o = a.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
  o.connect(pluckEnv(a, t, vol, dur, 0.002)).connect(out);
  o.start(t); o.stop(t + dur + 0.03);
}
const DRUM = {
  k(a, o, t, v) { sweep(a, o, t, 150, 50, 0.22, 0.6 * v); nz(a, o, t, 0.02, 0.18 * v, 'lowpass', 2200); },
  s(a, o, t, v) { nz(a, o, t, 0.15, 0.5 * v, 'bandpass', 1900, 0.6); sweep(a, o, t, 210, 150, 0.09, 0.35 * v, 'triangle'); },
  h(a, o, t, v) { nz(a, o, t, 0.04, 0.3 * v, 'highpass', 7000); },
  c(a, o, t, v) { nz(a, o, t, 0.06, 0.3 * v, 'bandpass', 5200, 1.2, 0.012); }, // 셰이커
  r(a, o, t, v) { sweep(a, o, t, 1750, 1700, 0.035, 0.3 * v); sweep(a, o, t, 820, 800, 0.03, 0.2 * v, 'triangle'); }, // 나무 딱
  t(a, o, t, v) { sweep(a, o, t, 130, 66, 0.36, 0.62 * v); nz(a, o, t, 0.03, 0.25 * v, 'lowpass', 1100); }, // 큰북
  T(a, o, t, v) { sweep(a, o, t, 230, 150, 0.2, 0.6 * v); },
  b(a, o, t, v) { sweep(a, o, t, 430, 330, 0.09, 0.45 * v); }, // 손북 높은 소리
  B(a, o, t, v) { sweep(a, o, t, 190, 120, 0.16, 0.65 * v); }, // 손북 낮은 소리
  m(a, o, t, v) { for (const f of [1310, 1975, 2790]) sweep(a, o, t, f, f * 0.995, 0.3, 0.1 * v); nz(a, o, t, 0.02, 0.2 * v, 'highpass', 3000); }, // 쇠 두드리는 소리
  d(a, o, t, v) { const f = 900 + Math.random() * 700; sweep(a, o, t, f, f * 1.9, 0.07, 0.25 * v); }, // 물방울
  w(a, o, t, v) { const f = 2500 + Math.random() * 900; sweep(a, o, t, f, f * 1.35, 0.07, 0.09 * v); sweep(a, o, t + 0.11, f * 1.1, f * 1.5, 0.06, 0.07 * v); }, // 새
  q(a, o, t, v) { for (let i = 0; i < 3; i++) sweep(a, o, t + i * 0.055, 4300, 4250, 0.03, 0.05 * v); }, // 풀벌레
};

// ================= 믹서 =================
function makeBus(a) {
  const master = a.createGain(); master.gain.value = 0;
  const comp = a.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
  const limit = a.createDynamicsCompressor(); // 음량을 끝까지 올려도 찢어지지 않게
  limit.threshold.value = -5; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.12;
  master.connect(comp).connect(limit).connect(a.destination);
  // 울림: 잦아드는 소음을 방의 울림으로 쓴다
  const len = Math.floor(a.sampleRate * 2.4); const ir = a.createBuffer(2, len, a.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c); let lp = 0;
    for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.45; d[i] = lp * (1 - i / len) ** 2.6; }
  }
  const rev = a.createConvolver(); rev.buffer = ir;
  const revOut = a.createGain(); revOut.gain.value = 0.9;
  rev.connect(revOut).connect(master);
  return { master, rev };
}

class Deck {
  constructor(a, bus, tr, st, bar = 0) {
    this.a = a; this.tr = prep(tr); this.st = st; this.n = bar; this.ev = null; this.i = 0; this.t = 0; this.dead = false;
    this.out = a.createGain(); this.out.gain.value = 0;
    this.wet = a.createGain(); this.wet.gain.value = 0;
    if (st.night) { const lp = lowpass(a, 2300); this.out.connect(lp).connect(bus.master); } else this.out.connect(bus.master);
    this.wet.connect(bus.rev);
    this.parts = tr.parts.map((p) => {
      const g = a.createGain(); g.gain.value = (p.vol ?? 1) * (tr.gain ?? 1);
      let node = g;
      if (p.pan && a.createStereoPanner) { const pn = a.createStereoPanner(); pn.pan.value = p.pan; node.connect(pn); node = pn; }
      node.connect(this.out);
      const send = a.createGain(); send.gain.value = p.rev ?? tr.rev ?? 0.2; node.connect(send); send.connect(this.wet);
      return g;
    });
  }
  fade(to, sec, at = this.a.currentTime) {
    for (const g of [this.out.gain, this.wet.gain]) { g.cancelScheduledValues(at); g.setValueAtTime(g.value, at); g.linearRampToValueAtTime(to, at + sec); }
  }
  start(t0, sec) { this.t = t0; this.fade(1, sec, Math.max(0, t0 - 0.02)); }
  stop(sec) {
    this.dead = true; this.fade(0, sec);
    if (typeof setTimeout === 'function') setTimeout(() => { this.out.disconnect(); this.wet.disconnect(); }, (sec + 4) * 1000);
  }
  // until 시각까지 울릴 음을 미리 예약한다
  pump(until) {
    const { a, tr, st } = this;
    while (!this.dead) {
      if (!this.ev) {
        this.spb = 60 / (tr.bpm * (tr.tempo?.[st.intensity] ?? 1) * (st.night ? 0.9 : 1));
        this.ev = barEvents(tr, this.n, st); this.i = 0;
      }
      while (this.i < this.ev.length) {
        const e = this.ev[this.i]; let t = this.t + e.p * this.spb;
        if (t > until) return;
        if (t < a.currentTime - 0.05) { this.t += a.currentTime - t + 0.06; t = this.t + e.p * this.spb; } // 화면이 멈췄다 돌아오면 지금부터 다시
        const p = tr.parts[e.pi]; const out = this.parts[e.pi]; const v = e.v * (0.88 + Math.random() * 0.24);
        t += Math.random() * 0.006;
        if (e.k) DRUM[e.k](a, out, t, v);
        else VOICE[p.inst](a, out, hz(e.m), t, e.d * this.spb, v * 0.2);
        this.i++;
      }
      const end = this.t + tr.beats * this.spb;
      if (end > until) return;
      this.t = end; this.n++; this.ev = null;
    }
  }
}

// ================= 장소에 맞춰 틀기 =================
const KEY = 'fv_music';
let vol = 0.6; let on = true; let muted = false;
try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s) { vol = Math.min(1, Math.max(0, Number(s.v) || 0)); on = s.on !== false; } } catch { /* 무시 */ }
try { muted = localStorage.getItem('fv_mute') === '1'; } catch { /* 무시 */ }

let ctx = null; let bus = null; let cur = null; let want = null; let wantSince = 0; let timer = null; let calmAt = 0; let idleSince = 0;
const resumeBar = {}; // 곡마다 멈춘 마디: 돌아오면 이어서 연주한다
const audible = () => on && !muted && vol > 0 && !(typeof document !== 'undefined' && document.hidden);
const BASE = 0.6;
const level = () => BASE * vol ** 1.5;
function save() { try { localStorage.setItem(KEY, JSON.stringify({ v: vol, on })); } catch { /* 무시 */ } }

function halt(sec) {
  if (!cur) return;
  resumeBar[cur.id] = cur.n; cur.stop(sec); cur = null;
}
function tick() {
  if (!ctx) return;
  const now = performance.now();
  if (!audible() || !want) {
    halt(0.5);
    if (!idleSince) idleSince = now;
    if (now - idleSince > 3000 && ctx.state === 'running') ctx.suspend(); // 안 들릴 때는 쉬게 해서 배터리를 아낀다
    return;
  }
  idleSince = 0;
  if (ctx.state !== 'running') { ctx.resume(); return; }
  bus.master.gain.setTargetAtTime(level(), ctx.currentTime, 0.08);
  if (!cur || cur.key !== want.key) {
    const tr = TRACKS[want.id];
    if (!cur || now - wantSince >= (want.hold ?? (tr.urgent ? 120 : 700))) {
      const fadeSec = !cur ? 1.2 : tr.urgent ? 0.5 : 1.8;
      halt(fadeSec);
      cur = new Deck(ctx, bus, tr, { intensity: want.intensity, night: want.night, shift: want.shift }, resumeBar[want.id] ?? 0);
      cur.id = want.id; cur.key = want.key;
      cur.start(ctx.currentTime + 0.12, fadeSec * 0.8);
    }
  } else if (cur.st.intensity !== want.intensity) {
    // 긴장은 바로 오르고, 싸움이 끝나면 조금 있다가 가라앉는다
    if (want.intensity > cur.st.intensity) { cur.st.intensity = want.intensity; calmAt = 0; }
    else if (!calmAt) calmAt = now + 4000;
    else if (now >= calmAt) { cur.st.intensity = want.intensity; calmAt = 0; }
  } else calmAt = 0;
  if (cur) cur.pump(ctx.currentTime + 0.3);
}
function unlock() {
  if (!ctx) {
    if (!audible()) return; // 꺼 둔 사람에게는 아예 만들지 않는다
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); bus = makeBus(ctx);
    timer = setInterval(tick, 60);
  }
  if (ctx.state === 'suspended' && audible()) ctx.resume();
}
if (typeof window !== 'undefined') {
  for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, unlock, { passive: true, capture: true });
}

export const music = {
  // 지금 있는 곳을 알려 준다 (자주 불러도 된다). o: { night 밤, intensity 긴장도, shift 조옮김, hold 바꾸기 전 기다림(ms) }
  scene(id, o = {}) {
    if (!TRACKS[id]) { want = null; return; }
    const tr = TRACKS[id]; const night = Boolean(o.night && tr.nightMod); const shift = o.shift ?? 0;
    const key = `${id}|${night ? 1 : 0}|${shift}`;
    if (!want || want.key !== key) { want = { id, key, night, shift, hold: o.hold }; wantSince = performance.now(); }
    want.intensity = o.intensity ?? 0;
  },
  has: (id) => Boolean(TRACKS[id]),
  unlock,
  get volume() { return vol; },
  setVolume(v) { vol = Math.min(1, Math.max(0, v)); save(); if (vol > 0) unlock(); },
  get on() { return on; },
  setOn(v) { on = Boolean(v); save(); if (on) unlock(); },
  setMuted(v) { muted = Boolean(v); if (!muted) unlock(); },
  get title() { return cur ? cur.tr.name : want && TRACKS[want.id] ? TRACKS[want.id].name : ''; },
  get playing() { return cur ? cur.key : null; },
  get intensity() { return cur ? cur.st.intensity : 0; },
};

// 확인용: 악보 검사와 소리 뽑아 보기
export const __test = {
  prep, barEvents, degMidi, VOICE, DRUM,
  render(a, id, st = {}, seconds = 20) {
    const b = makeBus(a); b.master.gain.value = 0.6 * 0.6 ** 1.5;
    const d = new Deck(a, b, TRACKS[id], { intensity: 0, night: false, shift: 0, ...st }, st.bar ?? 0);
    d.out.gain.value = 1; d.wet.gain.value = 1; d.t = 0.05;
    d.pump(seconds);
    return d;
  },
};
