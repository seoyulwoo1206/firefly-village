// Claude API 연결 부분. 이 파일에는 어떤 키도 없다.
// 사용자가 자기 키를 넣으면 그 키로, 없으면 "모두의 Claude" 중계 서버(ai-config.js)로 부른다.
// 둘 다 없거나 막히면 mock* 함수가 대신 답한다(체험 모드).
import { MATERIALS, SHAPES, TEXTURES } from './buildings.js?v=5.10';
import { NPC_QUEST_ITEMS, ITEM_SOURCE, RESIDENTS } from './data.js?v=5.31';
import { AI_QUEST_KINDS, AI_QUEST_TARGETS, AI_QUEST_GUIDE, STORY_KEYS, mockOffer } from './missions.js?v=5.31';
import { hail } from './names.js?v=5.31';
import { worldText, guideText, eventsText, trimPlaces, guideAnswer, eventAnswer } from './guide.js?v=5.31';

// 세계 소개와 [도시 안내]는 게임 데이터에서 만든다 (js/guide.js). 던전·섬·가게·행사·펫이 늘어도 여기는 고치지 않는다.
const WORLD = worldText();

// 주민 대화의 시스템 프롬프트 = 세계 소개 + 규칙(모두에게 같다) + 플레이어 레벨에 맞춘 [도시 안내]
const NPC_RULES = `${WORLD}

너는 이 도시 주민 한 명을 연기한다. 아래 [이웃 정보]의 성격과 말투를 지켜. 이웃은 모두 사람이야(루미만 요정). 이름이 동물 같아도 별명일 뿐이니 동물인 척하지 마.
- line: 플레이어에게 하는 대사. 쉬운 한국어로 1~2문장, 보통 50자 이내. 친구한테 말하듯 개성 있게. 플레이어가 한 말에 바로 반응해. 플레이어가 무언가를 묻거나 원하면 돌려 말하지 말고 첫 문장에서 바로 답을 줘(이때는 90자까지 괜찮아). 가끔 플레이어의 칭호·능력치·가진 물건·지금 시각을 언급해. [플레이어 상황]에 pet(데리고 다니는 펫)이 있으면 가끔 그 펫에게 말을 걸거나 귀여워해 줘.
- 이름 부르기: [플레이어 상황]에 name이 있으면 그게 플레이어의 이름이야. 처음 인사할 때, 고마울 때, 부탁할 때처럼 자연스러운 순간에 네 말투에 맞게 이름을 불러 줘(반말이면 "민준아"·"서아야", 높임말이면 "민준 님"·"민준 씨"). 두세 번에 한 번쯤이면 충분하고, 한 대사에 한 번만. name이 없으면 이름을 지어내지 말고 부르지 마.
- [플레이어가 원하는 것]이 있으면 그것부터 들어줘:
  · "부탁 받기": 진행 중인 부탁이 없으면 반드시 quest.active true로 부탁을 하나 줘. 이미 있으면 그 부탁이 뭔지 다시 알려주고 어떻게 하면 되는지 알려줘.
  · "길 묻기": [도시 안내]로 어디에 있는지, 어떻게 구하는지 정확히 답하고 guide_to에 그곳 이름을 넣어.
  · "조언 듣기": [플레이어 상황]의 지금 퀘스트와 능력치를 보고 지금 하면 좋은 일 한 가지를 구체적으로 알려줘.
  · "부탁 수락함": 고마워하고, 어디서 어떻게 하면 되는지 한마디로 알려줘. 새 부탁은 주지 마.
  · "부탁 거절함": 괜찮다고 가볍게 넘겨. 새 부탁은 주지 마.
  · "부탁 끝냄": 플레이어가 부탁한 일을 방금 끝냈고(물건을 건넸거나, 해 달라던 일을 하고 왔거나, 잃어버린 물건을 찾아 줬어) 보상도 받았어. 진심으로 고마워하고 어땠는지 한마디 물어봐도 좋아. 새 부탁은 주지 마.
  · "전달받음": 플레이어가 다른 이웃이 보낸 물건을 방금 너에게 건네줬어. 반가워하고 보낸 이웃 이야기를 한마디 해. 새 부탁은 주지 마.
  · "특별 부탁": 아주 친한 플레이어에게만 하는 특별한 부탁이야. [플레이어가 한 말]에 적힌 일을, 네 사정에 맞게 왜 필요한지 곁들여 1~2문장으로 부탁해. 일의 내용과 숫자는 바꾸지 말고, 답례도 적힌 대로만 말해. quest는 active false로 둬(게임이 처리해).
- 친밀도가 오를수록 더 허물없이 대해. 친밀도 3부터 친구, 5부터 친한 친구, 7부터 단짝, 9부터 둘도 없는 사이야. [플레이어가 한 말]에 네가 오늘의 선물을 건넸다고 적혀 있으면 그 선물 이야기를 한마디 해.
- choices: 플레이어가 고를 대답 3개. 각각 12자 이내의 아주 짧은 말. 하나는 장난스럽게. 하나는 대화를 끝내는 인사(예: "또 올게요!").
- friendship_delta: 이번 대화로 친밀도가 얼마나 변했는지 -1~2.
- quest: 부탁은 "제안"이야. 플레이어가 수락해야 할 일이 돼. 줄 때는 line에서 무엇을 해 달라는지 분명히 말하고, kind·target·thing·item·qty를 그 말과 똑같이 맞춰. 부탁이 없으면 active false, kind "", item "", target "", thing "", 나머지 0.
  ${AI_QUEST_GUIDE}
  fetch의 item은 반드시 다음 중 하나: ${NPC_QUEST_ITEMS.join(', ')} (네 가게에서 파는 물건은 부탁하지 마). 플레이어 레벨이 낮으면 쉬운 것(나무, 돌, 도토리빵, 꼬치, 은빛 송어, 슬라임, 가까운 곳)만.
- complete_quest: 항상 false로 둬(물건 건네기는 게임이 처리해).
- gift: 플레이어가 물건을 달라고 하거나 특별한 순간이고 친밀도가 5 이상이면 작은 선물을 줄 수 있어(item은 위 목록 중 하나, qty 1~2). 친밀도가 낮으면 "더 친해지면 줄게"처럼 말하고 item "" qty 0.
- guide_to: 플레이어를 어떤 곳으로 안내할 때 [안내할 수 있는 곳] 목록에 있는 이름을 글자 그대로 넣어. 안내하지 않으면 "".
- [보물 소문]: 도시와 섬 곳곳에 옛 보물이 숨어 있고 플레이어는 그걸 찾아 "보물 도감"을 채우는 중이야. [보물 소문]에 문장이 있으면 그건 네가 얼마 전에 주워들은 소문이야. 플레이어가 보물·소문·숨겨진 것·재미있는 일을 물으면 그 소문을 네 말투로 알려 주고, 그 밖에는 서너 번에 한 번쯤만 지나가듯 흘려. 소문에 없는 장소는 지어내지 마. "없음"이면 보물 이야기는 먼저 꺼내지 마.
- [오늘의 행사]: 반딧불 시에는 날마다 낮 행사와 밤 행사가 하나씩 열려(📅 행사 달력에서 볼 수 있어). [오늘의 행사]에 적힌 것만 사실이야. "오늘" 줄은 오늘 열리는 행사, "하는 법" 줄은 그 행사에서 할 일, "내일" 줄은 내일 열리는 행사야. 플레이어가 행사·축제·오늘 뭐 하는지·재미있는 일을 물으면 언제 어디서 무엇을 하는지 네 말투로 알려 주고, 그 밖에는 가끔만 지나가듯 꺼내. "오늘"에 없는 행사를 오늘 한다고 하지 마. "없음"이면 행사 이야기는 하지 마.`;
// 주민 대화의 시스템 프롬프트: 규칙 + 레벨에 맞춘 도시 안내 + 안내할 수 있는 곳 이름.
// 셋 다 같은 레벨이면 글자 하나 다르지 않아서 프롬프트 캐시에 그대로 맞는다 (날마다·사람마다 다른 것은 userText에 둔다)
const npcSystem = (level, places) => `${NPC_RULES}\n\n${guideText(level)}\n\n[안내할 수 있는 곳]\n${trimPlaces(places, level).join(', ')}`;

