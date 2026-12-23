// 모델·동작 같은 자료 파일(assets/) 주소 뒤에 내용 지문(?v=...)을 붙인다.
// 지문 표(window.FV_VER)는 배포할 때 tools/build.mjs가 index.html·battle.html에 넣어 준다.
// 저장소에서 바로 열면(테스트·개발) 표가 없어서 주소가 그대로 나간다. 손으로 ?v= 숫자를 올릴 일은 없다.
const table = globalThis.FV_VER ?? {};
export function versioned(href) {
  const u = new URL(href, globalThis.location?.href);
  const at = u.pathname.lastIndexOf('/assets/');
  const v = at < 0 ? null : table[u.pathname.slice(at + 1)];
  if (v) u.searchParams.set('v', v);
  return u.href;
}
