// Claude API 연결 부분. 키는 사용자가 넣은 것만 쓰고, 이 파일에는 어떤 키도 없다.
// 키가 없으면 mock* 함수가 대신 답한다(체험 모드).
import { MATERIALS } from './buildings.js';
import { NPC_QUEST_ITEMS } from './data.js';

const WORLD = `"반딧불 시"는 바다 위 작은 섬에 있는 아기자기한 판타지 도시다. 밤이면 반딧불과 가로등이 거리를 밝히고, 노란 전차가 순환로를 돈다.
도시에는 시청, 도토리 은행, 모험가 길드, 부엉이 도서관, 우체국, 튼튼 체육관, 검바람 도장, 쿵쿵 대장간, 옷가게 "실과 바늘", 달그락 식당, 포리 빵집, 토토 상회가 있고, 남쪽엔 달맞이 공원과 연못, 서쪽엔 속삭임 숲과 새벽 농장, 동쪽엔 돌무지 언덕, 남쪽 끝엔 모래톱 해변과 등대가 있다.
섬 곳곳에 던전이 있다: 북쪽 "이끼 동굴", 공원 옆 "옛 수로", 동쪽 "불씨 광산", 북서쪽 산의 "서리 굴", 등대 지하 "그림자 등대". 각 던전 3층에 보스가 산다.
플레이어는 이 도시에 막 이사 온 새내기 주민으로, 알바하고 운동하고 공부하며 자라고, 던전을 탐험하고, "내 집터"에 원하는 건물을 짓는다. 화폐는 "별조각"이다.
기존 게임이나 작품의 캐릭터·지명·이름은 쓰지 않는다.`;

const NPC_SYSTEM = `${WORLD}

너는 이 도시 주민 한 명을 연기한다. 아래 [이웃 정보]의 성격과 말투를 지켜.
- line: 플레이어에게 하는 대사. 아주 짧고 쉬운 한국어로, 1~2문장, 전체 50자 이내. 어려운 단어·긴 설명 금지. 친구한테 말하듯 개성 있게. 플레이어가 한 말에 바로 반응해. 가끔 플레이어의 칭호·능력치·가진 물건·지금 시각을 언급해. 네 직업과 가게 이야기도 자연스럽게 해.
- 부탁을 줄 때는 "무엇을 몇 개" 가져오면 되는지 대사에 분명히 말해.
- choices: 플레이어가 고를 대답 3개. 각각 12자 이내의 아주 짧은 말. 하나는 장난스럽게. 하나는 대화를 끝내는 인사(예: "또 올게요!").
- friendship_delta: 이번 대화로 친밀도가 얼마나 변했는지 -1~2.
- quest: 진행 중인 부탁이 없고 대화 흐름이 맞으면 가끔 새 부탁을 줘(active true). item은 반드시 다음 중 하나: ${NPC_QUEST_ITEMS.join(', ')}. qty 1~6, reward_coins 5~40. 줄 부탁이 없으면 active false, 나머지는 빈 값/0.
- complete_quest: [현재 부탁]이 있고 플레이어 가방에 그 물건이 충분하며 플레이어가 건네려 하면 true. 아니면 false.
- gift: 아주 친하거나 특별한 순간에만 작은 선물(item은 위 목록 중 하나, qty 1~2). 아니면 item "" qty 0.`;

const BLUEPRINT_SYSTEM = `${WORLD}

너는 도시의 건축가다. 플레이어가 말로 설명한 건물을 3D 블록 설계도로 만든다.
- 부품(parts)은 box, cylinder, cone, sphere 도형으로만 만든다. 6~30개.
- 좌표: 바닥 중심이 (0,0,0), y가 위쪽. x와 z는 -4~4 안. y는 부품 중심 높이(0~9). w,h,d는 크기(0.1~8). cylinder와 cone은 w가 지름. cone은 4각뿔(지붕용, rot_y 0.785이면 정사각 지붕).
- 부품이 땅에 붙어 있고 서로 이어지도록, 그리고 정면(+z 방향)에 문이나 입구가 보이게 해.
- color는 "#rrggbb". 아기자기한 판타지 도시에 어울리는 따뜻한 색감으로.
- cost는 크기에 맞게 재료 1~4종류(${MATERIALS.join(', ')} 중), 각 1~15개.
- sleep: 잠잘 수 있는 집이면 true. light: 밤에 빛나는 물건이면 true.
- name은 10자 이내 한국어, description은 한 문장.`;

const S = (props, required = Object.keys(props)) => ({ type: 'object', properties: props, required, additionalProperties: false });