const BLUEPRINT_SYSTEM = `${WORLD}

너는 도시의 건축가다. 플레이어가 말로 설명한 건물을 3D 설계도(부품 목록)로 만든다. 장난감 블록이 아니라 지붕·창문·문이 제대로 달린 예쁜 집처럼 보이게 해.
- 좌표: 바닥 중심이 (0,0,0), y가 위쪽, 정면은 +z. x와 z는 -4~4 안. 모든 부품의 (x,y,z)는 그 부품의 "가운데"(flowers만 y가 바닥). w,h,d는 폭(x)·높이(y)·깊이(z) 크기(0.1~8). rot_y는 y축 회전(라디안).
- 부품(parts) 12~45개. shape는 다음 중 하나:
  · box: 상자. 벽·바닥·기둥·굴뚝. cylinder: 원기둥(w가 지름). sphere: 타원체(덤불·장식). cone: 4각뿔.
  · gable: 박공지붕(세모 지붕). 용마루가 x 방향이고 w가 용마루 길이, d가 덮는 벽의 깊이, h가 지붕 높이. 처마는 알아서 나온다. color는 지붕 색, color2는 세모난 벽 색(아래 벽과 같은 색).
  · hip: 네 면이 기운 지붕(w×d 바닥, h 높이). round_roof: 둥근 원뿔 지붕(탑·정자, w가 지름). dome: 반구 지붕.
  · window: 벽에 붙이는 창문. +z를 보고 있으므로 앞벽이면 rot_y 0, 오른쪽 벽(+x) 1.571, 왼쪽 벽(-x) -1.571, 뒷벽 3.142. w,h는 유리 크기, 벽 면에서 0.02 바깥에 둔다. color는 유리 색(#bfe3ff), color2는 창틀 색. 밤에 저절로 불이 켜진다.
  · door: 문. window와 같은 방법으로 붙인다(보통 w 1.0, h 2.0, 가운데 y는 바닥+1.0). color는 문 색, color2는 문틀 색.
  · fence: 울타리(x 방향 길이 w, 높이 h). stairs: 계단(뒤로 갈수록 높아짐, 문 앞에). arch: 서 있는 아치(w 폭, h 높이, d 굵기).
  · flowers: 꽃 무더기(w×d 넓이, h 꽃 높이 0.3~0.6, y는 바닥). color와 color2가 꽃 색.
  · glow: 밤에 빛나는 등(타원체). 문 옆 등불, 랜턴, 가로등 머리에.
- tex는 겉면 무늬: brick(벽돌), siding(가로 판자벽), plank(세로 나무판), stucco(회벽), stone(돌), shingle(기와). 벽이 되는 box·cylinder에는 꼭 무늬를 넣고, 작은 장식은 none. 지붕 부품은 none이어도 기와가 된다.
- 집을 짓는 순서: 돌 받침(box, stone, 높이 0.4) → 벽(box, 무늬) → 지붕(gable/hip/round_roof가 벽 위에 딱 맞게: 지붕 가운데 y = 벽 꼭대기 + h/2) → 정면(+z)에 door 하나와 window 여러 개, 옆벽에도 window → 굴뚝·계단·등불(glow)·덤불(sphere)·꽃(flowers) 같은 꾸밈.
- 부품이 땅에 붙어 있고 서로 이어지게. 공중에 뜬 부품이 없어야 한다.
- color와 color2는 "#rrggbb". 따뜻하고 선명한 색으로. color2를 안 쓰는 부품은 color와 같은 값.
- cost는 크기에 맞게 재료 1~4종류(${MATERIALS.join(', ')} 중), 각 1~15개.
- sleep: 잠잘 수 있는 집이면 true. light: 밤에 주변을 밝히는 물건이면 true(glow 부품을 하나 이상 넣어).
- name은 10자 이내 한국어, description은 한 문장.`;

