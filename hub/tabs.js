  // 탭 숨기기·그리기·순서, iframe, 색 고르기, 상태(schedules·이벤트·오늘), 앱으로 점프, 뷰 전환 — index.html 에서 옮김. 순서: hub/README.md
  // ── 탭 숨기기 ──
  // 공연이 끝난 앱은 자동으로 가로탭에서 빠진다. 데이터는 그대로 남는다.
  // 설정에서 앱별로 '항상 표시' / '항상 숨김' 을 지정하면 자동 판정보다 우선한다.
  const HIDDEN_KEY = HUB_NS + 'tab_visibility';   // { [appId]: 'show' | 'hide' }
  function getVisibility() {
    try { return JSON.parse(localStorage.getItem(HIDDEN_KEY)) || {}; }
    catch { return {}; }
  }
  function setVisibility(id, mode) {
    const v = getVisibility();
    if (mode === 'auto') delete v[id]; else v[id] = mode;
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(v));
    renderTabs(); renderSettingsAppList();
  }

  // 스케줄의 마지막 날짜가 오늘보다 이전이면 '끝난 공연'
  function lastShowDate(appId) {
    const rows = schedules[appId];
    if (!Array.isArray(rows) || !rows.length) return null;
    return rows.reduce((m, r) => (r.date && r.date > m ? r.date : m), '');
  }
  function isFinished(appId) {
    const last = lastShowDate(appId);
    return !!last && last < todayStr;
  }
  // 자동: 막공 3일 뒤에 위쪽 작품 버튼에서 빠진다 (기록·사진 정리할 시간 — 11/13 1주 → 3일)
  function autoHidden(appId) {
    const last = lastShowDate(appId);
    if (!last) return false;
    const d = new Date(last + 'T00:00:00'); d.setDate(d.getDate() + 3);
    return ymd(d) < todayStr;
  }
  function isTabVisible(app) {
    const mode = getVisibility()[app.id];
    if (mode === 'show') return true;
    if (mode === 'hide') return false;
    return !autoHidden(app.id);          // 자동
  }

  // ── 배우 필드 자동 감지 (date, time 제외) ──
  function getActorFields(record) {
    return Object.keys(record).filter(k => k !== 'date' && k !== 'time' && !k.startsWith('_'));
  }

  // ── 탭 렌더링 ──
  // 숨긴 공연을 잠깐 열어볼 때만 탭에 끼워 넣는다. 다른 화면으로 가면 다시 빠진다.
  let _peekApp = null;

  function renderTabs() {
    const mine = getApps().filter(a => !a.viaActor);   // 배우 ♡ 로만 들어온 작품은 탭이 없다
    // 잠깐 열어 본 작품(숨긴 공연 · ♥ 없이 찾기에서 연 전용 페이지)은 보는 동안만 탭에 끼운다
    const visible = getApps().filter(a => a.id === _peekApp || (!a.viaActor && isTabVisible(a)));
    const hiddenCount = mine.filter(a => !isTabVisible(a)).length;
    document.getElementById('app-tabs').innerHTML =
      visible.map(app =>
        `<button class="app-btn" id="btn-${app.id}" onclick="switchView('${app.id}')">${app.icon ? escHtml(app.icon) + ' ' : ''}${escHtml(app.name)}</button>`
      ).join('') +
      (hiddenCount ? `<button class="app-btn app-btn-more" onclick="openHiddenApps()" title="숨겨진 공연 열기">+${hiddenCount}</button>` : '');
    fitTabs();
  }
  // 작품 탭 접기·펼치기 (12/3) — 설정 '고정'(기본, 지금 모양) / '접기·펼치기'(첫 줄 ▾ N, 펼치면 둘째 줄 한 줄로 옆으로 밀기)
  const TAB_FOLD_KEY = HUB_NS + 'tab_fold', TABS_OPEN_KEY = HUB_NS + 'tabs_open';
  const tabFold = () => localStorage.getItem(TAB_FOLD_KEY) === 'fold';
  const tabsOpen = () => localStorage.getItem(TABS_OPEN_KEY) === '1';
  function setTabFold(v) { lsSet(TAB_FOLD_KEY, v === 'fold' ? 'fold' : 'fixed'); fitTabs(); renderTabFold(); }
  function toggleTabsOpen() { lsSet(TABS_OPEN_KEY, tabsOpen() ? '0' : '1'); fitTabs(); if (tabsOpen()) { showActiveTab(); tabsEdge(); } }
  function renderTabFold() {
    const box = document.getElementById('tabfold-seg'); if (!box) return;
    const f = tabFold();
    // 켜고 끄기라 스위치 — '작품 탭 접어 두기' (12/4, 두 칸 [고정|접기·펼치기] 문구가 이상하다는 사용자 말로)
    box.innerHTML = `<span class="fx-sw${f ? ' on' : ''}" aria-hidden="true"><i></i></span>`;
    const row = document.getElementById('tabfold-row'); if (row) row.setAttribute('aria-checked', f);
  }
  // 탭 줄 자리 정하기 — 한 줄로 놓고 재 본 뒤, 넘치면 둘째 줄로 (11/28)
  function fitTabs() {
    const hd = document.querySelector('.header'), strip = document.getElementById('app-tabs');
    if (!hd || !strip) return;
    hd.classList.toggle('no-tabs', !strip.children.length);
    hd.classList.remove('tabs-wrap');
    // 접기·펼치기: 탭은 늘 둘째 줄이라 N = 작품 탭 수 전부(숨긴 공연 +N 칸은 빼고). 펼친 줄은 tabs-wrap 모양 그대로 — 끌기의 scroller() 도 탭 줄을 민다
    const fold = tabFold(), tog = document.getElementById('tabs-tog');
    hd.classList.toggle('tabs-fold', fold);
    if (tog) {
      // 잠깐 열어 본 작품(_peekApp)은 세지 않는다 — 0 이면 숫자 없이 ▾ 만 (12/4)
      const n = [...strip.querySelectorAll('.app-btn[id^="btn-"]')].filter(b => !_peekApp || b.id !== 'btn-' + _peekApp).length, open = tabsOpen();
      tog.hidden = !fold || !strip.children.length;
      tog.textContent = (open ? '▴' : '▾') + (n ? ' ' + n : '');
      tog.setAttribute('aria-expanded', open);
      tog.setAttribute('aria-label', n ? `작품 탭 ${n}개 ${open ? '접기' : '펼치기'}` : `작품 탭 ${open ? '접기' : '펼치기'}`);
    }
    if (fold) {
      const open = tabsOpen() && !!strip.children.length;
      hd.classList.toggle('tabs-open', open);
      hd.classList.toggle('tabs-wrap', open);
      hd.scrollLeft = 0;
      tabsEdge();
      return;
    }
    hd.classList.remove('tabs-open');
    const over = strip.children.length && hd.scrollWidth > hd.clientWidth + 1;
    hd.classList.toggle('tabs-wrap', !!over);
    if (!over) hd.scrollLeft = 0;
    tabsEdge();
  }
  // 펼칠 때 보고 있는 작품 탭이 줄 밖이면 보이게 민다
  function showActiveTab() {
    const strip = document.getElementById('app-tabs'), b = document.getElementById(`btn-${currentView}`);
    if (!b || b.parentNode !== strip) return;
    const l = b.offsetLeft, r = l + b.offsetWidth, pad = 36;
    if (l < strip.scrollLeft) strip.scrollLeft = Math.max(0, l - 12);
    else if (r > strip.scrollLeft + strip.clientWidth - pad) strip.scrollLeft = r - strip.clientWidth + pad;
  }
  // 끝까지 밀었으면 흐림을 뗀다
  function tabsEdge() {
    const s = document.getElementById('app-tabs');
    if (s) s.classList.toggle('at-end', s.scrollLeft + s.clientWidth >= s.scrollWidth - 2);
  }
  document.getElementById('app-tabs').addEventListener('scroll', tabsEdge, { passive: true });
  let _fitT = null;
  window.addEventListener('resize', () => { clearTimeout(_fitT); _fitT = setTimeout(fitTabs, 80); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTabs);

  // ── 탭 순서 ── 내 작품 목록(APPS_KEY) 순서가 곧 탭 순서. 탭이 없는 작품(배우 ♡·예매만)은 제자리에 둔다
  const tabApps = () => getApps().filter(a => !a.viaActor);
  // 탭을 다시 그리면 색이 빠진다 — 보고 있던 작품 탭을 다시 칠한다
  // 켠 탭 — 작품색은 --c 로만 넘기고 글자색은 CSS(base.css .app-btn.on)가 바탕에서 4.5:1 넘게 밝히거나 어둡게 한다(12/6 3차 3 — 다크 스위니토드 1.9:1)
  function paintTab(btn, app, on) {
    btn.classList.toggle('on', on);
    btn.style.cssText = on ? `--c:${app.color}` : '';
  }
  function highlightTab(view) {
    getApps().forEach(app => {
      const btn = document.getElementById(`btn-${app.id}`);
      if (btn) paintTab(btn, app, view === app.id);
    });
  }
  function applyTabOrder(ids) {
    const apps = getApps(), slots = [];
    apps.forEach((a, i) => { if (ids.includes(a.id)) slots.push(i); });
    const byId = Object.fromEntries(apps.map(a => [a.id, a]));
    slots.forEach((slot, k) => { apps[slot] = byId[ids[k]]; });
    saveApps(apps);
  }
  function moveTab(id, dir) {
    const ids = tabApps().map(a => a.id), i = ids.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    applyTabOrder(ids); renderTabs(); renderTabOrder(); highlightTab(currentView);
  }
  function renderTabOrder() {
    const box = document.getElementById('set-taborder'); if (!box) return;
    const list = tabApps().filter(isTabVisible);   // OFF(막공 뒤 자동으로 꺼진 작품 등)는 탭에 없으니 순서 목록에서도 뺀다 (11/23)
    box.innerHTML = list.length ? list.map(a => `<div class="tab-order-row" data-id="${a.id}">
        <span class="to-name">${a.icon ? escHtml(a.icon) + ' ' : ''}${escHtml(a.name)}</span>
        <span class="to-grip" aria-label="끌어서 순서 바꾸기">≡</span>
      </div>`).join('') : '<div class="hint" style="padding:6px 0">탭이 있는 작품이 없어요</div>';
  }
  // 길게(0.45초) 누르면 탭이 떠오르고, 손을 떼지 않고 좌우로 끌면 손가락을 따라온다. 옆 탭은 비켜나고, 떼면 그 자리에 저장
  (function tabDrag() {
    let timer = null, drag = null, startX = 0, startY = 0, grabDx = 0, lastX = 0, skipClick = false;
    const strip = () => document.getElementById('app-tabs');
    // 둘째 줄일 때는 탭 줄이 스스로 밀린다 (11/28)
    const scroller = () => { const h = document.querySelector('.header'); return h.classList.contains('tabs-wrap') ? strip() : h; };
    // offsetLeft 는 탭 줄 안쪽 기준이라 밀린 만큼 뺀다
    const stripLeft = () => strip().getBoundingClientRect().left - strip().scrollLeft;
    const tabs = () => [...strip().querySelectorAll('.app-btn[id^="btn-"]')];
    // 끄는 탭을 손가락 위치에 둔다 — offsetLeft 는 transform 과 상관없는 제자리라 기준으로 쓴다
    const follow = x => {
      const left = x - stripLeft() - grabDx;
      drag.style.transform = `translateX(${left - drag.offsetLeft}px) scale(1.08)`;
    };
    // 자리가 바뀐 옆 탭은 옛 자리에서 새 자리로 미끄러지게 (FLIP)
    const slide = (els, before) => els.forEach(b => {
      const d = before.get(b) - b.offsetLeft; if (!d) return;
      b.style.transition = 'none'; b.style.transform = `translateX(${d}px)`;
      requestAnimationFrame(() => { b.style.transition = 'transform .16s ease'; b.style.transform = ''; });
    });
    const end = () => {
      clearTimeout(timer); timer = null;
      if (!drag) return;
      const d = drag; drag = null;
      d.style.transition = 'transform .14s ease'; d.style.transform = '';
      skipClick = true; setTimeout(() => { skipClick = false; }, 400);
      setTimeout(() => {
        d.classList.remove('tab-drag');
        const ids = tabs().map(b => b.id.slice(4));
        // 숨긴 탭(OFF)은 화면에 없으니 보이는 탭끼리만 자리를 바꾼다
        const all = tabApps().map(a => a.id), vis = all.filter(id => ids.includes(id));
        let k = 0; applyTabOrder(all.map(id => vis.includes(id) ? ids[k++] : id));
        renderTabs(); highlightTab(currentView);
        if (document.getElementById('ov-settings').classList.contains('open')) renderTabOrder();
      }, 150);
    };
    document.addEventListener('pointerdown', e => {
      const btn = e.target.closest && e.target.closest('#app-tabs .app-btn[id^="btn-"]');
      if (!btn) return;
      startX = lastX = e.clientX; startY = e.clientY;
      timer = setTimeout(() => {
        drag = btn; grabDx = startX - btn.getBoundingClientRect().left;
        btn.classList.add('tab-drag'); btn.style.transition = 'none'; follow(lastX);
        if (navigator.vibrate) navigator.vibrate(15);
      }, 450);
    });
    document.addEventListener('pointermove', e => {
      lastX = e.clientX;
      if (timer && !drag && (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8)) { clearTimeout(timer); timer = null; return; }
      if (!drag) return;
      const sc = scroller(), r = sc.getBoundingClientRect();
      if (e.clientX < r.left + 30) sc.scrollLeft -= 8; else if (e.clientX > r.right - 30) sc.scrollLeft += 8;
      // 끄는 탭의 가운데가 옆 탭의 가운데를 넘으면 자리를 바꾼다
      const sl = stripLeft(), mid = e.clientX - sl - grabDx + drag.offsetWidth / 2;
      const others = tabs().filter(b => b !== drag);
      const before = new Map(others.map(b => [b, b.offsetLeft]));
      const next = others.find(b => b.offsetLeft > drag.offsetLeft && mid > b.offsetLeft + b.offsetWidth / 2);
      const prev = [...others].reverse().find(b => b.offsetLeft < drag.offsetLeft && mid < b.offsetLeft + b.offsetWidth / 2);
      if (next) strip().insertBefore(drag, next.nextSibling);
      else if (prev) strip().insertBefore(drag, prev);
      if (next || prev) slide(others, before);
      follow(e.clientX);
    });
    // 끄는 동안 화면이 같이 밀리지 않게 (iOS 는 touchmove 를 막아야 한다)
    document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
    document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('#app-tabs')) e.preventDefault(); });
    document.addEventListener('click', e => { if (skipClick && e.target.closest && e.target.closest('#app-tabs')) { e.stopPropagation(); e.preventDefault(); } }, true);
  })();

  // 설정 탭 순서 목록 — ≡ 는 바로, 줄은 길게(0.45초) 눌러 위아래로 끈다. 위쪽 탭 끌기와 같은 느낌으로
  (function listDrag() {
    let timer = null, drag = null, startX = 0, startY = 0, grabDy = 0, lastY = 0;
    const box = () => document.getElementById('set-taborder');
    const rows = () => [...box().querySelectorAll('.tab-order-row')];
    const follow = y => { const top = y - box().getBoundingClientRect().top - grabDy; drag.style.transform = `translateY(${top - drag.offsetTop}px) scale(1.02)`; };
    const slide = (els, before) => els.forEach(r => {
      const d = before.get(r) - r.offsetTop; if (!d) return;
      r.style.transition = 'none'; r.style.transform = `translateY(${d}px)`;
      requestAnimationFrame(() => { r.style.transition = 'transform .16s ease'; r.style.transform = ''; });
    });
    const start = row => {
      drag = row; grabDy = lastY - row.getBoundingClientRect().top;
      row.classList.add('tab-drag'); row.style.transition = 'none'; follow(lastY);
      if (navigator.vibrate) navigator.vibrate(15);
    };
    const end = () => {
      clearTimeout(timer); timer = null;
      if (!drag) return;
      const d = drag; drag = null;
      d.style.transition = 'transform .14s ease'; d.style.transform = '';
      setTimeout(() => {
        d.classList.remove('tab-drag');
        applyTabOrder(rows().map(r => r.dataset.id));
        renderTabs(); highlightTab(currentView); renderTabOrder();
      }, 150);
    };
    document.addEventListener('pointerdown', e => {
      const row = e.target.closest && e.target.closest('#set-taborder .tab-order-row');
      if (!row) return;
      startX = e.clientX; startY = lastY = e.clientY;
      if (e.target.closest('.to-grip')) { e.preventDefault(); start(row); return; }
      timer = setTimeout(() => start(row), 450);
    });
    document.addEventListener('pointermove', e => {
      lastY = e.clientY;
      if (timer && !drag && (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8)) { clearTimeout(timer); timer = null; return; }
      if (!drag) return;
      const mid = e.clientY - box().getBoundingClientRect().top - grabDy + drag.offsetHeight / 2;
      const others = rows().filter(r => r !== drag), before = new Map(others.map(r => [r, r.offsetTop]));
      const next = others.find(r => r.offsetTop > drag.offsetTop && mid > r.offsetTop + r.offsetHeight / 2);
      const prev = [...others].reverse().find(r => r.offsetTop < drag.offsetTop && mid < r.offsetTop + r.offsetHeight / 2);
      if (next) box().insertBefore(drag, next.nextSibling); else if (prev) box().insertBefore(drag, prev);
      if (next || prev) slide(others, before);
      follow(e.clientY);
    });
    document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  })();

  // ── iframe 렌더링 ──
  function renderFrames() {
    const apps = getApps();
    const container = document.getElementById('app-frames');
    apps.forEach(app => {
      if ((app.kind === 'extra' || app.kind === 'data') && !document.getElementById(`frame-${app.id}`)) {
        const div = document.createElement('div');
        div.id = `frame-${app.id}`;
        div.className = 'app-frame extra-page';
        container.appendChild(div);
      }
      if (app.appUrl && !document.getElementById(`frame-${app.id}`)) {
        const iframe = document.createElement('iframe');
        iframe.id = `frame-${app.id}`;
        iframe.className = 'app-frame';
        iframe.src = 'about:blank';
        container.appendChild(iframe);
      }
    });
    const appIds = new Set(apps.map(a => a.id));
    container.querySelectorAll('iframe, .extra-page').forEach(f => {
      if (!appIds.has(f.id.replace('frame-', ''))) f.remove();
    });
  }

  // ── 색상 선택 ──
  function selectColorSwatch(el) {
    el.closest('.color-picker').querySelectorAll('.color-swatch')
      .forEach(s => s.classList.toggle('selected', s === el));
  }

  function renderColorPicker(containerId, selectedHex) {
    const hex = selectedHex || COLOR_PALETTE[0];
    // 프리셋 색(#C09870 등)은 팔레트에 없다. 그대로 두면 아무 칸도 선택되지 않아
    // 저장할 때 COLOR_PALETTE[0] 으로 떨어지고, 모든 앱이 같은 색이 된다.
    const palette = COLOR_PALETTE.includes(hex) ? COLOR_PALETTE : [hex, ...COLOR_PALETTE];
    document.getElementById(containerId).innerHTML = palette.map(c =>
      `<div class="color-swatch${c === hex ? ' selected' : ''}" style="background:${c}"
        data-hex="${c}" onclick="selectColorSwatch(this)"></div>`
    ).join('');
  }

  // ── 상태 ──
  let schedules = {};
  // 각 작품 앱의 events.json (특전·커튼콜 위크 등). 기간 단위: {name, startDate, endDate, color, description?}
  let appEvents = {};
  async function loadEvents(list) {
    await Promise.all(list.map(async app => {
      const url = (app.scheduleUrl || '').replace(/schedule\.json(\?.*)?$/, 'events.json');
      if (!url.endsWith('events.json')) return;
      try {
        const r = await fetch(url, { cache: 'no-cache' });
        if (!r.ok) return;
        const rows = await r.json();
        if (Array.isArray(rows)) appEvents[app.id] = rows;
      } catch {}   // 이벤트가 없는 작품도 많다. 조용히 넘어간다.
    }));
    if (currentView === 'cal' && getCalView() === 'week') renderCalendar();
  }
  // time 을 주면 times(회차 시간)가 적힌 이벤트는 그 회차에만 — 같은 날 낮 커튼콜·밤 사인회가 섞이지 않게
  const evAt = (e, ds, time) => e.startDate && e.startDate <= ds && ds <= (e.endDate || e.startDate) &&
    (!time || !e.times || !e.times.length || e.times.includes(time));
  function eventsOn(appId, ds, time) {
    return (appEvents[appId] || []).filter(e => evAt(e, ds, time));
  }
  let currentYear, currentMonth;
  let currentView = 'cal';
  // 오늘 = 기기 시간대 기준 날짜. toISOString 은 UTC 라 한국에서는 오전 9시 전까지 어제가 '오늘'로 나왔다
  const localYmd = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let todayStr = localYmd();
  // 켜 둔 채 자정을 넘기거나 다음 날 다시 열면 오늘을 새로 잡는다
  function refreshToday() {
    const t = localYmd();
    if (t === todayStr) return false;
    todayStr = t;
    return true;
  }
  setInterval(() => {
    if (!refreshToday()) return;
    renderTabs();
    if (currentView === 'cal') { renderCalendar(); renderSearch(); renderHearts(); }
    else if (document.getElementById(`frame-${currentView}`)?.classList.contains('extra-page')) renderExtraPage(currentView);
  }, 60 * 1000);

  // ── 화면 높이 동기화 ──
  // 앱 탭(iframe)에 들어갔다 나오면 모바일 주소창이 다시 나타나면서
  // 100dvh 가 실제 보이는 높이보다 커져 위아래 여백이 생긴다.
  // 실제 innerHeight 를 --app-h 로 넣어 항상 화면에 맞춘다.
  function syncAppHeight() {
    document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px');
  }
  addEventListener('resize', syncAppHeight);
  addEventListener('orientationchange', () => setTimeout(syncAppHeight, 200));
  addEventListener('pageshow', syncAppHeight);
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', syncAppHeight);
  }
  syncAppHeight();

  // ── 앱으로 점프 ──
  // 앱이 ?date=&time= 을 읽어 그 회차의 기록을 연다.
  // 아웃캐스트·어둑시니는 그 처리가 없어서 버튼을 띄우지 않는다(deepLink:false).
  // 새로 만드는 작품은 기본으로 지원한다고 본다.
  function canJump(app) {
    return !!(app && app.appUrl && app.deepLink !== false);
  }

  function jumpToApp(appId, ds, time, edit) {
    const app = getApps().find(a => a.id === appId);
    if (!canJump(app)) return;
    // edit — 그 회차 기록의 수정 창을 바로 연다 (앱이 &edit=1 을 모르면 예전처럼 기록 상세)
    const q = `date=${encodeURIComponent(ds)}` + (time ? `&time=${encodeURIComponent(time)}` : '') + (edit ? '&edit=1' : '');
    const frame = document.getElementById(`frame-${appId}`);
    if (frame) frame.src = app.appUrl + (app.appUrl.includes('?') ? '&' : '?') + q;
    document.getElementById('ov-detail').classList.remove('open');
    // 이미 그 탭이 열려 있으면 switchView 가 달력으로 되돌려 버린다
    currentView = null;
    switchView(appId);
  }
  // 날짜 상세 '전용 ›' — 그 작품 전용 페이지 홈 (12/4). 앞서 회차로 보내 둔 주소(?date=…&edit=1)가 남아 있으면 홈 주소로 되돌린다
  function openAppHome(appId) {
    const app = getApps().find(a => a.id === appId);
    if (!canJump(app)) return;
    const frame = document.getElementById(`frame-${appId}`);
    const home = new URL(app.appUrl, location.href).href;
    if (frame && frame.src !== 'about:blank' && frame.src !== home) frame.src = home;
    document.getElementById('ov-detail').classList.remove('open');
    currentView = null;
    switchView(appId);
  }

  // ── 뷰 전환 ──
  // 달력 = 페이지 스크롤 / iframe = 화면 높이 고정.
  // 한 곳에서만 켜고 꺼야 초기 로드나 goToToday 에서 빠지지 않는다.
  function setFrameMode(on) {
    document.getElementById('app').classList.toggle('frame-mode', on);
    document.getElementById('app-frames').classList.toggle('active', on);
    document.getElementById('view-cal').classList.toggle('hidden', on);
  }

  function switchView(view) {
    if (currentView === view) { if (view !== 'cal') switchView('cal'); return; }   // 같은 탭을 다시 누르면 달력으로 (달력이면 그대로)
    currentView = view;

    // 숨긴 공연에서 다른 화면으로 넘어가면 임시 탭을 거둔다
    const peek = view !== 'cal' && getApps().some(a => a.id === view && (a.viaActor || !isTabVisible(a))) ? view : null;
    if (peek !== _peekApp) {
      const left = _peekApp;
      _peekApp = peek;
      // ♥ 없이 열어만 본 전용 페이지는 기록을 안 남겼으면 다시 뺀다
      if (left && getApps().some(a => a.id === left && a.viaActor)) { pruneViaActor(); renderFrames(); }
      renderTabs();
    }

    setFrameMode(view !== 'cal');

    // 앱 탭 왕복 뒤 주소창 상태가 바뀌어 있을 수 있다
    syncAppHeight();
    setTimeout(syncAppHeight, 300);

    // 앱 안에서 예매를 기록하고 나왔을 수 있다
    if (view === 'cal') renderCalendar();

    getApps().forEach(app => {
      const frame = document.getElementById(`frame-${app.id}`);
      const btn   = document.getElementById(`btn-${app.id}`);
      const isActive = view === app.id;

      if (frame) {
        frame.classList.toggle('active', isActive);
        if (isActive && frame.src === 'about:blank') frame.src = app.appUrl;
        if (isActive && (app.kind === 'extra' || app.kind === 'data')) renderExtraPage(app.id);
      }
      if (btn) paintTab(btn, app, isActive);
    });
  }

