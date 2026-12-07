  // 테마·칩 모양, 필터, ♡ 넣고 빼기(작품·배우) — index.html 에서 옮김. 순서: hub/README.md
  // ── 테마 ──
  function getTheme() { return localStorage.getItem(THEME_KEY) || 'dark'; }
  function applyTheme(t) {
    document.body.classList.toggle('light', t === 'light');
    const seg = document.getElementById('theme-seg');
    if (seg) seg.innerHTML = [['dark', '다크'], ['light', '라이트']].map(([v, n]) =>
      `<button class="seg-btn${v === t ? ' on' : ''}" onclick="setTheme('${v}')">${n}</button>`).join('');
    document.getElementById('meta-theme').content = t === 'light' ? '#f8f8f6' : '#111118';
  }
  // 📊 버튼 — 기본은 보이고(12/7, 예전엔 기본 숨김) 설정에서 끈다('hide'). 끈 사람은 그대로 꺼진 채. 통계는 설정 '내 기록'에서도 연다 (11/27)
  const STATS_BTN_KEY = HUB_NS + 'stats_btn';
  const statsBtnOn = () => localStorage.getItem(STATS_BTN_KEY) !== 'hide';
  function applyStatsBtn() {
    const on = statsBtnOn();
    document.getElementById('stats-btn').hidden = !on;
    fitTabs();
    const seg = document.getElementById('stats-seg');
    if (seg) seg.innerHTML = `<span class="fx-sw${on ? ' on' : ''}" aria-hidden="true"><i></i></span>`;   // 켜고 끄기라 두 칸 고르기 대신 스위치 (11/28)
    const row = document.getElementById('stats-row'); if (row) row.setAttribute('aria-checked', on);
  }
  // 달력 모양 (11/29) — 'text' 색 글씨(기본) / 'fill' 색 바탕. 통계 버튼처럼 HUB_NS 키 하나라 백업·복원에 저절로 들어간다
  const CHIP_KEY = HUB_NS + 'chip_style';
  const chipFill = () => localStorage.getItem(CHIP_KEY) === 'fill';
  function applyChipStyle() { document.getElementById('cal-grid').classList.toggle('chip-fill', chipFill()); }
  function renderChipPick() {
    const fill = chipFill(), box = document.getElementById('set-chip');
    if (!box) return;
    // 그림 색은 ♥ 한 작품 색, 없으면 기본 색
    const apps = getApps();
    let picks = getHearts().works.map(id => apps.find(a => a.id === id)).filter(a => a && a.color && a.id !== EXTRA_ID)
      .map(a => ({ c: a.color, n: a.name }));
    if (!picks.length) picks = COLOR_PALETTE.slice(0, 4).map(c => ({ c, n: '공연 이름' }));
    const chip = (i, t) => { const p = picks[i % picks.length];
      return `<span class="sess-card" style="--c:${p.c}"><span class="sess-card-time">${t}</span><span class="sess-card-name">${escHtml(p.n)}</span></span>`; };
    const days = [[12, [chip(0, '14:00'), chip(1, '19:30')]], [13, [chip(2, '20:00')]], [14, [chip(3, '19:30')]]];
    const cal = days.map(([d, cs]) => `<span class="cal-cell has-schedule"><span class="date-wrap"><span class="date-num">${d}</span></span><span class="badges">${cs.join('')}</span></span>`).join('');
    box.innerHTML = [['fill', '색 바탕'], ['text', '색 글씨']].map(([v, n]) =>
      `<button class="chip-pv${(v === 'fill') === fill ? ' on' : ''}" data-v="${v}" aria-pressed="${(v === 'fill') === fill}" onclick="setChipStyle('${v}')">` +
      `<span class="chip-pv-cal${v === 'fill' ? ' chip-fill' : ''}">${cal}</span>${n}</button>`).join('');
  }
  function setChipStyle(v) { lsSet(CHIP_KEY, v === 'fill' ? 'fill' : 'text'); applyChipStyle(); renderChipPick(); }
  function setTheme(t) { localStorage.setItem(THEME_KEY, t); applyTheme(t); }
  function toggleTheme() { setTheme(getTheme() === 'dark' ? 'light' : 'dark'); }

  // ── 배우 필터 ──
  function getPrefs() {
    try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; }
    catch { return {}; }
  }
  function savePrefs(p) { lsSet(PREFS_KEY, JSON.stringify(p)); }

  // ── 필터 ──
  // 배우는 작품을 가로질러 고른다. 같은 배우가 여러 작품에 나오기 때문이다.
  // 작품 필터와 AND 로 묶인다:
  //   이한솔만            → 모든 작품의 이한솔 회차
  //   이한솔 + 비더슈탄트 → 비더슈탄트의 이한솔 회차만
  // ♡ 관심 — 내 달력에 들어오는 후보. 작품 ♡ = 그 작품 전체 회차, 배우 ♡ = 그 배우가 나오는 회차(작품 상관없이)
  // 필터 — 관심 중에서 지금 달력에 보일 것만 켜고 끈다. 관심과 따로 둔다 (사용자 결정, 2026-11-07)
  const HEARTS_KEY = HUB_NS + 'hearts';
  const FILTER_KEY = HUB_NS + 'filter';
  let _hearts = null;
  function getHearts() {
    if (_hearts) return _hearts;
    try {
      const h = JSON.parse(localStorage.getItem(HEARTS_KEY));
      // ♥ 가 비었는데 탭 있는 작품이 있으면 ♥ 이전 방식으로 넣은 것 — 옮긴다.
      // 빈 ♥ 가 먼저 생긴 기기에 옛 백업을 복원하면 옮기기가 다시 안 돌아 관심함이 비었다(11/14)
      if (h && Array.isArray(h.works) && Array.isArray(h.actors) && !h.works.length && !h.actors.length
          && getApps().some(a => !a.viaActor && a.id !== EXTRA_ID)) return (_hearts = migrateHearts());
      if (h && Array.isArray(h.works) && Array.isArray(h.actors)) return (_hearts = h);
    } catch {}
    return (_hearts = migrateHearts());
  }
  function saveHearts(h) { _hearts = h; lsSet(HEARTS_KEY, JSON.stringify(h)); }
  // 처음 한 번 — 지금 달력에 있는 작품은 작품 ♡, 예전 필터에 넣어 둔 배우는 배우 ♡ 로 옮긴다
  function migrateHearts() {
    let old = null;
    try { old = JSON.parse(localStorage.getItem(FILTER_KEY)); } catch {}
    const h = {
      works: getApps().filter(a => !a.viaActor).map(a => a.id),
      actors: old && Array.isArray(old.actors) ? [...old.actors] : [],
    };
    localStorage.setItem(FILTER_KEY, JSON.stringify({ v: 3, offWorks: [], offActors: [], off: old && Array.isArray(old.off) ? old.off : [] }));
    saveHearts(h);
    return h;
  }
  function getFilter() {
    getHearts();   // 옮기기가 필요하면 여기서 끝난다
    let f = null;
    try { f = JSON.parse(localStorage.getItem(FILTER_KEY)); } catch {}
    if (!f || f.v !== 3) f = { v: 3, offWorks: [], offActors: [], off: [] };
    ['offWorks', 'offActors', 'off'].forEach(k => { if (!Array.isArray(f[k])) f[k] = []; });
    return f;
  }
  function saveFilter(f) { lsSet(FILTER_KEY, JSON.stringify(f)); }
  const offKey = (appId, name) => appId + '|' + name;
  // 이 작품에서 이 배우를 따라가는 중인가 (관심 + 필터 켜짐 + 이 작품에서 안 끔)
  function actorOn(f, appId, name) {
    return getHearts().actors.includes(name) && !f.offActors.includes(name) && !f.off.includes(offKey(appId, name));
  }
  function workOn(f, appId) { return getHearts().works.includes(appId) && !f.offWorks.includes(appId); }
  // 필터가 '걸려 있다' = 관심 중에 꺼 둔 게 있다
  function filterActive() {
    const f = getFilter();
    return f.offWorks.length > 0 || f.offActors.length > 0 || f.off.length > 0;
  }
  function clearFilter() {
    saveFilter({ v: 3, offWorks: [], offActors: [], off: [] });
    renderActorFilters(); renderCalendar();
  }
  function matchesFilter(session, app, f) {
    f = f || getFilter();
    const H = getHearts();
    if (!H.works.length && !H.actors.length) return !app.viaActor;   // ♥ 없이 들어온 작품(예매·배우)은 전체를 보이지 않는다
    if (workOn(f, app.id)) return true;
    return getActorFields(session).some(k => session[k] && actorOn(f, app.id, session[k]));
  }

  // ── ♡ 넣고 빼기 ──
  // 배우 ♡ 때문에 들어오는 작품 — 탭 없이 그 배우 회차만
  function addViaActor(id) { return addPresetById(id, true); }
  // 전용 페이지에서만 예매를 기록하고 허브에 그 작품을 안 넣었으면 기록이 달력에 안 떴다(요청 폼 11/13, FATED).
  // 기록이 있는 작품은 ♥ 없이 '예매만'으로 넣는다 — 탭은 없고 예매한 회차만 달력에
  async function adoptBookedApps() {
    const apps = getApps();
    const todo = allPresets().filter(p => p.recordsKey && p.kind !== 'data' && p.kind !== 'extra'
      && !apps.some(a => a.id === p.id || a.scheduleUrl === p.scheduleUrl || a.recordsKey === p.recordsKey)
      && extraRecords(p.recordsKey).length);
    for (const p of todo) await addViaActor(p.id);
    if (todo.length) { renderTabs(); renderCalendar(); }
  }
  const futureWith = (rows, name) => (rows || []).some(s => s.date >= todayStr && getActorFields(s).some(k => s[k] === name));
  // 이 작품이 ♥ 없이도 달력에 있어야 하나 — 관심 배우가 나오거나, 내가 예매한 회차가 있으면
  function neededByActor(id) {
    if (extraRecords(recKeyOf(id)).length) return true;
    const rows = (schedules[id] && schedules[id].length ? schedules[id] : _catalogRows[id]) || [];
    if (!rows.length && getHearts().actors.length) return true;   // 스케줄을 못 받았으면 함부로 지우지 않는다
    return getHearts().actors.some(n => futureWith(rows, n));
  }
  function dropApp(id) {
    saveApps(getApps().filter(a => a.id !== id));
    delete schedules[id];
    if (id === EXTRA_ID) localStorage.setItem(EXTRA_OFF_KEY, '1');   // 다음에 열 때 '기타'가 저절로 되살아나지 않게
    // 그 작품을 꺼 둔 필터 항목도 지운다 — 남으면 🔎 가 계속 켜져 보인다
    const f = getFilter();
    f.offWorks = f.offWorks.filter(x => x !== id);
    f.off = f.off.filter(x => !x.startsWith(id + '|'));
    saveFilter(f);
  }
  const _heartBusy = new Set();   // 같은 하트를 연달아 눌러 넣기·빼기가 엉키지 않게
  // 관심 배우가 더 이상 안 쓰는 '배우 때문에 들어온' 작품을 치운다
  function pruneViaActor() {
    getApps().filter(a => a.viaActor && !getHearts().works.includes(a.id) && !neededByActor(a.id)).forEach(a => dropApp(a.id));
  }
  function afterHearts() { renderTabs(); renderFrames(); renderCalendar(); renderActorFilters(); }
  async function heartWork(id) {
    if (_heartBusy.has(id)) return;
    _heartBusy.add(id);
    try {
      const apps = getApps(), app = apps.find(a => a.id === id);
      if (!app) {
        const ok = id === EXTRA_ID ? (addExtraApp(), true) : await addPresetById(id);
        if (!ok) { toast('이 작품을 넣지 못했어요 · ⚙️ 설정에서 공연 정보를 새로 받은 뒤 다시 해 주세요'); return; }
      } else if (app.viaActor) { delete app.viaActor; saveApps(apps); }
      const h = getHearts();   // 앱이 들어간 뒤에 관심을 저장한다 — 실패하면 유령 관심이 남았다
      if (!h.works.includes(id)) saveHearts({ ...h, works: [...h.works, id] });
      const f = getFilter(); f.offWorks = f.offWorks.filter(x => x !== id); saveFilter(f);
      afterHearts();
    } finally { _heartBusy.delete(id); }
  }
  function unheartWork(id) {
    if (_heartBusy.has(id)) return;
    const h = getHearts();
    saveHearts({ ...h, works: h.works.filter(x => x !== id) });
    if (neededByActor(id)) {
      const apps = getApps(); const app = apps.find(a => a.id === id);
      if (app) { app.viaActor = true; saveApps(apps); }
    } else dropApp(id);
    afterHearts();
  }
  async function heartActor(name) {
    const h = getHearts();
    if (!h.actors.includes(name)) saveHearts({ ...h, actors: [...h.actors, name] });
    const f = getFilter(); f.offActors = f.offActors.filter(x => x !== name); f.off = f.off.filter(x => !x.endsWith('|' + name)); saveFilter(f);
    await ensureCatalog();
    const todo = (catalog('all').actors.get(name) || []).filter(w => !w.added && futureWith(_catalogRows[w.id], name));
    for (const w of todo) await addViaActor(w.id);
    if (todo.length) toast(`${todo.map(w => w.name).join(', ')} — ${name} 회차만 달력에`);
    afterHearts();
  }
  // 관심 배우가 나오는 작품을 맞춘다 — 하트를 누른 뒤에 올라온 작품, 그때 목록을 못 받은 작품도 들어오게.
  // 앱을 열 때(작품 목록을 받은 뒤) 한 번 돈다
  async function syncActorWorks() {
    const names = getHearts().actors;
    if (!names.length) return;
    await ensureCatalog();
    const apps = getApps();
    const todo = allPresets().filter(p => !apps.some(a => a.id === p.id || a.scheduleUrl === p.scheduleUrl) &&
      names.some(n => futureWith(_catalogRows[p.id], n)));
    for (const p of todo) await addViaActor(p.id);
    if (todo.length) afterHearts();
  }
  function unheartActor(name) {
    const h = getHearts();
    saveHearts({ ...h, actors: h.actors.filter(x => x !== name) });
    const f = getFilter(); f.offActors = f.offActors.filter(x => x !== name); f.off = f.off.filter(x => !x.endsWith('|' + name)); saveFilter(f);
    pruneViaActor();
    afterHearts();
  }

  // 배우가 어느 작품에 나오는지. 같은 이름이 여러 작품에 있을 수 있다.
  function actorIndex() {
    const map = new Map();
    getApps().forEach(app => {
      extractActors(schedules[app.id] || []).forEach(name => {
        if (!map.has(name)) map.set(name, []);
        map.get(name).push(app);
      });
    });
    return new Map([...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ko')));
  }