const NPC_SCHEMA = S({
  line: { type: 'string' },
  choices: { type: 'array', items: { type: 'string' } },
  friendship_delta: { type: 'integer' },
  quest: S({
    active: { type: 'boolean' }, description: { type: 'string' }, item: { type: 'string' },
    qty: { type: 'integer' }, reward_coins: { type: 'integer' },
  }),
  complete_quest: { type: 'boolean' },
  gift: S({ item: { type: 'string' }, qty: { type: 'integer' } }),
});

const BLUEPRINT_SCHEMA = S({
  name: { type: 'string' },
  description: { type: 'string' },
  sleep: { type: 'boolean' },
  light: { type: 'boolean' },
  cost: { type: 'array', items: S({ item: { type: 'string', enum: MATERIALS }, qty: { type: 'integer' } }) },
  parts: {
    type: 'array',
    items: S({
      shape: { type: 'string', enum: ['box', 'cylinder', 'cone', 'sphere'] },
      x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' },
      w: { type: 'number' }, h: { type: 'number' }, d: { type: 'number' },
      rot_y: { type: 'number' }, color: { type: 'string' },
    }),
  },
});

// Haiku에는 서버 쪽 fallback이 없어서, 지원하는 모델에만 켠다.
const FALLBACK_MODELS = new Set(['claude-fable-5-2', 'claude-opus-5-5', 'claude-sonnet-5-5']);

let sdkPromise = null;
const loadSdk = () => (sdkPromise ??= import('../vendor/anthropic-sdk.mjs').then((m) => m.default));

export class GameAIError extends Error {}

