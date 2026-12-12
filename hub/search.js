  // 찾기: 작은 달력, 최근 검색어, 이벤트·회차 창, 찾기 카드 그리기(renderSearch) — index.html 에서 옮김. 순서: hub/README.md
  // ── 찾기 카드(작품·배우)의 작은 달력 — 회차를 고를 때 내가 비는 날을 본다 (11/29 사용자 안, 11/30 디자이너 시안 B2 + D1) ──
  // 12/1: '내 일정' 칩 + 회색 알약 [목록 | 달력]. 내 일정은 목록(그날 회차 줄 밑)·달력(칸 이모지·그날 상자) 둘 다에.
  // 칸(11/30 시안 E1): 한 주 한 줄 — 숫자(요일색만) 옆에 내 것 이모지. 진한 숫자 = 이 카드 회차가 있는 날, 없는 날은 칸째 흐리게.
  // 이모지 = 내 표가 있는 회차(hasLiveTicket — 예매·공연 내 일정)의 작품 이모지 + 기타 내 일정 아이콘, 모두 컬러.
  // 표 없는 회차·미정·양도는 이모지 없음(진한 숫자만). '달력'이면 이 카드 회차의 내 표만, '+ 내 일정'이면 내 다른 일정까지.
  // 날짜를 누르면 달력 아래 그날 상자 — 이 카드 회차 줄 먼저, 내 일정을 켰으면 점선 아래 내 일정 줄(12/1, 찾은 것이 주인공). 달력 모드엔 아래 목록 없음
  const MYCAL_KEY = HUB_NS + 'mycal_open';   // '' | 'cal' | 'cmp' — 예전 '1'(비교 펼침)은 'cmp'
  let _myCalYM = null, _myCalSel = null;   // 보고 있는 달 'YYYY-MM', 고른 날 — 작품을 바꾸면 비운다
  // 12/12: 정보만 작품 탭(extra.js renderExtraPage)도 같은 작은 달력을 쓴다 — 달·고른 날은 그린 곳이 바뀌면 비운다
  let _myCalOwner = '';
  function myCalOwn(key) { if (_myCalOwner !== key) { _myCalOwner = key; _myCalYM = null; _myCalSel = null; } }
  // 보이는 것 중 첫째 — 찾기 카드와 탭 페이지가 같은 클래스를 쓴다(숨은 쪽을 잡지 않게)
  const myCalVis = sel => [...document.querySelectorAll(sel)].find(el => el.offsetParent !== null) || null;
  // 달력 단추를 누른 뒤 다시 그리기 — 찾기 카드, 그리고 지금 보고 있는 정보만 작품 탭
  // 탭 페이지를 보고 있으면 탭만 — 찾기를 같이 그리면 찾기가 달력 주인을 가져가 고른 날·달이 지워졌다(12/12 사용자: 날짜가 안 골라짐)
  function myCalRerender() {
    const f = document.getElementById(`frame-${currentView}`);
    if (f && f.classList.contains('extra-page')) renderExtraPage(currentView); else renderSearch();
  }
  // 12/1: 보기 [목록 | 달력] 과 '내 일정' 칩을 따로 — 내 일정은 목록·달력 둘 다에 걸린다(MYMINE_KEY '1'|'').
  // myCalMode() 는 예전 값 그대로 돌려준다: '' 목록 / 'cal' 달력 / 'cmp' 달력 + 내 일정. 목록 + 내 일정은 myMine()
  const MYMINE_KEY = HUB_NS + 'mycal_mine';
  const myCalRaw = () => { try { return localStorage.getItem(MYCAL_KEY) || ''; } catch (e) { return ''; } };
  function myMine() {
    try { const m = localStorage.getItem(MYMINE_KEY); if (m !== null) return m === '1'; } catch (e) {}
    const r = myCalRaw(); return r === 'cmp' || r === '1';   // 예전 저장값('+ 내 일정')에서
  }
  function myCalMode() {
    const r = myCalRaw(); if (!(r === 'cal' || r === 'cmp' || r === '1')) return '';
    return myMine() ? 'cmp' : 'cal';
  }
  // 예전 부르는 법 그대로 — '' 목록(내 일정 칩은 그대로) / 'cal' 달력·내 일정 끔 / 'cmp' 달력·내 일정 켬
  function setMyCal(next) {
    if (!next) _myCalSel = null;
    try { localStorage.setItem(MYCAL_KEY, next); if (next) localStorage.setItem(MYMINE_KEY, next === 'cmp' ? '1' : ''); } catch (e) {}
    myCalRerender();
  }
  function setMyView(v) { setMyCal(v === 'cal' ? (myMine() ? 'cmp' : 'cal') : ''); }
  function toggleMyMine() {
    const on = !myMine();
    try { localStorage.setItem(MYMINE_KEY, on ? '1' : ''); if (myCalRaw()) localStorage.setItem(MYCAL_KEY, on ? 'cmp' : 'cal'); } catch (e) {}
    myCalRerender();
  }
  function myCalMove(d) {
    const [y, m] = _myCalYM.split('-').map(Number), t = new Date(y, m - 1 + d, 1);
    _myCalYM = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; myCalRerender();
  }
  function myCalPick(ds) {
    _myCalSel = _myCalSel === ds ? null : ds; myCalRerender();
    // 날짜를 고르면 그날 상자가 다 보이게 올린다(12/5) — 고정 머리 아래로. 상자가 이미 화면 안이면 움직이지 않고,
    // 페이지가 짧아 더 못 올라가면 갈 수 있는 데까지만(브라우저가 알아서 멈춘다)
    const day = _myCalSel && myCalVis('.srch-sess .mg-day');
    if (!day) return;
    const hd = document.querySelector('.header'), top = (hd ? hd.offsetHeight : 0) + 8, r = day.getBoundingClientRect();
    if (r.top >= top && r.bottom <= innerHeight) return;
    const box = day.closest('.srch-sess');
    box.style.scrollMarginTop = top + 'px';
    box.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  // 이벤트 막대를 눌러도 그 자리 날짜를 고른 것과 같게(12/4 사용자: 숫자만 눌러야 나온다) — 여러 날 막대면 손가락 아래 칸
  function myCalBarPick(ev, el) {
    const w = el.parentNode, r = w.getBoundingClientRect(), i = Math.floor((ev.clientX - r.left) / r.width * 7);
    const ds = (w.dataset.days || '').split(',')[i]; if (ds) myCalPick(ds);
  }
  // 이벤트 줄임말 — 작은 달력 막대에서만 쓴다(칸이 좁아서). 목록·그날 상자·창은 원래 이름 전체(12/6 B8 — '컷콜'·'커튼콜 데이'가 섞여 보였다). 사용자와 정한 규칙 2026-11-11
  const EV_SHORT = [
    [/스페셜\s*커튼콜/g, '스콜'], [/커튼콜\s*(촬영\s*)?(위크|데이|WEEK)/g, '컷콜'],
    [/럭키\s*드로우/g, '럭드'], [/(재관람\s*카드\s*)?(스페셜\s*)?더블\s*적립/g, '덥적'], [/(재관람\s*카드\s*)?트리플\s*적립/g, '트적'],
    [/페어\s*폴라(로이드)?\s*(증정\s*)?데이/g, '페폴데'], [/폴라(로이드)?\s*(증정\s*)?데이/g, '폴데'],
    [/셀카\s*포토\s*카드/g, '셀포'], [/포토\s*카드/g, '포카'], [/폴라로이드/g, '폴라'], [/무대\s*인사/g, '무인'],
    [/하이터치\s*배웅회/g, '배웅회'], [/싱어롱\s*데이|SING-ALONG\s*WEEK/gi, '싱어롱'], [/관객과의\s*대화/g, '관대'], [/전관\s*회차/g, '전관'],
    [/실황\s*음원\s*뮤직\s*카드/g, '뮤직카드'],
  ];
  function evShort(name) {
    let t = name.includes(' — ') ? name.split(' — ').pop() : name;
    EV_SHORT.forEach(([re, to]) => { t = t.replace(re, to); });
    t = t.replace(/(^|\s)(증정|위크|WEEK|데이|DAY|이벤트|수령)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    return t || name;
  }
  // 그날 내 일정 — { icon, name, time, appId, showId, rec, rs(그 회차 내 표들) } / 내 일정은 { icon, name, time, customId, rs }
  // 내 일정 rs: 공연 내 일정이면 표 한 장처럼 [{transferred, transferTo, tentative}] (예매·미정·양도 표시·칸 이모지가 기록과 같게, 12/5 양도), 기타는 null
  // 양도한 표·양도한 공연 내 일정은 빠진다 — 그날 겹치는지 보는 용도라 (12/5, 기록과 같게)
  // ctx: 달력 한 장을 그릴 때 작품·기록·내 일정을 한 번만 읽어 넘긴다
  function myDayItems(ds, ctx) {
    const c = ctx || myDayCtx(), works = c.works;
    const live = (c.att[ds] || []).filter(r => !r.transferred);
    const key = r => r.appId + '|' + (r.time || '') + '|' + (r.showId || '');
    const seen = new Set();   // 같은 회차 여러 장은 한 번만
    return live.filter(r => !seen.has(key(r)) && seen.add(key(r))).map(r => {
      const w = works.find(x => x.id === r.appId) || {};
      return { icon: w.icon || '🎭', name: w.name || '', time: r.time || '', appId: r.appId, showId: r.showId || '', rec: r, rs: live.filter(x => key(x) === key(r)) };
    }).concat(customOn(c.custom, ds).filter(e => !e.transferred).map(e => ({ icon: customIcon(e), name: e.name || '', time: e.time || '', customId: e.id, rs: customRs(e) })))
      .sort((a, b) => a.time.localeCompare(b.time));
  }
  // 찾기 카드 하트 — 머리 아이콘과 같은 선 그림(켜면 CSS 로 채움, 11/30 시안)
  const HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>';
  function myDayCtx() { return { works: catalog('all').works, att: getAttended(), custom: getCustom() }; }
  // shown = 걸러 보이는 회차 [{w,s}] — 작품 하나(배우 칩 필터 기준), 또는 배우 한 명(여러 작품, 11/28)
  // 돌려주는 것: btns(알약), box(달력 + 고른 날 상자), mode, sel(고른 날). 달력을 켜면 알약은 box 머리줄('‹ 달 ›' 오른쪽)에 들어 있다(12/1 시안 C) —
  // btns 는 '목록'일 때 목록 위 한 줄에만 쓴다
  let _myCalT = null;   // 마지막으로 그린 달력의 회차 — 검사에서 읽는다
  // withName: 회차 줄에 작품 이름까지(배우 카드). 작품 카드는 아이콘만
  function myCalBox(shown, withName) {
    _myCalT = { shown };
    const mode = myCalMode(), cmp = mode === 'cmp';
    // [● 내 일정] [목록 | 달력] — 점은 켜고 끄기, 알약은 보기 고르기(12/1)
    const mine = myMine();
    const btns = `<div class="mc-ctl"><button class="mc-mine${mine ? ' on' : ''}" onclick="toggleMyMine()" aria-pressed="${mine}">내 일정</button>`
      + `<div class="mc-seg"><button class="${mode ? '' : 'on'}" onclick="setMyView('list')">목록</button><button class="${mode ? 'on' : ''}" onclick="setMyView('cal')">달력</button></div></div>`;
    if (!mode) return { btns, box: '', mode, sel: null };
    const byDate = [...shown].sort((a, b) => (a.s.date + (a.s.time || '')).localeCompare(b.s.date + (b.s.time || '')));
    if (!_myCalYM) { const nx = byDate.map(x => x.s.date).find(d => d >= todayStr); _myCalYM = (nx || todayStr).slice(0, 7); }
    const [y, m] = _myCalYM.split('-').map(Number);
    const first = new Date(y, m - 1, 1), lead = leadOf(first), last = new Date(y, m, 0).getDate();
    const ctx = cmp ? myDayCtx() : null, att = getAttended();
    const cellA = Array(lead).fill('<i></i>');
    for (let d = 1; d <= last; d++) {
      const ds = `${_myCalYM}-${String(d).padStart(2, '0')}`, dow = new Date(y, m - 1, d).getDay();
      const ss = byDate.filter(x => x.s.date === ds);
      // 그날 상자와 같은 줄·같은 순서 기준 — 이 카드 회차는 내 표(예매)가 있는 회차만(회차마다 하나),
      // '+ 내 일정'이면 내 일정 줄(이 카드 회차 기록은 빼고) 중 예매인 것 + 기타 내 일정
      const icons = ss.filter(({ w, s }) => hasLiveTicket((att[ds] || []).filter(r => recHit(r, w.id, s)))).map(({ w }) => w.icon || '•');
      if (cmp) myDayItems(ds, ctx).forEach(x => {
        if (x.rec && ss.some(({ w, s }) => recHit(x.rec, w.id, s))) return;
        if (!x.rs || hasLiveTicket(x.rs)) icons.push(x.icon);
      });
      // 셋이면 작게, 넷부터는 앞 둘 + '+N' (시안 E1)
      const show = icons.length > 3 ? icons.slice(0, 2) : icons;
      const row = icons.length ? `<span class="mc-r${icons.length >= 3 ? ' n3' : ''}">${show.map(i => `<i>${escHtml(i)}</i>`).join('')}${icons.length > show.length ? `<small>+${icons.length - show.length}</small>` : ''}</span>` : '';
      cellA.push(`<button class="mc-day${ss.length ? ' on' : ''}${ds === todayStr ? ' today' : ''}${ds === _myCalSel ? ' sel' : ''}${isRedDay(ds, dow) ? ' sun' : dow === 6 ? ' sat' : ''}" data-ds="${ds}"
        onclick="myCalPick('${ds}')"><span class="mc-n">${d}</span>${row}</button>`);
    }
    // 이벤트 기간 막대(12/1) — 주마다 숫자 줄 바로 밑. 기간 = 보이는 회차를 시간순으로 놓고 그 이벤트가 끊김 없이 이어진 회차 묶음(목록 요약과 같은 기준)
    const bars = myCalBars(byDate, cellA.map((c, i) => i < lead ? '' : `${_myCalYM}-${String(i - lead + 1).padStart(2, '0')}`));
    let cells = '';
    for (let i = 0; i < cellA.length; i += 7) cells += cellA.slice(i, i + 7).join('') + (bars[i / 7] || '');
    return { btns, mode, sel: _myCalSel, box: `<div class="mycal${cmp ? ' cmp' : ''}">
      <div class="mc-hd"><div class="mc-nav"><button onclick="myCalMove(-1)">‹</button><span>${y}년 ${m}월</span><button onclick="myCalMove(1)">›</button></div>${btns}</div>
      <div class="mc-grid">${dowOrder().map(i => `<em>${DOW[i]}</em>`).join('')}${cells}</div>
      ${_myCalSel && _myCalSel.startsWith(_myCalYM) ? myCalDay(byDate, _myCalSel, cmp, ctx, withName) : ''}
    </div>` };
  }
  // 막대: 주(7칸)마다 [{시작 칸, 끝 칸, 이모지·이름}] → 줄(lane) 나눠 쌓기, 셋까지(넘치면 '+N'). 다음 주로 이어지면 이어지는 쪽도 이름을 다시 적고 모서리만 편다(12/4 — 빈 막대는 뭔지 몰라서)
  function myCalBars(byDate, days) {
    const runs = [], byW = new Map();
    byDate.forEach(x => { if (!byW.has(x.w.id)) byW.set(x.w.id, []); byW.get(x.w.id).push(x); });
    byW.forEach(xs => {
      const w = xs[0].w, on = (e, s) => e.name && evAt(e, s.date, s.time);
      [...new Set(xs.flatMap(({ s }) => eventsOf(w).filter(e => on(e, s)).map(e => e.name)))].forEach(name => {
        let cur = null;
        xs.forEach(({ s }) => {
          if (eventsOf(w).some(e => e.name === name && on(e, s))) { if (!cur) runs.push(cur = { w, name, a: s.date, b: s.date }); cur.b = s.date; } else cur = null;
        });
      });
    });
    const out = [];
    for (let k = 0; k * 7 < days.length; k++) {
      const wk = days.slice(k * 7, k * 7 + 7), segs = [];
      runs.forEach(r => {
        let a = -1, b = -1; wk.forEach((d, i) => { if (d && d >= r.a && d <= r.b) { if (a < 0) a = i; b = i; } });
        if (a >= 0) segs.push({ r, a, b, cl: wk[a] > r.a, cr: wk[b] < r.b });
      });
      if (!segs.length) continue;
      segs.sort((x, y) => x.a - y.a || (y.b - y.a) - (x.b - x.a));
      const lanes = []; segs.forEach(g => { let l = lanes.findIndex(e => e < g.a); if (l < 0) { l = lanes.length; lanes.push(-1); } lanes[l] = g.b; g.l = l; });
      const nl = Math.min(lanes.length, 3), hid = segs.filter(g => g.l >= 3).length;
      // 고른 날 테두리를 숫자 칸부터 막대 줄까지 한 네모로(12/4) — 막대는 테두리 안을 지나간다
      const si = wk.indexOf(_myCalSel), selBg = si >= 0 ? `<i class="mc-selbg" style="left:calc(${si / 7 * 100}% + .5px);width:calc(${100 / 7}% - 1px)"></i>` : '';
      out[k] = `<div class="mc-evw${si >= 0 ? ' has-sel' : ''}" data-days="${wk.join(',')}" style="height:${nl * 16}px">${selBg}${segs.filter(g => g.l < 3).map(g => `<div class="mc-bar${g.cl ? ' cl' : ''}${g.cr ? ' cr' : ''}" title="${escHtml(g.r.name)}" onclick="myCalBarPick(event,this)"
        style="left:calc(${g.a / 7 * 100}% + 2px);width:calc(${(g.b - g.a + 1) / 7 * 100}% - 4px);top:${g.l * 16}px">${escHtml(g.r.w.icon || '')} ${escHtml(evShort(g.r.name))}</div>`).join('')}${hid ? `<small class="mc-evm">+${hid}</small>` : ''}</div>`;
    }
    return out;
  }
  // 고른 날 상자 — 묶음 이름 없음(11/30 디자이너 안 B), 시안 D1: 줄마다 [시각(아래 내 표) | 아이콘(+이름) · 캐스팅 · 이벤트].
  // 이 카드 회차 줄(시각 순) 먼저 → 내 일정을 켰으면 점선(.mg-cut, 12/5 실선→점선) → 내 일정 줄(12/1 순서 바꿈). byDate: 시각 순 회차 [{w,s}]
  // 내 일정엔 아래 회차 줄로 나오는 회차의 기록은 빼고(그 줄에 ● 예매 표시가 있다, 11/30) 나머지만 —
  // 내 일정(🎤 등)·이 카드에 없는 작품 기록·배우 필터로 숨은 회차 기록. 남는 게 없으면 점선도 없다
  // 줄 바탕은 칠하지 않는다(12/5 — 예전 회색 바탕 .sh-book 없앰). 내 표는 시각 아래 ● 예매 / ○ 미정 표시로만
  // 내 표(예매·공연 내 일정 — 미정·양도·기타 내 일정은 아님)가 있나 — 달력 칸 이모지 기준
  const hasLiveTicket = rs => (rs || []).some(r => !r.transferred && !r.tentative);
  function myCalDay(byDate, ds, cmp, ctx, withName) {
    const att = getAttended(), past = ds < todayStr, d = new Date(ds + 'T00:00:00');
    const ss = byDate.filter(x => x.s.date === ds);
    const evTxt = (w, s) => { const ev = eventsOf(w).filter(e => e.name && evAt(e, ds, s.time)).map(e => e.name); return ev.length ? `<span class="mg-ev">${escHtml(ev.join(' · '))}</span>` : ''; };
    let mineH = '';
    if (cmp) {
      const c = ctx || myDayCtx();
      const mine = myDayItems(ds, c).filter(x => !(x.rec && ss.some(({ w, s }) => recHit(x.rec, w.id, s))));
      mineH = mine.map(x => {
        // 등록 작품이면 그 회차 캐스팅·이벤트까지
        const w = x.appId && c.works.find(k => k.id === x.appId);
        const s = w && rowsOf(w).find(r => r.date === ds && (r.time || '') === x.time && (!x.showId || !r._showId || r._showId === x.showId));
        const go = x.customId !== undefined ? `openCustomForm('${ds}',${cfIdArg(x.customId)})` : `openEvSess('${jsq(x.appId)}','${ds}','${jsq(x.time)}','${jsq(x.showId)}',-1)`;
        return `<div class="mg-row mine" onclick="${go}"><span class="mg-t">${escHtml(x.time || (x.customId !== undefined ? '종일' : ''))}</span>
          <span class="mg-b"><span class="mg-n"><i>${escHtml(x.icon)}</i>${escHtml(x.name)}</span>${s ? '<span class="mg-c">' + castNW(w, s) + '</span>' + evTxt(w, s) : ''}</span>${x.rs ? sessMarkBox(x.rs, past) : ''}</div>`;
      }).join('');
    }
    const workH = ss.map(({ w, s }) => {
      const nm = withName ? `<span class="mg-n"><i>${escHtml(w.icon || '')}</i>${escHtml(w.name || '')}</span>` : `<span class="mg-n ico"><i>${escHtml(w.icon || '')}</i></span>`;
      const rs = (att[ds] || []).filter(r => recHit(r, w.id, s));
      return `<div class="mg-row" data-w="${w.id}" onclick="openEvSess('${w.id}','${ds}','${s.time || ''}','${s._showId || ''}',-1)"><span class="mg-t">${s.time || ''}</span>
        <span class="mg-b">${nm}<span class="mg-c">${castNW(w, s)}</span>${evTxt(w, s)}</span>${sessMarkBox(rs, past)}</div>`; }).join('');
    return `<div class="mg-day"><div class="mg-hd">${ds.slice(5).replace('-', '/')}(${DOW[d.getDay()]})${ss.length ? `<button class="mg-go" onclick="myCalJump('${ds}')">목록에서 보기 ›</button>` : ''}<button class="mg-x" onclick="myCalPick(null)" aria-label="고른 날 풀기">✕</button></div>
      ${workH}${mineH && workH ? '<div class="mg-cut"></div>' : ''}${mineH}${workH || mineH ? '' : '<div class="mg-none">이날은 회차가 없어요</div>'}</div>`;
  }
  // 목록에서 보기 — 아래 전체 목록의 그날 첫 줄로 스크롤하고 잠깐 칠한다. 지난 날이면 접힌 지난 회차를 그만큼 펼친다
  // 달력 모드엔 아래 목록이 없어서(12/1) 목록 모드로 바꾼 뒤 찾는다
  function myCalJump(ds) {
    const xf = document.getElementById(`frame-${currentView}`);
    if (ds < todayStr && xf && xf.classList.contains('extra-page')) _xpPastOpen.add(currentView);   // 탭 페이지는 지난 회차를 통째로 펼친다
    if (ds < todayStr) _srchPastOpen = Math.max(_srchPastOpen, ((_myCalT && _myCalT.shown) || []).filter(x => x.s.date >= ds && x.s.date < todayStr).length);
    setMyCal('');
    const el = myCalVis(`.srch-sess > .srch-row[data-ds="${ds}"]`);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); _srchFlash = { ds, until: Date.now() + 1200 }; srchFlashKeep(); setTimeout(srchFlashKeep, 1250); }
  }
  // 깜빡일 줄 — 그 사이 renderSearch 가 다시 그려도(공연 정보 늦게 도착 등) 깜빡임이 남게 기억해 두고 그릴 때마다 다시 붙인다 (12/4)
  let _srchFlash = null;
  function srchFlashKeep() {
    const f = _srchFlash, el = f && myCalVis(`.srch-sess > .srch-row[data-ds="${f.ds}"]`);
    if (f && Date.now() >= f.until) _srchFlash = null;
    if (el) el.classList.toggle('flash', !!_srchFlash);
  }
  // 배우 카드에서 끈 작품 id (12/3). 12/4: 배우마다 이 폰에 기억 — actor_works = { 배우: [꺼 둔 작품 id…] }, 모두 켜면 지운다
  // 누르기: 모두 켜짐 → 그 작품만 · 그다음은 더하고 빼기 · 하나만 켜진 것을 누르면 다시 모두
  const ACTOR_WORKS_KEY = HUB_NS + 'actor_works';
  const _srchOffWorks = new Set();
  let _srchActorWorkIds = [];   // 지금 배우 카드의 작품 id (actorCard 가 채운다) — 끝나서 사라진 작품 id 는 여기 없으니 무시된다
  const getActorWorks = () => { try { return JSON.parse(localStorage.getItem(ACTOR_WORKS_KEY)) || {}; } catch { return {}; } };
  function toggleSrchWork(id) {
    const all = _srchActorWorkIds, on = all.filter(w => !_srchOffWorks.has(w));
    if (on.length === all.length) { _srchOffWorks.clear(); all.forEach(w => { if (w !== id) _srchOffWorks.add(w); }); }
    else if (on.length === 1 && on[0] === id) _srchOffWorks.clear();
    else if (_srchOffWorks.has(id)) _srchOffWorks.delete(id); else _srchOffWorks.add(id);
    if (_srchSel && _srchSel.type === 'actor') {
      const m = getActorWorks(), off = all.filter(w => _srchOffWorks.has(w));
      if (off.length) m[_srchSel.key] = off; else delete m[_srchSel.key];
      if (Object.keys(m).length) lsSet(ACTOR_WORKS_KEY, JSON.stringify(m)); else localStorage.removeItem(ACTOR_WORKS_KEY);
    }
    renderSearch();
  }
  function pickSearch(type, key) {
    _srchSel = { type, key }; _srchPastOpen = 0; _srchActors.clear(); _srchOffWorks.clear(); _myCalYM = null; _myCalSel = null;
    if (type === 'actor') (getActorWorks()[key] || []).forEach(id => _srchOffWorks.add(id));
    const q = document.getElementById('srch-q');
    _srchBackQ = q ? q.value : '';   // '‹ 목록'은 들어오기 전 화면으로 — 빈 칸에서 왔으면 전체 목록
    pushRecent({ t: type, k: key });
    if (q && !q.value) {   // 관심 페이지에서 넘어오면 검색어가 비어 있다 — 이름을 넣어 둔다
      const w = type === 'work' && (catalog('all').works.find(x => x.id === key) || {});
      q.value = type === 'work' ? (w.name || '') : key;
    }
    renderSearch();
  }
  let _srchEndedOpen = false;
  let _srchBackQ = '';
  // 최근 본 것 — 친 글자('이한')가 아니라 눌러서 연 작품·배우를 5개까지 (11/28, 기기마다 따로)
  // {t:'work'|'actor', k:id} 는 누르면 바로 그 화면, {t:'q', n:글자} 는 그 글자로 찾기(이벤트 이름, 예전 기록의 문자열)
  const RECENT_Q_KEY = HUB_NS + 'recent_q';
  function getRecentQ() {
    try { return JSON.parse(localStorage.getItem(RECENT_Q_KEY) || '[]').map(x => typeof x === 'string' ? { t: 'q', n: x } : x).filter(x => x && x.t); }
    catch (e) { return []; }
  }
  function saveRecentQ(a) { try { localStorage.setItem(RECENT_Q_KEY, JSON.stringify(a)); } catch (e) {} }
  const recentId = x => x.t + '|' + (x.t === 'q' ? x.n : x.k);
  function pushRecent(x) {
    if (x.t === 'q') { x.n = (x.n || '').trim(); if (!x.n) return; }
    saveRecentQ([x, ...getRecentQ().filter(y => recentId(y) !== recentId(x))].slice(0, 5));
  }
  function recentLabel(x) {
    if (x.t === 'work') { const w = catalog('all').works.find(w => w.id === x.k); return w ? (w.icon ? w.icon + ' ' : '') + (w.fullName || w.name) : null; }
    if (x.t === 'actor') return actorLabel(x.k);
    return x.n;
  }
  function useRecentQ(i) {
    const x = getRecentQ()[i], q = document.getElementById('srch-q'); if (!x) return;
    if (x.t === 'q') { q.value = x.n; renderSearch(); return; }
    q.value = ''; pickSearch(x.t, x.k);
  }
  function dropRecentQ(i) { saveRecentQ(i < 0 ? [] : getRecentQ().filter((_, k) => k !== i)); renderSearch(); }

  // 이벤트 자세히 — 회차 칩은 그 회차 이벤트 전부(누른 것 먼저), 검색 이벤트는 걸린 회차 목록까지
  let _evGroups = [];
  const evWorkOf = id => catalog('all').works.find(w => w.id === id);
  const evMd = d => d.slice(5).replace('-', '/');
  // 회차마다 나뉜 같은 이벤트(막공 무대인사 3회 등)는 한 회차를 열어도 전체 회차를 보여 준다 — 그 회차만의 일처럼 보였다(연의 편지 11/15)
  function evAllWhen(w, e) {
    const sib = eventsOf(w).filter(x => x.name === e.name).sort((a, b) => (a.startDate + (a.times || [''])[0]).localeCompare(b.startDate + (b.times || [''])[0]));
    if (sib.length < 2) return null;
    const cnt = l => l.reduce((t, x) => t + Math.max(1, (x.times || []).length), 0);
    // 앞으로 회차부터 — 지난 회차부터 나와 앞 6개가 다 지난 날이었다(12/5 리뷰 A4). 지난 건 끝에 몇 회인지만, 다 지났으면 처음부터
    const up = sib.filter(x => (x.endDate || x.startDate) >= todayStr), past = up.length ? cnt(sib.filter(x => !up.includes(x))) : 0, l = up.length ? up : sib;
    return `총 ${cnt(sib)}회 · ` + l.slice(0, 6).map(evWhenTxt).join(' · ') + (l.length > 6 ? ` 외 ${l.length - 6}` : '') + (past ? ` · 지난 ${past}회` : '');
  }
  const evWhenTxt = e => evMd(e.startDate) + (e.endDate && e.endDate !== e.startDate ? '~' + evMd(e.endDate) : '') + (e.times && e.times.length ? ' ' + e.times.join('·') : '');
  // 설명은 한 줄로 길게 적혀 있다 — 문장 끝('다.'·'요.'·'가능).' 등)과 ' — ' · ' / ' 에서 줄을 바꾼다.
  // 'M4. 이름이 필요해' 처럼 숫자 뒤 점은 그대로 둔다
  const evDescLines = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')   // '<이끼숲>' 이 태그로 사라지지 않게
    .replace(/([가-힣)])\. +/g, '$1.\n').replace(/ — /g, ' —\n').replace(/ \/ /g, '\n').trim()
    // 붙은 괄호 앞에서 줄을 바꿀 수 있게 — keep-all 이라 '가능(기존' 이 한 낱말이 되어 넘치면 낱말 중간에서 끊겼다(12/6 3차 1)
    .replace(/([가-힣A-Za-z0-9])\(/g, '$1<wbr>(');
  const evItem = (e, noWhen, when) => `<div class="ev-item">
      <div class="ev-item-hd"><span class="ev-item-name">${e.name}</span>${noWhen ? '' : `<span class="ev-item-when">${when || evWhenTxt(e)}</span>`}</div>
      ${e.description ? `<div class="ev-item-desc">${evDescLines(e.description)}</div>` : ''}
      ${(e.urls || (e.url ? [e.url] : [])).map((u, i, us) => `<a class="ev-link" href="${u}" target="_blank" rel="noopener">${us.length > 1 ? `원문 ${i + 1}` : '원문 보기'} ↗</a>`).join(' ')}
    </div>`;
  // 같은 이벤트가 회차마다 설명 한 군데만 다를 때 — 공통 부분은 위에 한 번, 회차마다 다른 부분은 그 회차 줄에.
  // ① 데이터 규칙 꼴 '회차마다 다른 것 (공통 문장)'(사춘기·수레바퀴 커튼콜 넘버, 스킬 data-only.md 이벤트 규칙, 12/5) — 끝 괄호 안이 모두 같으면 그게 공통
  // ② 아니면 공통 앞뒤(하트비트 책갈피 종류) — 낱말 경계까지 물린다. 공통이 하나도 없으면 넘버 목록('M4. …')일 때만.
  // 다른 부분이 길거나 비면 null (설명을 따로따로 보여 준다)
  const evEsc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const evTailParen = d => {   // 끝 괄호 덩어리의 여는 괄호 자리 — 안에 괄호가 또 있어도 짝을 맞춘다. 없으면 -1
    if (!d.endsWith(')')) return -1;
    for (let i = d.length - 1, n = 0; i >= 0; i--) { if (d[i] === ')') n++; else if (d[i] === '(' && !--n) return i; }
    return -1;
  };
  const evDiffNote = mids => `회차마다 ${mids.every(m => /^(M\d+|\d+\.)/.test(m)) ? '넘버가 ' : ''}다름(아래)`;
  const evParenOk = t => { let n = 0; for (const c of t) { if (c === '(') n++; else if (c === ')' && --n < 0) return false; } return !n; };
  function evSplitDesc(list) {
    const ds = [...new Set(list.map(e => e.description || ''))];
    if (ds.length < 2) return null;
    const ps = ds.map(evTailParen), sh = ps[0] > 0 ? ds[0].slice(ps[0] + 1, -1).trim() : '';
    if (sh.length >= 8 && ps.every((p, i) => p > 0 && ds[i].slice(p + 1, -1).trim() === sh)) {
      const mid = d => { const p = evTailParen(d); return (p > 0 ? d.slice(0, p) : d).trim(); };
      if (ds.every(d => mid(d) && mid(d).length <= 40)) return { head: evDiffNote(ds.map(mid)) + ' · ' + sh, mid };
    }
    const cut = /[\s:,(·]/;
    let a = 0; while (ds.every(d => d[a] === ds[0][a]) && a < ds[0].length) a++;
    while (a > 0 && !cut.test(ds[0][a - 1])) a--;
    let z = 0; while (ds.every(d => d[d.length - 1 - z] === ds[0][ds[0].length - 1 - z]) && z < ds[0].length - a) z++;
    while (z > 0 && !/[\s,()·]/.test(ds[0][ds[0].length - z])) z--;
    // 앞이 같지 않으면 뒤 공통만 — ' (…)'·' · …'·', …' 처럼 끊는 표시로 시작하고 괄호 짝이 맞을 때만, 아니면 공통 없음으로
    let suf = '';
    if (!a && z) {
      suf = ds[0].slice(ds[0].length - z);
      if (!/^(\s+\(|\s*[·,—/])/.test(suf) || !evParenOk(suf)) { z = 0; suf = ''; }
      suf = suf.trim().replace(/^[,·—/]\s*/, '');
      if (suf[0] === '(' && evTailParen(suf) === 0) suf = suf.slice(1, -1).trim();
      if (suf && suf.length < 8) return null;
    }
    const mid = d => d.slice(a, d.length - z).trim();
    if (ds.some(d => !mid(d) || mid(d).length > (a ? 30 : 40) || !evParenOk(mid(d)))) return null;
    if (a) {
      const pre = ds[0].slice(0, a).trimEnd();
      return { head: pre + (pre.endsWith('(') ? '' : ' ') + evDiffNote(ds.map(mid)) + ds[0].slice(ds[0].length - z), mid };   // 문구는 한 가지(12/5 리뷰 A5)
    }
    // 공통이 하나도 없으면 넘버 목록일 때만 (아나키스트 'M4. …' 만 적힌 커튼콜)
    if (!suf && !ds.every(d => /^(M\d+|\d+\.)/.test(d))) return null;
    return { head: evDiffNote(ds.map(mid)) + (suf ? ' · ' + suf : ''), mid };
  }
  // 그 회차 표 전부 — 날짜 창 표 줄과 같은 기준(recHit)·같은 순서
  const evRecsOf = (w, s) => (getAttended()[s.date] || []).filter(x => recHit(x, w.id, s));
  const evRecOf = (w, s) => evRecsOf(w, s)[0];
  // 늘 새 표 — '+ 예매 기록' / 지난 회차 '+ 관람 기록', 날짜 창 버튼과 같은 이름·같은 길('new', 12/6 B4).
  // 예전엔 표가 있으면 '수정'이라 첫 장만 열려 두 번째 표를 넣을 길이 없었다. 있는 표 수정은 '내 기록' 줄의 '수정 ›'
  const evRecBtn = (w, s) =>
    `<button class="ev-btn" onclick="evRec('${w.id}','${s.date}','${jsq(s.time || '')}','${jsq(s._showId || '')}','new')">+ ${s.date < todayStr ? '관람 기록' : '예매 기록'}</button>`;
  // 회차 자세히 창 '내 기록' — 캐스팅 아래·이벤트 위, 날짜 창과 같은 표 줄(한 장에 한 줄, 누르면 그 표 수정). 복사는 아래 '정보 복사' 버튼이 있어 줄엔 안 넣는다 (11/30)
  // 12/6 B7: 그 회차 메모(notes, 12/6 관람 메모→회차 메모)도 '내 기록' 줄 아래에 — 메모 글(줄바꿈 그대로)·사진 n장. 누르면 메모 창, 닫으면 이 창으로. 메모가 없으면 아무것도
  const evRecHtml = (w, s) => {
    const app = getApps().find(a => a.id === w.id), recs = app ? evRecsOf(w, s) : [];
    const nk = noteKeyFor(w.id, s.date, s), n = getNotes()[nk] || {}, ids = n.photoIds || [];
    // 사진은 날짜 창과 같은 썸네일(누르면 뷰어, 12/6) — 사진은 창을 그린 뒤 fillPhotoThumbs 가 채운다
    const memo = n.memo || ids.length ? `<div class="ds-memo ev-memo" data-nk="${escHtml(nk)}" onclick="evNote('${w.id}','${s.date}','${jsq(s.time || '')}','${jsq(s._showId || '')}')">${
      memoThumbsHtml(ids, i => `openNotePhotos('${jsq(nk)}',${i})`, true)}${n.memo ? `<p>${escHtml(n.memo)}</p>` : ''}</div>` : '';
    if (!recs.length && !memo) return '';
    // 회차 메모에도 이름표 — 표 메모(표 줄 아래)와 헷갈렸다(12/6 3차 6)
    return `<div class="ev-rec">${recs.length ? `<div class="ev-rec-hd">내 기록</div>${tkRowsHtml(app, s.date, s.time || '', s._showId || '', recs, true, true)}` : ''}${
      memo ? `<div class="ev-rec-hd ev-memo-hd">회차 메모</div>${memo}` : ''}</div>`;
  };
  // 회차 자세히의 회차 메모 → 메모 창. 닫거나 저장하면 이 회차 창으로 돌아온다(날짜 창에서 연 메모와 같은 방식, notes.js _noteFromEv)
  function evNote(id, ds, time, showId) {
    const w = evWorkOf(id) || getApps().find(a => a.id === id); if (!w) return;
    _noteFromEv = _evCur; hideEvSheet();   // 닫거나 저장하면 이 창(되돌아갈 곳 그대로)
    openNoteForm(noteKeyFor(id, ds, { time, _showId: showId }), w.name);
  }
  // 회차 캐스팅 — 배역 이름(정보만 info.roles, 앱 show-info roles)을 붙이고, 이름이 같은 배역 칸은 한 줄로
  const evCast = (w, s) => {
    const fl = firstLastOf(w, s), f = getFilter();
    const roles = (infoOf(w) || {}).roles || appInfoOf(w).roles || [];
    const lines = new Map();
    getActorFields(s).forEach(k => {
      if (!s[k]) return;
      const lbl = (roles.find(r => r.key === k) || {}).label || '';
      if (!lines.has(lbl || k)) lines.set(lbl || k, { lbl, names: [] });
      lines.get(lbl || k).names.push(s[k]);
    });
    return lines.size ? `<div class="ev-cast">${[...lines.values()].map(g =>
      `<div class="ev-cast-row">${g.lbl ? `<span class="ev-cast-lbl">${g.lbl}</span>` : ''}<span>${g.names.map(n => castName(w, n, f, fl)).join(' · ')}</span></div>`).join('')}</div>` : '';
  };
  // sub: 제목 아래 작은 회색 줄(회차 날짜·시각) — 360 에서 시각만 다음 줄로 떨어졌다 (12/5 나안)
  function showEvSheet(title, html, sub) {
    const t = document.getElementById('ev-sheet-title');
    t.textContent = title;
    if (sub) { const d = document.createElement('div'); d.className = 'ev-sheet-sub'; d.textContent = sub; t.appendChild(d); }
    document.getElementById('ev-sheet-body').innerHTML = html;
    fillPhotoThumbs(document.getElementById('ev-sheet-body'));
    document.getElementById('ov-ev').classList.add('open');
    document.querySelector('#ov-ev .sheet').scrollTop = 0;   // 회차·이벤트 창을 같이 쓰니 지난번 내린 자리로 열리지 않게 (12/5)
  }
  // 되돌아가기(12/6 3차 8·D1) — 회차 자세히·이벤트 창에서 연 것(기록 창·메모 창·회차 자세히)을 닫거나 저장하면 연 창으로 돌아온다.
  // _evCur: 지금 이 창이 보여 주는 것 {t:'grp', g} / {t:'sess', a:[openEvSess 인자]}, _evStack: 닫으면 돌아갈 곳(이벤트 창 → 회차 자세히, 날짜 창 {t:'day', ds}).
  // 이벤트 창 → 회차 자세히 → 기록 창 → (닫기·저장) 회차 자세히 → (닫기) 이벤트 창. 날짜 창·탭 페이지에서 연 회차 자세히는 닫으면 그 화면으로
  let _evCur = null, _evStack = [], _evRestoring = false;
  function evShow(st) {   // 저장해 둔 창을 다시 그린다 — 되돌아갈 곳(_evStack)은 그대로
    if (!st) return;
    _evRestoring = true;
    try { if (st.t === 'grp') openEvGroupG(st.g); else if (st.t === 'sess') openEvSess(...st.a); else if (st.t === 'day') openDay(st.ds, true); }
    finally { _evRestoring = false; }
  }
  function hideEvSheet() { document.getElementById('ov-ev').classList.remove('open'); }
  // ✕·바깥·뒤로 — 닫고 연 곳으로 돌아간다
  function closeEvSheet() { hideEvSheet(); _evCur = null; evShow(_evStack.pop()); }
  // 이 창을 떠나 다른 데로 갈 때(작품 보기·전용 페이지) — 돌아갈 곳을 버린다
  function leaveEvSheet() { hideEvSheet(); _evCur = null; _evStack = []; }
  function evRec(id, ds, time, showId, rid) {
    _xrEvNext = _evCur; hideEvSheet();   // 기록 창이 닫히거나 저장되면 이 창으로(extra.js _xrFromEv)
    Promise.resolve(sessTap(id, ds, time, showId, rid)).finally(() => { _xrEvNext = null; });
  }
  function evToWork(id) { leaveEvSheet(); pickSearch('work', id); }
  // 회차 자세히 — 회차 줄은 캐스팅 + 그 회차 이벤트 전부, 이벤트 칩은 누른 이벤트를 먼저
  function openEvSess(id, ds, time, showId, i) {
    const w = evWorkOf(id); if (!w) return;
    if (!_evRestoring) {
      const det = document.getElementById('ov-detail'), same = _evCur && _evCur.t === 'sess' && _evCur.a.slice(0, 4).join('|') === [id, ds, time, showId].join('|');
      if (document.getElementById('ov-ev').classList.contains('open') && _evCur) { if (!same) _evStack.push(_evCur); }   // 이벤트 창에서 → 닫으면 그리로
      else if (det.classList.contains('open')) { _evStack = [{ t: 'day', ds: _dayDs }]; det.classList.remove('open'); }   // 날짜 창에서 → 닫으면 날짜 창
      else _evStack = [];
    }
    _evCur = { t: 'sess', a: [id, ds, time, showId, i] };
    const evs = eventsOf(w).filter(e => e.name && evAt(e, ds, time));
    const first = (typeof i === 'string' ? evs.find(e => e.name === i) : evs[i]) || evs[0];   // 날짜 상세에서는 이름으로 넘어온다
    const s = rowsOf(w).find(x => x.date === ds && (x.time || '') === time && (!showId || x._showId === showId)) || { date: ds, time, _showId: showId };
    const d = new Date(ds + 'T00:00:00');
    showEvSheet(`${w.icon ? w.icon + ' ' : ''}${w.name}`,
      evCast(w, s) + evRecHtml(w, s) +
      (first ? [first, ...evs.filter(e => e !== first)].map(e => evSessItem(w, e)).join('') : '') +
      `<div class="ev-foot">${evCopyBtn(w, s)}${evRecBtn(w, s)}${(app => app && app.appUrl && app.kind !== 'data' && app.kind !== 'extra'
        ? `<button class="ev-btn ev-go" onclick="leaveEvSheet();openAppAt('${w.id}','${ds}','${time}')">전용 페이지 ›</button>` : '')(getApps().find(a => a.id === w.id) || allPresets().find(a => a.id === w.id))}</div>`, `${evMd(ds)}(${DOW[d.getDay()]}) ${time}`);
  }
  // 회차마다 내용이 다른 이벤트(멤버십카드 버전·커튼콜 넘버)는 날짜만 늘어놓으면 다 같은 내용처럼 읽혔다(12/7 V에버 멤버십카드).
  // '이 회차: 다른 부분' + 공통 문장, 날짜 대신 '총 n회 · 회차마다 다름 전체 보기 ›' → 이벤트 창(날짜별 목록). 내용이 같으면 날짜 나열 그대로
  function evSessItem(w, e) {
    const sib = eventsOf(w).filter(x => x.name === e.name), split = sib.length > 1 && evSplitDesc(sib);
    if (!split) return evItem(e, false, evAllWhen(w, e));
    const d = e.description || '', m = split.mid(d);
    let rest = d.replace(m, '').trim().replace(/^[,·—/]\s*|\s*[,·—/]$/g, '');
    if (rest[0] === '(' && evTailParen(rest) === 0) rest = rest.slice(1, -1).trim();
    const n = sib.reduce((t, x) => t + Math.max(1, (x.times || []).length), 0);
    return evItem({ ...e, description: `이 회차: ${m}` + (rest ? '\n' + rest : '') }, false,
      `총 ${n}회 · 회차마다 다름 <button class="ev-all" onclick="evOpenAll('${w.id}','${jsq(e.name)}')">전체 보기 ›</button>`);
  }
  function evOpenAll(id, name) {
    const w = evWorkOf(id); if (!w) return;
    const stack = [..._evStack, _evCur].filter(Boolean);
    openEvGroupG({ w, name, list: eventsOf(w).filter(x => x.name === name) }, true);
    _evStack = stack;   // 닫으면 이 회차 자세히로
  }
  // 정보 복사 — 날짜 상세 표 줄과 같은 규칙: 앞으로의 예매·미정 표가 있을 때만(양도·지난 회차 없음). 그 표 좌석으로
  const evCopyBtn = (w, s) => {
    const t = s.date >= todayStr && (getAttended()[s.date] || []).find(x => recHit(x, w.id, s) && tkState(x) !== 'sold');
    return t
      ? `<button class="ev-btn ev-plain" onclick="copyEvTransfer('${w.id}','${s.date}','${s.time || ''}','${s._showId || ''}','${jsq(t.rid)}')">정보 복사</button>` : '';
  };
  // rid: 그 표 — 여러 장이면 표마다 그 좌석으로 (없으면 양도 안 한 첫 장)
  function copyEvTransfer(id, ds, time, showId, rid) {
    // '기타 공연'처럼 카탈로그에 없는 작품은 달력 스케줄에서 찾는다
    const w = evWorkOf(id) || getApps().find(a => a.id === id); if (!w) return;
    const rows = evWorkOf(id) ? rowsOf(w) : (schedules[id] || []);
    const s = rows.find(x => x.date === ds && (x.time || '') === time && (!showId || x._showId === showId)) || { date: ds, time };
    const recs = (getAttended()[ds] || []).filter(x => recHit(x, w.id, s));
    const r = (rid && recs.find(x => x.rid === rid)) || recs.find(x => !x.transferred) || recs[0] || {};
    copyTransferText(buildTransferText(s._show || w.name, ds, time, s, r));
  }
  function openEvGroup(gi) { const g = _evGroups[gi]; if (g) openEvGroupG(g); }
  // g 를 그대로 받는다 — 돌아올 때 찾기 목록이 다시 그려져 _evGroups 번호가 바뀌어도 같은 이벤트로
  function openEvGroupG(g, fromSess) {
    const restoring = _evRestoring;
    if (!restoring) _evStack = [];
    _evCur = { t: 'grp', g };
    const { w, name, list } = g;
    // 지난 회차는 숨긴다 — 내 기록이 있는 지난 회차만 남긴다
    const rows = rowsOf(w).filter(s => list.some(e => evAt(e, s.date, s.time)))
      .filter(s => s.date >= todayStr || evRecOf(w, s))
      .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    const split = evSplitDesc(list);
    const sess = rows.map(s => {
      const d = new Date(s.date + 'T00:00:00'), past = s.date < todayStr;
      const own = split && list.find(e => evAt(e, s.date, s.time));
      // 내 표는 시각 아래 ● 예매 / ○ 미정 / 회색 ○ 양도 — 목록과 같은 표시(12/6 B4). 남은 표가 있어도 양도한 표는 '○ 양도' 한 줄 더(12/6 3차 9)
      // 내 표 표시를 누르면 그 표 수정(한 장) / 회차 자세히(여러 장) — 날짜 창 표 줄처럼 (12/6)
      return `<div class="ev-sess${past ? ' past' : ''}">
        <span class="ev-sess-when">${evMd(s.date)}(${DOW[d.getDay()]}) ${s.time || ''}${(rs => rs.length ? `<span class="ev-mk-tap" role="button" onclick="${rs.length === 1
          ? `evRec('${w.id}','${s.date}','${s.time || ''}','${s._showId || ''}','${jsq(rs[0].rid)}')` : `openEvSess('${w.id}','${s.date}','${s.time || ''}','${s._showId || ''}',-1)`}">${sessMarkBox(rs, past, true)}</span>` : '')(evRecsOf(w, s))}</span>
        <span class="ev-sess-cast">${castNW(w, s)}${own ? `<span class="ev-sess-note">${evEsc(split.mid(own.description || ''))}</span>` : ''}</span>
        ${evRecBtn(w, s)}
      </div>`;
    }).join('');
    showEvSheet(`${w.icon ? w.icon + ' ' : ''}${name} · ${w.name}`,
      // 회차마다 나뉜 같은 이벤트는 설명·원문이 같으면 한 번만 — 날짜는 아래 회차 목록이 보여 준다.
      // 공지가 둘 이상(사춘기 커튼콜 데이 1·2차 공지)이면 원문 링크만 위에 하나씩 (12/5)
      (split ? evItem({ ...list[0], description: split.head, urls: [...new Set(list.map(e => e.url).filter(Boolean))] }, rows.length > 0)
        : list.filter((e, i) => list.findIndex(x => (x.description || '') === (e.description || '')) === i)
        .map(e => evItem({ ...e, urls: [...new Set(list.filter(x => (x.description || '') === (e.description || '')).map(x => x.url).filter(Boolean))] }, rows.length > 0)).join('')) + sess +
      `<div class="ev-foot"><button class="ev-btn ev-plain" onclick="evToWork('${w.id}')">작품 보기 ›</button></div>`);
    if (!restoring && !fromSess) pushRecent({ t: 'q', n: name });   // 이벤트는 친 글자 말고 이벤트 이름
  }
  function backSearch() { _srchSel = null; const q = document.getElementById('srch-q'); if (q) q.value = _srchBackQ; renderSearch(); }
  // 🔍 는 열고 닫기를 오간다. 다른 탭(앱)에 있으면 달력으로 돌아와서 연다
  // 🔍 버튼 — 열려 있으면 닫는다. 다른 곳에서 찾기로 보낼 때는 showSearch (열기만)
  function openSearch() {
    const box = document.getElementById('home-search');
    if (!box.hidden && currentView === 'cal') { closeSearch(); return; }
    showSearch();
  }
  function showSearch() {
    const box = document.getElementById('home-search');
    if (currentView !== 'cal') switchView('cal');
    document.getElementById('ov-settings').classList.remove('open');
    if (!document.getElementById('home-hearts').hidden) closeHearts();
    closeOverlays();
    const q = document.getElementById('srch-q');
    q.value = '';
    _srchSel = null;
    box.hidden = false;
    renderSearch();
    ensureCatalog().then(renderSearch);
    scrollTo(0, 0);
    setTimeout(() => q.focus(), 50);
  }
  // 입력칸 안 ✕ (11/28) — 글자가 있으면 지우고, 비어 있으면 달력으로
  function srchX() {
    const q = document.getElementById('srch-q');
    if (q.value) { q.value = ''; _srchSel = null; renderSearch(); q.focus(); }
    else closeSearch();
  }
  function closeSearch() {
    document.getElementById('home-search').hidden = true;
    document.getElementById('srch-q').value = '';
    document.getElementById('view-cal').classList.remove('searching');
    _srchSel = null;
  }
  // 11/21 · 11월 21일 · 2026-11-21 · 1121 → YYYY-MM-DD (연도 없으면 오늘 기준 가까운 해)
  function parseQueryDate(q) {
    let y, m, d, mt;
    if ((mt = q.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/))) [, y, m, d] = mt;
    else if ((mt = q.match(/^(\d{1,2})[/.\-](\d{1,2})$/)) || (mt = q.match(/^(\d{1,2})월(\d{1,2})일?$/)) ||
             (mt = q.match(/^(\d{2})(\d{2})$/))) [, m, d] = mt;
    else return null;
    m = +m; d = +d;
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    if (!y) {
      const t = new Date(todayStr + 'T00:00:00');
      y = t.getFullYear();
      if (m < t.getMonth() + 1 - 6) y++;          // 11월에 '1/10' 을 치면 내년
    }
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  // 방금 넣은 작품은 스케줄을 다시 받는 중일 수 있다 — 받아 둔 것으로 메운다
  // 그 회차가 배우의 첫 회차(첫공)·마지막 회차(막공)면 이름에 표시 — 이벤트 설명에 이름을 적는 대신(사용자 결정 11/15).
  // 출연진 전원이 해당하면(개막·전체 막공) 전원 표시(사용자 결정). 막공은 공연 끝날까지 회차가 다 열렸을 때만
  const _flCache = new WeakMap();
  const flKey = r => r.date + ' ' + (r.time || '') + ' ' + (r._showId || '');
  // 11/29: 굵게는 '켜 둔 관심 배우'(주 보기와 같은 actorOn)로 바꾸고, 첫공·막공은 이름 뒤 작은 회색 '첫공'/'막공'으로 (사용자 결정, 모든 화면 통일)
  // 돌려주는 것: 이름 → '첫공' | '막공' | '첫공·막공'
  function firstLastOf(w, s) {
    if (!w || !w.id || w.kind === 'extra' || w.id === EXTRA_ID) return null;
    const rows = rowsOf(w); if (!rows.length) return null;
    const info = (w.kind === 'data' ? infoOf(w) : appInfoOf(w)) || {}, end = info.endDate || '';
    if (info.noFirstLast) return null;   // 지방 투어 — 도시마다 첫·막이라 표시하지 않는다 (사용자 11/15)
    const ck = end + '|' + JSON.stringify(info.lastShows || {});   // 앱 정보가 늦게 오면 그때 다시 센다
    const c = _flCache.get(rows);
    let m = c && c.k === ck ? c.m : null;
    if (!m) {
      const sorted = [...rows].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
      const first = new Map(), last = new Map();
      sorted.forEach(r => getActorFields(r).forEach(k => { const n = r[k]; if (!n) return; if (!first.has(n)) first.set(n, r); last.set(n, r); }));
      m = new Map();
      const add = (r, n, f) => { const k = flKey(r); if (!m.has(k)) m.set(k, new Map()); const g = m.get(k); g.set(n, (g.get(n) || 0) | f); };
      first.forEach((r, n) => add(r, n, 1));
      // 막공 — 끝날까지 다 열렸으면 스케줄로, 공지로 먼저 알려진 배우는 공지(lastShows)가 우선
      const lastOf = new Map(end && sorted[sorted.length - 1].date >= end ? last : []);
      Object.entries(info.lastShows || {}).forEach(([n, when]) => lastOf.set(n, { date: String(when).slice(0, 10), time: String(when).slice(11, 16) }));
      lastOf.forEach((r, n) => add(r, n, 2));
      _flCache.set(rows, { k: ck, m });
    }
    const g = m.get(flKey(s));
    return g ? new Map([...g].map(([n, f]) => [n, f === 3 ? '첫공·막공' : f === 1 ? '첫공' : '막공'])) : null;
  }
  // 이름 한 명 — 켜 둔 관심 배우면 굵게, 첫공·막공이면 뒤에 작은 글자 (f = getFilter(), fl = firstLastOf)
  function castName(w, n, f, fl) {
    const nm = actorOn(f, (w && w.id) || '', n) ? `<b>${bareName(n)}</b>` : bareName(n);
    const t = fl && fl.get(n);
    return t ? `${nm}&nbsp;<span class="fl-tag">${t}</span>` : nm;
  }
  function castHtml(w, s, sep = ' · ') {
    const fl = firstLastOf(w, s), f = getFilter();
    return getActorFields(s).map(k => s[k]).filter(Boolean).map(n => castName(w, n, f, fl)).join(sep);
  }
  // 캐스팅 — 이름 중간에서 꺾이지 않게 이름마다 <span class="cn"> 로 묶고 가운뎃점은 앞 이름에 붙인다.
  // 찾기 카드 그날 상자·회차 목록·날짜 찾기 줄·이벤트 창 회차 줄·정보만 탭 회차 줄 (castHtml 은 다른 화면이 많이 써서 그대로 둔다)
  function castNW(w, s) {
    const fl = firstLastOf(w, s), f = getFilter(), ns = getActorFields(s).map(k => s[k]).filter(Boolean);
    return ns.map((n, i) => `<span class="cn">${castName(w, n, f, fl)}${i < ns.length - 1 ? ' ·' : ''}</span>`).join(' ');
  }
  // 회차 목록 한 줄 — 찾기 카드 목록(sessList)과 정보만·기타 탭 페이지 회차 목록(renderExtraPage)이 같이 쓴다(12/6).
  // [날짜(d1: 그날 첫 줄만, 요일 회색) | 시각(아래 내 표 sessMarkBox) | (multi: 작품 아이콘·이름) 캐스팅(아래 그 회차 이벤트 회색)]. 부모에 .srch-sess
  function mlRow(w, s, ev, rs, d1, onclick, multi) {
    return `<div class="srch-row ml-b${d1 ? ' ml-d1' : ''}" data-ds="${s.date}" data-w="${w.id}" onclick="${onclick}">
          <span class="ml-d">${d1 ? `${s.date.slice(5).replace('-', '/')}<small>${DOW[new Date(s.date + 'T00:00:00').getDay()]}</small>` : ''}</span><span class="ml-t">${s.time || ''}</span>
          <span class="ml-c srch-sub">${multi ? `<span class="ml-mn"><i>${escHtml(w.icon || '•')}</i>${escHtml(w.name || '')}</span>` : ''}${castNW(w, s)}${ev.length ? `<em>${escHtml(ev.join(' · '))}</em>` : ''}</span>${sessMarkBox(rs, s.date < todayStr)}
        </div>`;
  }
  // 작품 카드 '이벤트' 행 — 보이는 회차(배우 칩으로 거른 회차·펼친 지난 회차)에 걸린 이벤트를 탭 페이지와 같은 xpEvLine(extra.js)으로.
  // 그 이벤트의 앞으로 회차가 다 보이면 이벤트 기간 그대로(탭과 같음), 일부만 보이면(배우로 거름·지난 회차) 보이는 회차 날짜만
  function evCardLine(xs) {
    const w = xs.length && xs[0].w; if (!w) return '';
    const shown = new Set(xs.map(x => x.s)), out = [];
    eventsOf(w).filter(e => e.name && e.startDate).forEach(e => {
      const hits = xs.filter(x => evAt(e, x.s.date, x.s.time)); if (!hits.length) return;
      const all = rowsOf(w).filter(s => s.date >= todayStr && evAt(e, s.date, s.time));
      if (all.every(s => shown.has(s)) && hits.every(x => x.s.date >= todayStr)) out.push(e);
      else hits.forEach(x => out.push({ name: e.name, startDate: x.s.date, endDate: x.s.date }));
    });
    return xpEvLine(out);
  }
  function rowsOf(w) { return (w.added && (schedules[w.id] || []).length ? schedules[w.id] : _catalogRows[w.id] || schedules[w.id]) || []; }
  function infoOf(w) { return dataInfo[w.id] || _catalogInfo[w.id] || null; }
  const _appInfo = {};   // 앱 작품 id → show-info.json ({} = 받는 중이거나 없음)
  // 예매처 — 정보만 작품은 tickets{nol, ticketlink …}, 앱 작품은 show-info 의 official 에 같은 이름으로. 예전 한 칸짜리 url 도 읽는다
  const TICKET_SITES = { nol: 'NOL', ticketlink: '티켓링크', yes24: '예스24', interpark: '인터파크', melon: '멜론티켓', timeticket: '타임티켓' };
  function ticketLinks(info, off) {
    const t = { ...(off || {}), ...((info || {}).tickets || {}) };
    const list = Object.keys(TICKET_SITES).filter(k => t[k]).map(k => ({ label: TICKET_SITES[k], url: t[k] }));
    if (!list.length && info && info.url) list.push({ label: '예매처', url: info.url });
    return list;
  }
  function appInfoOf(w) {
    if (w.kind === 'data' || w.kind === 'extra') return {};
    if (!(w.id in _appInfo)) {
      _appInfo[w.id] = {};
      const url = ((getApps().find(a => a.id === w.id) || allPresets().find(p => p.id === w.id)) || {}).appUrl;
      if (url) fetch(url + 'show-info.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {})
        .then(j => { _appInfo[w.id] = j || {}; if (_srchSel) renderSearch();
          // 날짜 상세 첫 줄 공연장도 show-info 에서 — 처음 열 때 아직 못 받았으면 받은 뒤 다시 그린다
          if (j && j.venue && document.getElementById('ov-detail').classList.contains('open') && _customFormDs) openDay(_customFormDs, true);
          if (j && j.venue && _cfRec && _cfWork && _cfWork.id === w.id) renderCfSess(); }).catch(() => {});
    }
    return _appInfo[w.id];
  }
  function eventsOf(w) { return (infoOf(w) || {}).events || appEvents[w.id] || _catalogEvents[w.id] || []; }
  function renderSearch() {
    const box = document.getElementById('srch-results');
    if (!box) return;
    const qEl = document.getElementById('srch-q');
    // 안내 글 날짜 예시는 오늘(M/D) — 자정을 넘기면 renderSearch 가 다시 불려 바뀐다 (12/4)
    qEl.placeholder = `공연 · 배우 · 이벤트 · 날짜 (${+todayStr.slice(5, 7)}/${+todayStr.slice(8, 10)})`;
    const raw = (qEl.value || '').trim();
    const q = norm(raw);
    // 빈 칸이어도 전체 공연 목록을 보여 주니 달력은 접는다 (고른 공연 자세히도 마찬가지)
    if (_srchSel && currentView === 'cal') myCalOwn('srch:' + _srchSel.type + ':' + _srchSel.key);   // 탭 페이지를 보는 동안 늦게 온 정보로 다시 그려도 달력을 뺏지 않게
    document.getElementById('view-cal').classList.toggle('searching', !!q || !!_srchSel || !document.getElementById('home-search').hidden);
    const cat = catalog('all');
    // 공연은 끝난 것도 찾는다. 배우 옆에 붙이는 작품만 남은 공연으로 줄인다
    const live = w => { const r = rowsOf(w); return !r.length || r.some(s => s.date >= todayStr); };
    const works = cat.works;
    const actors = new Map([...cat.actors.entries()].map(([n, ws]) => [n, ws.filter(live)]));
    // 전용 페이지가 있는 작품만 '전용 페이지' 표시 — 정보만 작품은 따로 붙이지 않는다
    const kindTag = w => w.kind === 'data' ? '' : w.kind === 'extra' ? '기타' : '전용 페이지';
    // ♥ 없이 예매만 해서 달력에 들어온 작품 — 몇 회 예매했는지 (양도 제외)
    const att0 = Object.entries(getAttended());
    // 회차 기준 — 같은 회차 여러 장은 1 (11/29)
    const bookedOnly = w => getHearts().works.includes(w.id) ? 0
      : new Set(att0.flatMap(([ds, rs]) => rs.filter(r => r.appId === w.id && !r.transferred).map(r => ds + '|' + (r.time || '') + '|' + (r.showId || '')))).size;
    const nextOf = rows => rows.filter(s => s.date >= todayStr).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    // 공연 한 줄 — 검색 결과와 빈 칸일 때 전체 목록이 같이 쓴다
    // 목록은 한 장 판 안에 줄로만 나눈다 — 상자 29개가 쌓여 단조로웠다 (11/28, 보기 필터 창과 같은 모양)
    const fltList = a => a.length ? `<div class="flt-list">${a.join('')}</div>` : '';
    const newIds = newWorkIds();
    const workHit = w => `<button class="flt-hit" onclick="pickSearch('work','${w.id}')">
        <span class="flt-hit-name">${w.icon ? escHtml(w.icon) + ' ' : ''}${escHtml(w.fullName || w.name)}${getHearts().works.includes(w.id) ? ' <span class="flt-hit-heart">♥</span>' : ''}${newIds.includes(w.id) ? '<span class="flt-hit-new" aria-label="새 작품">N</span>' : ''}</span>
        <span class="flt-hit-sub">${[kindTag(w), !live(w) && '종료'].filter(Boolean).join(' · ')}</span>
        ${bookedOnly(w) ? `<span class="flt-hit-bk">🎫 예매 <span class="n">${bookedOnly(w)}</span></span>` : ''}
      </button>`;
    if (!q && !_srchSel) {
      const all = works.filter(w => w.kind !== 'extra').sort((a, b) => (a.fullName || a.name).localeCompare(b.fullName || b.name, 'ko'));   // '기타'는 묶음이라 뺀다 (검색으로는 나온다)
      const on = all.filter(live), ended = all.filter(w => !live(w));   // 끝난 공연은 접어 둔다
      // 공연 중 = 이미 막을 올림, 예정 = 첫 회차가 아직(회차가 없으면 예정). 예정은 개막이 빠른 순
      const first = w => rowsOf(w).reduce((m, r) => (!m || r.date < m ? r.date : m), '');
      const playing = on.filter(w => first(w) && first(w) <= todayStr);
      const soon = on.filter(w => !playing.includes(w)).sort((a, b) => (first(a) || '9999').localeCompare(first(b) || '9999'));
      const rq = getRecentQ();
      box.innerHTML = (rq.some(recentLabel) ? `<div class="srch-recent">${rq.map((x, i) => recentLabel(x) ? `<button class="srch-chip" onclick="useRecentQ(${i})">${escHtml(recentLabel(x))}<span class="x" onclick="event.stopPropagation();dropRecentQ(${i})">✕</span></button>` : '').join('')}<button class="clr" onclick="dropRecentQ(-1)">전체 삭제</button></div>` : '') +
        (all.length ? (playing.length ? `<div class="flt-sec">공연 중 ${playing.length}</div>` + fltList(playing.map(workHit)) : '') +
          (soon.length ? `<div class="flt-sec">공연 예정 ${soon.length}</div>` + fltList(soon.map(workHit)) : '') +
          (ended.length ? `<button class="srch-back" onclick="_srchEndedOpen=!_srchEndedOpen;renderSearch()">${_srchEndedOpen ? '지난 공연 접기 ▴' : `지난 공연 ${ended.length}개 ▾`}</button>` +
            (_srchEndedOpen ? fltList(ended.map(workHit)) : '') : '')
          : `<div class="hint" style="padding:8px 2px">${_catalogLoading ? '불러오는 중…' : '올라온 공연이 없어요'}</div>`);
      return;
    }
    let html = '';

    // 날짜 — 그날 회차 한 줄 (날짜만 / 작품 이름 + 날짜 같이 쓴다)
    // 누르면 그 작품 그 회차 — 예전엔 내 날짜 상세(openDay)가 열려 어느 줄을 눌러도 내가 예매한 작품만 보였다 (11/25)
    const dayHits = (ws, ds) => ws.flatMap(w => rowsOf(w).filter(s => s.date === ds).map(s => ({ w, s })))
      .sort((a, b) => (a.s.time || '').localeCompare(b.s.time || ''));
    const dayHd = ds => { const d = new Date(ds + 'T00:00:00'); return `${ds.slice(5).replace('-', '/')}(${DOW[d.getDay()]})`; };
    // 배우·작품 목록과 같은 세 줄 — 작품 이름 / 캐스트 / 이벤트(회색, 전체 이름). 내 표는 시각 아래 ● 예매 · ○ 미정 (12/6 B1)
    const dayRowA = (hits, ds) => { const att = (getAttended()[ds] || []); return hits.map(({ w, s }) => {
      const ev = eventsOf(w).filter(e => e.name && evAt(e, ds, s.time)).map(e => e.name);
      const rs = att.filter(r => recHit(r, w.id, s));
      return `<div class="srch-row srch-day" onclick="openEvSess('${w.id}','${ds}','${s.time || ''}','${s._showId || ''}',-1)">
            <span class="srch-dt"><span class="srch-time">${s.time || ''}</span>${rs.length ? sessMarkBox(rs, ds < todayStr) : ''}</span>
            <span class="srch-db"><span class="srch-name">${escHtml(w.icon || '')} ${escHtml(sessName(w, s))}</span>
            <span class="srch-sub">${castNW(w, s)}</span>${ev.length ? `<span class="srch-ev">${escHtml([...new Set(ev)].join(' · '))}</span>` : ''}</span>
          </div>`; }); };
    const dayRows = (hits, ds) => dayRowA(hits, ds).join('');
    // 내 일정 줄(12/6 B6) — 날짜 찾기 줄과 같은 세 줄: 시각(없으면 '종일', 아래 공연이면 ● 예매/○ 미정/회색 ○ 양도) | 아이콘 이름 '내 일정' / 출연 / 회색 장소·기간.
    // withDate: 이름 찾기 — 왼쪽 칸 맨 위에 날짜 'MM/DD(요)'. 누르면 내 일정 폼(고치기)
    const cuRow = (e, ds, withDate) => {
      const rs = customRs(e), past = (e.endDate || e.date) < todayStr, cast = castClean(e.cast).join(' · ');
      const gray = [e.place, e.endDate ? evMd(e.date) + '~' + evMd(e.endDate) : ''].filter(Boolean).join(' · ');
      return `<div class="srch-row srch-day srch-cu${withDate ? ' srch-cu-n' : ''}${withDate && past ? ' past' : ''}" onclick="openCustomForm('${ds}',${cfIdArg(e.id)})">
            <span class="srch-dt">${withDate ? `<span class="srch-time">${mdDow(e.date)}</span>` : ''}<span class="${withDate ? 'srch-cu-t' : 'srch-time'}">${escHtml(e.time || '종일')}</span>${rs ? sessMarkBox(rs, past) : ''}</span>
            <span class="srch-db"><span class="srch-name">${escHtml(customIcon(e))} ${escHtml(e.name)}${withDate ? '' : '<small class="srch-cu-tag">내 일정</small>'}</span>
            ${cast ? `<span class="srch-sub">${escHtml(cast)}</span>` : ''}${gray ? `<span class="srch-ev">${escHtml(gray)}</span>` : ''}</span>
          </div>`;
    };
    const ds = parseQueryDate(raw.replace(/\s+/g, ''));
    // 공연 정보를 받는 중이면 수를 세지 않는다 — 받는 사이 '공연 10' 이 '51' 로 바뀌었다(12/5 리뷰 A7). 다 받으면 showSearch 가 다시 그린다
    if (ds && _catalogLoading) html += `<div class="flt-sec">${dayHd(ds)}</div><div class="hint" style="padding:6px 2px">불러오는 중…</div>`;
    else if (ds) {
      const hits = dayHits(cat.works, ds);
      // 그날 내 일정도 시각 순으로 섞는다 — 기간 일정은 걸친 날마다. 같은 시각이면 허브 회차 먼저.
      // 양도한 공연도 회색 ○ 양도로 남긴다 — 이 목록의 허브 회차 줄도 양도한 표를 ○ 양도로 보여 준다(12/6 3차 9, 예전 B6 은 뺐다).
      // 작은 달력·그날 상자(myDayItems)는 '그날 내가 갈 곳'이라 허브 표·내 일정 모두 양도를 빼는 그대로
      const cus = customOn(getCustom(), ds).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      const rows = mergeByTime(hits.map(x => x.s.time || ''), dayRowA(hits, ds), cus.map(e => e.time || ''), cus.map(e => cuRow(e, ds)));
      html += `<div class="flt-sec">${dayHd(ds)}${hits.length ? ` 공연 ${hits.length}` : ''}</div>` +
        (rows || '<div class="hint" style="padding:6px 2px">이날은 공연이 없어요</div>');
    }
    // 작품 이름 + 날짜 ('나르치스 12/26', '날골 12월 26일') — 앞은 작품(별칭 포함), 뒤는 날짜 검색이 받는 모양 (리뷰 11/29 A6)
    // 이 작품 그날 회차만 보이고, 없으면 한 줄. 작품 추가 요청은 띄우지 않는다
    const wd = !ds && !_srchSel && (() => {
      const t = raw.split(/\s+/);
      for (let i = 1; i < t.length; i++) {
        const d2 = parseQueryDate(t.slice(i).join('')), nq = norm(t.slice(0, i).join(' '));
        if (!d2 || !nq) continue;
        const ws = works.filter(w => norm(w.name).includes(nq) || norm(w.fullName).includes(nq) || norm(w.alias).includes(nq));
        if (ws.length) return { ds: d2, ws };
      }
      return null;
    })();
    if (wd) {
      const hits = dayHits(wd.ws, wd.ds);
      box.innerHTML = hits.length ? `<div class="flt-sec">${dayHd(wd.ds)} 공연 ${hits.length}</div>` + dayRows(hits, wd.ds)
        : `<div class="flt-sec">${dayHd(wd.ds)}</div><div class="hint" style="padding:6px 2px">${_catalogLoading ? '찾는 중…' : '이날은 공연이 없어요'}</div>`;
      return;
    }

    // 자세히 — 고른 공연 하나 / 배우 한 명
    // 공연 하나 — 제목 오른쪽 하트로 달력에 넣고 뺀다
    const heart = w => { const on = getHearts().works.includes(w.id);
      return `<button class="srch-heart ln${on ? ' on' : ''}" title="${on ? '관심 빼기' : '관심 작품'}" aria-label="${on ? '관심 빼기' : '관심 작품'}"
        onclick="toggleHeart('${w.id}')">${HEART_SVG}</button>`; };
    const workCard = w => {
      const info = infoOf(w) || {};
      const ai = appInfoOf(w);   // 앱 작품은 그 앱의 show-info.json (처음 열 때 받아 온다)
      const rows = rowsOf(w);
      // 회차가 비어 있으면 한 번만 다시 받아 본다 (받지 못하면 그대로 — 끝없이 다시 그리지 않게)
      if (!rows.length && !_catalogLoading && !w.added && !_cardRetried.has(w.id)) {
        _cardRetried.add(w.id); _catalogTried.delete(w.id); ensureCatalog().then(() => { if (_srchSel) renderSearch(); });
      }
      const dates = rows.map(s => s.date).sort();
      const start = info.startDate || ai.startDate, end = info.endDate || ai.endDate;
      const period = start ? mdRange(start, end || start) : dates.length ? mdRange(dates[0], dates[dates.length - 1]) : '';   // '12/22~03/14' (12/6 B10, DESIGN.md 2절)
      // 배역 이름도 정보만 작품은 info.roles, 앱 작품은 show-info 의 roles
      // 공식 계정 · 예매처 — 정보만 작품은 official·url, 앱 작품은 show-info 의 official.{x, ticketlink …}
      const off = ai.official || {};
      const xUrl = info.official || off.x;
      const links = [xUrl && `<a class="srch-link" href="${xUrl}" target="_blank" rel="noopener">𝕏 공식 계정 ›</a>`,
                     ...ticketLinks(info, off).map(k => `<a class="srch-link" href="${k.url}" target="_blank" rel="noopener">🎟 ${k.label} ›</a>`)].filter(Boolean).join('');
      return `<div class="srch-card">
        <div class="srch-card-hd">
          <span class="srch-name">${escHtml(w.icon || '')} ${escHtml(w.fullName || w.name)}</span>${kindTag(w) === '전용 페이지' ? `<button class="srch-tag go" onclick="openAppFromSearch('${w.id}')">전용 페이지 ›</button>` : kindTag(w) ? `<span class="srch-tag">${kindTag(w)}</span>` : ''}
          <span class="srch-hd-right">${getHearts().works.includes(w.id) ? `<button class="srch-open" onclick="closeSearch();switchView('${w.id}')">탭 열기 ›</button>` : ''}${heart(w)}</span></div>
        <div class="srch-sub">${[info.venue || ai.venue, period].filter(Boolean).join(' · ')}</div>
        ${links ? `<div class="srch-links">${links}</div>` : ''}${rewatchRow(info, ai)}
        ${(() => { const shown = rows.filter(castPick(rows, { roles: info.roles || ai.roles })), ev = {};
          // 이벤트 줄은 배역 표 마지막 행으로(12/1 시안 C) — 목록을 먼저 만들어 거기서 셈한 이벤트(배우 칩으로 거른 회차·펼친 지난 회차 기준)를 받는다
          const list = sessList(shown.map(s => ({ w, s })), false, myCalBox(shown.map(s => ({ w, s }))), ev);
          return castChips(rows, { roles: info.roles || ai.roles }, ev.evl) + list; })()}
      </div>`;
    };
    // 고른 배우로 회차 거르기 — 같은 배역끼리는 '또는', 다른 배역끼리는 '그리고'.
    // 조성윤·유현석(한영범) + 김리현(류순호) → 조성윤-김리현, 유현석-김리현 회차
    // 이름이 같은 배역은 한 배역으로 친다 — 코러스처럼 한 회차에 여럿이 나오는 배역을 칸 여러 개(코러스·코러스…)로 적은 경우
    const roleGroup = (info, k) => ((info.roles || []).find(r => r.key === k) || {}).label || k;
    const castPick = (rows, info) => {
      if (!_srchActors.size) return () => true;
      // 여러 배역에 나오는 배우(샤이닝 이한솔: 융·쉐도우)는 배역 없이 '이 배우가 나오는 회차'로 — 배역마다 넣으면 융도 쉐도우도 이한솔인 회차를 찾아 0개였다(12/1)
      const rolesOf = {};
      rows.forEach(s => getActorFields(s).forEach(k => { if (_srchActors.has(s[k])) (rolesOf[s[k]] = rolesOf[s[k]] || new Set()).add(roleGroup(info, k)); }));
      const byRole = {}, multi = [];   // 배역(이름) → 그 배역에서만 나오는 고른 배우들
      Object.entries(rolesOf).forEach(([n, rs]) => { if (rs.size > 1) multi.push(n); else { const g = [...rs][0]; (byRole[g] = byRole[g] || new Set()).add(n); } });
      const roles = Object.keys(byRole);
      return s => roles.every(g => getActorFields(s).some(k => roleGroup(info, k) === g && byRole[g].has(s[k])))
        && multi.every(n => getActorFields(s).some(k => s[k] === n));
    };
    // 배우로 좁혀 보기 — 이 화면에서만. 관심·달력 필터와 상관없다
    // evl: 이벤트 행 오른쪽(.ml-evl) — 있으면 마지막 행 '이벤트'로 붙인다(작품 카드, 12/1 시안 C)
    const castChips = (rows, info, evl) => {
      const keys = [...new Set(rows.flatMap(s => getActorFields(s)))];
      const label = k => ((info.roles || []).find(r => r.key === k) || {}).label || '';
      // 이름이 같은 배역 칸은 한 줄로 합친다
      const byLabel = new Map();
      keys.forEach(k => {
        const id = label(k) || k;
        if (!byLabel.has(id)) byLabel.set(id, { label: label(k), names: [] });
        const g = byLabel.get(id);
        rows.forEach(s => { if (s[k] && !g.names.includes(s[k])) g.names.push(s[k]); });
      });
      const groups = [...byLabel.values()].filter(g => g.names.length);
      if (!groups.length && !evl) return '';
      return `<div class="srch-cast">${groups.map(g => `<div class="srch-cast-row">
          ${g.label ? `<span class="srch-cast-lbl">${g.label}</span>` : ''}
          ${g.names.map(n => `<button class="srch-chip${_srchActors.has(n) ? ' on' : ''}" onclick="toggleSrchActor('${jsq(n)}')">${escHtml(bareName(n))}</button>`).join('')}
        </div>`).join('')}${evl ? `<div class="srch-cast-row srch-ev-row"><span class="srch-cast-lbl">이벤트</span>${evl}</div>` : ''}</div>`;
    };
    // 회차 목록 — 달력에 넣지 않아도 본다. 지난 회차는 접어 둔다. withIcon: 배우 카드 — 켠 작품이 둘 이상이면 줄마다 작품 아이콘·이름
    // cal: myCalBox — 작은 달력(고른 날 상자 포함, 알약은 달력 머리줄 오른쪽). 목록은 날짜를 골라도 그대로.
    //   '목록'(달력 끔)이면 알약은 목록 위 한 줄 오른쪽, 그 줄 왼쪽은 지난 회차 단추 — 지난 회차가 없으면 '회차 N개'(12/1 시안 A·C).
    //   달력을 켜면 지난 회차 단추 줄은 달력 아래·목록 첫 줄 바로 위, 지난 회차가 없으면 줄째 없다.
    // evOut: 작품 카드 — 여러 회차에 이어 걸린 이벤트 줄(.ml-evl)을 목록 맨 위에 두지 않고 evOut.evl 로 돌려준다(배역 표 마지막 행, 12/1 시안 C)
    // 줄 모양: 날짜순 한 목록(12/3 — 배우 카드의 작품별 묶음(11/30 시안 B2)을 없앰). 목록 맨 위(.ml-run) 회색 한 줄에 여러 회차에 이어 걸린 이벤트와 기간
    // (작품마다 셈, 배우 카드에서 작품이 둘 이상이면 앞에 작품 아이콘).
    // 줄 = [날짜(하루 한 번, 요일 회색) | 시각(아래 내 표) | (작품 아이콘·이름) 캐스팅(아래 그 회차 이벤트 회색)]. 구분선은 날짜 사이에만
    const sessList = (items, withIcon, cal, evOut) => {
      if (!items.length) return '';
      const att = getAttended();
      const sorted = [...items].sort((a, b) => (a.s.date + (a.s.time || '')).localeCompare(b.s.date + (b.s.time || '')));
      const past = sorted.filter(x => x.s.date < todayStr);
      // 지난 회차는 오늘에 가까운 것부터 10개씩 더 펼친다
      const nPast = Math.min(_srchPastOpen, past.length), more = past.length - nPast;
      const show = past.slice(past.length - nPast).concat(sorted.filter(x => x.s.date >= todayStr));
      const evOn = (w, ds, time) => eventsOf(w).filter(e => e.name && evAt(e, ds, time)).map(e => e.name);
      // 이벤트 구간 — 한 작품의 회차(날짜순)에서 같은 이름이 이어진 회차(사이에 빠진 회차 없이) 둘 이상이면 기간으로 요약. 줄에는 늘 그 회차 이벤트 전부(12/1)
      // pre: 요약 칸 앞에 붙일 것 — 배우 카드에서 켠 작품이 둘 이상이면 작품 아이콘(12/3)
      const evRuns = (xs, pre) => {
        const runs = [];
        [...new Set(xs.flatMap(x => x.ev))].forEach(name => {
          let cur = null;
          xs.forEach((x, i) => {
            if (x.ev.includes(name)) { if (!cur) runs.push(cur = { name, xs: [] }); cur.xs.push(i); } else cur = null;
          });
        });
        const byRange = new Map();
        runs.filter(r => r.xs.length >= 2).forEach(r => {
          const a = xs[r.xs[0]].s.date, b = xs[r.xs[r.xs.length - 1]].s.date;
          const k = a === b ? evMd(a) : evMd(a) + '~' + evMd(b);   // 기간은 'MM/DD~MM/DD' 두 자리·붙여 쓰기(12/6 B10, 예전 '12/5–9')
          if (!byRange.has(k)) byRange.set(k, []); if (!byRange.get(k).includes(r.name)) byRange.get(k).push(r.name);
        });
        return [...byRange].map(([k, ns]) => `<span>${pre || ''}${escHtml(ns.join(' · '))} <small>${k}</small></span>`).join('');
      };
      // 한 목록, 날짜순(12/3 — 배우 카드도 작품별 묶음 대신). 이벤트 요약은 작품마다 그 작품 회차로 셈한다
      const xsAll = show.map(x => ({ ...x, ev: evOn(x.w, x.s.date, x.s.time) }));
      const byWork = [];
      xsAll.forEach(x => { let g = byWork.find(k => k.w.id === x.w.id); if (!g) byWork.push(g = { w: x.w, xs: [] }); g.xs.push(x); });
      // 배우 카드에서 (켠) 작품이 둘 이상이면 줄마다 작품 아이콘·이름, 요약 칸마다 작품 아이콘
      const multi = withIcon && new Set(items.map(x => x.w.id)).size > 1;
      let evl = byWork.map(({ w, xs }) => evRuns(xs, multi ? `<i>${escHtml(w.icon || '•')}</i>` : '')).join('');
      evl = evl ? `<div class="ml-evl">${evl}</div>` : '';
      // 작품 카드 — 배역 표 마지막 행으로. 달력 모드엔 행 없음(이벤트는 달력 막대로, 12/1)
      // 12/6 3차 5: 요약은 탭 페이지와 같은 규칙(xpEvLine — 같은 이름은 한 번, 날짜를 모두 모아 'MM/DD~MM/DD, MM/DD'). 예전엔 이어진 회차 둘 이상만이라 한 회차 날(01/28)이 빠졌다
      if (evOut && !withIcon) { if (!(cal && cal.mode)) evOut.evl = (evOut.evl || '') + evCardLine(xsAll); evl = ''; }
      const head = evl ? `<div class="ml-run">${evl}</div>` : '';
      let prevD = '';
      const sessRow = ({ w, s, ev }) => {
        // 여러 장이면 상태별 — 배우 페이지도 이 목록 (리뷰 11/29 B8: '미정'만 보이고 ×2 없었음)
        const rs = (att[s.date] || []).filter(x => recHit(x, w.id, s));
        const d1 = s.date !== prevD; prevD = s.date;   // 줄마다 그 회차 이벤트 전부(12/1) — 이어진 구간은 목록 맨 위/'이벤트' 행에도 요약
        return mlRow(w, s, ev, rs, d1, `openEvSess('${w.id}','${s.date}','${s.time || ''}','${s._showId || ''}',-1)`, multi);
      };
      // 목록 + 내 일정(12/1): 그날 이 카드 회차 줄 밑에 내 일정 줄(시각 순) — 이 카드 회차 기록은 빼고, 다른 작품 표엔 ● 예매/○ 미정.
      // 회차 없는 날의 내 일정은 넣지 않는다(겹치는지 보는 용도)
      // 12/5: 내 일정 줄은 한 줄 — 빈 날짜 칸에 ● 예매/○ 미정, 그날 첫 내 일정 줄 위에 점선(.ml-mf). 카드 회차와 섞여 보이던 것(이세헌 카드에 샤이닝·이한솔 줄)
      const mineOn = cal && myMine(), mineCtx = mineOn ? myDayCtx() : null, mineDone = new Set();
      const mineAfter = (h, xs, i) => {
        const ds = xs[i].s.date;
        if (!mineOn || (xs[i + 1] && xs[i + 1].s.date === ds) || mineDone.has(ds)) return h;
        mineDone.add(ds);
        const mine = myDayItems(ds, mineCtx).filter(x => !(x.rec && items.some(({ w, s }) => s.date === ds && recHit(x.rec, w.id, s))));
        return h + mine.map((x, k) => {
          const go = x.customId !== undefined ? `openCustomForm('${ds}',${cfIdArg(x.customId)})` : `openEvSess('${jsq(x.appId)}','${ds}','${jsq(x.time)}','${jsq(x.showId)}',-1)`;
          // 등록 작품이면 그날 상자처럼 그 회차 캐스팅·이벤트까지(12/1)
          const w = x.appId && mineCtx.works.find(k => k.id === x.appId);
          const s = w && rowsOf(w).find(r => r.date === ds && (r.time || '') === x.time && (!x.showId || !r._showId || r._showId === x.showId));
          const ev = s ? eventsOf(w).filter(e => e.name && evAt(e, ds, s.time)).map(e => e.name) : [];
          return `<div class="srch-row ml-b ml-mine${k ? '' : ' ml-mf'}" data-ds="${ds}" onclick="${go}"><span class="ml-d">${x.rs ? sessMarkBox(x.rs, ds < todayStr) : ''}</span><span class="ml-t">${escHtml(x.time || (x.customId !== undefined ? '종일' : ''))}</span>
            <span class="ml-c srch-sub"><span class="ml-mn"><i>${escHtml(x.icon)}</i>${escHtml(x.name)}</span>${s ? castNW(w, s) : ''}${ev.length ? `<em>${escHtml(ev.join(' · '))}</em>` : ''}</span></div>`;
        }).join('');
      };
      const pastBtns = `${more ? `<button class="srch-back" onclick="_srchPastOpen+=10;renderSearch()">${nPast ? `지난 회차 ${more}개 더 보기 <span class="srch-past-n">(${Math.min(10, more)}개)</span> ▾` : `지난 회차 ${past.length}개 ▾`}</button>` : ''}${nPast ? `<button class="srch-back" onclick="_srchPastOpen=0;renderSearch()">접기 ▴</button>` : ''}`;
      const calOn = cal && cal.mode;
      const hd = calOn ? (pastBtns ? `<div class="srch-list-hd"><div class="srch-past-btns">${pastBtns}</div></div>` : '')
        : past.length || cal ? `<div class="srch-list-hd"><div class="srch-past-btns">${pastBtns || (cal ? `<span class="srch-list-cnt">회차 ${show.length}개</span>` : '')}</div>${cal ? cal.btns : ''}</div>` : '';
      // 달력 모드(달력·+ 내 일정)는 달력과 그날 상자만 — 목록·지난 회차·이벤트 요약은 목록 모드에서(12/1, 이벤트는 달력 막대로)
      if (calOn) return `<div class="srch-sess">${cal.box}</div>`;
      return `<div class="srch-sess">
        ${hd}
        ${head}${xsAll.map((x, i) => mineAfter(sessRow(x), xsAll, i)).join('')}
      </div>`;
    };
    // 재관람 혜택(12/4) — 공식 계정 줄 바로 아래, 이벤트 행과 같은 모양. 한 번 정해지면 안 바뀌는 정보라 링크 옆에(배역 표는 바뀌는 캐스팅·이벤트만).
    // 정보만 작품: show 파일 rewatch { card:[{count,reward,short?}], images:['…'] } / 앱 작품: show-info rewatchCard.milestones. 재관람 할인율은 안 씀(12/4 사용자 — 도장 혜택과 섞여 헷갈림)
    // '공식 안내'는 공식 안내 이미지(사진 뷰어) — 링크로 나가지 않는다. 이미지 경로는 그 파일 기준(정보만 = shows/, 앱 = 앱 폴더)
    const rewatchRow = (info, ai) => {
      // 앱마다 칸 이름이 다르다(12/7): rewatchCard(fated·ripley…) · stampCard(나르치스) · rewatch(에버) · membershipCard(샤이닝), 횟수는 count 또는 at
      const rw = info.rewatch || {}, rc = ai.rewatchCard || ai.stampCard || ai.rewatch || ai.membershipCard || {};
      const ms = rw.card || rc.milestones || [];
      const base = info.rewatch ? 'shows/' : ((getApps().find(a => a.id === _srchSel.key) || allPresets().find(p => p.id === _srchSel.key)) || {}).appUrl || '';
      const imgs = (rw.images || rc.images || []).map(u => /^(https?:)?\//.test(u) ? u : base + u);
      if (!ms.length && !imgs.length) return '';
      window._rwImgs = imgs;
      return `<div class="srch-cast srch-rw"><div class="srch-cast-row srch-rw-row"><span class="srch-cast-lbl">재관람 혜택</span><div class="ml-evl">${
        ms.map(m => `<span><b>${m.count ?? m.at}회</b> ${escHtml(m.short || m.reward || '')}</span>`).join('')}${
        imgs.length ? `<button class="srch-rw-img" onclick="openPhotoViewer(window._rwImgs,0)">공식 안내</button>` : ''}</div></div></div>`;
    };
    // 배우 한 명 — 나오는 작품(아이콘)과 회차를 공연과 같은 목록으로
    // 작품이 둘 이상이면 머리의 작품 이름이 켜고 끄는 칩(12/3) — 끄면 그 작품 회차가 목록·작은 달력·그날 상자에서 빠진다.
    // 누르는 규칙은 toggleSrchWork (모두 → 그것만 → 더하고 빼기 → 하나 남은 것을 누르면 모두)
    const actorCard = (n, inWorks) => {
      _srchActorWorkIds = inWorks.map(w => w.id);
      const onWorks = inWorks.length > 1 ? inWorks.filter(w => !_srchOffWorks.has(w.id)) : inWorks;
      const shownWorks = onWorks.length ? onWorks : inWorks;
      const items = shownWorks.flatMap(w => rowsOf(w).filter(s => getActorFields(s).some(k => s[k] === n)).map(s => ({ w, s })));
      const on = getHearts().actors.includes(n);
      const wkChip = w =>
        `<button class="srch-chip srch-wk" aria-pressed="${shownWorks.includes(w)}" onclick="toggleSrchWork('${jsq(w.id)}')"><i>${escHtml(w.icon || '•')}</i>${escHtml(w.name || '')}</button>`;
      return `<div class="srch-card">
        <div class="srch-card-hd"><span class="srch-name">${actorLabel(n)}</span>
          ${inWorks.length > 1 ? inWorks.map(wkChip).join('') : `<span class="srch-sub">${inWorks.map(w => escHtml(`${w.icon || ''}${w.name}`)).join(' · ')}</span>`}
          <span class="srch-hd-right"><button class="srch-heart ln${on ? ' on' : ''}" title="${on ? '필터에서 빼기' : '필터에 넣기'}" aria-label="${on ? '필터에서 빼기' : '필터에 넣기'}"
            onclick="toggleActorHeart('${n.replace(/'/g, "\\'")}')">${HEART_SVG}</button></span></div>
        ${sessList(items, true, myCalBox(items, true)) || '<div class="srch-sub">앞으로 회차 없음</div>'}
      </div>`;
    };
    const esc = jsq;
    if (_srchSel) {
      const back = `<button class="srch-back" onclick="backSearch()">‹ 목록</button>`;
      const w = _srchSel.type === 'work' && works.find(x => x.id === _srchSel.key);
      const a = _srchSel.type === 'actor' && actors.get(_srchSel.key);
      if (w || a) { box.innerHTML = back + (w ? workCard(w) : actorCard(_srchSel.key, a)); if (_srchFlash) srchFlashKeep(); return; }
      _srchSel = null;   // 관심을 빼서 목록에서 사라진 경우 — 목록으로 돌아간다
    }

    // 목록 — 이름만 한 줄씩
    const ws = works.filter(w => norm(w.name).includes(q) || norm(w.fullName).includes(q) || norm(w.alias).includes(q)).slice(0, 6);
    if (ws.length) html += `<div class="flt-sec">공연</div>` + fltList(ws.map(workHit));
    const as = [...actors.entries()].filter(([n]) => norm(n).includes(q)).sort((a, b) => a[0].localeCompare(b[0], 'ko')).slice(0, 10);
    if (as.length) html += `<div class="flt-sec">배우</div>` + fltList(as.map(([n, inWorks]) =>
      `<button class="flt-hit" onclick="pickSearch('actor','${esc(n)}')">
        <span class="flt-hit-name">${actorLabel(n)}</span>
        <span class="flt-hit-sub">${inWorks.length ? inWorks.map(w => `<span title="${escHtml(w.name)}">${escHtml(w.icon || w.name)}</span>`).join(' ') : '남은 공연 없음'}</span>
      </button>`));

    // 이벤트 — 이름에 걸린 것 중 아직 안 끝난 것. 누르면 그 작품 자세히. 설명은 안 본다(12/6 B8 — '커튼콜'에 설명에만 커튼콜이 든 특전이 섞였다)
    const md = s => s.slice(5).replace('-', '/');
    // 같은 작품의 같은 이름(스페셜 커튼콜 등)은 한 줄로 묶고 날짜를 이어 쓴다
    const evWhen = e => md(e.startDate) + (e.endDate && e.endDate !== e.startDate ? '~' + md(e.endDate) : '') + (e.times && e.times.length ? ' ' + e.times.join('·') : '');
    const evFirst = e => e.startDate + ((e.times || [''])[0]);
    const evMap = new Map();
    // 검색어가 날짜면 건너뛴다 — 설명 글에 '12/5'가 들어 있는 이벤트만 글자로 걸려 나왔다(12/5). 그날 이벤트는 회차 줄에 이미 있다
    if (!ds) works.forEach(w => eventsOf(w)
      .filter(e => e.name && (e.endDate || e.startDate) >= todayStr && norm(e.name).includes(q))
      .forEach(e => { const k = w.id + '|' + e.name; if (!evMap.has(k)) evMap.set(k, { w, name: e.name, list: [] }); evMap.get(k).list.push(e); }));
    const evs = [...evMap.values()].map(g => (g.list.sort((a, b) => evFirst(a).localeCompare(evFirst(b))), g))
      .sort((a, b) => evFirst(a.list[0]).localeCompare(evFirst(b.list[0])));   // 자르지 않는다 — 12개에서 잘려 마하고니 커튼콜이 빠졌었다
    _evGroups = evs;
    // 공연 정보를 받는 중이면 이벤트는 '불러오는 중…' — 받은 작품 것만 보여 일부만 나왔다(12/6 3차 4, 날짜 찾기와 같게). 다 받으면 다시 그린다
    if (!ds && _catalogLoading) {
      html += `<div class="flt-sec">이벤트</div><div class="hint srch-ev-wait" style="padding:6px 2px">불러오는 중…</div>`;
      if (!_srchEvWait) { _srchEvWait = true; _catalogLoading.then(() => { _srchEvWait = false; renderSearch(); }, () => { _srchEvWait = false; }); }
    }
    else if (evs.length) html += `<div class="flt-sec">이벤트</div>` + fltList(evs.map(({ w, name, list }, gi) =>
      // 작품 먼저 두 줄 — 1줄 작품, 2줄 이벤트 이름 · 날짜 (12/6, 다른 목록처럼 작품 먼저)
      `<button class="flt-hit flt-ev" onclick="openEvGroup(${gi})">
        <span class="flt-hit-name">${w.icon ? escHtml(w.icon) + ' ' : ''}${escHtml(w.name)}</span>
        <span class="flt-hit-sub"><span class="flt-ev-n">${escHtml(name)}</span> · ${list.slice(0, 4).map(evWhen).join(' · ')}${list.length > 4 ? ` 외 ${list.length - 4}회` : ''}</span>
      </button>`));
    // 내 일정 — 이름에 걸린 것(12/6 B6). 다가오는 것 먼저(날짜 순), 지난 것은 뒤에 최근 것부터(흐리게). 양도한 공연도 회색 ○ 양도로 나온다
    if (!ds) {
      const cu = getCustom().filter(e => e.name && e.date && norm(e.name).includes(q)), up = e => (e.endDate || e.date) >= todayStr;
      const key = e => e.date + (e.time || '');
      const list = cu.filter(up).sort((a, b) => key(a).localeCompare(key(b))).concat(cu.filter(e => !up(e)).sort((a, b) => key(b).localeCompare(key(a))));
      if (list.length) html += `<div class="flt-sec">내 일정</div>` + list.map(e => cuRow(e, e.date, true)).join('');
    }

    // 결과 없음 — 작품 추가 요청은 작품 이름을 찾은 것 같을 때만. 이벤트 이름 같은 말(커튼콜·무대인사 …)이면 빈 줄 한 줄만(12/6 3차 15)
    box.innerHTML = html || `<div class="hint" style="padding:8px 2px">${_catalogLoading ? '찾는 중…' : '찾는 결과가 없어요'}</div>` +
      (_catalogLoading || looksLikeEvent(raw) ? '' : `<button class="set-btn" style="margin-top:6px" onclick="openRequestForm(document.getElementById('srch-q').value.trim())">✉️ 이 작품 추가 요청하기</button>`);
  }
  let _srchEvWait = false;   // 이벤트 '불러오는 중…' 뒤 다시 그리기를 한 번만 걸어 둔다
  // 이벤트 이름에 흔히 드는 말 — 이런 말로 찾았는데 없으면 '작품 추가 요청'이 엉뚱하다. 애매하면(이 말이 없으면) 요청 단추를 그대로 둔다
  const EV_WORDS = /커튼\s*콜|무대\s*인사|이벤트|특전|사인회|하이\s*터치|럭키\s*드로우|드로우|기프트|증정|추첨|굿즈|포토\s*(카드|존|타임)|토크|스페셜|위크|데이$|막공|첫공|막\s*공연|첫\s*공연|생일|기념|당첨|쿠폰|할인/;
  const looksLikeEvent = t => EV_WORDS.test(String(t || ''));
  // 배우 ♡ 필터에 넣기(나오는 작품도 달력에) / ♥ 필터에서 빼기
  async function toggleActorHeart(name) {
    if (getHearts().actors.includes(name)) unheartActor(name);
    else await heartActor(name);
    renderSearch();
  }
  // ♡ 달력에 넣기 / ♥ 빼기 — 앱 작품은 앱 추가·삭제와 같다
  async function toggleHeart(id) {
    if (!getHearts().works.includes(id)) { await heartWork(id); renderSearch(); return; }
    unheartWork(id);
    renderSearch();
  }
  // 찾기에서 회차를 누르면 바로 예매 입력 — 앱 작품은 그 앱의 회차 화면, 정보만·기타는 허브의 예매 기록 창
  // 찾기 자세히의 '전용 페이지 ›' — 그 작품 탭으로. 안 넣은 작품은 ♥ 없이 잠깐 넣어 임시 탭으로 연다(11/18)
  async function openAppFromSearch(id) {
    if (!getApps().some(a => a.id === id)) { if (!(await addPresetById(id, true))) return; renderFrames(); }
    closeSearch();
    if (currentView !== id) switchView(id);
  }
  // 회차 창의 '전용 페이지 ›' — 찾기의 예전 길(안 넣은 작품은 ♥ 없이 잠깐 넣어 그 회차로)
  async function openAppAt(id, ds, time) {
    const app = getApps().find(a => a.id === id), preset = allPresets().find(p => p.id === id);
    if (app && canJump(app)) { closeSearch(); jumpToApp(id, ds, time, (getAttended()[ds] || []).some(r => r.appId === id)); return; }
    if (!app && preset && preset.appUrl && preset.deepLink !== false && await addPresetById(id, true)) { renderFrames(); closeSearch(); jumpToApp(id, ds, time); return; }
    const url = (app || preset || {}).appUrl;
    if (url) window.open(url + (url.includes('?') ? '&' : '?') + `date=${encodeURIComponent(ds)}&time=${encodeURIComponent(time)}`, '_blank');
  }
  // rid: 고칠 표 (회차 자세히 창의 표 줄 '수정 ›') · 'new' 새 표(창 아래 '+ 예매 기록', 12/6) — 없으면 그 회차 첫 장 / 새 기록
  async function sessTap(id, ds, time, showId, rid) {
    const app = getApps().find(a => a.id === id);
    const preset = allPresets().find(p => p.id === id);
    // 정보만·기타는 허브의 예매 창 — 달력에 넣는 건 저장할 때
    if ((app || preset || {}).kind === 'data' || (app || {}).kind === 'extra') { openExtraRec(ds, time, id, showId, rid); return; }
    await loadSeatPlans();
    if (hubRecOk(app || preset)) { openExtraRec(ds, time, id, '', rid); return; }   // 찾기는 닫지 않는다 — 기록 창 뒤가 첫 화면으로 바뀌었다 (12/5). 닫으면 afterExtraRec 이 찾기를 다시 그린다
    if (app && canJump(app)) { closeSearch(); jumpToApp(id, ds, time, !!rid && rid !== 'new'); return; }   // 'new'(+ 예매 기록)는 수정 창이 아니라 그 회차로
    // 아직 안 넣은 전용 페이지 — 새 창으로 튀지 않게 ♥ 없이 잠깐 넣어 허브 안 탭으로 연다(11/18). 기록을 남기면 예매 회차만 달력에 남는다
    if (!app && preset && preset.appUrl && preset.deepLink !== false && await addPresetById(id, true)) { renderFrames(); closeSearch(); jumpToApp(id, ds, time); return; }   // 넣은 직후엔 틀(iframe)이 아직 없다
    const url = (app || preset || {}).appUrl;
    if (url) window.open(url + (url.includes('?') ? '&' : '?') + `date=${encodeURIComponent(ds)}&time=${encodeURIComponent(time)}`, '_blank');
  }

  // 한 작품에서 켜고 끈다. 전부 꺼도 이름은 남긴다 — ✕ 로만 뺀다
  function setFilterActorWork(name, appId) {
    const f = getFilter();
    const k = offKey(appId, name);
    if (f.off.includes(k)) f.off = f.off.filter(x => x !== k); else f.off.push(k);
    saveFilter(f);
    renderActorFilters(); renderCalendar();
  }
  let _filterDoneOpen = null;   // (예전 필터 창) openFilter 가 아직 지운다

  function deleteApp(id) {
    if (!confirm('목록에서 지울까요?')) return;
    dropApp(id);   // 필터에 남은 그 작품 항목까지 치운다
    { const h = getHearts(); saveHearts({ ...h, works: h.works.filter(x => x !== id) }); }
    renderTabs();
    renderFrames();
    renderSettingsAppList();
    renderActorFilters();
    renderCalendar();
  }