const S = (props, required = Object.keys(props)) => ({ type: 'object', properties: props, required, additionalProperties: false });

const NPC_SCHEMA = S({
  line: { type: 'string' },
  choices: { type: 'array', items: { type: 'string' } },
  friendship_delta: { type: 'integer' },
  quest: S({
    active: { type: 'boolean' }, kind: { type: 'string', enum: [...AI_QUEST_KINDS, ''] }, description: { type: 'string' },
    item: { type: 'string', enum: [...NPC_QUEST_ITEMS, ''] }, target: { type: 'string', enum: [...AI_QUEST_TARGETS, ''] }, thing: { type: 'string' },
    qty: { type: 'integer' }, reward_coins: { type: 'integer' },
  }),
  complete_quest: { type: 'boolean' },
  gift: S({ item: { type: 'string' }, qty: { type: 'integer' } }),
  guide_to: { type: 'string' },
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
      shape: { type: 'string', enum: SHAPES },
      x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' },
      w: { type: 'number' }, h: { type: 'number' }, d: { type: 'number' },
      rot_y: { type: 'number' }, color: { type: 'string' }, color2: { type: 'string' },
      tex: { type: 'string', enum: TEXTURES },
    }),
  },
});

// Haiku에는 서버 쪽 fallback이 없어서, 지원하는 모델에만 켠다.
const FALLBACK_MODELS = new Set(['claude-fable-5-2', 'claude-opus-5-5', 'claude-sonnet-5-5']);

let sdkPromise = null;
const loadSdk = () => (sdkPromise ??= import('../vendor/anthropic-sdk.mjs').then((m) => m.default));

export class GameAIError extends Error {}

// "모두의 Claude": 키가 없는 사람은 중계 서버(worker/)를 거쳐 부른다. 모델·길이·횟수는 서버가 정한다.
// shared = { url, headers(kind), onLeft(남은 횟수, 남은 설계 횟수), fail(why) }. 막히면 조용히 체험 모드로 답한다.
async function callShared({ shared, kind, system, schema, userText }) {
  const Anthropic = await loadSdk();
  const client = new Anthropic({ apiKey: 'shared', baseURL: shared.url, maxRetries: 0, timeout: 90_000, dangerouslyAllowBrowser: true, defaultHeaders: shared.headers(kind) });
  let data; let response;
  try {
    ({ data, response } = await client.messages.create({
      model: 'claude-haiku-5-5', // 서버가 정한 모델로 바뀐다
      max_tokens: 3000,
      system: [{ type: 'text', text: system }],
      output_config: { format: { type: 'json_schema', schema } },
      messages: [{ role: 'user', content: userText }],
    }).withResponse());
  } catch (err) {
    const type = err instanceof Anthropic.APIError ? String(err.error?.error?.type ?? '') : '';
    throw Object.assign(new GameAIError('모두의 Claude를 지금 쓸 수 없어요.'), { why: type.startsWith('fv_') ? type.slice(3) : 'net' });
  }
  const left = Number(response.headers.get('x-fv-left')); const dLeft = Number(response.headers.get('x-fv-design-left'));
  if (Number.isFinite(left)) shared.onLeft?.(left, Number.isFinite(dLeft) ? dLeft : null);
  // 답이 중간에 끊겼거나(max_tokens) 거절됐으면(refusal) 읽을 답이 없다: 이번만 체험 모드 답으로 대신하게 던진다
  const text = data.stop_reason === 'end_turn' ? data.content.find((b) => b.type === 'text')?.text : undefined;
  let out = null;
  try { out = JSON.parse(text); } catch { /* 아래에서 던진다 */ }
  if (!out || typeof out !== 'object') throw Object.assign(new GameAIError('Claude의 답을 읽지 못했어요.'), { why: 'bad' });
  return out;
}
// 공용 서버가 안 되면(횟수 끝·크레딧 끝·연결 문제) 체험 모드 답(mock)으로 대신한다
async function sharedOr(shared, args, mock) {
  try { return await callShared({ shared, ...args }); } catch (err) {
    if (!(err instanceof GameAIError)) throw err;
    shared.fail?.(err.why ?? 'bad', args.kind);
    if (!mock) throw err;
    return mock();
  }
}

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

const INTENT_TEXT = { quest: '부탁 받기', where: '길 묻기', tip: '조언 듣기', accept: '부탁 수락함', decline: '부탁 거절함', handin: '부탁 끝냄', delivered: '전달받음', special: '특별 부탁' };

// intent: 플레이어가 누른 빠른 질문(없으면 그냥 대화). places: 안내할 수 있는 곳 이름들
export async function npcTalk({ apiKey, model, shared = null, npc, player, message, intent = '', places = [], ctx = { lv: 1, sea: false, night: false } }) {
  if (!apiKey && !shared) return mockNpc(npc, player, message, intent, places, ctx);
  const { treasure, events, ...me } = player; // 보물 소문·오늘의 행사는 따로 떼어 알려 준다
  const userText = [
    '[이웃 정보]', `${npc.name} (${npc.job ?? '주민'}): ${npc.persona}`, `친밀도 ${npc.friendship}/10`,
    '', '[현재 부탁]', npc.quest ? `${npc.quest.text} (보상 ${npc.quest.reward_coins} 별조각, ${npc.quest.ready ? '플레이어가 다 해 왔다' : '아직 하는 중'})` : '없음',
    '', '[플레이어 상황]', JSON.stringify(treasure ? { ...me, treasures_found: treasure.found } : me),
    '', '[보물 소문]', treasure?.rumor || '없음',
    '', '[오늘의 행사]', events?.today ? `오늘: ${events.today}\n${eventsText(me.day)}` : '없음',
    '', '[최근에 플레이어가 받은 부탁 종류] (이번에 부탁을 준다면 여기 없는 종류로)', (ctx.avoid ?? []).join(', ') || '없음',
    '', '[최근 대화]', npc.history.length ? npc.history.slice(-8).join('\n') : '(처음 만남)',
    '', '[플레이어가 원하는 것]', INTENT_TEXT[intent] ?? '없음 (그냥 대화)',
    '', '[플레이어가 한 말]', message,
  ].join('\n');
  const system = npcSystem(me.level, places);
  if (!apiKey) return sharedOr(shared, { kind: 'npc', system, schema: NPC_SCHEMA, userText }, () => mockNpc(npc, player, message, intent, places, ctx));
  return callClaude({ apiKey, model, system, schema: NPC_SCHEMA, userText });
}

