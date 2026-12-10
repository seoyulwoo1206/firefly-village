// 플레이어 이름: 로그인한 뒤 한 번 묻고, 주민 대사와 알림에서 불러 준다.

// 글자·숫자·띄어쓰기만 남기고 8자까지 (화면과 Claude에게 그대로 들어가므로 기호는 뺀다)
export function cleanName(s) {
  return [...String(s ?? '').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 8).join('').trim();
}

// 마지막 글자에 받침이 있는지 (한글이 아니면 null)
function batchim(name) {
  const c = name.charCodeAt(name.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : null;
}

// 부르는 말: 반말이면 "민준아" · "서아야", 높임말이면 "민준 님"
export function callName(name, polite = true) {
  if (!name) return '';
  if (polite) return `${name} 님`;
  const b = batchim(name);
  return b === null ? name : `${name}${b ? '아' : '야'}`;
}

// 대사 앞에 이름을 붙인다. 대사가 높임말인지 보고 "님" / "아·야"를 고른다.
export function hail(name, line) {
  if (!name || line.includes(name)) return line;
  const polite = /(요|니다|죠|까요|세요)[.!?~♪ ]*$/.test(line.trim()) || /(요|니다)[.!?~][ ]/.test(line);
  return `${callName(name, polite)}, ${line}`;
}
