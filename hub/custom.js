  // 내 일정(커스텀 이벤트) 폼·자동완성·기록 칸, 허브 작품 회차로 옮기기 — index.html 에서 옮김. 순서: hub/README.md
  // ── 커스텀 이벤트 ──
  // 백업 복원·가져오기로 들어온 내 일정 — 시각·아이콘·색은 화면 곳곳(onclick·style·칩)에 그대로 들어가 읽을 때 위험한 글자를 지운다(12/4).
  // 이름·장소·메모 같은 글은 그리는 곳에서 escHtml
  const cuTok = v => typeof v === 'string' ? v.replace(/[<>"'`\\&;]/g, '') : v;
  function getCustom() {
    try {
      return (JSON.parse(localStorage.getItem(CUSTOM_KEY)) || []).filter(e => e && typeof e === 'object')
        .map(e => ({ ...e, time: cuTok(e.time), icon: typeof e.icon === 'string' ? e.icon.replace(/[<>"`]/g, '') : e.icon,
          color: typeof e.color === 'string' && /[^#\w\s,.()%-]/.test(e.color) ? undefined : e.color }));
    } catch { return []; }
  }
  function saveCustom(list) { lsSet(CUSTOM_KEY, JSON.stringify(list)); }

  let _customEditId = null, _customFormDs = '';
  let _customPendingPhotos = []; // base64[] in memory during editing

  // 내 일정 — kind: 'show'(허브에 없는 공연, 좌석) | 'etc'(출장·운동… 아이콘, 기간). 옛 일정은 kind 가 없다 → 공연
  const CF_ICONS = ['✈️', '🏃', '📝', '🍽️', '💼', '🎂', '📌'];   // 7개 + 직접 칸 = 한 줄 (360에서도, 12/5 🏥·🌙 뺌)
  const CF_SHOW_ICONS = ['🎭', '🎤', '🎻', '🎹', '🩰', '🎪', '🎬'];
  const cfIconList = () => document.getElementById('ov-custom').dataset.kind === 'etc' ? CF_ICONS : CF_SHOW_ICONS;
  const customKind = e => e.kind === 'etc' ? 'etc' : 'show';
  const customIcon = e => e.icon || (customKind(e) === 'etc' ? '📌' : '🎭');   // 공연도 고를 수 있다 (11/27)
  // 그날 걸린 내 일정 — 기간 일정은 시작~끝 사이 모든 날
  // 달력에 쓰는 이름 — 공연은 다른 회차처럼 이름만, 기타만 작은 아이콘을 앞에
  // 사용자가 쓴 글(내 일정·메모·양도 상대·검색어·가져온 CSV)은 화면에 넣기 전에 이스케이프 — 남의 백업에 든 태그가 실행되지 않게
  const escHtml = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // onclick="f('…')" 안에 넣는 글 — JS 따옴표를 먼저, 그다음 HTML 속성용
  const jsq = v => escHtml(String(v ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
  // onclick="openCustomForm('ds',…)" 의 id — 보통은 숫자(Date.now). 백업에서 글자 id 가 와도 코드가 되지 않게 따옴표로 (openCustomForm 은 === 로 찾는다)
  const cfIdArg = id => typeof id === 'number' && Number.isFinite(id) ? String(id) : `'${jsq(id)}'`;
  const customLabel = e => escHtml((customKind(e) === 'etc' || e.icon ? customIcon(e) + ' ' : '') + e.name);   // 공연은 직접 고른 아이콘만
  // 달력 월 칩 — 공연은 등록 작품 칩처럼 시각+이름만(고른 아이콘도 안 붙임), 기타만 아이콘 (11/29)
  const customChipLabel = e => escHtml((customKind(e) === 'etc' ? customIcon(e) + ' ' : '') + e.name);
  // 공연 내 일정의 상태 — 표 한 장처럼 { transferred, transferTo, tentative } (예매·미정·양도, 12/5). 기타는 null
  // 저장: 미정 tentative:true / 양도 transferred:true + transferTo / 예매는 둘 다 없음. 옛 일정 tentative 는 그대로 미정
  const customRs = e => customKind(e) === 'show'
    ? [{ transferred: !!e.transferred, transferTo: e.transferred ? String(e.transferTo || '') : '', tentative: !e.transferred && !!e.tentative }] : null;
  const customSt = e => customKind(e) !== 'show' ? 'book' : e.transferred ? 'sold' : e.tentative ? 'tent' : 'book';
  // 출연 칸 — 자동완성이 이름 뒤에 ', ' 를 붙여 '이한솔, 홍승안, ' 로 저장되면 끝에 점이 남았다(12/5). 빈 이름은 버린다
  const castClean = str => String(str || '').split(/\s*[,·]\s*/).map(n => n.trim()).filter(Boolean);
  const customOn = (list, ds) => list.filter(e => e.date <= ds && ds <= (e.endDate || e.date));
  let _cfIcon = '📌';
  function setCfKind(k) {
    document.getElementById('ov-custom').dataset.kind = k;
    document.getElementById('cf-k-show').classList.toggle('on', k === 'show');
    document.getElementById('cf-k-etc').classList.toggle('on', k === 'etc');
    document.getElementById('cf-name-lbl').textContent = k === 'show' ? '공연명' : '이름';
    if (k === 'show') toggleCfMulti(false);
    // 종류를 바꾸면 기본 아이콘도 따라간다 (직접 고른 건 둔다)
    if (_cfIcon === '📌' && k === 'show') _cfIcon = '🎭'; else if (_cfIcon === '🎭' && k === 'etc') _cfIcon = '📌';
    renderCfIcons();
    document.getElementById('cf-name').placeholder = k === 'show' ? '공연 이름' : '예: 출장, 운동, 시험, 약속';
    if (!_customEditId) document.getElementById('cf-time').value = k === 'show' ? '20:00' : '';   // 기타는 하루 종일인 게 많다
    renderCfSess();   // 기타로 바꾸면 기록 칸을 내 일정 칸으로
  }
  // 기본은 하루 — '기간' 을 눌렀을 때만 끝나는 날 칸
  function toggleCfMulti(on) {
    const w = document.getElementById('cf-end-wrap'), b = document.getElementById('cf-multi');
    on = on === undefined ? w.hidden : on;
    w.hidden = !on; b.classList.toggle('on', on);
    if (!on) document.getElementById('cf-end').value = '';
  }
  function renderCfIcons() {
    const list = cfIconList(), custom = list.includes(_cfIcon) ? '' : _cfIcon;
    document.getElementById('cf-icons').innerHTML = list.map(i =>
      `<button class="${i === _cfIcon ? 'on' : ''}" onclick="_cfIcon='${i}';renderCfIcons()">${i}</button>`).join('') +
      // 직접 넣은 아이콘이면 칸에 그 글자 + 고른 표시(on) — 다시 열면 아무것도 안 골라진 것처럼 보였다 (12/5 리뷰 A9)
      `<input id="cf-icon-own"${custom ? ' class="on"' : ''} maxlength="4" placeholder="＋" aria-label="아이콘 직접 넣기" value="${escHtml(custom)}" oninput="if(this.value.trim()){_cfIcon=this.value.trim();document.querySelectorAll('#cf-icons button').forEach(b=>b.classList.remove('on'));this.classList.add('on')}">`;
  }
  // 날짜 상세에서 열었으면 그날 — ✕·취소·바깥·뒤로·저장 뒤 날짜 상세로 돌아간다(메모 창과 같은 방식, 12/4). 다른 곳에서 열면 ''
  let _cfFromDay = '';
  async function openCustomForm(ds, editId) {
    _customEditId = editId || null;
    _customFormDs = ds || todayStr;
    cfRecReset();
    const ev = editId ? getCustom().find(e => e.id === editId) : null;
    document.getElementById('custom-form-title').textContent = ev ? '내 일정 수정' : '내 일정 추가';
    document.getElementById('cf-date').value    = ev ? ev.date    : _customFormDs;
    document.getElementById('cf-time').value    = ev ? ev.time    : '20:00';
    document.getElementById('cf-name').value    = ev ? ev.name    : '';
    document.getElementById('cf-comment').value = ev ? ev.comment || '' : '';
    document.getElementById('cf-end').value = ev && ev.endDate ? ev.endDate : '';
    toggleCfMulti(!!(ev && ev.endDate));
    document.getElementById('cf-seat-zone').value = ev && ev.seatZone ? ev.seatZone : '';
    document.getElementById('cf-seat-num').value = ev && ev.seatNumber != null ? ev.seatNumber : '';
    document.getElementById('cf-cast').value   = ev && ev.cast ? ev.cast : '';
    _cfCastIds = ev && ev.castIds ? { ...ev.castIds } : {};
    document.getElementById('cf-cast-sugg').hidden = true; document.getElementById('cf-place-sugg').hidden = true;
    document.getElementById('cf-place').value  = ev && ev.place ? ev.place : '';
    document.getElementById('cf-price').value  = ev && ev.price ? ev.price : '';
    document.getElementById('cf-vendor').value = ev && ev.vendor ? ev.vendor : '';
    _cfSt = ev ? customSt(ev) : 'book';
    document.getElementById('cf-trans-to').value = ev && ev.transferred ? ev.transferTo || '' : '';
    renderCfState();
    // 고칠 때는 [삭제 · 저장], 새로 넣을 때는 [취소 · 저장] — 삭제는 카드가 아니라 여기서 (11/20)
    document.getElementById('cf-del').hidden = !ev;
    document.getElementById('cf-cancel').hidden = !!ev;
    _cfIcon = ev ? customIcon(ev) : '🎭';
    _cfWork = null; document.getElementById('cf-sugg').hidden = true; renderCfSess();
    ensureCatalog();   // 아직 안 넣은 작품도 자동완성·회차에 쓰게 미리 받는다
    setCfKind(ev ? customKind(ev) : 'show');
    renderColorPicker('cf-colors', ev ? ev.color : COLOR_PALETTE[0]);
    const photoMap = await PhotoDB.getMany(ev?.photoIds || []);
    _customPendingPhotos = (ev?.photoIds || []).map(id => photoMap[id]).filter(Boolean);
    renderCustomPhotosArea();
    const det = document.getElementById('ov-detail');
    _cfFromDay = det.classList.contains('open') ? _customFormDs : '';
    det.classList.remove('open');
    document.getElementById('ov-custom').classList.add('open');
    document.getElementById('sheet-custom').scrollTop = 0;   // 앞서 내려 둔 자리 그대로 열려 제목이 안 보였다 (12/4)
  }
  // 예매 · 미정 · 양도 — 기록 창(.seg-view.xr-st)과 같은 세 칸. 양도면 받은 사람 칸 (12/5, 예전 '미정' 체크 칸 #cf-tent 대신)
  let _cfSt = 'book';
  function renderCfState() {
    document.getElementById('cf-st').innerHTML = XR_ST.map(([v, t]) =>
      `<button class="seg-btn${v === _cfSt ? ' on' : ''}" data-st="${v}" onclick="setCfState('${v}')">${t}</button>`).join('');
    document.getElementById('cf-trans-row').hidden = _cfSt !== 'sold';   // 글은 둔다 — 바꿨다 돌아와도 그대로
  }
  function setCfState(v) { _cfSt = v; renderCfState(); }
  // ── 공연명 자동완성 (11/17) ──
  // 허브 작품(이름·전체 이름·별칭)과 예전에 쓴 내 공연 이름을 띄운다.
  // 허브 작품을 고르고 그날 그 시각 회차가 있으면 내 일정이 아니라 그 작품 예매 기록으로 저장한다 — 캐스트·이벤트·양도 정보 복사가 붙는다
  let _cfWork = null;
  function cfNameInput() {
    const v = document.getElementById('cf-name').value;
    if (_cfWork && v.trim() !== _cfWork.name) _cfWork = null;   // 이름을 고치면 작품 연결을 푼다
    const q = norm(v), box = document.getElementById('cf-sugg');
    if (!q) { box.hidden = true; renderCfSess(); return; }
    const ws = catalog('all').works.filter(w => w.id !== EXTRA_ID &&
      [w.name, w.fullName, w.alias].some(t => norm(t).includes(q))).slice(0, 5);
    const mine = [...new Set(getCustom().filter(e => customKind(e) === 'show').map(e => e.name))]
      .filter(n => norm(n).includes(q) && norm(n) !== q && !ws.some(w => w.name === n)).slice(0, 3);
    box.innerHTML = ws.map(w => `<button onclick="pickCfWork('${jsq(w.id)}')">${w.icon ? w.icon + ' ' : ''}${escHtml(w.name)}<small>회차 예매로 저장</small></button>`).join('') +
      mine.map(n => `<button onclick="pickCfName('${jsq(n)}')">🎭 ${escHtml(n)}<small>내 일정</small></button>`).join('');
    box.hidden = !(ws.length || mine.length);
    renderCfSess();
  }
  function pickCfName(n) {
    _cfWork = null;
    const prev = getCustom().filter(e => customKind(e) === 'show' && e.name === n && e.icon).pop();
    if (prev) { _cfIcon = prev.icon; renderCfIcons(); }
    document.getElementById('cf-name').value = n;
    document.getElementById('cf-sugg').hidden = true; renderCfSess();
  }
  // ── 출연·공연장 자동완성 (11/27) ──
  // 출연: 허브 모든 작품 캐스팅 + 예전에 쓴 내 공연 출연. 쉼표 뒤 마지막 이름만 찾는다.
  // 동명이인(people.json)은 '김도현 · 최근 작품'으로 갈라 띄우고, 고르면 castIds { 이름: id } 에 남긴다 — 칸에는 이름만.
  // 공연장: 작품 정보의 극장 + 투어 '공연장: …' 이벤트 + 예전에 쓴 장소
  let _cfCastIds = {};
  const castNames = str => String(str || '').split(/\s*[,·\/]\s*/).map(n => n.replace(/\s*[(（].*?[)）]\s*/g, '').trim()).filter(Boolean);
  function cfCastIdsKept(str) {
    const names = new Set(castNames(str));
    const kept = Object.fromEntries(Object.entries(_cfCastIds).filter(([n]) => names.has(n)));
    return Object.keys(kept).length ? { castIds: kept } : {};
  }
  function allActorNames() {
    const set = new Set();
    catalog('all').works.forEach(w => rowsOf(w).forEach(r => getActorFields(r).forEach(k => {
      const v = r[k]; if (typeof v === 'string' && v.trim()) set.add(v.trim());
    })));
    getCustom().forEach(e => castNames(e.cast).forEach(n => set.add(e.castIds && e.castIds[n] ? n + NAME_TAG + e.castIds[n] : n)));
    return [...set];
  }
  function cfCastInput() {
    const el = document.getElementById('cf-cast'), box = document.getElementById('cf-cast-sugg');
    const parts = el.value.split(/([,·\/]\s*)/), last = parts[parts.length - 1];
    const q = norm(last);
    if (!q) { box.hidden = true; return; }
    const typed = new Set(castNames(parts.slice(0, -1).join('')));
    const hits = allActorNames().filter(n => norm(bareName(n)).includes(q) && !typed.has(bareName(n)))
      .sort((a, b) => (norm(bareName(a)).startsWith(q) ? 0 : 1) - (norm(bareName(b)).startsWith(q) ? 0 : 1) || bareName(a).localeCompare(bareName(b), 'ko'));
    // 표에 있는 이름은 사람별로만(태그 없는 같은 이름은 뺀다)
    const shown = hits.filter(n => !(PEOPLE[n] && hits.some(h => h.startsWith(n + NAME_TAG)))).slice(0, 6);
    if (shown.length === 1 && bareName(shown[0]) === last.trim() && !personOf(shown[0])) { box.hidden = true; return; }
    box.innerHTML = shown.map(n => `<button onclick="pickCfCast('${jsq(n)}')">${escHtml(bareName(n))}${personOf(n) ? `<small>${escHtml(actorLabel(n).slice(bareName(n).length + 3))}</small>` : ''}</button>`).join('');
    box.hidden = !shown.length;
  }
  function pickCfCast(n) {
    const el = document.getElementById('cf-cast');
    const parts = el.value.split(/([,·\/]\s*)/);
    const b = bareName(n), id = String(n).split(NAME_TAG)[1];
    parts[parts.length - 1] = b;
    el.value = parts.join('') + ', ';
    if (id) _cfCastIds[b] = id; else delete _cfCastIds[b];
    document.getElementById('cf-cast-sugg').hidden = true;
    el.focus();
  }
  // 칸을 떠나면 끝의 ', ' 를 지운다 — 자동완성이 다음 이름을 받으려고 붙인 것이 칸에 남아 보였다(12/6 3차 14). 저장은 원래도 castClean 으로 정리
  function cfCastBlur() {
    const el = document.getElementById('cf-cast'), v = el.value.replace(/[\s,·\/]+$/, '');
    if (v !== el.value) el.value = v;
  }
  function allVenues() {
    const set = new Set();
    catalog('all').works.forEach(w => {
      const info = w.kind === 'data' ? infoOf(w) : _appInfo[w.id];
      if (info && info.venue) set.add(info.venue.trim());
      eventsOf(w).forEach(e => { const m = /^공연장\s*[:：]\s*(.+)$/.exec(e.name || ''); if (m) set.add(m[1].trim()); });
    });
    extraShows.forEach(x => x.venue && set.add(x.venue.trim()));
    getCustom().forEach(e => e.place && set.add(e.place.trim()));
    // 띄어쓰기만 다른 같은 극장('홍익대대학로아트센터' · '홍익대 대학로 아트센터')은 띄어 쓴 쪽 하나로
    const one = {};
    set.forEach(v => { const k = norm(v); if (!one[k] || v.split(' ').length > one[k].split(' ').length) one[k] = v; });
    return Object.values(one);
  }
  function cfPlaceInput() {
    // 앱 작품 극장은 show-info 에 있다 — 처음 칠 때 한 번 받아 둔다(받는 동안은 나머지로)
    if (!cfPlaceInput._asked) { cfPlaceInput._asked = true; catalog('all').works.filter(w => w.kind !== 'data' && w.id !== EXTRA_ID).forEach(w => appInfoOf(w)); }
    const el = document.getElementById('cf-place'), box = document.getElementById('cf-place-sugg');
    const q = norm(el.value);
    if (!q) { box.hidden = true; return; }
    const hits = allVenues().filter(v => norm(v).includes(q) && norm(v) !== q)
      .sort((a, b) => (norm(a).startsWith(q) ? 0 : 1) - (norm(b).startsWith(q) ? 0 : 1) || a.localeCompare(b, 'ko')).slice(0, 6);
    box.innerHTML = hits.map(v => `<button onclick="pickCfPlace('${jsq(v)}')">📍 ${escHtml(v)}</button>`).join('');
    box.hidden = !hits.length;
  }
  function pickCfPlace(v) {
    document.getElementById('cf-place').value = v;
    document.getElementById('cf-place-sugg').hidden = true;
  }
  async function pickCfWork(id) {
    const w = catalog('all').works.find(x => x.id === id); if (!w) return;
    _cfWork = w;
    document.getElementById('cf-name').value = w.name;
    document.getElementById('cf-sugg').hidden = true;
    renderCfSess();
    if (!rowsOf(w).length) await ensureCatalog();
    if (_cfWork !== w) return;
    const day = cfDayRows();
    if (day.length === 1) document.getElementById('cf-time').value = day[0].time || '';   // 그날 한 회차면 바로 고른다
    renderCfSess();
  }
  function cfDayRows() {
    if (!_cfWork) return [];
    const ds = document.getElementById('cf-date').value;
    return rowsOf(_cfWork).filter(r => r.date === ds).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }
  function cfSession() {
    const t = document.getElementById('cf-time').value;
    return cfDayRows().find(r => (r.time || '') === t) || null;
  }
  function renderCfSess() {
    const box = document.getElementById('cf-sess');
    if (!_cfWork || _customEditId) { box.hidden = true; cfSyncRec(); return; }
    const rows = cfDayRows(), t = document.getElementById('cf-time').value, hit = cfSession();
    box.hidden = false;
    // 회차를 고르면 창 제목이 '예매 기록'으로 바뀌고 기록 칸이 나온다 — 안내 글 대신 그 회차 캐스팅·공연장 한 줄 (11/29)
    box.innerHTML = !rows.length
      ? '이 날은 이 작품 회차가 없어요 — 내 일정으로 저장돼요'
      : `${hit ? '' : '회차를 골라 주세요 (안 고르면 내 일정으로 저장)'}
        <div class="chips">${rows.map(r => `<button class="${(r.time || '') === t ? 'on' : ''}" onclick="pickCfTime('${r.time || ''}')">${r.time || '시간 미정'}</button>`).join('')}</div>
        ${hit ? `<div class="cf-sess-info" id="cf-sess-info">${escHtml(cfSessInfo(_cfWork, hit))}</div>` : ''}`;
    cfSyncRec();
  }
  // 같은 회차 버튼을 다시 누르면 고르기를 푼다 → 내 일정 칸으로
  function pickCfTime(t) {
    const el = document.getElementById('cf-time');
    el.value = el.value === t ? '' : t;
    renderCfSess();
  }
  // 고른 회차 읽기 전용 한 줄 — '박규원 · 반정모 · 대학로 자유극장' (캐스팅이 없으면 '캐스팅 미정')
  function cfSessInfo(w, s) {
    const cast = getActorFields(s).map(k => s[k]).filter(v => typeof v === 'string' && v.trim()).map(bareName);
    const venue = dsVenue(w, s._showId || '', eventsOf(w).filter(e => evAt(e, s.date, s.time)));
    return [cast.length ? cast.join(' · ') : '캐스팅 미정', venue].filter(Boolean).join(' · ');
  }
  // ── 내 일정 폼 ↔ 기록 칸 (11/29) ── 등록 작품 회차를 고르면 같은 창에서 아이콘·출연·장소 등(.cf-own)을 숨기고
  // 기록 창의 기록 칸(#xr-fields)을 옮겨 온다. 저장은 기록 창과 같은 xrSave. 고르기를 풀면 적은 값을 내 일정 칸으로 돌려준다
  let _cfRec = null;   // 기록 칸으로 바꾼 회차 (스케줄 줄)
  function cfRecReset() {
    xrFieldsTo('xr-slot');
    delete document.getElementById('ov-custom').dataset.rec;
    _cfRec = null;
  }
  async function cfSyncRec() {
    const ov = document.getElementById('ov-custom');
    const s = ov.dataset.kind === 'show' && !_customEditId ? cfSession() : null;
    // 전용 앱은 좌석표로 기록 모양을 알아야 허브가 쓴다 — 아직 안 받았으면 받고 다시 본다
    if (s && _cfWork.kind !== 'data' && !(_cfWork.id in _seatPlans)) { await loadSeatPlans(); if (cfSession() !== s) return; }
    if (!s || !(_cfWork.kind === 'data' || impAppOk(_cfWork))) { if (_cfRec) cfExitRec(); return; }
    if (_cfRec !== s) cfEnterRec(s);
  }
  function cfEnterRec(s) {
    const w = _cfWork, v = id => document.getElementById(id).value, set = (id, x) => { document.getElementById(id).value = x ?? ''; };
    // 이미 적은 값은 그대로 — 처음이면 내 일정 칸에서, 회차만 바꾸면 기록 칸에서
    const keep = _cfRec
      ? { zone: v('xr-zone'), num: v('xr-num'), price: v('xr-price'), memo: v('xr-memo'), st: _xr.st, to: v('xr-trans-to'), floor: _xr.floor }
      : { zone: v('cf-seat-zone'), num: v('cf-seat-num'), price: v('cf-price'), memo: v('cf-comment'), st: _cfSt, to: v('cf-trans-to') };
    // 사진 — 내 일정 칸에 넣은 사진(처음) / 기록 칸에 새로 넣은 사진(회차만 바꿀 때)을 그 회차 메모 사진 뒤에 (12/6)
    const photos = _cfRec ? xrAddedPhotos() : _customPendingPhotos.slice();
    xrInit(s.date, s.time || '', w.id, w.kind === 'data' ? s._showId || '' : '', 'new');
    _xr.photos.push(...photos); renderPhotoField('xr');
    set('xr-zone', keep.zone); set('xr-num', keep.num); set('xr-price', keep.price); set('xr-memo', keep.memo);
    set('xr-trans-to', keep.to);
    _xr.st = keep.st;
    if (_xr.floors && _xr.floors.includes(keep.floor)) _xr.floor = keep.floor;
    renderXrState(); renderXrFloor();
    xrFieldsTo('cf-rec-slot');
    document.getElementById('ov-custom').dataset.rec = '1';
    _cfRec = s;
    document.getElementById('custom-form-title').textContent = s.date < todayStr ? '관람 기록' : '예매 기록';
  }
  function cfExitRec() {
    const v = id => document.getElementById(id).value, set = (id, x) => { document.getElementById(id).value = x ?? ''; };
    const zone = v('xr-zone').trim();
    set('cf-seat-zone', _xr.floor && zone ? _xr.floor + ' ' + zone : zone);
    set('cf-seat-num', v('xr-num')); set('cf-price', v('xr-price')); set('cf-comment', v('xr-memo'));
    _cfSt = _xr.st; set('cf-trans-to', v('xr-trans-to')); renderCfState();
    _customPendingPhotos = xrAddedPhotos(); renderCustomPhotosArea();   // 회차 메모에 원래 있던 사진은 그 회차 것이라 두고 온다
    cfRecReset();
    document.getElementById('custom-form-title').textContent = _customEditId ? '내 일정 수정' : '내 일정 추가';
  }
  // 등록 작품 회차로 저장 — 기록 칸(기록 창과 같은 저장). once: 이미 그 회차 기록이 있으면 넣지 않는다(내 일정 옮기기)
  async function saveCfAsBooking(once) {
    const w = _cfWork, s = cfSession(), ds = s.date, time = s.time || '';
    if (!getApps().some(a => a.id === w.id) && !(await addPresetById(w.id, true))) {
      toast('이 작품을 넣지 못했어요 · ⚙️ 설정에서 공연 정보를 새로 받은 뒤 다시 해 주세요'); return;
    }
    const app = getApps().find(a => a.id === w.id);
    if (w.kind !== 'data') await loadSeatPlans();
    if (w.kind !== 'data' && !impAppOk(w)) {
      // 좌석표가 없는 옛 전용 앱은 기록 모양을 몰라 허브가 쓰지 않는다 — 그 회차로 보낸다
      _cfFromDay = ''; closeCustomForm();   // 전용 페이지로 가니 날짜 상세로 돌아가지 않는다
      if (canJump(app)) { toast('전용 페이지에서 예매를 기록해 주세요'); jumpToApp(w.id, ds, time); }
      else toast('이 작품은 전용 페이지에서 기록해 주세요');
      return;
    }
    if (once && (getAttended()[ds] || []).some(r => recHit(r, w.id, s))) {
      const back = !!_cfFromDay; toast('이미 이 회차 예매 기록이 있어요'); closeCustomForm(); renderCalendar(); openDay(ds, back); return;
    }
    if (_cfRec !== s) cfEnterRec(s);
    // 사진은 기록 칸 사진 칸(= 그 회차 메모 사진)에 — 내 일정 칸 사진은 cfEnterRec 이 옮겨 두었고 xrSave 가 같이 저장한다 (11/29 → 12/6)
    if (!(await xrSave())) return;
    const back = !!_cfFromDay;
    closeCustomForm();
    toast('🎫 ' + w.name + (ds < todayStr ? ' 관람 기록' : ' 예매 기록') + '으로 저장했어요');
    renderCalendar(); openDay(ds, back);
  }
  function openCustomFormForDay() { openCustomForm(_customFormDs); }
  function closeCustomForm() {
    document.getElementById('ov-custom').classList.remove('open'); cfRecReset();
    if (_cfFromDay) { const ds = _cfFromDay; _cfFromDay = ''; openDay(ds, true); }   // 저장·지우기 뒤에도 바뀐 내용으로 다시 그린다
    if (!document.getElementById('home-search').hidden) renderSearch();   // 찾기의 내 일정 줄에서 열었으면 바뀐 내용으로 (12/6 B6)
  }

  // 사진 칸은 메모 창·기록 창과 같은 것(notes.js renderPhotoField)
  function renderCustomPhotosArea() { renderPhotoField('cf'); }
  function handleCustomPhotos(input) { addFieldPhotos('cf', input); }

  async function saveCustomEvent() {
    const date = document.getElementById('cf-date').value;
    const name = document.getElementById('cf-name').value.trim();
    const kind = document.getElementById('ov-custom').dataset.kind || 'show';
    if (!date || !name) { alert(kind === 'show' ? '날짜와 공연명을 입력해 주세요' : '날짜와 이름을 입력해 주세요'); return; }
    if (kind === 'show' && !_customEditId && cfSession()) { await saveCfAsBooking(); return; }
    let endDate = kind === 'etc' && !document.getElementById('cf-end-wrap').hidden ? document.getElementById('cf-end').value : '';
    if (endDate && endDate < date) { alert('끝나는 날이 시작하는 날보다 앞이에요'); return; }
    if (endDate === date) endDate = '';
    const seatZone = kind === 'show' ? document.getElementById('cf-seat-zone').value.trim() : '';
    const seatNum = kind === 'show' ? document.getElementById('cf-seat-num').value : '';
    const fv = id => document.getElementById(id).value.trim();
    const cast = castClean(fv('cf-cast')).join(', ');
    const extra = kind === 'etc' ? { kind, icon: _cfIcon || '📌', ...(endDate ? { endDate } : {}) }
      : { kind, ...(_cfIcon && _cfIcon !== '🎭' ? { icon: _cfIcon } : {}), ...(seatZone ? { seatZone } : {}), ...(seatNum !== '' ? { seatNumber: +seatNum } : {}),
          ...(cast ? { cast } : {}), ...(cfCastIdsKept(cast)), ...(fv('cf-place') ? { place: fv('cf-place') } : {}),
          ...(Number(fv('cf-price')) ? { price: Number(fv('cf-price')) } : {}), ...(fv('cf-vendor') ? { vendor: fv('cf-vendor') } : {}),
          ...(_cfSt === 'tent' ? { tentative: true } : {}),
          ...(_cfSt === 'sold' ? { transferred: true, transferTo: fv('cf-trans-to') } : {}) };
    const time    = document.getElementById('cf-time').value;
    const comment = document.getElementById('cf-comment').value.trim();
    const color   = document.querySelector('#cf-colors .color-swatch.selected')?.dataset.hex || COLOR_PALETTE[0];
    const list = getCustom();
    const oldIds = _customEditId ? (list.find(e => e.id === _customEditId)?.photoIds || []) : [];
    // 새 사진을 먼저 넣고 저장한 뒤 옛 사진을 지운다 — 중간에 실패해도 사진을 잃지 않게
    let photoIds;
    try { photoIds = await Promise.all(_customPendingPhotos.map(src => PhotoDB.put(src))); }
    catch (e) { alert('사진을 저장하지 못했어요 (' + e.message + ')'); return; }
    if (_customEditId) {
      const idx = list.findIndex(e => e.id === _customEditId);
      const keep = idx !== -1 && list[idx].importKey ? { importKey: list[idx].importKey } : {};
      if (idx !== -1) list[idx] = { id: _customEditId, date, time, name, comment, color, photoIds, ...keep, ...extra };
    } else {
      list.push({ id: Date.now(), date, time, name, comment, color, photoIds, ...extra });
    }
    try { saveCustom(list); }
    catch (e) { await Promise.all(photoIds.map(id => PhotoDB.remove(id).catch(() => {}))); return; }
    await Promise.all(oldIds.map(id => PhotoDB.remove(id).catch(() => {})));
    closeCustomForm();
    renderCalendar();
  }

  // ── 내 일정 공연 → 허브 작품 회차로 옮기기 (11/27) ──
  // 작품이 허브에 들어오기 전에 적었거나 자동완성을 안 거친 기록(네이처오브포겟팅 11/7). 이름(띄어쓰기 무시)이 작품 이름·전체 이름·별칭과 같고
  // 그 날짜·시각 회차가 있을 때만. 시간이 비었으면 그날 회차가 하나일 때만.
  function customWorkMatch(e) {
    if (customKind(e) !== 'show' || !e.date) return null;
    const q = norm(e.name);
    const w = catalog('all').works.find(w => w.id !== EXTRA_ID &&
      [w.name, w.fullName, ...String(w.alias || '').split(/[\s,·]+/)].some(t => t && norm(t) === q));
    if (!w) return null;
    const day = rowsOf(w).filter(r => r.date === e.date);
    const s = e.time ? day.find(r => (r.time || '') === e.time) : day.length === 1 ? day[0] : null;
    return s ? { w, s } : null;
  }
  async function moveCustomToWork(id, wid, time, showId) {
    const e = getCustom().find(x => String(x.id) === String(id)), w = catalog('all').works.find(x => x.id === wid);
    if (!e || !w) return;
    if (!confirm(`허브에 등록된 〈${w.name}〉 ${e.date.slice(5).replace('-', '/')} ${time} 회차 정보를 가져올까요?
캐스팅·이벤트가 붙고, 좌석·금액·메모·사진은 그대로 남아요.`)) return;
    const hits = () => (getAttended()[e.date] || []).filter(r => r.appId === w.id).length;
    const before = hits();
    await openCustomForm(e.date, e.id);   // 좌석·금액·메모·사진을 폼에 채운 뒤 '작품 회차 예매로 저장' 길을 그대로 탄다
    _customEditId = null; _cfWork = w;
    document.getElementById('cf-time').value = time;
    const memo = [e.comment, e.vendor && '예매처 ' + e.vendor].filter(Boolean).join(' · ');
    document.getElementById('cf-comment').value = memo;
    if (!cfSession()) { closeCustomForm(); toast('그 회차를 찾지 못했어요'); return; }
    await saveCfAsBooking(true);
    if (hits() > before) {   // 옮겨졌을 때만 내 일정을 지운다 (사진은 새로 저장됐으니 옛 것은 지운다)
      await Promise.all((e.photoIds || []).map(pid => PhotoDB.remove(pid)));
      saveCustom(getCustom().filter(x => String(x.id) !== String(id)));
      renderCalendar(); openDay(e.date);
    }
  }
  async function deleteCustomEvent(id) {
    if (!confirm('지울까요?')) return;
    const ev = getCustom().find(e => e.id === id);
    await Promise.all((ev?.photoIds || []).map(pid => PhotoDB.remove(pid)));
    saveCustom(getCustom().filter(e => e.id !== id));
    document.getElementById('ov-detail').classList.remove('open');
    closeCustomForm();
    renderCalendar();
  }

  // 기록이 이 회차 것인가 — 시간이 없는 기록은 그날 전체, '기타'는 공연(showId)까지 맞춘다
  function recHit(r, appId, s) {
    return r.appId === appId && (!r.time || r.time === s.time) && (!r.showId || !s._showId || r.showId === s._showId);
  }
  // 메모·사진 자리 — '기타'는 같은 시각에 공연이 둘일 수 있어 공연 id 를 붙인다
  function noteKeyFor(appId, ds, s) {
    return `${appId}__${ds}__${(s && s.time) || ''}` + (s && s._showId ? `__${s._showId}` : '');
  }