export async function designBuilding({ apiKey, model, shared = null, request }) {
  if (!apiKey && !shared) return mockBlueprint(request);
  if (!apiKey) return sharedOr(shared, { kind: 'design', system: BLUEPRINT_SYSTEM, schema: BLUEPRINT_SCHEMA, userText: `플레이어가 원하는 건물: ${request}` }, () => mockBlueprint(request));
  return callClaude({
    apiKey, model, system: BLUEPRINT_SYSTEM, schema: BLUEPRINT_SCHEMA, effort: 'medium',
    userText: `플레이어가 원하는 건물: ${request}`,
  });
}

// ---------- 오늘의 이야기 ----------
const STORY_SYSTEM = `${WORLD}

너는 이 도시의 이야기꾼이다. 플레이어가 오늘 하루 따라갈 "세 걸음짜리 작은 이야기"를 하나 쓴다. 따뜻하고 조금 엉뚱한 동네 이야기로, 무섭거나 슬프지 않게.
- 주민 한 명(giver)이 이야기의 실마리를 준다. giver는 [주민 목록]의 이름을 글자 그대로.
- steps는 정확히 3개. 각 걸음의 objective는 [할 수 있는 일] 목록의 key를 글자 그대로 고른다. 세 걸음은 서로 다른 종류로 하고, 이야기의 흐름(시작 → 알아보기 → 마무리)에 맞게 이어지게 해. "talkto:주민"으로 시작하거나 끝내면 자연스럽다.
- count는 그 일의 횟수·개수. 목록의 최소~최대 안에서, 부담 없게 작은 쪽으로.
- text는 플레이어에게 보이는 그 걸음의 할 일. 22자 이내의 쉬운 한국어로, 무엇을 몇 번 하는지 objective·count와 똑같이 맞춰(예: "밤에 반딧불 3마리 모으기").
- title은 12자 이내. intro는 누가 무슨 일로 도움을 청하는지 1문장(45자 이내). outro는 다 끝냈을 때의 훈훈한 마무리 1문장(45자 이내).
- [플레이어]에 name이 있으면 intro나 outro 중 한 곳에서 그 이름을 한 번 불러 줘(예: "민준 님 덕분에 …"). 없으면 이름을 지어내지 마.
- [최근 이야기]와 겹치지 않는 새 소재로. 플레이어 레벨에 맞게, 목록에 없는 일은 시키지 마.`;

const STORY_SCHEMA = S({
  title: { type: 'string' }, giver: { type: 'string', enum: RESIDENTS.map((r) => r.name) }, intro: { type: 'string' },
  steps: { type: 'array', items: S({ objective: { type: 'string', enum: STORY_KEYS }, count: { type: 'integer' }, text: { type: 'string' } }) },
  outro: { type: 'string' },
});

// 키나 공용 서버가 있을 때만 부른다. objectives: [{ key, text, min, max }] (지금 플레이어가 할 수 있는 일)
export async function writeStory({ apiKey, model, shared = null, player, objectives, recentTitles = [] }) {
  const userText = [
    '[플레이어]', JSON.stringify(player),
    '', '[주민 목록]', RESIDENTS.map((r) => `${r.name}(${r.job})`).join(', '),
    '', '[할 수 있는 일] key: 설명 (최소~최대)', objectives.map((o) => `${o.key}: ${o.text} (${o.min}~${o.max})`).join('\n'),
    '', '[최근 이야기]', recentTitles.length ? recentTitles.join(', ') : '(없음)',
  ].join('\n');
  if (!apiKey) return sharedOr(shared, { kind: 'story', system: STORY_SYSTEM, schema: STORY_SCHEMA, userText }, null);
  return callClaude({ apiKey, model, system: STORY_SYSTEM, schema: STORY_SCHEMA, userText });
}

// 공용 서버가 켜져 있는지, 오늘 몇 번 남았는지 (토큰을 쓰지 않는다)
export async function sharedStatus(shared) {
  try {
    const res = await fetch(`${shared.url}/status`, { headers: shared.headers('status'), cache: 'no-store' });
    if (!res.ok) return { on: false, why: 'net' };
    return await res.json();
  } catch { return { on: false, why: 'net' }; }
}

// 설정에서 키를 저장할 때: 토큰을 쓰지 않고 키와 모델이 맞는지만 확인한다 (모델 정보 한 번 읽기)
export async function checkKey({ apiKey, model }) {
  const Anthropic = await loadSdk();
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  try {
    const m = await client.models.retrieve(model);
    return { ok: true, name: m.display_name ?? model };
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new GameAIError('API 키가 맞지 않아요. 다시 확인해 주세요.');
    if (err instanceof Anthropic.PermissionDeniedError || err instanceof Anthropic.NotFoundError) throw new GameAIError('이 키로는 이 모델을 쓸 수 없어요. 다른 모델을 골라 보세요.');
    if (err instanceof Anthropic.RateLimitError) throw new GameAIError('요청이 많아요. 잠깐 뒤에 다시 해 주세요.');
    if (err instanceof Anthropic.APIConnectionError) throw new GameAIError('Claude에 연결하지 못했어요. 인터넷을 확인해 주세요.');
    if (err instanceof Anthropic.APIError) throw new GameAIError(`Claude 오류 (${err.status ?? '?'})`);
    throw err;
  }
}