async function callClaude({ apiKey, model, system, schema, userText, effort = 'low' }) {
  const Anthropic = await loadSdk();
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  let response;
  try {
    response = await client.beta.messages.create({
      model,
      max_tokens: 12000,
      ...(FALLBACK_MODELS.has(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      output_config: { effort, format: { type: 'json_schema', schema } },
      messages: [{ role: 'user', content: userText }],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new GameAIError('API 키가 맞지 않아요. 설정에서 키를 확인해 주세요.');
    if (err instanceof Anthropic.PermissionDeniedError) throw new GameAIError('이 키로는 이 모델을 쓸 수 없어요. 설정에서 다른 모델을 골라 보세요.');
    if (err instanceof Anthropic.RateLimitError) throw new GameAIError('요청이 많거나 크레딧이 부족해요. 잠깐 뒤에 다시 해 주세요.');
    if (err instanceof Anthropic.APIConnectionError) throw new GameAIError('Claude에 연결하지 못했어요. 인터넷을 확인해 주세요.');
    if (err instanceof Anthropic.APIError) throw new GameAIError(`Claude 오류 (${err.status ?? '?'}): ${err.message}`);
    throw err;
  }
  if (response.stop_reason === 'refusal') throw new GameAIError('그 이야기는 만들 수 없대요. 다르게 말해 볼까요?');
  if (response.stop_reason === 'max_tokens') throw new GameAIError('답이 너무 길어져서 끊겼어요. 다시 해 주세요.');
  const text = response.content.find((b) => b.type === 'text')?.text;
  try { return JSON.parse(text); } catch { throw new GameAIError('Claude의 답을 읽지 못했어요. 다시 해 주세요.'); }
}

export async function npcTalk({ apiKey, model, npc, player, message }) {
  if (!apiKey) return mockNpc(npc, player, message);
  const userText = [
    '[이웃 정보]', `${npc.name} (${npc.job ?? '주민'}): ${npc.persona}`, `친밀도 ${npc.friendship}/10`,
    '', '[현재 부탁]', npc.quest ? `${npc.quest.description} (${npc.quest.item} ${npc.quest.qty}개, 보상 ${npc.quest.reward_coins} 별조각)` : '없음',
    '', '[플레이어 상황]', JSON.stringify(player),
    '', '[최근 대화]', npc.history.length ? npc.history.slice(-8).join('\n') : '(처음 만남)',
    '', '[플레이어가 한 말]', message,
  ].join('\n');
  return callClaude({ apiKey, model, system: NPC_SYSTEM, schema: NPC_SCHEMA, userText });
}

export async function designBuilding({ apiKey, model, request }) {
  if (!apiKey) return mockBlueprint(request);
  return callClaude({
    apiKey, model, system: BLUEPRINT_SYSTEM, schema: BLUEPRINT_SCHEMA, effort: 'medium',
    userText: `플레이어가 원하는 건물: ${request}`,
  });
}

// ---------- 체험 모드 ----------
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function mockNpc(npc, player, message) {
  const q = npc.quest;
  const have = q ? (player.inventory[q.item] ?? 0) : 0;
  const lines = npc.lines?.length ? npc.lines : ['안녕하세요! 오늘도 좋은 하루예요.', '도시 생활은 좀 익숙해졌어요?', '요즘 던전 이야기가 자자해요.'];
  if (q && have >= q.qty && /줄|여기|가져|건네|부탁|받아/.test(message)) {
    return { line: `우와, 정말 ${q.item}을(를) 가져왔구나! 고마워, 이거 받아.`, choices: ['천만에요!', '또 필요하면 말해요', '다음엔 더 큰 부탁도 OK'], friendship_delta: 2, quest: { active: false, description: '', item: '', qty: 0, reward_coins: 0 }, complete_quest: true, gift: { item: '', qty: 0 } };
  }
  let quest = { active: false, description: '', item: '', qty: 0, reward_coins: 0 };
  if (!q && Math.random() < 0.4) {
    const item = pick(['나무', '돌', '이끼', '은빛 송어', '도토리빵', '꼬치', '끈적 젤리']);
    const qty = ['도토리빵', '꼬치', '끈적 젤리'].includes(item) ? 2 : 3;
    quest = { active: true, description: `${item} ${qty}개만 구해다 줄래?`, item, qty, reward_coins: 10 + qty * 3 };
  }
  return {
    line: quest.active ? `${pick(lines)} 아 참, ${quest.description}` : pick(lines),
    choices: q ? [`${q.item} 여기 있어요`, '요즘 어때요?', '또 올게요!'] : ['요즘 어때요?', '도와줄 거 있어요?', '또 올게요!'],
    friendship_delta: 1,
    quest,
    complete_quest: false,
    gift: { item: '', qty: 0 },
  };
}

function mockBlueprint(request) {
  const r = request.replace(/\s/g, '');
  if (/버섯/.test(r)) {
    return {
      name: '버섯 집', description: '빨간 갓을 쓴 동글동글 버섯 집', sleep: true, light: false,
      cost: [{ item: '나무', qty: 4 }, { item: '이끼', qty: 2 }],
      parts: [
        { shape: 'cylinder', x: 0, y: 1.3, z: 0, w: 2.6, h: 2.6, d: 2.6, rot_y: 0, color: '#f3e6cf' },
        { shape: 'sphere', x: 0, y: 3.1, z: 0, w: 4.6, h: 2.4, d: 4.6, rot_y: 0, color: '#d9443a' },
        { shape: 'sphere', x: 1, y: 3.9, z: 1, w: 0.6, h: 0.3, d: 0.6, rot_y: 0, color: '#ffffff' },
        { shape: 'sphere', x: -1.2, y: 3.6, z: 0.6, w: 0.5, h: 0.3, d: 0.5, rot_y: 0, color: '#ffffff' },
        { shape: 'box', x: 0, y: 0.8, z: 1.3, w: 0.8, h: 1.5, d: 0.1, rot_y: 0, color: '#7b5234' },
      ],
    };
  }
  if (/탑|등대/.test(r)) {
    return {
      name: '별빛 탑', description: '꼭대기가 은은하게 빛나는 작은 탑', sleep: false, light: true,
      cost: [{ item: '돌', qty: 6 }, { item: '빛나는 수정', qty: 1 }],
      parts: [
        { shape: 'cylinder', x: 0, y: 2.5, z: 0, w: 2, h: 5, d: 2, rot_y: 0, color: '#d8d2c4' },
        { shape: 'cylinder', x: 0, y: 5.3, z: 0, w: 2.4, h: 0.6, d: 2.4, rot_y: 0, color: '#7a6f63' },
        { shape: 'box', x: 0, y: 6.0, z: 0, w: 0.9, h: 0.9, d: 0.9, rot_y: 0, color: '#ffe9a8' },
        { shape: 'cone', x: 0, y: 7.0, z: 0, w: 2, h: 1.2, d: 2, rot_y: 0.785, color: '#3e5c8a' },
        { shape: 'box', x: 0, y: 0.8, z: 1.0, w: 0.7, h: 1.4, d: 0.1, rot_y: 0, color: '#6b4426' },
      ],
    };
  }
  const colors = [['#f1c27d', '#3e7cb1'], ['#e8d5b0', '#4f7d5c'], ['#f7f1e3', '#b5483f']];
  const [wall, roof] = pick(colors);
  return {
    name: request.slice(0, 10) || '작은 집', description: `${request}을(를) 닮은 아담한 건물 (체험 모드 설계)`, sleep: true, light: false,
    cost: [{ item: '나무', qty: 5 }, { item: '돌', qty: 1 }],
    parts: [
      { shape: 'box', x: 0, y: 1.2, z: 0, w: 3.2, h: 2.4, d: 3, rot_y: 0, color: wall },
      { shape: 'cone', x: 0, y: 3.2, z: 0, w: 3.4, h: 1.6, d: 3.2, rot_y: 0.785, color: roof },
      { shape: 'box', x: 0, y: 0.9, z: 1.51, w: 0.8, h: 1.6, d: 0.1, rot_y: 0, color: '#6b4426' },
    ],
  };
}
