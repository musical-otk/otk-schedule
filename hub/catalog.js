  // 카탈로그(안 넣은 작품 일정), 배우 필터 목록, 관심함 — index.html 에서 옮김. 순서: hub/README.md
  // ── 공연·배우 찾기 (필터 창과 홈 검색이 같이 쓴다) ──
  // 추가하지 않은 작품까지 찾으려면 그 스케줄이 필요하다. 처음 찾을 때 한 번만 받아 둔다.
  const _catalogRows = {};          // presetId → schedule rows
  let _catalogLoading = null;
  const _cardRetried = new Set();
  const _catalogTried = new Set();   // 한 번 받아 본 작품 — 실패한 걸 끝없이 다시 받지 않게
  function ensureCatalog() {
    if (_catalogLoading) return _catalogLoading;
    const added = new Set(getApps().map(a => a.scheduleUrl));
    const todo = allPresets().filter(p => !added.has(p.scheduleUrl) && !_catalogRows[p.id]);
    todo.forEach(p => _catalogTried.add(p.id));
    _catalogLoading = Promise.all(todo.map(async p => {
      try {
        const rows = await fetch(p.scheduleUrl, { cache: 'no-cache' }).then(r => r.json());
        await peopleReady;
        if (Array.isArray(rows)) _catalogRows[p.id] = tagRows(p.id, rows);
        else if (rows && Array.isArray(rows.schedule)) { _catalogRows[p.id] = tagRows(p.id, rows.schedule); _catalogInfo[p.id] = rows; }
        if (Array.isArray(rows)) {   // 앱 작품은 이벤트가 옆의 events.json 에 있다
          const ev = await fetch(p.scheduleUrl.replace(/schedule\.json(\?.*)?$/, 'events.json'), { cache: 'no-cache' })
            .then(r => r.ok ? r.json() : []).catch(() => []);
          if (Array.isArray(ev)) _catalogEvents[p.id] = ev;
        }
      } catch {}
    })).then(() => {
      _catalogLoading = null;
      // 받는 사이에 작품 목록이 새로 들어왔으면(새 작품) 그것도 받는다 — 안 그러면 그 작품만 회차가 비었다
      const more = allPresets().filter(p => !getApps().some(a => a.scheduleUrl === p.scheduleUrl) && !_catalogRows[p.id] && !_catalogTried.has(p.id));
      if (more.length) return ensureCatalog();
    });
    return _catalogLoading;
  }
  // 작품 = 추가한 앱 + 아직 안 한 프리셋. 배우 = 이름 → 나오는 작품들
  const _catalogInfo = {};          // presetId → 정보만 작품 파일 (극장·기간·이벤트)
  const _catalogEvents = {};        // presetId → 추가 안 한 앱 작품의 events.json
  function catalog(scope) {
    const apps = getApps();
    const presets = allPresets();   // 한 번만 — 매번 발견 목록을 다시 읽으면 찾기가 느려진다
    const fullOf = id => (presets.find(p => p.id === id) || {}).fullName;
    const aliasOf = id => (presets.find(p => p.id === id) || {}).alias;
    const works = apps.map(a => ({ id: a.id, name: a.name, fullName: fullOf(a.id), alias: aliasOf(a.id), icon: a.icon, color: a.color, added: true, kind: a.kind || 'app' }));
    presets.forEach(p => {
      if (apps.some(a => a.id === p.id || a.scheduleUrl === p.scheduleUrl)) return;
      // 필터에서는 앱 작품을 넣지 않는다(앱 추가로). 정보만 작품은 필터에서도 바로 넣을 수 있다
      if (scope === 'filter' && p.kind !== 'data') return;
      works.push({ id: p.id, name: p.name, fullName: p.fullName, alias: p.alias, icon: p.icon, color: p.color, added: false, lastDate: p.lastDate, kind: p.kind || 'app' });
    });
    const actors = new Map();
    works.forEach(w => {
      const rows = (w.added && (schedules[w.id] || []).length) ? schedules[w.id] : (_catalogRows[w.id] || schedules[w.id]);
      extractActors(rows || []).forEach(n => {
        if (!actors.has(n)) actors.set(n, []);
        actors.get(n).push(w);
      });
    });
    return { works, actors };
  }
  const norm = s => (s || '').replace(/\s+/g, '').toLowerCase();

  // 보기 필터 (11/28 다시 그림) — 칩은 켜짐·꺼짐이 색으로만 갈려 헷갈렸다 → 설정 화면처럼 한 줄 + 스위치.
  // 작품 색은 쓰지 않는다(칠하면 촌스럽다 — 사용자). 종료된 작품은 접어 둔다. 배우 줄 아래 작품 이름을 누르면 그 작품에서만 뺀다(취소선)
  let _fxDoneOpen = false;
  const fxSw = on => `<span class="fx-sw${on ? ' on' : ''}" aria-hidden="true"><i></i></span>`;
  // 11/28 접기 규칙 — 꺼 둔 것은 절대 접지 않는다(접히면 숨은 필터가 된다). 달력에서 보고 있는 기간에 공연이 있는 작품도 앞에 펼친다.
  // 배우 줄: 보는 기간 작품 → 진행 중(가까운 공연 순) → 지난 작품. 꺼 둔 칩은 항상, 나머지는 앞에서 3개까지 보이고 나머지는 +N
  // 배우 묶음: 진행 중 작품도, 꺼 둔 것도, 보는 기간 작품도 없는 배우는 '지금 공연 없는 배우'로 접는다
  let _fxIdleOpen = false;
  const _fxOpenActors = new Set();
  const FX_SHOW = 3;
  function fxViewRange() {
    if (getCalView() === 'week' && weekStart) {
      const e = new Date(weekStart); e.setDate(e.getDate() + 6);
      return [ymd(weekStart), ymd(e)];
    }
    if (currentYear == null) return [todayStr, todayStr];
    return [ymd(new Date(currentYear, currentMonth, 1)), ymd(new Date(currentYear, currentMonth + 1, 0))];
  }
  function fxActorWorks(n, f, index, vr) {
    return (index.get(n) || []).map(a => {
      const ds = (schedules[a.id] || []).filter(s => getActorFields(s).some(k => s[k] === n)).map(s => s.date).sort();
      if (!ds.length) return null;
      const next = ds.find(d => d >= todayStr);
      return { a, next, last: ds[ds.length - 1], live: !!next, inView: vr[1] < todayStr && ds.some(d => d >= vr[0] && d <= vr[1]), off: f.off.includes(offKey(a.id, n)) };
    }).filter(Boolean).sort((x, y) => (y.inView - x.inView) || (y.live - x.live)
      || (x.live ? x.next.localeCompare(y.next) : y.last.localeCompare(x.last)));
  }
  function renderActorFilters() {
    const box = document.getElementById('actor-filters');
    if (!box) return;
    const H = getHearts(), f = getFilter(), apps = getApps(), index = actorIndex(), vr = fxViewRange();
    if (!H.works.length && !H.actors.length) {
      box.innerHTML = '<div class="hint" style="padding:8px 2px">관심 작품·배우가 없어요. 🔍 찾기에서 ♡를 눌러 주세요.</div>';
      return;
    }
    const doneTag = '<small class="fx-end">종료</small>';
    // 관심 작품 — 종료된 작품은 아래 '종료된 작품 N ▾'로 접는다. 지난 달을 볼 때 그 기간에 공연이 있으면만 접지 않는다.
    // 꺼 둔 종료 작품도 접는다 — 모두 꺼 두면 종료 작품이 진행 중 작품 위에 섞여 길어졌다(12/7). 꺼 둔 수는 맨 위 'N개 꺼 둠'이 알려 준다
    const works = H.works.map(id => apps.find(a => a.id === id)).filter(Boolean);
    // '보는 기간' 우선은 지난 달을 볼 때만 — 이번 달에 막공한 작품(다이브 11/8)이 진행 중 작품보다 앞에 서던 것 (11/28)
    const wInView = a => vr[1] < todayStr && (schedules[a.id] || []).some(s => s.date >= vr[0] && s.date <= vr[1]);
    const keepOut = a => !isFinished(a.id) || wInView(a);
    const shown = works.filter(keepOut).sort((a, b) => isFinished(a.id) - isFinished(b.id)), folded = works.filter(a => !keepOut(a));   // 진행 중 먼저
    const wRow = a => { const on = workOn(f, a.id);
      return `<button class="fx-li${on ? '' : ' off'}" role="switch" aria-checked="${on}" onclick="toggleWorkOn('${a.id}')">
        <span class="fx-ico">${escHtml(a.icon || '🎭')}</span><span class="fx-t">${escHtml(a.name)}${isFinished(a.id) ? ' ' + doneTag : ''}</span>${fxSw(on)}</button>`; };
    // 관심 배우
    const info = H.actors.map(n => ({ n, ws: fxActorWorks(n, f, index, vr) }));
    const busy = x => f.offActors.includes(x.n) || x.ws.some(w => w.live || w.off || w.inView);
    const chip = (n, w) => `<button class="fx-w${w.off ? '' : ' on'}${w.live ? '' : ' done'}" role="switch" aria-checked="${!w.off}" onclick="setFilterActorWork('${jsq(n)}','${w.a.id}')">${w.a.icon ? escHtml(w.a.icon) + ' ' : ''}${escHtml(w.a.name)}${w.live ? '' : ' ' + doneTag}</button>`;
    const aRow = ({ n, ws }) => {
      const nOn = !f.offActors.includes(n), esc = jsq(n), open = _fxOpenActors.has(n);
      let c = 0; const foldVis = ws.filter(w => w.off || ((w.inView || w.live) && c < FX_SHOW && ++c));   // 꺼 둔 칩만 제한 밖, 나머지는 정렬 순(보는 기간 → 진행 중) 3개
      const vis = open ? ws : foldVis;
      const rest = ws.length - vis.length;
      // 접기는 접으면 숨는 칩이 있을 때만 — 작품 3개 이하(진행 중 2 + 종료 1)도 펼친 뒤 다시 접을 수 있게 (11/29)
      const more = rest ? `<button class="fx-more" onclick="_fxOpenActors.add('${esc}');renderActorFilters()">+${rest}</button>`
        : open && foldVis.length < ws.length ? `<button class="fx-more" onclick="_fxOpenActors.delete('${esc}');renderActorFilters()">접기</button>` : '';
      const sub = ws.length ? `<div class="fx-sub">${vis.map(w => chip(n, w)).join('')}${more}</div>` : '<div class="fx-none">등록된 공연에 나오지 않아요</div>';
      return `<div class="fx-li fx-actor${nOn ? '' : ' off'}">
        <div class="fx-t"><b>${escHtml(actorLabel(n))}</b>${sub}</div>
        <button class="fx-swbtn" role="switch" aria-checked="${nOn}" aria-label="${escHtml(bareName(n))}" onclick="toggleActorOn('${esc}')">${fxSw(nOn)}</button>
      </div>`;
    };
    const aBusy = info.filter(busy), aIdle = info.filter(x => !busy(x));
    // 모두 켜기 — ✕ 옆에 있으면 잘못 눌러서(11/28) 꺼 둔 게 있을 때만 맨 위 한 줄로
    const nOff = f.offWorks.length + f.offActors.length + f.off.length;
    box.innerHTML = `
      ${nOff ? `<div class="fx-state"><span>${nOff}개 꺼 둠</span><button class="fx-allon" id="fx-allon" onclick="clearFilter()">모두 켜기</button></div>` : ''}
      ${H.actors.length ? `<div class="fx-sec"><span>관심 배우</span></div>
        ${aBusy.length ? `<div class="fx-card">${aBusy.map(aRow).join('')}</div>` : ''}
        ${aIdle.length ? `<button class="fx-done" id="fx-idle" onclick="_fxIdleOpen=!_fxIdleOpen;renderActorFilters()">지금 공연 없는 배우 ${aIdle.length} <span>${_fxIdleOpen ? '▴' : '▾'}</span></button>
          ${_fxIdleOpen ? `<div class="fx-card">${aIdle.map(aRow).join('')}</div>` : ''}` : ''}` : ''}
      ${works.length ? `<div class="fx-sec"><span>관심 작품</span></div>
        ${shown.length ? `<div class="fx-card">${shown.map(wRow).join('')}</div>` : ''}
        ${folded.length ? `<button class="fx-done" id="fx-wdone" onclick="_fxDoneOpen=!_fxDoneOpen;renderActorFilters()">종료된 작품 ${folded.length} <span>${_fxDoneOpen ? '▴' : '▾'}</span></button>
          ${_fxDoneOpen ? `<div class="fx-card">${folded.map(wRow).join('')}</div>` : ''}` : ''}` : ''}`;
  }
  function toggleWorkOn(id) {
    const f = getFilter();
    f.offWorks = f.offWorks.includes(id) ? f.offWorks.filter(x => x !== id) : [...f.offWorks, id];
    saveFilter(f); renderActorFilters(); renderCalendar();
  }
  function toggleActorOn(name) {
    const f = getFilter();
    f.offActors = f.offActors.includes(name) ? f.offActors.filter(x => x !== name) : [...f.offActors, name];
    saveFilter(f); renderActorFilters(); renderCalendar();
  }

  function clearFilterQuery() {
    const q = document.getElementById('flt-q');
    if (q) q.value = '';
  }
  // 아직 추가하지 않은 작품은 먼저 추가한다 (안 하면 달력에 안 뜬다)
  // 성공하면 true — 프리셋이 없거나(목록이 바뀜) 같은 주소 앱이 이미 있으면 false
  async function addPresetById(id, viaActor) {
    if (getApps().some(a => a.id === id)) return true;
    // 목록에 들어간 순간이 아니라 스케줄을 받은 뒤까지 기다린다 — 안 그러면 바로 그린 날짜 창이
    // 그 회차를 못 찾아 '아직 못 받았어요'로 보였다(리뷰 11/29 A2)
    const p = fillPresetForm(id, viaActor);
    if (!p) return false;
    await p;
    return getApps().some(a => a.id === id);
  }
  async function pickFilterActor(name) { return heartActor(name); }

  // ── 관심 페이지 ── 관심 작품·배우 목록. ♥ 로 빼고, 이름을 누르면 찾기의 자세히로
  // ♥ 버튼은 열고 닫기를 오간다. 다른 곳(설정을 부르던 자리)에서는 열기만
  function openHearts() {
    const box = document.getElementById('home-hearts');
    if (!box.hidden && currentView === 'cal') { closeHearts(); return; }
    showHearts();
  }
  function showHearts() {
    const box = document.getElementById('home-hearts');
    closeOverlays();
    if (currentView !== 'cal') switchView('cal');
    if (!document.getElementById('home-search').hidden) closeSearch();
    box.hidden = false;
    document.getElementById('view-cal').classList.add('hearting');
    scrollTo(0, 0);
    renderHearts();
    ensureCatalog().then(renderHearts);
  }
  function closeHearts() {
    document.getElementById('home-hearts').hidden = true;
    document.getElementById('view-cal').classList.remove('hearting');
  }
  let _hpEndedOpen = false;   // 관심함 — 종료된 작품 펼침
  function renderHearts() {
    const body = document.getElementById('hearts-body');
    if (!body || document.getElementById('home-hearts').hidden) return;
    const H = getHearts();
    const { works, actors } = catalog('all');
    const esc = jsq;
    const kind = w => w.kind === 'data' ? '' : w.kind === 'extra' ? '기타' : '전용 페이지';   // 찾기와 같게 — 정보만은 표시 없음
    const rowsW = id => (schedules[id] && schedules[id].length ? schedules[id] : _catalogRows[id]) || [];
    const wRow = id => {
      const w = works.find(x => x.id === id) || getApps().find(a => a.id === id);
      if (!w) return '';
      const rows = rowsW(id), dates = rows.map(s => s.date).sort();
      const left = rows.filter(s => s.date >= todayStr).length;
      const state = !rows.length ? '' : left ? ` · 남은 ${left}회` : ' · 종료';
      const on = isTabVisible(getApps().find(a => a.id === id) || { id });
      return `<div class="hp-row" onclick="closeHearts();showSearch();pickSearch('work','${id}')">
        <span class="hp-txt"><span class="hp-name">${escHtml(w.icon || '')} ${escHtml(w.fullName || w.name)}</span>
        <span class="hp-sub">${[kind(w), dates.length && `~${dates[dates.length - 1].slice(5).replace('-', '/')}`, state.replace(/^ · /, '')].filter(Boolean).join(' · ')}</span></span>
        <button class="fx-swbtn hp-sw" role="switch" aria-checked="${on}" aria-label="위쪽 작품 버튼 줄에 보이기" title="위쪽 작품 버튼 줄에 보이기" onclick="event.stopPropagation();cycleVisibility('${id}');renderHearts()">${fxSw(on)}</button>
        <button class="srch-heart on" title="관심 빼기" onclick="event.stopPropagation();unheartFromBox('work','${id}')">♥</button>
      </div>`;
    };
    const aRow = n => {
      const ws = (actors.get(n) || []).filter(w => rowsW(w.id).some(s => s.date >= todayStr && getActorFields(s).some(k => s[k] === n)));
      return `<div class="hp-row" onclick="closeHearts();showSearch();pickSearch('actor','${esc(n)}')">
        <span class="hp-name">${actorLabel(n)}</span>
        <span class="hp-sub">${ws.length ? escHtml(ws.map(w => w.icon || w.name).join(' ')) : '남은 공연 없음'}</span>
        <button class="srch-heart on" title="관심 빼기" onclick="event.stopPropagation();unheartFromBox('actor','${esc(n)}')">♥</button>
      </div>`;
    };
    body.innerHTML = (!H.works.length && !H.actors.length)
      ? '<div class="hint" style="padding:12px 2px">아직 관심이 없어요. [+ 찾아서 추가]에서 ♡를 눌러 주세요.</div>'
      : `<div class="flt-sec">관심 작품 ${H.works.length}</div>
         ${(() => {
           // 끝난 작품은 아래로 접는다 — 공연 중인 작품이 먼저 보이게
           const ended = id => { const r = rowsW(id); return r.length > 0 && !r.some(s => s.date >= todayStr); };
           const live = H.works.filter(id => !ended(id)), done = H.works.filter(ended);
           return (live.map(wRow).join('') || (done.length ? '' : '<div class="hint">없음</div>')) +
             (done.length ? `<button class="hp-ended" onclick="_hpEndedOpen=!_hpEndedOpen;renderHearts()">종료된 작품 ${done.length}개 ${_hpEndedOpen ? '▴' : '▾'}</button>` +
               (_hpEndedOpen ? done.map(wRow).join('') : '') : '');
         })()}
         <div class="flt-sec" style="margin-top:10px">관심 배우 ${H.actors.length}</div>${H.actors.map(aRow).join('') || '<div class="hint">없음</div>'}`;
  }
  // 관심함에서 빼기는 한 번 묻는다 — 줄 전체가 눌리는 곳이라 잘못 누르기 쉽다
  function unheartFromBox(type, key) {
    const name = type === 'work' ? ((getApps().find(a => a.id === key) || {}).name || '') : key;
    if (!confirm(`${name} 을(를) 관심함에서 뺄까요?`)) return;
    if (type === 'work') unheartWork(key); else unheartActor(key);
    renderHearts();
  }

  // ── 정보 검색 ── 앱 추가와 따로. 달력에 없는 공연도 찾고, 정보만 작품은 여기서 넣고 뺀다
  let _srchSel = null;   // 자세히 보는 것 { type: 'work' | 'actor', key }
  let _srchPastOpen = 0;   // 펼친 지난 회차 수 — 누를 때마다 10개씩
  const _srchActors = new Set();   // 공연 자세히에서 좁혀 보는 배우
  function toggleSrchActor(n) { if (_srchActors.has(n)) _srchActors.delete(n); else _srchActors.add(n); renderSearch(); }