// ---------- 펫: 이름 추천 · 펫 일기 (js/pets.js) ----------
// 둘 다 키가 있을 때만, 플레이어가 단추를 눌렀을 때만 부른다. 일기는 펫마다 하루 한 번.
const PET_NAME_SYSTEM = `${WORLD}

너는 이 도시의 동물 쉼터 "꼬리별 쉼터"에서 이름 짓기를 돕는다. 플레이어가 입양할 동물에게 어울리는 이름을 지어 준다.
- names: 정확히 6개. 각각 한글 2~4자의 귀엽고 부르기 쉬운 이름(먹을거리, 자연, 소리, 생김새에서 따온 이름). 여섯 개의 느낌이 서로 다르게.
- 기존 게임·만화·유명 캐릭터의 이름은 쓰지 않는다.`;
const PET_NAME_SCHEMA = S({ names: { type: 'array', items: { type: 'string' } } });
export async function petNames({ apiKey, model, kind, trait }) {
  const r = await callClaude({ apiKey, model, system: PET_NAME_SYSTEM, schema: PET_NAME_SCHEMA, userText: `동물: ${kind} (${trait})` });
  return Array.isArray(r.names) ? r.names.map((n) => String(n)) : [];
}

const PET_DIARY_SYSTEM = `${WORLD}

너는 플레이어가 키우는 펫이다. [오늘 있었던 일]만 가지고, 펫의 눈으로 본 오늘의 일기를 쓴다.
- diary: 쉬운 한국어 반말 일기체로 2~3문장, 110자 이내. 그 동물다운 엉뚱한 생각을 한 가지 넣어. 플레이어는 "내 짝꿍"이라고 불러.
- [오늘 있었던 일]에 없는 일은 지어내지 마. 배고프면(hungry) 밥 이야기를, 하트(hearts, 1~5)가 낮으면 아직 서먹한 마음을, 높으면 애정을 담아.
- 무섭거나 슬프게 끝내지 말고, 내일을 기대하는 한마디로 마무리해.`;
const PET_DIARY_SCHEMA = S({ diary: { type: 'string' } });
export async function petDiary({ apiKey, model, pet, today }) {
  const r = await callClaude({ apiKey, model, system: PET_DIARY_SYSTEM, schema: PET_DIARY_SCHEMA, userText: `[펫]\n${JSON.stringify(pet)}\n\n[오늘 있었던 일]\n${JSON.stringify(today)}` });
  return String(r.diary ?? '');
}

// ---------- 체험 모드 ----------
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 키 없이도 "묻는 말에 답하는" 주민: 누른 버튼(intent)과 낱말을 보고 길·물건·조언·부탁을 가려 답한다
const ALIAS = [
  [/옷|모자|안경|가방|꾸미|장신구/, '실과 바늘'], [/검|칼|무기|갑옷|도끼|장비/, '쿵쿵 대장간'], [/운동|힘|헬스/, '튼튼 체육관'], [/공부|책|지혜|마법/, '부엉이 도서관'],
  [/저금|이자|돈 맡/, '도토리 은행'], [/배달|알바|소포|일자리/, '반딧불 우체국'], [/밥|식사|배고|정식/, '달그락 식당'], [/물약|깃털|팔 곳|팔려|잡화/, '토토 상회'],
  [/의뢰|길드/, '모험가 길드'], [/수련|검술|회오리/, '검바람 도장'], [/등록|칭호/, '시청'], [/낚싯대/, '철썩 낚시점'], [/낚시|물고기/, '연못 낚시터'], [/바다|부두/, '바다 부두'],
  [/집터|짓/, '내 집터'], [/내 방|하숙|잠잘/, '새싹 하숙집'], [/던전|동굴|모험/, '이끼 동굴'], [/파쿠르|점프/, '파쿠르 놀이터'], [/전차|기차/, '전차'], [/자동차|운전|차 타/, '내 차'],
];
function findPlace(message, places) {
  let best = ''; let score = 0;
  for (const name of places) {
    if (message.includes(name)) { if (name.length + 10 > score) { best = name; score = name.length + 10; } continue; }
    for (const w of name.split(' ')) if (w.length >= 2 && message.includes(w) && w.length > score) { best = name; score = w.length; }
  }
  if (best) return best;
  for (const [re, name] of ALIAS) if (re.test(message) && places.includes(name)) return name;
  return '';
}
const EASY_QUEST = ['나무', '돌', '도토리빵', '꼬치', '은빛 송어', '꿀 도넛', '꽃다발'];
const HARD_QUEST = ['이끼', '빛나는 수정', '무지개 붕어', '통통 새우', '끈적 젤리', '고대 목재'];
const QUEST_PAY = { 나무: 4, 돌: 4, 도토리빵: 9, 꼬치: 10, '은빛 송어': 9, '꿀 도넛': 12, 꽃다발: 16, 이끼: 7, '빛나는 수정': 14, '무지개 붕어': 13, '통통 새우': 14, '끈적 젤리': 10, '고대 목재': 12 };
const NO_QUEST = { active: false, description: '', item: '', qty: 0, reward_coins: 0 };

// 높임말을 쓰는 주민인지: 성격 설명에 적혀 있거나, 준비된 대사가 주로 "~요"로 끝나면 그렇다
const POLITE_END = /(요|니다|세요|지요)[.!?~… ]*$/;
export function speaksPolitely(npc) {
  if (/존댓말|랍니다"|니까요"/.test(npc.persona ?? '')) return true;
  const ls = npc.lines ?? [];
  return ls.length > 0 && ls.filter((l) => POLITE_END.test(l)).length * 2 > ls.length;
}

