  // 기타 공연 탭, 예매·관람 기록 창(xr*)·양도, 정보 복사, 숨긴 탭, 오늘로 — index.html 에서 옮김. 순서: hub/README.md
  // ── 기타 공연 탭 ── 공연마다 정보와 회차, 내 기록
  const _xpPastOpen = new Set();
  function toggleXpPast(showId, appId) {
    if (_xpPastOpen.has(showId)) _xpPastOpen.delete(showId); else _xpPastOpen.add(showId);
    renderExtraPage(appId);
  }
  // 기타(여러 공연) · 정보만 작품(한 공연) 페이지 — 정보, 진행 중·예정 이벤트, 회차와 내 기록
  function renderExtraPage(appId) {
    appId = appId || EXTRA_ID;
    const box = document.getElementById(`frame-${appId}`);
    if (!box) return;
    const rows = schedules[appId] || [];
    const att  = getAttended();
    const won  = n => n ? Number(n).toLocaleString() + '원' : '';
    let shows = extraShows;
    if (appId !== EXTRA_ID) {
      const app = getApps().find(a => a.id === appId) || {};
      const info = dataInfo[appId] || {};
      const dates = rows.map(s => s.date).sort();
      shows = [{ id: appId, name: info.name || app.name, icon: info.icon || app.icon, venue: info.venue,
                 url: info.official, tickets: ticketLinks(info), firstDate: info.startDate || dates[0], lastDate: info.endDate || dates[dates.length - 1],
                 allEvents: info.events || [], events: (info.events || []).filter(e => (e.endDate || e.startDate) >= todayStr) }];
    }
    const w = getApps().find(a => a.id === appId) || { id: appId };
    box.innerHTML = shows.length ? shows.map(sh => {
      const all = rows.filter(s => appId !== EXTRA_ID || s._showId === sh.id)
        .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
      // 지난 회차는 내가 기록한 것만 남기고 접는다 — 석 달짜리 공연은 100회가 넘는다
      const mineOn = s => (att[s.date] || []).some(r => recHit(r, appId, s));
      const pastOpen = _xpPastOpen.has(sh.id);
      const past = all.filter(s => s.date < todayStr);
      const sess = pastOpen ? all : all.filter(s => s.date >= todayStr || mineOn(s));
      const hidden = past.length - past.filter(mineOn).length;
      // 회차 줄은 찾기 작품 카드 목록과 같은 줄(mlRow, 12/6): 날짜(그날 첫 줄) | 시각(아래 ● 예매·○ 미정·회색 ○ 양도) | 캐스팅(아래 그 회차 이벤트 회색).
      // 누르면 회차 자세히(정보만, 12/6 D1) / 날짜 상세(기타)
      let prevD = '';
      // 지난 회차 단추는 찾기 작품 카드와 같은 글·모양('지난 회차 N개 ▾' / '접기 ▴', 목록 위 한 줄 — 12/6 3차 13)
      // 끝난 정보만 작품은 그 위에 회색 한 줄 '공연이 끝났어요'(12/6 3차 10 — 회차가 하나도 안 보여 비어 보였다)
      const ended = appId !== EXTRA_ID && !!sh.lastDate && sh.lastDate < todayStr;
      // 12/12 사용자: 정보만 작품 탭도 찾기 작품 카드처럼 [내 일정] [목록 | 달력] — 같은 작은 달력(search.js myCalBox), 보기 설정도 같이 쓴다.
      // 달력이면 달력과 그날 상자만(찾기 카드와 같음). 기타 묶음은 여러 공연이라 목록 그대로
      if (appId !== EXTRA_ID) myCalOwn('xp:' + appId);
      const cal = appId !== EXTRA_ID && all.length ? myCalBox(all.map(s => ({ w, s }))) : null;
      if (cal && cal.mode) return xpShowHtml(sh, appId, `<div class="xp-list srch-sess">${cal.box}</div>`);
      const pastBtn = hidden ? `<button class="srch-back" onclick="toggleXpPast('${sh.id}','${appId}')">${pastOpen ? '접기 ▴' : `지난 회차 ${hidden}개 ▾`}</button>` : '';
      const list = (ended ? `<div class="xp-ended">공연이 끝났어요</div>` : '') + (hidden || cal
          ? `<div class="srch-list-hd"><div class="srch-past-btns">${pastBtn || `<span class="srch-list-cnt">회차 ${sess.length}개</span>`}</div>${cal ? cal.btns : ''}</div>` : '') +
        sess.map(s => {
        const rs = (att[s.date] || []).filter(r => recHit(r, appId, s));
        const ev = [...new Set((sh.allEvents || []).filter(e => e.name && evAt(e, s.date, s.time)).map(e => e.name))];
        const d1 = s.date !== prevD; prevD = s.date;
        // 정보만 작품은 회차 자세히(12/6 D1 — 찾기 목록·날짜 창과 같게, 닫으면 이 탭으로). 기타 묶음은 예전처럼 날짜 상세
        return mlRow(w, s, ev, rs, d1, appId === EXTRA_ID ? `openDay('${s.date}')` : `openEvSess('${appId}','${s.date}','${jsq(s.time || '')}','${jsq(s._showId || '')}',-1)`);
      }).join('');
      return xpShowHtml(sh, appId, `<div class="xp-list srch-sess">${list}</div>`);
    }).join('') : '<div class="loading">올라온 기타 공연이 없어요</div>';
  }
  // 탭 페이지 공연 한 칸 — 이름·정보·링크·이벤트 줄 + 아래 목록(또는 작은 달력)
  function xpShowHtml(sh, appId, listHtml) {
      const won  = n => n ? Number(n).toLocaleString() + '원' : '';
      const period = mdRange(sh.firstDate, sh.lastDate);   // '12/22~03/14', 하루면 '12/22(화)' (12/6 B10, DESIGN.md 2절)
      const evl = xpEvLine(sh.events || []);
      return `<div class="xp-show">
        <div class="xp-name">${sh.icon ? sh.icon + ' ' : ''}${sh.name}</div>
        <div class="xp-info">${[sh.venue, sh.price && '전석 ' + won(sh.price), period].filter(Boolean).join(' · ')}</div>
        ${(lk => lk ? `<div class="srch-links xp-links">${lk}</div>` : '')([   // 링크는 찾기 작품 카드와 같은 모양(.srch-link, '𝕏 공식 계정 ›', 12/6 3차 13)
          sh.url && `<a class="srch-link" href="${sh.url}" target="_blank" rel="noopener">${appId === EXTRA_ID ? '예매처' : '𝕏 공식 계정'} ›</a>`,
          ...(sh.tickets || []).map(k => `<a class="srch-link" href="${k.url}" target="_blank" rel="noopener">🎟 ${k.label} ›</a>`)].filter(Boolean).join(''))}
        ${evl ? `<div class="srch-cast xp-evs"><div class="srch-cast-row srch-ev-row"><span class="srch-cast-lbl">이벤트</span>${evl}</div></div>` : ''}
        ${listHtml}
      </div>`;
  }
  // 진행 중·예정 이벤트 — 찾기 작품 카드 '이벤트' 행과 같은 회색 줄(.ml-evl, 12/6). 같은 이름은 한 번만, 날짜를 모아
  // 'MM/DD~MM/DD, MM/DD' (붙어 있거나 겹치는 날은 한 기간으로). 예전엔 빨간 칩이 이벤트마다 — '스페셜 기프트 증정 01/31' 이 두 번
  function xpEvLine(events) {
    const by = new Map();
    events.filter(e => e.name && e.startDate).forEach(e => {
      if (!by.has(e.name)) by.set(e.name, []);
      by.get(e.name).push([e.startDate, e.endDate || e.startDate]);
    });
    const next = d => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + 1); return localYmd(t); };
    const md = d => d.slice(5).replace('-', '/');
    const items = [...by].map(([name, rs]) => {
      rs.sort((a, b) => a[0].localeCompare(b[0]));
      const m = [];
      rs.forEach(([a, b]) => { const l = m[m.length - 1]; if (l && a <= next(l[1])) { if (b > l[1]) l[1] = b; } else m.push([a, b]); });
      return { name, first: m[0][0], when: m.map(([a, b]) => a === b ? md(a) : md(a) + '~' + md(b)).join(', ') };
    }).sort((a, b) => a.first.localeCompare(b.first));
    return items.length ? `<div class="ml-evl">${items.map(x => `<span>${escHtml(x.name)} <small>${x.when}</small></span>`).join('')}</div>` : '';
  }

  let _xr = null;   // 편집 중인 회차 { appId, key, ds, time, show, id }
  // 아직 달력에 없는 정보만 작품도 기록 키는 정해져 있다 (프리셋에 들어 있다)
  const recKeyOf = appId => (getApps().find(a => a.id === appId) || allPresets().find(p => p.id === appId) || EXTRA_APP).recordsKey;
  function extraRecords(key) {
    try { return JSON.parse(localStorage.getItem(key || EXTRA_APP.recordsKey)) || []; } catch { return []; }
  }
  function saveExtraRecords(list, key) { lsSet(key || EXTRA_APP.recordsKey, JSON.stringify(list)); }
  // rid: 고칠 표 (getAttended 의 rid) · 'new' 는 같은 회차에 한 장 더 · 없으면 그 회차 첫 장 (옛 길)
  // 날짜 상세에서 열었으면 그날 — 닫거나 저장하면 날짜 상세로 돌아간다(메모 창과 같은 방식, 12/4). 다른 곳에서 열면 ''
  let _xrFromDay = '';
  // 회차 자세히·이벤트 창에서 열었으면 그 창 — 닫거나 저장하면 그 창으로 돌아간다(12/6 3차 8). evRec 이 _xrEvNext 에 두고 여기서 받는다
  let _xrFromEv = null, _xrEvNext = null;
  function openExtraRec(ds, time, appId, showId, rid) {
    _xrFromEv = _xrEvNext; _xrEvNext = null;
    xrFieldsTo('xr-slot');
    xrInit(ds, time, appId, showId, rid);
    const det = document.getElementById('ov-detail');
    _xrFromDay = det.classList.contains('open') ? _customFormDs : '';
    det.classList.remove('open');
    document.getElementById('ov-extra-rec').classList.add('open');
    document.querySelector('#ov-extra-rec .sheet').scrollTop = 0;   // 창을 같이 쓰니 지난번 내린 자리로 열리지 않게 (12/5)
  }
  // 기록 칸(#xr-fields: 상태·받은 사람·층·좌석·가격·메모·사진)은 하나 — 기록 창과 내 일정 폼(회차를 고르면)이 같은 칸을 옮겨 쓴다 (11/29)
  function xrFieldsTo(slotId) {
    const f = document.getElementById('xr-fields'), slot = document.getElementById(slotId);
    if (f.parentElement !== slot) slot.appendChild(f);
  }
  // _xr 와 기록 칸을 그 표(없으면 빈 새 표)로 채운다 — 창은 열지 않는다
  function xrInit(ds, time, appId, showId, rid) {
    appId = appId || EXTRA_ID;
    showId = showId || '';
    const key = recKeyOf(appId);
    const app = getApps().find(a => a.id === appId) || allPresets().find(p => p.id === appId) || EXTRA_APP;
    const rows = (schedules[appId] && schedules[appId].length ? schedules[appId] : _catalogRows[appId]) || [];
    const s   = rows.find(x => x.date === ds && (x.time || '') === time && (!showId || x._showId === showId));
    const list = extraRecords(key);
    const idx = rid === 'new' ? -1
      : rid ? list.findIndex((r, i) => (r.id || '#' + i) === rid)
      : list.findIndex(r => r.date === ds && (r.time || '') === time && (!showId || !r.showId || r.showId === showId));
    const rec = idx >= 0 ? list[idx] : null;
    const appShape = app.kind !== 'data' && app.kind !== 'extra';
    _xr = { appId, key, ds, time, ds0: ds, time0: time, showId, show: (s && s._show) || app.name, rid: rec ? (rec.id || '#' + idx) : null, id: rec ? rec.id : null,
      appShape, row: s || null, rows, hasRec: !!rec };
    // 층 — 좌석표에 층이 둘 이상인 작품만 '1층 | 2층' 을 고른다 (구역으로 나뉜 작품·한 층 작품은 열 칸 그대로)
    const plan = appShape ? _seatPlans[appId] : null;
    _xr.floors = plan && plan.length > 1 && plan.every(f => /^\d+층$/.test(f.name)) ? plan.map(f => f.name) : null;
    // 앱 기록은 층(seatFloor)이 따로 — 층 고르기가 없는 작품은 '1층 B' 처럼 붙여 보여 주고, 안 고쳤으면 저장할 때 그대로 둔다
    _xr.floor = _xr.floors ? (rec?.seatFloor && _xr.floors.includes(rec.seatFloor) ? rec.seatFloor : '') : null;
    _xr.floor0 = _xr.floor;   // 처음 보여 준 층 — 옛 기록 층 이름이 '1'(1층 아님)이어도 안 고쳤으면 그대로 저장 (12/5)
    _xr.seatShown = appShape ? (_xr.floors && _xr.floor ? (rec?.seatZone || '') : [rec?.seatFloor, rec?.seatZone].filter(Boolean).join(' ')) : (rec?.seatZone || '');
    document.getElementById('xr-zone').value  = _xr.seatShown;
    document.getElementById('xr-num').value   = rec?.seatNumber ?? '';
    document.getElementById('xr-price').value = rec?.price || '';
    // 상태 하나 — 양도(status '양도') / 미정 / 예매. 양도·미정 둘 다 켜진 옛 기록은 양도로. 옛 '양도 예정'(selling, 12/5 없앰)은 미정으로
    const tr = rec?.status === '양도';
    _xr.st = tr ? 'sold' : (rec?.tentative || rec?.selling || (appShape && rec?.isBooked === false)) ? 'tent' : 'book';
    document.getElementById('xr-trans-to').value = rec?.transferTo || '';
    // 아래 왼쪽 버튼 — 새 표는 '취소', 고칠 때는 '삭제' (내 일정 폼과 같게, 12/6 B9)
    { const d = document.getElementById('xr-del');
      d.textContent = rec ? '삭제' : '취소'; d.className = rec ? 'btn-del' : 'btn-cancel';
      d.onclick = rec ? deleteExtraRec : closeExtraRec; d.style.visibility = ''; }
    // 메모 칸은 표 메모(그 표의 memo — 전용 앱 '감상 메모'와 같은 칸). 회차 메모 글(notes)은 날짜 창 '회차 메모'에 따로 (11/29 B9)
    // 사진 칸은 그 회차 메모 사진 그대로(12/6 — 0.18.5 처럼 기록 창에서 예매내역서를 붙인다). 같은 회차 표끼리 같이 쓴다.
    // 저장할 때만 쓰고(xrSave), 취소·삭제는 사진을 건드리지 않는다
    _xr.noteKey = noteKeyFor(appId, ds, { time, _showId: showId });
    xrLoadPhotos([]);
    document.getElementById('xr-memo').value = typeof rec?.memo === 'string' ? rec.memo : '';
    document.getElementById('xr-sess').hidden = true;
    renderXrHead(); renderXrState(); renderXrFloor(); renderXrNote();
  }
  // 메모 칸 아래 '회차 메모: …' 한 줄 — 그 회차 메모 글(notes)이 있을 때만. 표 메모가 비어 있든 아니든 (같은 회차 표끼리 같이 쓰는 메모라)
  function renderXrNote() {
    const el = document.getElementById('xr-note');
    const memo = String((getNotes()[_xr.noteKey] || {}).memo || '').replace(/\s+/g, ' ').trim();
    el.hidden = !memo;
    el.innerHTML = memo ? `<span class="xr-note-t">회차 메모: ${escHtml(memo)}</span><span class="xr-note-go">›</span>` : '';
  }
  // 누르면 회차 메모 창 — 이 창(기록 창 / 기록 칸을 옮겨 온 내 일정 폼)은 닫기만 하고 적던 값은 그대로, 메모 창을 닫거나 저장하면 다시 연다(notes.js _noteFromSheet)
  function xrOpenNote() {
    const host = document.getElementById('xr-fields').closest('.overlay');
    if (!host || !_xr) return;
    const app = getApps().find(a => a.id === _xr.appId) || allPresets().find(p => p.id === _xr.appId) || EXTRA_APP;
    host.classList.remove('open');
    _noteFromSheet = host.id;
    openNoteForm(_xr.noteKey, app.name);
  }
  // 메모 창에서 돌아왔을 때 — 회차 메모 글·사진이 바뀌었을 수 있다. 사진 칸은 이번에 새로 넣은 사진만 남기고 그 회차 사진을 다시 읽는다
  function xrNoteBack() {
    if (!_xr) return;
    renderXrNote();
    xrLoadPhotos(xrAddedPhotos());
  }
  // 사진 칸을 _xr.noteKey 회차 메모 사진으로 채운다. extra = 그 앞에 넣어 둔 새 사진(회차를 바꿔도·내 일정 폼에서 와도 남긴다)
  function xrLoadPhotos(extra) {
    const x = _xr;
    x.photos = extra.slice(); x.photoOrig = [];
    renderPhotoField('xr');
    x.photosReady = loadNotePhotos(x.noteKey).then(o => {
      if (_xr !== x) return;
      x.photoOrig = o; x.photos.unshift(...o.map(p => p.src));
      renderPhotoField('xr');
    }).catch(() => {});
  }
  // 이번에 새로 넣은 사진(회차 메모에 원래 없던 것)
  const xrAddedPhotos = () => { const o = new Set(_xr.photoOrig.map(p => p.src)); return _xr.photos.filter(s => !o.has(s)); };
  // 제목·회차 줄 — 지난 회차는 '관람 기록' (11/29 B11)
  function renderXrHead() {
    const past = _xr.ds < todayStr;
    document.getElementById('xr-title').textContent = past ? '관람 기록' : _xr.hasRec ? '예매 수정' : '예매 기록';
    const w = document.getElementById('xr-when');
    w.textContent = `${_xr.show} · ${mdDow(_xr.ds)} ${_xr.time}`;
    w.classList.toggle('open', !document.getElementById('xr-sess').hidden);
  }
  const XR_ST = [['book', '예매'], ['tent', '미정'], ['sold', '양도']];
  function renderXrState() {
    const past = _xr.ds < todayStr;
    document.getElementById('xr-st').innerHTML = XR_ST.map(([v, t]) =>
      `<button class="seg-btn${v === _xr.st ? ' on' : ''}" data-st="${v}" onclick="setXrState('${v}')">${v === 'book' && past ? '관람' : t}</button>`).join('');
    // 받은 사람 칸은 숨기기만 하고 글은 둔다 — 상태를 바꿨다 돌아와도 그대로
    ['xr-trans-to', 'xr-trans-row'].forEach(id => { document.getElementById(id).hidden = _xr.st !== 'sold'; });
  }
  function setXrState(v) { _xr.st = v; renderXrState(); }
  function renderXrFloor() {
    const box = document.getElementById('xr-floor');
    box.hidden = !_xr.floors;
    if (_xr.floors) box.innerHTML = _xr.floors.map(f =>
      `<button class="seg-btn${f === _xr.floor ? ' on' : ''}" onclick="_xr.floor=_xr.floor==='${f}'?'':'${f}';renderXrFloor()">${f}</button>`).join('');
  }
  // 회차 바꾸기 — 같은 작품 회차 목록(날짜·시간·캐스팅, 지금 회차 표시). 고르면 이 표의 날짜·시간만 (저장할 때 반영)
  function toggleXrSess() {
    const box = document.getElementById('xr-sess');
    box.hidden = !box.hidden;
    if (!box.hidden) {
      const app = getApps().find(a => a.id === _xr.appId) || allPresets().find(p => p.id === _xr.appId) || EXTRA_APP;
      const list = _xr.rows.filter(x => !_xr.showId || x._showId === _xr.showId)
        .slice().sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
      box.innerHTML = list.map((x, i) => {
        const on = x.date === _xr.ds && (x.time || '') === _xr.time;
        return `<div class="mc-sess${on ? ' on' : ''}${x.date < todayStr ? ' past' : ''}" data-i="${i}" onclick="pickXrSess(${i})">
          <span class="mc-time">${mdDow(x.date)} ${x.time || ''}</span>
          <span class="mc-cast">${castHtml(app, x)}</span></div>`;
      }).join('') || '<div class="mc-none">회차 없음</div>';
      _xr.sessList = list;
      const cur = box.querySelector('.mc-sess.on');
      if (cur) box.scrollTop = cur.offsetTop - box.offsetTop - 60;
    }
    renderXrHead();
  }
  function pickXrSess(i) {
    const x = (_xr.sessList || [])[i]; if (!x) return;
    _xr.ds = x.date; _xr.time = x.time || ''; _xr.row = x; _xr.show = x._show || _xr.show;
    // 사진 칸은 고른 회차의 회차 메모 사진으로 — 이번에 새로 넣은 사진만 따라간다(옛 회차 사진은 옛 회차에 그대로)
    const nk = noteKeyFor(_xr.appId, _xr.ds, { time: _xr.time, _showId: _xr.showId });
    if (nk !== _xr.noteKey) { const added = xrAddedPhotos(); _xr.noteKey = nk; xrLoadPhotos(added); }
    document.getElementById('xr-sess').hidden = true;
    renderXrHead(); renderXrState(); renderXrNote();
  }
  // ── 정보 복사 ── 제목 / 날짜 시간 / 캐스트 / 좌석 / 할인·가격, 빈 줄 없이 (11/29 사용자 결정 — 제목에 '양도' 없음)
  // 좌석은 정확한 자리 그대로(fmtSeatRaw 표기 '1층 B열 3번'). 마지막 줄은 '{할인 이름} {산 값}원' —
  // 할인 이름은 전용 앱 기록의 discountType(값이 곧 이름, '정가'·빈 값은 할인 없음). 양도가 칸은 12/5 에 없앴다
  function transferPriceText(r) {
    const won = v => Number(v).toLocaleString() + '원';
    const price = Number(r.price) || 0;
    if (!price) return '';
    const disc = String(r.discountType || '').trim();
    return (disc && disc !== '정가' ? disc + ' ' : '') + won(price);
  }
  function buildTransferText(name, ds, time, s, r) {
    const d = new Date(ds + 'T00:00:00');
    const cast = s ? getActorFields(s).map(k => s[k]).filter(Boolean).map(bareName).join(' ') : '';
    const lines = [`뮤지컬 ${name}`,
      `${parseInt(ds.slice(5, 7))}/${parseInt(ds.slice(8, 10))}(${DOW[d.getDay()]}) ${time || ''}`.trim(),
      cast, fmtSeatRaw(r || {}), transferPriceText(r || {})];
    return lines.filter(Boolean).join('\n');
  }
  function copyTransferText(text, msg) {
    const done = () => toast(msg || '📋 정보가 복사됐어요', msg ? '' : text);   // 정보 복사는 복사한 글을 알림에 보여 준다(12/5) — 예시 복사 같은 긴 글은 빼고
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, () => toast('복사하지 못했어요'));
      return;
    }
    // http·구형 브라우저 대비
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;opacity:0;';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    ok ? done() : toast('복사하지 못했어요');
  }
  function closeExtraRec() {
    document.getElementById('ov-extra-rec').classList.remove('open');
    if (_xrFromEv) { const st = _xrFromEv; _xrFromEv = null; _xrFromDay = ''; evShow(st); }   // 다시 그려 바뀐 표로
    else if (_xrFromDay) { const ds = _xrFromDay; _xrFromDay = ''; openDay(ds, true); }
  }
  function afterExtraRec() {
    const back = !!_xrFromDay, fromEv = !!_xrFromEv;
    closeExtraRec(); renderCalendar(); if (!_xr.appShape) renderExtraPage(_xr.appId);   // 전용 페이지 작품은 그 틀(iframe)을 덮으면 안 된다
    // 찾기에서 왔으면 찾기 화면을 그대로 두고 표시만 갱신한다
    // 회차 자세히·이벤트 창으로 돌아왔으면 날짜 창은 열지 않는다(그 창을 닫으면 연 곳으로)
    if (!document.getElementById('home-search').hidden) renderSearch(); else if (!fromEv) openDay(_xr.ds, back);
  }
  // 좌석 칸 → 앱 기록 좌석(층·열·번). 층 고르기가 있으면 그 층, 없으면 열 칸에 적은 '1층 C' 의 층
  function xrAppSeat(zone, numRaw) {
    const num = numRaw === '' ? null : +numRaw;
    const m = String(zone).match(/^(\d+)\s*층\s*(.*)$/);
    const fl = _xr.floor ? _xr.floor.replace('층', '') : m ? m[1] : '';
    const row = (m && !_xr.floor ? m[2] : zone).replace(/열$/, '').trim();
    if (fl && row) return impAppSeat({ seatFloor: fl, seatZone: row.toUpperCase(), seatNumber: num }, _seatPlans[_xr.appId]);
    return impAppSeat(impSeat(zone + (numRaw !== '' ? ' ' + numRaw : '')) || (zone ? { seatZone: zone, seatNumber: num } : null), _seatPlans[_xr.appId]);
  }
  // 적은 그대로 — '2층 A' + 3 → 층 '2층' · 열 'A' · 3번. 층 고르기가 있으면 고른 층. 끝의 '열'·'번'만 뗀다(표기는 fmtSeatRaw 가 붙인다)
  function xrSeatAsTyped(zone, numRaw) {
    const m = String(zone).match(/^(\d+)\s*층\s*(.*)$/);
    const fl = _xr.floor || (m ? m[1] + '층' : null);
    const row = (m && !_xr.floor ? m[2] : zone).replace(/열$/, '').trim();
    const n = String(numRaw).trim().replace(/번$/, '');
    return { seatFloor: fl, seatZone: row || null, seatNumber: n === '' ? null : /^\d+$/.test(n) ? +n : n };
  }
  async function saveExtraRec() { if (await xrSave()) afterExtraRec(); }
  // 기록 칸 → 그 표 저장 (기록 창·내 일정 폼 공통). 못 넣었으면 false
  async function xrSave() {
    // 예매만으로는 ♥ 를 누르지 않는다 — 탭 없이 들어와 예매한 회차만 달력에 남는다
    if (!getApps().some(a => a.id === _xr.appId)) {
      const ok = _xr.appId === EXTRA_ID ? (addExtraApp(true), true) : await addPresetById(_xr.appId, true);
      if (!ok) { toast('이 작품을 넣지 못했어요 · ⚙️ 설정에서 공연 정보를 새로 받은 뒤 다시 해 주세요'); return false; }
    }
    const list = extraRecords(_xr.key);
    const val = id => document.getElementById(id).value;
    const num = val('xr-num'), st = _xr.st, now = new Date().toISOString();
    const i = _xr.rid ? list.findIndex((r, k) => (r.id || '#' + k) === _xr.rid) : -1;
    const old = i >= 0 ? list[i] : null;
    const id = (old && old.id) || 'x' + Date.now().toString(36);
    // 상태 — 전용 앱이 모르는 값은 status 에 넣지 않는다: 양도 = '양도'+transferTo, 미정 = 앱은 isBooked:false·허브는 tentative
    // 받은 사람은 상태를 바꿔도 남긴다 — 다시 고르면 그대로 나온다. 표시는 상태를 따라서만 읽는다
    const common = { transferTo: val('xr-trans-to').trim(), price: Number(val('xr-price')) || null,
      memo: val('xr-memo').trim(), updatedAt: now };
    let next;
    if (_xr.appShape) {   // 전용 페이지 기록 모양 — 별점·할인 같은 앱 칸은 건드리지 않는다
      const zone = val('xr-zone').trim();
      const same = old && zone === _xr.seatShown && String(old.seatNumber ?? '') === num && (!_xr.floors || (_xr.floor || '') === (_xr.floor0 || ''));
      const as = same ? { seatFloor: old.seatFloor, seatZone: old.seatZone, seatNumber: old.seatNumber } : xrAppSeat(zone, num);
      const cast = _xr.row ? Object.fromEntries(getActorFields(_xr.row).filter(k => !String(k).startsWith('_')).map(k => [k, bareName(_xr.row[k])])) : {};
      const base = old || { id, date: _xr.ds, time: _xr.time, ...cast, castManual: false, discountType: null, paidDiff: false,
        rating: 0, comment: '', memo: '', createdAt: now };
      next = { ...base, ...common, isBooked: st !== 'tent', status: st === 'sold' ? '양도' : (old && old.status && old.status !== '양도' ? old.status : '관람'),
        seatFloor: as.seatFloor ?? null, seatZone: as.seatZone ?? null, seatNumber: as.seatNumber ?? null };
      // 회차를 바꾸면 날짜·시간과, 손으로 적지 않은 캐스팅만 새 회차 것으로 (좌석·메모·상태·가격은 그대로)
      if (old && (old.date !== _xr.ds || (old.time || '') !== _xr.time)) Object.assign(next, { date: _xr.ds, time: _xr.time }, old.castManual ? {} : cast);
      // 좌석표에 없는 자리 — 적은 그대로 좌석에 둔다(층·열·번). 예전엔 말없이 메모로 옮기고 층을 버렸다(12/6 B5). 좌석표로 거르지 않는다
      if (as.bad && !same) Object.assign(next, xrSeatAsTyped(zone, num));
      delete next.tentative;
    } else {
      next = { ...(old || {}), id, date: _xr.ds, time: _xr.time, show: _xr.show, showId: _xr.showId || undefined,
        seatZone: val('xr-zone').trim(), seatNumber: num === '' ? null : Number(num), ...common,
        status: st === 'sold' ? '양도' : '', tentative: st === 'tent' || undefined };
      if (!next.tentative) delete next.tentative;
    }
    // 옛 '양도 예정' 칸(12/5 없앰)은 저장할 때 지운다 — 그 표는 위에서 미정(tentative / isBooked:false)으로 적혔다
    delete next.selling; delete next.salePrice;
    if (i >= 0) list[i] = next; else list.push(next);
    saveExtraRecords(list, _xr.key);
    // 사진 칸 → 그 회차 메모 사진(안 바뀌었으면 그대로). 표는 이미 저장됐으니 사진이 안 되면 알리기만
    try { await _xr.photosReady; await saveNotePhotos(_xr.noteKey, _xr.photos, _xr.photoOrig); }
    catch (e) { toast('사진을 저장하지 못했어요'); }
    return true;
  }
  async function deleteExtraRec() {
    if (!_xr.rid || !confirm('이 표 기록을 지울까요?')) return;
    const list = extraRecords(_xr.key);
    saveExtraRecords(list.filter((r, k) => (r.id || '#' + k) !== _xr.rid), _xr.key);
    _xr.ds = _xr.ds0; _xr.time = _xr.time0;   // 회차를 고르다 지웠어도 원래 회차 기준
    // 회차 메모·사진은 회차 것 — 같은 회차 다른 표가 남아 있으면 그대로 둔다.
    // 마지막 한 장이었으면 같이 지울지 묻는다(12/6 사용자 '물어봐' — 사진만 남으면 그 회차가 계속 보여 헷갈린다)
    const left = (getAttended()[_xr.ds] || []).some(r => recHit(r, _xr.appId, { time: _xr.time, _showId: _xr.showId }));
    const notes = getNotes(), note = notes[_xr.noteKey];
    if (!left && note && (note.memo || (note.photoIds || []).length) && confirm('이 회차의 회차 메모·사진도 같이 지울까요?')) {
      delete notes[_xr.noteKey];
      saveNotes(notes);
      await Promise.all((note.photoIds || []).map(id => PhotoDB.remove(id)));
    }
    pruneViaActor();   // 예매 때문에만 들어와 있던 작품이면 기록이 없어지면 뺀다
    afterExtraRec();
  }

  function openHiddenApps() {
    const hidden = getApps().filter(a => !a.viaActor && !isTabVisible(a));
    document.getElementById('hidden-app-list').innerHTML = hidden.map(app => {
      const last = lastShowDate(app.id);
      const date = last ? `<div class="preset-date">${last < todayStr ? '종료 ' : '~'}${endMd(last)}</div>` : '';
      const can  = app.appUrl || app.kind === 'data' || app.kind === 'extra';
      const open = can ? '열기 ›' : '페이지 주소 없음';
      return `<div class="preset-item${can ? '' : ' added'}" onclick="peekApp('${app.id}')">
        <div class="preset-name">${app.icon ? escHtml(app.icon) + ' ' : ''}${escHtml(app.name)}</div>
        ${date}<div class="preset-add">${open}</div>
      </div>`;
    }).join('');
    document.getElementById('ov-hidden').classList.add('open');
  }
  function closeHiddenApps() { document.getElementById('ov-hidden').classList.remove('open'); }

  function peekApp(id) {
    closeHiddenApps();
    currentView = null;
    switchView(id);
  }

  function goToToday() {
    // 열린 창·찾기·관심을 모두 닫고 달력으로.
    // 전용 페이지 탭에서 돌아올 때는 보던 달 그대로 — 달력에서 한 번 더 누르면 오늘로 (사용자 에이전트 리뷰 11/20)
    const fromApp = currentView !== 'cal';
    closeOverlays();
    if (!document.getElementById('home-search').hidden) closeSearch();
    if (!document.getElementById('home-hearts').hidden) closeHearts();
    scrollTo(0, 0);
    currentView = 'cal';
    if (_peekApp) { _peekApp = null; renderTabs(); }
    setFrameMode(false);
    getApps().forEach(app => {
      const frame = document.getElementById(`frame-${app.id}`);
      const btn   = document.getElementById(`btn-${app.id}`);
      if (frame) frame.classList.remove('active');
      if (btn) btn.style.cssText = '';
    });
    if (!fromApp) {
      const t = new Date();
      currentYear = t.getFullYear(); currentMonth = t.getMonth();
      weekStart = sundayOf(t);
    }
    renderCalendar();
  }

