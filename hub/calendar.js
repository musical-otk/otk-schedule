  // 관람 기록 모으기, 시간 포맷, 달력 모드, 월간·주간 달력 그리기 — index.html 에서 옮김. 순서: hub/README.md
  // ── 관람 기록 ──
  function getAttended() {
    const map = {};
    getApps().forEach(app => {
      if (!app.recordsKey) return;
      try {
        (JSON.parse(localStorage.getItem(app.recordsKey) || '[]')).forEach((r, i) => {
          if (!r.date) return;
          const transferred = r.status === '양도';
          // 볼지 말지 고민 중 — 전용 앱은 '미정 (예매 미확정)'(isBooked:false), 허브·내 일정은 tentative. 양도한 표는 양도가 먼저
          // 옛 '양도 예정'(selling:true, 12/5 없앰)도 미정으로 읽는다
          const tentative = !transferred && (r.isBooked === false || !!r.tentative || !!r.selling);
          (map[r.date] = map[r.date] || []).push({
            // 시각·회차 id 는 onclick 안에 그대로 들어간다 — 백업으로 들어온 따옴표·태그는 지운다(12/4)
            appId: app.id, time: typeof r.time === 'string' ? r.time.replace(/[<>"'`\\&;]/g, '') : r.time,
            showId: typeof r.showId === 'string' ? r.showId.replace(/[<>"'`\\&;]/g, '') || null : r.showId || null,
            rid: r.id || '#' + i,   // 표 하나를 가리키는 값 — 아주 옛 기록은 id 가 없어 자리 번호로
            seatZone: r.seatZone, seatRow: r.seatRow, seatNumber: r.seatNumber, seatFloor: r.seatFloor || '',
            // 표는 있었지만 안 본 회차. 관람으로 치지 않되 기록은 남긴다.
            transferred,
            transferTo: r.transferTo || '',
            tentative,
            price: Number(r.price) || null, discountType: r.discountType || '',   // 정보 복사 마지막 줄
            memo: typeof r.memo === 'string' ? r.memo : '',   // 표 메모 (전용 앱 '감상 메모'와 같은 칸)
          });
        });
      } catch {}
    });
    return map;
  }
  // 표 한 장의 상태 — 'sold' 양도 / 'tent' 미정 / 'book' 예매(지난 회차면 관람)
  const tkState = r => r.transferred ? 'sold' : r.tentative ? 'tent' : 'book';
  // 한 회차 여러 장 — 상태별로 '🎫 예매 1 · 미정 1'. 양도는 남은 표가 있으면 빼고, 다 넘겼으면 '↪ 양도'
  // 반환: [{ st, n, text }] (sold 는 다 넘겼을 때만 하나)
  // withSold: 남은 표가 있어도 양도한 표를 '양도' 한 줄로 더한다 — 이벤트 창 회차 줄(12/6 3차 9, 표 줄이 따로 없는 곳)
  function sessParts(recs, past, withSold) {
    const live = recs.filter(r => !r.transferred);
    if (!live.length) {
      const t = recs.find(r => r.transferred);
      return t ? [{ st: 'sold', n: 1, text: '↪ 양도' + (t.transferTo ? ' · ' + t.transferTo : '') }] : [];
    }
    const cnt = st => live.filter(r => tkState(r) === st).length;
    const multi = live.length > 1;
    const parts = [['book', past ? '✓ 관람' : '🎫 예매'], ['tent', '미정']]
      .map(([st, lbl]) => ({ st, n: cnt(st), lbl })).filter(x => x.n)
      .map(x => ({ st: x.st, n: x.n, text: x.lbl + (multi ? ' ' + x.n : '') }));
    const sold = recs.length - live.length;
    return withSold && sold ? parts.concat([{ st: 'sold', n: sold, text: '↪ 양도' + (sold > 1 ? ' ' + sold : '') }]) : parts;
  }
  const sessMarkText = (recs, past) => sessParts(recs, past).map(x => x.text).join(' · ');
  // 찾기 카드 — 같은 상태를 점 + 글자로(🎫·✓·↪ 빼고). 예매·관람 ● / 미정 ○ / 양도 회색 ○
  // 시각·날짜 아래 좁은 칸에 들어가니 짧은 표시만 — 양도에 받은 사람은 붙이지 않는다(이벤트 글자와 겹쳤다, 12/5)
  const sessMarkHtml = (recs, past, withSold) => sessParts(recs, past, withSold)
    .map(p => `<span class="ml-mark ${p.st}"><i></i>${escHtml(p.st === 'sold' ? '양도' + (p.n > 1 ? ' ' + p.n : '') : p.text.replace(/^(🎫|✓|↪)\s*/u, ''))}</span>`).join('');
  // 찾기 카드 목록·그날 상자 — 시각 아래 칸에 세로로 (여러 장이면 상태마다 한 줄)
  const sessMarkBox = (recs, past, withSold) => { const h = sessMarkHtml(recs, past, withSold); return h ? `<span class="ml-mk">${h}</span>` : ''; };

  // ── 배우 목록 ──
  function extractActors(schedule) {
    const s = new Set();
    schedule.forEach(r => getActorFields(r).forEach(f => r[f] && s.add(r[f])));
    return [...s].sort((a, b) => a.localeCompare(b, 'ko'));
  }

  // ── 시간 포맷 ──
  // 예전엔 parseInt 로 시만 떼어 '6시' 로 적었더니 18:00 과 18:30 이 같아 보였다.
  // 분이 회차를 가르므로 24시간제로 그대로 적는다.
  function fmtTime(t) {
    if (!t) return '';
    const m = String(t).match(/(\d{1,2})\s*:?\s*(\d{2})?/);
    if (!m) return String(t);
    return m[1].padStart(2, '0') + ':' + (m[2] || '00');
  }

  function toMinutes(t) {
    const m = String(t || '').match(/(\d{1,2})\s*:?\s*(\d{2})?/);
    return m ? (+m[1]) * 60 + (+(m[2] || 0)) : 0;
  }

  // ── 달력 모드 ──
  // 'mine' 은 내 관람/사진만 칩으로 띄우고 나머지 회차는 흐리게 접는다.
  // 'all'  — 내 기록은 칩, 나머지 회차는 흐린 줄이나 축으로. 공연 일정 전체가 보인다.
  // 'mine' — 내가 기록한 예매/관람만. 나머지 회차는 아예 그리지 않는다.
  const CAL_MODE_KEY = HUB_NS + 'cal_mode';
  function getCalMode() {
    return localStorage.getItem(CAL_MODE_KEY) === 'mine' ? 'mine' : 'all';
  }
  function setCalMode(m) {
    localStorage.setItem(CAL_MODE_KEY, m === 'mine' ? 'mine' : 'all');
    renderCalendar();
  }
  function renderCalModeButtons() {
    const m = getCalMode();
    document.getElementById('seg-mine').classList.toggle('on', m === 'mine');
    document.getElementById('seg-all').classList.toggle('on',  m === 'all');
    // 필터가 걸려 있으면 눈에 띄어야 한다. 안 그러면 일정이 없는 줄 안다.
    const f  = getFilter();
    const n  = f.offWorks.length + f.offActors.length + f.off.length;
    const fb = document.getElementById('seg-filter');
    fb.classList.toggle('on', n > 0);
    // 꺼 둔 게 있으면 버튼 색(on)으로만 알린다 — 아이콘은 HTML 의 슬라이더 그대로
  }

  function closeOverlays() { document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open')); }
  function openFilter()  {
    closeOverlays();
    _filterDoneOpen = null;
    clearFilterQuery();
    renderActorFilters();
    document.getElementById('ov-filter').classList.add('open');
    ensureCatalog();
  }
  function closeFilter() { document.getElementById('ov-filter').classList.remove('open'); }

  // 한 칸에 시각을 몇 줄까지 적을지. 넘으면 축으로 접는다.
  // 화/목/금은 대개 1회, 수/토/일만 2회라 대부분의 날은 그대로 시각이 보인다.
  const MAX_TIME_LINES = 3;
  const AXIS_LO = 11 * 60, AXIS_HI = 21 * 60;

  // 눈금의 좌우 위치로 시각을 나타낸다. 왼쪽이 낮, 오른쪽이 밤.
  function axisPos(t) {
    const r = (toMinutes(t) - AXIS_LO) / (AXIS_HI - AXIS_LO) * 100;
    return Math.max(4, Math.min(96, r));
  }

  // ── 달력 ──
  function changeMonth(d) {
    // 주간에서는 같은 ‹ › 가 한 주씩 넘긴다
    if (getCalView() === 'week') {
      const w = new Date(weekStart); w.setDate(w.getDate() + 7 * d);
      weekStart = w;
      currentYear = w.getFullYear(); currentMonth = w.getMonth();
      renderCalendar();
      return;
    }
    currentMonth += d;
    if (currentMonth < 0)  { currentMonth = 11; currentYear--; }
    if (currentMonth > 11) { currentMonth = 0;  currentYear++; }
    renderCalendar();
  }

  // ── 월간 / 주간 ──
  // 월간 칸은 좁아 시각과 색뿐이다. 주간은 하루씩 펼쳐 캐스팅·좌석까지 한눈에 본다.
  const CAL_VIEW_KEY = HUB_NS + 'cal_view';
  let weekStart = null;   // 보고 있는 주의 일요일 (Date, 0시)
  let _lastMonthView = null;   // 월 → 주로 바꿀 때 보던 달 { y, m }

  function getCalView() {
    return localStorage.getItem(CAL_VIEW_KEY) === 'week' ? 'week' : 'month';
  }
  // 달력 시작 요일 — 월간·주간 따로, 기본 월요일 (요청 폼 11/12). 기기에 저장, 백업에 포함
  // '내 일정과 비교' 작은 달력은 월간을 따른다
  const WS_KEYS = { month: HUB_NS + 'week_start', week: HUB_NS + 'week_start_w' };
  const sunFirst = (kind = 'month') => localStorage.getItem(WS_KEYS[kind]) === 'sun';
  const leadOf = (d, kind = 'month') => sunFirst(kind) ? d.getDay() : (d.getDay() + 6) % 7;   // 그 날 앞에 비울 칸 수
  const dowOrder = (kind = 'month') => sunFirst(kind) ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];
  function renderDowHead() {
    const el = document.getElementById('cal-dow');
    if (el) el.innerHTML = dowOrder().map(i => `<div class="dow-cell${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}">${DOW[i]}</div>`).join('');
    ['month', 'week'].forEach(kind => {
      const box = document.getElementById('ws-' + kind);
      if (box) box.innerHTML = [['mon', '월요일'], ['sun', '일요일']].map(([v, t]) =>
        `<button class="seg-btn${(v === 'sun') === sunFirst(kind) ? ' on' : ''}" onclick="setWeekStart('${kind}','${v}')">${t}</button>`).join('');
    });
  }
  function setWeekStart(kind, v) {
    if (v === 'sun') localStorage.setItem(WS_KEYS[kind], 'sun'); else localStorage.removeItem(WS_KEYS[kind]);
    if (weekStart) weekStart = sundayOf(weekStart);
    renderDowHead(); renderCalendar();
    if (!document.getElementById('home-search').hidden) renderSearch();
  }
  // 주의 첫날 — 설정에 따라 월요일 또는 일요일 (이름은 옛것 그대로)
  function sundayOf(d) {
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    s.setDate(s.getDate() - leadOf(s, 'week'));
    return s;
  }
  function ymd(d) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function setCalView(v) {
    if (v === getCalView()) return;
    localStorage.setItem(CAL_VIEW_KEY, v === 'week' ? 'week' : 'month');
    if (v === 'week') {
      _lastMonthView = { y: currentYear, m: currentMonth };   // 주 → 월로 돌아올 때 이 달이 그 주와 겹치면 여기로
      // 보던 달에 오늘이 있으면 오늘이 든 주, 아니면 그 달 1일이 든 주 (시작 요일은 설정대로 — sundayOf)
      // 예전엔 4일이 든 주라 1월에서 1/1 이 아니라 1/4 주가 떴다 (리뷰 11/29 A7)
      const t = new Date(todayStr + 'T00:00:00');
      const inMonth = t.getFullYear() === currentYear && t.getMonth() === currentMonth;
      weekStart = sundayOf(inMonth ? t : new Date(currentYear, currentMonth, 1));
    } else if (weekStart) {
      // 월 보기에서 보던 달이 지금 주와 겹치면 그 달로 돌아간다 (1월 → 12/28–1/3 주 → 1월, 리뷰 11/29 A7)
      // 아니면 주가 두 달에 걸칠 때 목요일이 속한 달로 간다
      const end = new Date(weekStart); end.setDate(end.getDate() + 6);
      const lm = _lastMonthView, key = (y, m) => y * 12 + m;
      const th = new Date(weekStart); th.setDate(th.getDate() + 3);
      if (lm && key(lm.y, lm.m) >= key(weekStart.getFullYear(), weekStart.getMonth()) && key(lm.y, lm.m) <= key(end.getFullYear(), end.getMonth())) {
        currentYear = lm.y; currentMonth = lm.m;
      } else { currentYear = th.getFullYear(); currentMonth = th.getMonth(); }
    }
    renderCalendar();
  }
  function renderCalViewButtons(v) {
    document.getElementById('seg-month').classList.toggle('on', v === 'month');
    document.getElementById('seg-week').classList.toggle('on', v === 'week');
    document.getElementById('cal-grid').hidden = v === 'week';
    document.getElementById('cal-week').hidden = v !== 'week';
  }

  function fmtSeat(r) { return escHtml(fmtSeatRaw(r)); }
  // 표기는 '1층 C열 7번' 하나로 — 전용 앱 기록은 층(seatFloor)이 따로라 빠졌었다(리뷰 11/29 B13).
  // 옛 기록처럼 열 칸에 '1층 C' 가 통째로 들어 있어도 그대로 '1층 C열' (저장값은 안 바꾼다)
  function fmtSeatRaw(r) {
    const num = r.seatNumber != null && r.seatNumber !== '' ? r.seatNumber + '번' : '';
    const zone = String(r.seatZone ?? '').trim();
    const fl = r.seatFloor && !zone.startsWith(r.seatFloor) ? r.seatFloor : '';
    if (zone && r.seatRow)
      return [fl, zone + '구역', r.seatRow + '열', num].filter(Boolean).join(' ');
    if (zone)
      return [fl, zone.endsWith('열') ? zone : zone + '열', num].filter(Boolean).join(' ');
    if (r.seatNumber != null) return r.seatNumber + '번';
    return '';
  }

  const mineStyle = c => `background:${hexToRgba(c,0.12)};border-color:${hexToRgba(c,0.45)}`;

  // 공연 회차와 내 일정을 한 줄로 시간순 — 따로 그려 이어 붙이면 내 일정이 늘 맨 뒤로 갔다. 같은 시각이면 공연이 먼저
  const mergeByTime = (ta, ha, tb, hb) =>
    [...ha.map((h, i) => ({ t: ta[i] || '', h })), ...hb.map((h, i) => ({ t: tb[i] || '', h }))]
      .sort((a, b) => a.t.localeCompare(b.t)).map(x => x.h).join('');
  function renderWeek() {
    if (!weekStart) weekStart = sundayOf(new Date());
    const end = new Date(weekStart); end.setDate(end.getDate() + 6);
    // 주간 머리 '11/30(월) ~ 12/06(일)' — 날짜 머리 규칙(MM/DD(요), DESIGN.md 2절, 12/6 B10)
    document.getElementById('cal-month-label').textContent = `${mdDow(localYmd(weekStart))} ~ ${mdDow(localYmd(end))}`;

    const filter   = getFilter();
    const attended = getAttended();
    const custom   = getCustom();
    const apps     = getApps();
    const notes    = getNotes();
    const mode     = getCalMode();
    let html = '';

    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart); day.setDate(day.getDate() + i);
      const ds  = ymd(day);
      const dayAtt = attended[ds] || [];
      const recsFor = (app, s) => dayAtt.filter(r => recHit(r, app.id, s));
      const noteOf  = (app, s) => notes[noteKeyFor(app.id, ds, s)] || {};

      // 월간과 같은 규칙: 필터에 안 걸려도 내가 기록한 회차는 남긴다
      const sess = apps.flatMap(app => (schedules[app.id] || [])
        .filter(s => s.date === ds)
        .map(s => {
          const recs = recsFor(app, s);
          const note = noteOf(app, s);
          const mine = recs.length > 0;   // 사진만 있는 회차는 상자로 칠하지 않는다 — 앱에서 기록을 지웠는데 남아 보였다
          return { s, app, recs, note, mine };
        })
        .filter(x => x.mine || (mode !== 'mine' && ((x.note.photoIds || []).length > 0 || matchesFilter(x.s, app, filter)))))
        .sort((a, b) => (a.s.time || '').localeCompare(b.s.time || ''));
      const customs = customOn(custom, ds)
        .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

      // '내 기록' 에서는 빈 날을 아예 뺀다
      if (mode === 'mine' && !sess.length && !customs.length) continue;

      const past = ds < todayStr;
      const sessHtml = sess.map(({ s, app, recs, note, mine }) => {
        const cast = getActorFields(s).map(k => s[k]).filter(Boolean)
          .map(n => actorOn(filter, app.id, n) ? `<b>${bareName(n)}</b>` : bareName(n)).join(' · ');
        const att   = recs.filter(r => !r.transferred);
        const trans = !att.length && recs.find(r => r.transferred);
        const tent = att.length && att.every(r => r.tentative);
        // 여러 장이면 상태별로 '🎫 예매 1 · 미정 1' — 예전엔 '예매 ×2'라 미정이 가려졌다 (리뷰 11/29 B8)
        const parts = sessParts(recs, past);
        const mark = tent && att.length === 1 ? '<span class="mark-tent">미정</span>'
          : parts.map(x => x.st === 'sold' ? `<span class="wk-mark trans">${escHtml(x.text)}</span>`
            : x.st === 'tent' ? `<span class="wk-mark trans">${x.text}</span>`
            : `<span class="wk-mark ${past ? 'att' : 'booked'}">${x.text}</span>`).join('<span class="wk-dot">·</span>');
        const seat = att.map(fmtSeat).filter(Boolean).join(', ');
        const extra = [(note.photoIds || []).length ? '📷' : '', note.memo || recs.some(r => r.memo) ? '📝' : ''].filter(Boolean).join(' ');
        const evs = eventsOn(app.id, ds, s.time).map(e => {
          const c = e.color || app.color;
          return `<span class="wk-ev" style="--c:${c}" ${e.description ? `title="${e.description.replace(/"/g, '&quot;')}"` : ''}>${e.name}</span>`;
        }).join('');
        return `<div class="wk-sess${mine ? ' mine' : ' plain'}${trans ? ' transferred' : ''}${tent ? ' tentative' : ''}"
             ${mine ? `style="${mineStyle(app.color)}"` : ''} onclick="openDay('${ds}')">
          <div class="wk-bar" style="--c:${app.color}"></div>
          <div class="wk-time">${s.time || '—'}</div>
          <div class="wk-body">
            <div class="wk-line1">
              <span class="wk-app" style="--c:${app.color}">${app.icon ? escHtml(app.icon) + ' ' : ''}${escHtml(sessName(app, s))}</span>
              ${mark}${seat ? `<span class="wk-seat">${seat}</span>` : ''}
              ${extra ? `<span class="wk-note">${extra}</span>` : ''}
            </div>
            ${cast ? `<div class="wk-cast">${cast}</div>` : ''}
            ${evs ? `<div class="wk-evs">${evs}</div>` : ''}
          </div>
        </div>`;
      });

      // 공연 내 일정은 표 한 장처럼 — 양도면 흐리게 + '↪ 양도', 미정이면 점선 + '미정' (12/5)
      const customHtml = customs.map(e => {
        const col = e.color || COLOR_PALETTE[0], cst = customSt(e);
        const cmark = cst === 'sold' ? `<span class="wk-mark trans">${escHtml(sessMarkText(customRs(e), past))}</span>` : cst === 'tent' ? '<span class="mark-tent">미정</span>' : '';
        return `<div class="wk-sess mine${cst === 'sold' ? ' transferred' : cst === 'tent' ? ' tentative' : ''}" style="${mineStyle(col)}" onclick="openDay('${ds}')">
          <div class="wk-bar" style="background:${col}"></div>
          <div class="wk-time">${e.time || '종일'}</div>
          <div class="wk-body">
            <div class="wk-line1"><span class="wk-app" style="--c:${escHtml(col)}">${customLabel(e)}</span>${cmark}${fmtSeat(e) ? `<span class="wk-seat">${fmtSeat(e)}</span>` : ''}
              ${(e.photoIds || []).length ? '<span class="wk-note">📷</span>' : ''}</div>
            ${e.comment ? `<div class="wk-cast">${escHtml(e.comment)}</div>` : ''}
          </div>
        </div>`;
      });

      const dow = day.getDay();
      const hdCls = ['wk-day-hd', dow === 0 ? 'sunday' : '', dow === 6 ? 'saturday' : ''].filter(Boolean).join(' ');
      const empty = !sess.length && !customs.length;
      const dayCls = ['wk-day', ds === todayStr ? 'today' : '', past ? 'past' : ''].filter(Boolean).join(' ');
      html += `<div class="${dayCls}">
        <div class="${hdCls}" onclick="openDay('${ds}')">
          ${mdDow(ds)}
          ${ds === todayStr ? '<span class="wk-today">오늘</span>' : ''}
          ${empty ? '<span class="wk-empty">공연 없음</span>' : ''}
        </div>
        ${mergeByTime(sess.map(x => x.s.time), sessHtml, customs.map(e => e.time), customHtml)}
      </div>`;
    }

    document.getElementById('cal-week').innerHTML = html ||
      '<div class="loading">이번 주에는 기록한 회차가 없어요</div>';
    renderCalModeButtons();

    // 이번 주를 처음 열 때만 오늘로 내려간다. 이벤트가 늦게 와서 다시 그릴 때마다 튀면 안 된다.
    const key = ymd(weekStart);
    if (_weekScrolled !== key) {
      _weekScrolled = key;
      // 이미 화면 안에 있으면 그대로 둔다. 내릴 때는 고정 헤더 높이만큼 덜 내린다.
      const t = document.querySelector('#cal-week .wk-day.today');
      if (t) {
        const hd = document.querySelector('.header').offsetHeight;
        const r  = t.getBoundingClientRect();
        if (r.top < hd || r.bottom > innerHeight) scrollTo(0, scrollY + r.top - hd - 12);
      }
    }
  }
  let _weekScrolled = null;

  function renderCalendar() {
    const H0 = getHearts();
    const empty = document.getElementById('hub-empty');
    // '기타'는 저절로 들어오므로 그것만 있으면 아직 아무것도 고르지 않은 것.
    // ♥ 가 없어도 탭 있는 작품·예매 기록·내 일정이 있으면 숨긴다 — ♥ 이전에 앱 추가로 넣은 백업을 복원하면 안내가 남았다(11/14)
    if (empty) empty.hidden = !!(H0.works.some(id => id !== EXTRA_ID) || H0.actors.length
      || getApps().some(a => a.id !== EXTRA_ID && !a.viaActor) || Object.keys(getAttended()).length || getCustom().length);
    // 관심 작품이 없으면 '전체 회차'가 '내 기록'과 똑같아 보였다(12/5 p2) — 그때만 한 줄 안내
    const hint = document.getElementById('cal-all-hint');
    if (hint) hint.hidden = !(empty && empty.hidden && getCalMode() === 'all'
      && !H0.works.some(id => id !== EXTRA_ID) && !getApps().some(a => a.id !== EXTRA_ID && !a.viaActor));
    const view = getCalView();
    renderCalViewButtons(view);
    if (view === 'week') { renderWeek(); return; }
    document.getElementById('cal-month-label').textContent = `${currentYear}년 ${currentMonth + 1}월`;
    const first    = leadOf(new Date(currentYear, currentMonth, 1));   // 1일 앞 빈 칸 수
    const days     = new Date(currentYear, currentMonth + 1, 0).getDate();
    const filter   = getFilter();
    const attended = getAttended();
    const custom   = getCustom();
    const apps     = getApps();
    const notes    = getNotes();
    let html = '';
    let usedAxis = false;   // 축을 한 번이라도 그렸을 때만 범례를 붙인다
    const mode = getCalMode();

    for (let i = 0; i < first; i++) html += '<div class="cal-cell"></div>';

    for (let d = 1; d <= days; d++) {
      const ds  = `${currentYear}-${String(currentMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const dow = new Date(currentYear, currentMonth, d).getDay();   // 0=일 … 6=토 (색 칠하기용)
      const dayAtt  = attended[ds] || [];
      const att     = dayAtt.length > 0;

      // 배우 필터에 걸리더라도 내가 예매/관람한 회차는 남긴다.
      // 이한솔만 보게 걸어두면 박정원 회차로 예매한 날이 통째로 사라져
      // 칩이 아니라 점 하나로 떨어졌다. 날짜 시트는 이미 이렇게 처리하고 있었다.
      const recsFor = (app, s) => dayAtt.filter(r => recHit(r, app.id, s));
      const isMine = (app, s) =>
        recsFor(app, s).length > 0 ||
        (notes[noteKeyFor(app.id, ds, s)]?.photoIds || []).length > 0;

      const allSess = apps.flatMap(app => {
        const sch = schedules[app.id] || [];
        return sch
          .filter(s => s.date === ds && (isMine(app, s) || matchesFilter(s, app, filter)))
          .map(s => ({...s, _app: app}));
      }).sort((a,b) => (a.time||'').localeCompare(b.time||''));

      const showC   = customOn(custom, ds);
      const isToday = ds === todayStr;

      // 내가 기록한 회차(관람/사진)와 그렇지 않은 회차를 가른다.
      const marked = [], plain = [];
      allSess.forEach(s => {
        const recs   = recsFor(s._app, s);
        const attCnt = recs.filter(r => !r.transferred).length;
        const trans  = attCnt === 0 ? recs.find(r => r.transferred) : null;
        const hasPic = (notes[noteKeyFor(s._app.id, ds, s)]?.photoIds || []).length > 0;
        const tent = attCnt > 0 && recs.filter(r => !r.transferred).every(r => r.tentative);
        (recs.length > 0 ? marked : plain).push({ s, attCnt, hasPic, trans, tent });
      });

      // '내 기록' 에서는 안 간 회차를 아예 그리지 않는다.
      const rest = mode === 'mine' ? [] : plain;

      // 칸을 칠할지도 실제로 그리는 내용을 따라간다.
      // 그러지 않으면 '내 기록' 에서 빈 칸만 색칠돼 있다.
      const hasSch = marked.length > 0 || showC.length > 0 || rest.length > 0;

      const cls = ['cal-cell', 'clickable',
        hasSch      ? 'has-schedule' : '',
        dow === 0   ? 'sunday'       : '',
        dow === 6   ? 'saturday'     : '',
        isToday     ? 'today'        : '',
      ].filter(Boolean).join(' ');

      // 칩: 윗줄 시각(+양도·×N·사진 표시), 아랫줄 작품 이름. 같은 날 두 번 본 경우만 ×N 을 붙인다.
      const sessBadges = marked.map(({ s, attCnt, hasPic, trans, tent }) => `
        <div class="sess-card${trans ? ' transferred' : ''}${tent ? ' tentative' : ''}" style="--c:${s._app.color}"
             ${trans ? `title="양도${trans.transferTo ? ' · ' + escHtml(trans.transferTo) : ''}"` : ''}>
          <span class="sess-card-time">${fmtTime(s.time)}</span>
          ${attCnt >= 2 ? `<span class="sess-card-dots" title="${attCnt}장">${'<i></i>'.repeat(Math.min(attCnt, 3))}</span>` : ''}
          <span class="sess-card-name">${trans ? '<b>↪</b> ' : ''}${escHtml(sessName(s._app, s))}</span>
        </div>`);

      // 회차가 적으면 시각을 그대로, 몰린 날만 축으로 접는다.
      const restLines = rest.length > 0 && rest.length <= MAX_TIME_LINES;
      const restRows = restLines ? rest.map(({ s }) =>
              `<div class="sess-dim"><i style="--c:${s._app.color}"></i>` +
              `<span>${fmtTime(s.time)}</span><span class="sess-dim-name">${escHtml(sessName(s._app, s))}</span></div>`) : [];
      const restBadges = rest.length === 0 || restLines ? ''
          : (usedAxis = true, `<div class="sess-axis">${rest.map(({ s }) =>
              `<i style="left:${axisPos(s.time)}%;--c:${s._app.color}"></i>`).join('')}</div>`);

      // 공연 내 일정 양도 — 표 양도 칩처럼 시각 줄긋기·흐리게·↪ (12/5)
      const customBadges = showC.map(e => { const cst = customSt(e); return `
        <div class="sess-card${cst === 'sold' ? ' transferred' : cst === 'tent' ? ' tentative' : ''}" style="--c:${e.color || COLOR_PALETTE[0]}"
             ${cst === 'sold' ? `title="양도${e.transferTo ? ' · ' + escHtml(e.transferTo) : ''}"` : ''}>
          <span class="sess-card-time">${e.time ? fmtTime(e.time) : ''}</span>
          <span class="sess-card-name">${cst === 'sold' ? '<b>↪</b> ' : ''}${customChipLabel(e)}</span>
        </div>`; });

      html += `<div class="${cls}" onclick="openDay('${ds}')">
        <div class="date-wrap"><span class="date-num">${d}</span></div>
        ${att && !hasSch ? '<div class="attended-dot"></div>' : ''}
        ${hasSch ? `<div class="badges">${mergeByTime(
            [...marked.map(x => x.s.time), ...showC.map(e => e.time)], [...sessBadges, ...customBadges],
            restLines ? rest.map(x => x.s.time) : [], restRows)}${restBadges}</div>` : ''}
      </div>`;
    }
    document.getElementById('cal-days').innerHTML = html;
    renderCalModeButtons();

    // 축이 없는 달에는 범례도 띄우지 않는다.
    const legend = document.getElementById('axis-legend');
    legend.textContent = usedAxis
      ? `회차가 많은 날은 눈금으로 표시돼요. 날짜를 눌러 확인해 주세요`
      : '';
    legend.style.display = usedAxis ? '' : 'none';
  }