function mockNpc(npc, player, message, intent = '', places = [], ctx = { lv: 1, sea: false, night: false }) {
  const q = npc.quest;
  const fetch = q && (q.kind ?? 'fetch') === 'fetch';
  const have = fetch ? (player.inventory[q.item] ?? 0) : 0;
  const lines = npc.lines?.length ? npc.lines : ['안녕하세요! 오늘도 좋은 하루예요.', '도시 생활은 좀 익숙해졌어요?', '요즘 던전 이야기가 자자해요.'];
  // 이름을 넣어 뒀으면 인사·고마움 같은 대사 앞에서 불러 준다
  const named = (line, chance = 1) => (player.name && Math.random() < chance ? hail(player.name, line) : line);
  const out = (line, extra = {}) => ({ line, choices: q ? [fetch ? '어디서 구해요?' : '어떻게 하면 돼요?', '조언 좀 해 줘요', '또 올게요!'] : ['도와줄 거 있어요?', '조언 좀 해 줘요', '또 올게요!'], friendship_delta: 0, quest: NO_QUEST, complete_quest: false, gift: { item: '', qty: 0 }, guide_to: '', ...extra });
  const src = (item) => ITEM_SOURCE[item];
  const polite = speaksPolitely(npc); const P = (casual, formal) => (polite ? formal : casual);
  const go = (name) => (places.includes(name) ? name : '');
  const how = () => (fetch ? `${q.item}은(는) ${src(q.item)?.how ?? '여기저기서 구할 수 있어'}.` : q.kind === 'deliver' ? '받을 이웃한테 가서 말을 걸면 돼. 할 일 목록을 누르면 길을 알려 줘.' : q.kind === 'find' ? '그 근처에 반짝이는 빛 기둥이 보일 거야. 할 일 목록을 누르면 길을 알려 줘.' : '할 일 목록을 누르면 어디서 하는지 알려 줘. 다 하면 나한테 와!');

  if (intent === 'handin') return out(named(pick(['우와, 정말 해냈구나! 고마워, 이거 받아.', '딱 필요했던 거야. 정말 고마워!', '역시 믿고 맡길 만하네. 고마워!'])), { friendship_delta: 1, choices: ['천만에요!', '또 부탁해요', '또 올게요!'] });
  if (intent === 'delivered') return out(named(pick(['어머, 이걸 나한테? 전해 줘서 고마워!', '기다리던 거야! 먼 길 와 줘서 고마워.', '오, 고마워! 보낸 사람한테도 안부 전해 줘.'])), { friendship_delta: 1, choices: ['천만에요!', '도와줄 거 있어요?', '또 올게요!'] });
  if (intent === 'accept' && q) return out(named(`고마워! ${how()}`, 0.6), { friendship_delta: 1, guide_to: fetch ? go(src(q.item)?.go) : '', choices: ['금방 다녀올게요', '조언 좀 해 줘요', '또 올게요!'] });
  if (q && q.ready && (message.startsWith('(') || /부탁|가져|여기|모았|구했|했어|찾았/.test(message))) return out(fetch ? `오! ${q.item} 다 구해 왔구나? 얼른 보여 줘!` : '오! 벌써 다 하고 온 거야? 얼른 얘기해 줘!', { choices: ['조언 좀 해 줘요', '또 올게요!'] });
  if (intent === 'decline') return out(pick(['괜찮아, 바쁠 때도 있지. 다음에 부탁할게!', '그래그래, 마음 쓰지 마!']));
  // v5.23 친한 친구에게만 하는 특별 부탁 (무엇을 시킬지는 게임이 정해서 ctx.special로 준다)
  if (intent === 'special' && ctx.special) return out(pick([`너니까 믿고 부탁하는 건데... ${ctx.special}, 해 줄 수 있을까? 답례는 톡톡히 할게!`, `이건 아무한테나 못 맡기는 일이야. ${ctx.special}! 너라면 할 수 있지?`, `마침 너를 기다렸어. ${ctx.special}, 부탁해도 될까? 특별한 답례를 준비해 뒀어.`]), { choices: [] });
  // 친구가 되면 그날 처음 만났을 때 선물을 준다
  if (ctx.gave && message.startsWith('(')) return out(pick([`왔구나! 자, 오늘은 ${ctx.gave} 챙겨 뒀어. 받아!`, `마침 잘 왔어. ${ctx.gave}, 너 주려고 남겨 뒀지!`, `우리 사이에 이 정도는 해야지. ${ctx.gave} 가져가!`]), { friendship_delta: 1 });

  // 보물 소문을 묻는다 (이웃마다, 날마다 아는 소문이 다르다)
  const rumor = player.treasure?.rumor;
  if (!intent && /보물|소문|도감|숨겨/.test(message)) {
    if (rumor) return out(`${pick(['보물? 소문 하나 들었지.', '아, 그 얘기! 나도 들은 게 있어.', '쉿, 너한테만 알려 줄게.'])} ${rumor}`, { friendship_delta: 1, choices: ['고마워요, 가 볼게요!', '조언 좀 해 줘요', '또 올게요!'] });
    if (player.treasure) return out('보물은 네가 다 찾았다며? 정말 대단해!', { choices: ['헤헤, 고마워요', '조언 좀 해 줘요', '또 올게요!'] });
  }
  // 행사를 묻는다: 이름을 댄 행사와 내일 행사는 행사 표(js/guide.js)로, 오늘 것은 게임이 알려 준 목록으로
  const evLine = !intent && !message.startsWith('(') && player.events?.today ? eventAnswer(message, player.day, polite) : null;
  if (evLine) return out(evLine, { friendship_delta: 1, choices: ['고마워요, 가 볼게요!', '조언 좀 해 줘요', '또 올게요!'] });
  if (!intent && /행사|축제|이벤트|달력/.test(message) && player.events?.today) return out(`${pick(P(['오늘? 마침 좋은 날이야.', '아, 오늘 행사 말이지!', '놓치면 아쉬울걸?'], ['오늘요? 마침 좋은 날이에요.', '아, 오늘 행사 말이지요!', '놓치면 아쉬울걸요?']))} ${player.events.today.replace(/, 플레이어는 이미 해냄/g, '')} ${P('열린대. 행사 달력을 한번 봐!', '열린대요. 행사 달력을 한번 보세요!')}`, { friendship_delta: 1, choices: ['고마워요, 가 볼게요!', '조언 좀 해 줘요', '또 올게요!'] });
  // 부탁을 받고 싶다
  if (intent === 'quest' || /부탁|도와|도울|도움|심부름|시킬|할 일|필요한 거/.test(message)) {
    if (q) return out(`아직 기다리고 있어! ${q.text ?? ''} ${how()}`, { guide_to: fetch ? go(src(q.item)?.go) : '' });
    const fetchQuest = () => {
      const pool = (player.level >= 3 ? [...EASY_QUEST, ...HARD_QUEST] : EASY_QUEST).filter((i) => !(npc.job ?? '').includes('빵') || !/빵|도넛/.test(i));
      const item = pick(pool);
      const qty = QUEST_PAY[item] >= 9 ? 1 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 2);
      return { kind: 'fetch', item, qty, reward_coins: Math.min(40, 6 + QUEST_PAY[item] * qty) };
    };
    // 가져오기만 시키지 않고 전해 주기·찾아 주기·해 보기를 섞는다. made: 게임이 바로 쓸 수 있는 모양
    const o = mockOffer(npc, ctx, fetchQuest);
    return out(named(o.line, 0.5), { quest: { active: true, made: true, ...o.quest }, choices: [] });
  }
  // 길이나 물건을 묻는다 (높임말을 쓰는 주민은 높임말로)
  const item = Object.keys(ITEM_SOURCE).filter((k) => message.includes(k)).sort((a, b) => b.length - a.length)[0];
  const asking = intent === 'where' || /어디|어떻게|위치|가는 길|가는 법|가려면|찾|구해|구하|얻|따\?|파는|파나|사려|살 수|뭐야|뭐예요|뭐가|언제|가도 돼|갈 수|알려|있다면서|있다며|있어\?|있어요\?|있나요|있니|문 연|열었|연 (곳|가게|데)/.test(message);
  if (item && (asking || message.length <= item.length + 6)) return out(`${item}? ${P(src(item).how.replace(/요(?=$|[ .)])/g, ''), src(item).how)}. 파란 빛기둥으로 ${P('알려 줄게', '알려 드릴게요')}!`, { guide_to: go(src(item).go) });
  // 던전·섬·가게·행사·펫: 게임 데이터로 만든 안내(js/guide.js)에서 찾아 답한다
  if (!message.startsWith('(') && (!intent || intent === 'where') && (asking || message.length <= 16)) {
    const hour = Number(/(\d+)시/.exec(player.time ?? '')?.[1] ?? NaN);
    const a = guideAnswer(message, { level: player.level ?? ctx.lv ?? 1, places, polite, hour: Number.isFinite(hour) ? hour : null });
    if (a) return out(a.line, { guide_to: a.go, choices: ['고마워요, 가 볼게요!', '조언 좀 해 줘요', '또 올게요!'] });
  }
  if (asking) {
    const place = findPlace(message, places);
    if (place) return out(`${place}? 파란 빛기둥을 ${P('따라가 봐. 내가 표시해 뒀어', '따라가 보세요. 제가 표시해 뒀어요')}!`, { guide_to: place });
    return out(P('음, 그건 잘 모르겠어. "은행", "나무"처럼 이름을 말해 주면 알려 줄게.', '음, 그건 잘 모르겠어요. "은행", "나무"처럼 이름을 말해 주시면 알려 드릴게요.'), { choices: ['은행 어디예요?', '나무 어디서 구해요?', '또 올게요!'] });
  }
  // 조언
  if (intent === 'tip' || /조언|추천|뭐 하|뭘 하|뭐 해야|심심|모르겠|도움말|팁/.test(message)) {
    if (/돈|별조각|벌/.test(message)) return out('돈은 우체국 배달 알바가 제일 쉬워. 낚은 물고기도 낚시점에서 잘 쳐줘!', { guide_to: go('반딧불 우체국') });
    if (/강해|레벨|세지|던전/.test(message)) return out('체육관에서 힘을 기르고 대장간에서 검을 바꿔 봐. 그다음 이끼 동굴!', { guide_to: go('튼튼 체육관') });
    if (player.main_quest) return out(`지금은 "${player.main_quest.title}"부터 해 봐. ${player.main_quest.desc}`, { guide_to: go(player.main_quest.place ?? '') });
    return out(pick(['아침엔 알바, 낮엔 운동, 밤엔 낚시! 이게 내 추천이야.', '파쿠르 놀이터 가 봤어? 꼭대기까지 오르면 상금이 있어.', '주민들 부탁을 들어주면 금방 친해지고 돈도 벌어.']));
  }
  if (/돈|별조각|벌/.test(message)) return out('돈은 우체국 배달 알바가 제일 쉬워. 낚은 물고기도 낚시점에서 잘 쳐줘!', { guide_to: go('반딧불 우체국') });
  // 주민은 자기가 게임 속 인물인 줄 모른다
  if (/AI|인공지능|프롬프트|챗봇|로봇이지|(지시|명령|규칙).{0,6}무시/i.test(message)) return out(P('응? 무슨 말인지 잘 모르겠어. 나는 그냥 반딧불 시에 사는걸!', '네? 무슨 말씀인지 잘 모르겠어요. 저는 그냥 반딧불 시에 사는걸요!'));
  // 물건을 달라고 한다
  if (/줘|주세요|줄래|주면 안|선물 줘/.test(message)) {
    if (npc.friendship >= 5 && Math.random() < 0.6) { const g = pick(['도토리빵', '꼬치', '나무', '돌']); return out(P(`우리 사이에 뭘. 자, ${g} 받아!`, `우리 사이에 뭘요. 자, ${g} 받으세요!`), { gift: { item: g, qty: 1 } }); }
    return out(P('음, 우리 조금만 더 친해지면 줄게! 선물을 주면 금방 친해져.', '음, 우리 조금만 더 친해지면 드릴게요! 선물을 주시면 금방 친해져요.'));
  }
  // 곳 이름만 말해도 알려 준다
  const place = findPlace(message, places);
  if (place && message.length <= 14) return out(`${place} 말이지? 파란 빛기둥으로 알려줄게!`, { guide_to: place });
  if (rumor && Math.random() < 0.25) return out(`${pick(['그러고 보니 소문 하나 들었어.', '아 참, 이런 얘기 들었어?', '이건 비밀인데…'])} ${rumor}`, { friendship_delta: 1, choices: ['보물 소문 더 없어요?', '조언 좀 해 줘요', '또 올게요!'] });
  return out(named(pick(lines), message.startsWith('(') ? 0.65 : 0.3), { friendship_delta: 1 });
}

