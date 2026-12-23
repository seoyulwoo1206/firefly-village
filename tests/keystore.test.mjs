// Claude API 키를 어디에 두는지 확인한다 (js/keystore.js). 돌리기: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKeyStore } from '../js/keystore.js';

const fakeBox = (init = {}, broken = false) => {
  const m = new Map(Object.entries(init));
  return {
    m,
    get: (k) => (broken ? null : m.has(k) ? m.get(k) : null),
    set: (k, v) => { if (broken) return false; m.set(k, v); return true; },
    del: (k) => { m.delete(k); },
  };
};

test('처음에는 아무 키도 없다', () => {
  const ks = createKeyStore(fakeBox(), fakeBox());
  assert.equal(ks.load(), '');
  assert.equal(ks.kept, false);
});

test('기본은 탭(sessionStorage)에만 둔다', () => {
  const local = fakeBox(); const tab = fakeBox();
  const ks = createKeyStore(local, tab);
  ks.save('sk-ant-1');
  assert.equal(tab.m.get('fv_api_key'), 'sk-ant-1');
  assert.equal(local.m.size, 0);
  assert.equal(createKeyStore(local, tab).load(), 'sk-ant-1'); // 새로 고침해도 그대로
  assert.equal(createKeyStore(local, fakeBox()).load(), ''); // 탭을 닫았다 열면 없다
});

test('예전 판이 localStorage에 둔 키는 탭으로 옮기고 지운다', () => {
  const local = fakeBox({ fv_api_key: 'sk-ant-old', fv_model: 'claude-opus-5-5' }); const tab = fakeBox();
  const ks = createKeyStore(local, tab);
  assert.equal(ks.load(), 'sk-ant-old');
  assert.equal(tab.m.get('fv_api_key'), 'sk-ant-old');
  assert.equal(local.m.has('fv_api_key'), false);
  assert.equal(local.m.get('fv_model'), 'claude-opus-5-5'); // 다른 설정은 건드리지 않는다
  assert.equal(ks.kept, false);
});

test('탭에 더 새 키가 있으면 그걸 쓰고, 예전 자리는 지운다', () => {
  const local = fakeBox({ fv_api_key: 'sk-ant-old' }); const tab = fakeBox({ fv_api_key: 'sk-ant-new' });
  assert.equal(createKeyStore(local, tab).load(), 'sk-ant-new');
  assert.equal(local.m.has('fv_api_key'), false);
});

test('sessionStorage를 못 써도 예전 키는 지우고, 이번 방문 동안은 쓸 수 있다', () => {
  const local = fakeBox({ fv_api_key: 'sk-ant-old' });
  const ks = createKeyStore(local, fakeBox({}, true));
  assert.equal(ks.load(), 'sk-ant-old');
  assert.equal(local.m.has('fv_api_key'), false);
});

test('"기억하기"를 켠 사람만 localStorage에 남고, 끄면 지워진다', () => {
  const local = fakeBox(); const tab = fakeBox();
  const ks = createKeyStore(local, tab);
  ks.save('sk-ant-2', true);
  assert.equal(local.m.get('fv_api_key_keep'), 'sk-ant-2');
  assert.equal(local.m.has('fv_api_key'), false);
  assert.equal(ks.kept, true);
  assert.equal(createKeyStore(local, fakeBox()).load(), 'sk-ant-2'); // 브라우저를 껐다 켜도 그대로
  ks.save('sk-ant-2', false);
  assert.equal(local.m.size, 0);
  assert.equal(ks.kept, false);
});

test('키 지우기는 세 곳을 모두 비운다', () => {
  const local = fakeBox({ fv_api_key: 'a', fv_api_key_keep: 'b' }); const tab = fakeBox({ fv_api_key: 'c' });
  const ks = createKeyStore(local, tab);
  ks.clear();
  assert.equal(local.m.size, 0);
  assert.equal(tab.m.size, 0);
  assert.equal(ks.load(), '');
  ks.save('', true); // 빈 키를 저장해도 아무것도 남지 않는다
  assert.equal(local.m.size, 0);
});
