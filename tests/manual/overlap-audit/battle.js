// 별똥섬 대난투 겹침 점검: node battle.js <tag> <w>x<h>[,...]
const fs = require('fs'); const path = require('path');
const { launch, openGame, collect } = require('./lib');
const tag = process.argv[2] || 'before';
const vps = (process.argv[3] || '390x844').split(',').map((s) => s.split('x').map(Number));
const OUT = path.join(__dirname, 'shots', `battle-${tag}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await launch();
  for (const [w, h] of vps) {
    const vp = `${w}x${h}`; const dir = path.join(OUT, vp); fs.mkdirSync(dir, { recursive: true });
    const rep = {};
    const { ctx, page, errors } = await openGame(b, { w, h, page: 'battle.html', query: '?net=local' });
    const snap = async (name) => {
      await sleep(250);
      const r = await collect(page);
      await page.screenshot({ path: path.join(dir, `${name}.png`) });
      rep[name] = { pairs: r.pairs, cut: r.cut, boxes: r.boxes };
      if (errors.length) rep[name].errors = errors.splice(0);
    };
    try {
      await page.waitForSelector('#createBtn', { timeout: 60000 });
      await sleep(1500);
      await snap('01-lobby');
      await page.click('#createBtn');
      await page.waitForSelector('#room:not(.hidden)', { timeout: 20000 });
      for (let i = 0; i < 7; i++) await page.click('#botPlus').catch(() => {});
      await sleep(400);
      await snap('02-room');
      await page.click('#startBtn');
      await page.waitForFunction(() => window.__battle && window.__battle.M, null, { timeout: 30000 });
      await sleep(1200);
      await page.evaluate(() => __battle.sim(3));
      await snap('03-balloon');
      await page.evaluate(() => { __battle.jumpOff(); __battle.sim(2); });
      await snap('04-glide');
      await page.evaluate(() => { __battle.sim(14); });
      await snap('05-landed');
      // 무기·아이템을 여러 개 쥔 모습 + 알림들
      await page.evaluate(() => {
        const g = __battle; const $ = (id) => document.getElementById(id);
        try { for (let i = 0; i < 12; i++) { g.tryPick(); g.sim(0.6); } } catch (e) { console.error(e); }
        const f = $('feed'); for (const t of ['⚔️ 봇 하늘이 → 봇 구름이', '🌀 봇 바람이 안개에 쓰러짐', '⚔️ 나 → 봇 노을이']) { const d = document.createElement('div'); d.className = 'feed-row'; d.textContent = t; f.appendChild(d); }
        const k = $('killPop'); k.innerHTML = '<small>처치</small><b>봇 노을이</b><span class="kn">2</span>'; k.classList.remove('hidden'); k.classList.add('show'); k.style.animation = 'none';
        const a = $('announce'); a.textContent = '🌀 안개가 줄어들기 시작해요!'; a.classList.remove('hidden'); a.style.animation = 'none';
        const t = $('toast'); t.textContent = '🗡️ 별빛 검 (희귀)을 주웠어요'; t.classList.remove('hidden');
        const u = $('useBar'); u.classList.remove('hidden'); $('useText').textContent = '🩹 붕대 감는 중…'; $('useFill').style.width = '60%';
        const c = $('center'); c.textContent = '안개 밖이에요! 안으로 들어가요'; c.classList.remove('hidden');
      });
      await snap('06-fight-all-notices');
      await page.evaluate(() => { for (const id of ['killPop', 'announce', 'toast', 'useBar', 'center']) document.getElementById(id).classList.add('hidden'); document.getElementById('mapBox').click(); });
      await snap('07-bigmap');
      await page.evaluate(() => { document.getElementById('bigMap').click(); document.getElementById('menuBtn').click(); });
      await snap('08-menu');
      await page.evaluate(() => { document.getElementById('menuStay').click(); const s = document.getElementById('spectate'); s.classList.remove('hidden'); document.getElementById('specName').textContent = '봇 하늘이하늘이'; const d = document.getElementById('downed'); d.innerHTML = '<b>쓰러짐</b><span>봇 구름이에게 당했어요 · 5등</span>'; d.classList.remove('hidden'); });
      await snap('09-downed-spectate');
      await page.evaluate(() => { document.getElementById('downed').classList.add('hidden'); });
      await snap('10-spectate');
      await page.evaluate(() => { document.getElementById('spectate').classList.add('hidden'); const r = document.getElementById('result'); r.classList.remove('hidden'); r.classList.add('win', 'show'); document.getElementById('resRank').textContent = '1'; document.getElementById('resTitle').textContent = '별똥섬의 승리자!'; document.getElementById('resSub').textContent = '8명 가운데 마지막까지 살아남았어요'; document.getElementById('resChips').innerHTML = '<div class="chip"><b>5</b><small>처치</small></div><div class="chip"><b>312</b><small>준 피해</small></div><div class="chip"><b>3:42</b><small>버틴 시간</small></div>'; document.getElementById('hud').classList.add('ended'); });
      await sleep(2500);
      await snap('11-result');
    } catch (e) { rep.error = String(e).slice(0, 400); console.log(vp, 'ERR', rep.error); }
    fs.writeFileSync(path.join(OUT, `report-${vp}.json`), JSON.stringify(rep, null, 1));
    await ctx.close();
    console.log('done', vp);
  }
  await b.close();
})();