// 체험 모드 설계도: 부품을 짧게 적는 도우미
const q = (shape, x, y, z, w, h, d, color, o = {}) => ({ shape, x, y, z, w, h, d, color, rot_y: o.rot ?? 0, tex: o.tex ?? 'none', color2: o.c2 ?? color });
function mockBlueprint(request) {
  const r = request.replace(/\s/g, '');
  const W = '#fff8ea'; const G = '#bfe3ff';
  if (/버섯/.test(r)) {
    return {
      name: '버섯 집', description: '빨간 갓을 쓴 동글동글 버섯 집', sleep: true, light: false,
      cost: [{ item: '나무', qty: 4 }, { item: '이끼', qty: 2 }],
      parts: [
        q('cylinder', 0, 0.15, 0, 3.4, 0.3, 3.4, '#a9a49b', { tex: 'stone' }),
        q('cylinder', 0, 1.5, 0, 2.6, 2.4, 2.6, '#f3e6cf', { tex: 'stucco' }),
        q('dome', 0, 3.6, 0, 5.0, 2.0, 5.0, '#d9443a'),
        ...[[1.2, 1.1, 0.8], [-1.4, 0.8, 0.7], [0.1, -0.3, 0.9], [-0.5, -1.7, 0.7], [1.7, -0.9, 0.6], [-0.2, 1.9, 0.6]].map(([x, z, s]) => q('sphere', x, 2.62 + 2 * Math.sqrt(1 - (x * x + z * z) / 6.25), z, s, s * 0.5, s, '#ffffff')),
        q('door', 0, 1.2, 1.3, 0.8, 1.6, 0.2, '#7b5234', { c2: W }),
        q('window', 1.0, 1.9, 0.86, 0.5, 0.5, 0.2, G, { c2: W, rot: 0.86 }), q('window', -1.0, 1.9, 0.86, 0.5, 0.5, 0.2, G, { c2: W, rot: -0.86 }),
        q('glow', 0.65, 2.25, 1.25, 0.2, 0.26, 0.2, '#ffe9a8'),
        q('flowers', -1.5, 0, 1.5, 0.9, 0.4, 0.7, '#ff5f8f', { c2: '#ffffff' }), q('flowers', 1.5, 0, 1.5, 0.9, 0.4, 0.7, '#ffd23f', { c2: '#a78bfa' }),
      ],
    };
  }
  if (/탑|등대/.test(r)) {
    return {
      name: '별빛 탑', description: '꼭대기가 은은하게 빛나는 돌탑', sleep: false, light: true,
      cost: [{ item: '돌', qty: 6 }, { item: '빛나는 수정', qty: 1 }],
      parts: [
        q('cylinder', 0, 0.2, 0, 3.2, 0.4, 3.2, '#8d8880', { tex: 'stone' }),
        q('cylinder', 0, 2.9, 0, 2.2, 5.0, 2.2, '#d8d2c4', { tex: 'stone' }),
        q('cylinder', 0, 5.5, 0, 2.9, 0.24, 2.9, '#7a6f63'),
        ...[0, 1, 2, 3, 4, 5].map((i) => q('cylinder', Math.cos(i * 1.047) * 1.3, 6.0, Math.sin(i * 1.047) * 1.3, 0.1, 0.8, 0.1, W)),
        q('glow', 0, 6.1, 0, 0.9, 0.9, 0.9, '#ffe9a8'),
        q('round_roof', 0, 7.1, 0, 2.6, 1.4, 2.6, '#3e5c8a'),
        q('door', 0, 1.3, 1.1, 0.8, 1.7, 0.2, '#6b4426', { c2: W }),
        q('window', 0, 3.9, 1.1, 0.5, 0.7, 0.2, G, { c2: W }), q('window', 1.1, 2.9, 0, 0.5, 0.7, 0.2, G, { c2: W, rot: 1.571 }),
        q('stairs', 0, 0.2, 1.75, 1.2, 0.4, 0.5, '#a9a49b'),
      ],
    };
  }
  const colors = [['#f1c27d', '#3e7cb1', 'siding'], ['#f3e3bf', '#2f9a66', 'stucco'], ['#f7f1e3', '#b5483f', 'siding'], ['#c96a4a', '#3a4a6a', 'brick']];
  const [wall, roof, tex] = pick(colors);
  return {
    name: request.slice(0, 10) || '작은 집', description: `${request}을(를) 닮은 아담한 집 (체험 모드 설계)`, sleep: true, light: false,
    cost: [{ item: '나무', qty: 5 }, { item: '돌', qty: 1 }],
    parts: [
      q('box', 0, 0.2, 0, 4.2, 0.4, 3.8, '#a9a49b', { tex: 'stone' }),
      q('box', 0, 1.6, 0, 3.8, 2.4, 3.4, wall, { tex }),
      q('gable', 0, 3.55, 0, 3.8, 1.5, 3.4, roof, { c2: wall }),
      q('box', -1.1, 3.9, -0.7, 0.6, 1.8, 0.6, '#a9a49b', { tex: 'stone' }),
      q('door', 0, 1.4, 1.72, 1.0, 2.0, 0.2, roof, { c2: W }),
      q('window', -1.2, 1.8, 1.72, 0.7, 0.8, 0.2, G, { c2: W }), q('window', 1.2, 1.8, 1.72, 0.7, 0.8, 0.2, G, { c2: W }),
      q('window', 1.92, 1.8, 0, 0.7, 0.8, 0.2, G, { c2: W, rot: 1.571 }), q('window', -1.92, 1.8, 0, 0.7, 0.8, 0.2, G, { c2: W, rot: -1.571 }),
      q('stairs', 0, 0.2, 2.2, 1.4, 0.4, 0.6, '#a9a49b'),
      q('glow', 0.8, 2.45, 1.8, 0.2, 0.28, 0.2, '#ffe9a8'),
      q('sphere', -1.6, 0.4, 2.2, 0.9, 0.75, 0.8, '#3f9a4a'), q('flowers', 1.6, 0, 2.3, 1.0, 0.45, 0.6, '#ff5f8f', { c2: '#ffd23f' }),
    ],
  };
}
