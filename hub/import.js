  // 실험실: 다른 앱 기록 CSV 가져오기, 일정 붙여넣기, #add= 링크 — index.html 에서 옮김. 순서: hub/README.md
  // ── 다른 앱 기록 가져오기 (CSV: 제목,일시,출연,장소,좌석,금액,구매처,리뷰/메모 열) ──
  // 줄마다: ① mu:di 작품 + 같은 날짜·시간 회차 → 그 회차 예매 기록  ② 그 밖(다른 시즌·없는 작품) → 🎭 공연 내 일정
  // 가져온 줄은 키(제목|일시)로 기억한다 — 다시 가져와도 겹치지 않고, 지운 것은 저절로 되살리지 않는다
  const IMPORT_KEY = HUB_NS + 'import_csv';
  const APP_IMPORT_OK = ['app_ikkisup'];   // 좌석표를 못 읽어도 앱 기록에 넣는 앱 (기록 모양을 직접 확인한 것)
  let _imp = null;
  // 전용 앱 좌석표(앱 옆 seating.json) — 있으면 그 앱 기록에 바로 넣는다 (11/19: 이끼숲만 → 좌석표 있는 전용 앱 모두)
  // 좌석표가 있는 앱은 모두 같은 틀에서 만든 것이라 기록 모양이 같다. 앱마다 다른 건 층(샤이닝은 구역)·열·번호 범위뿐
  const _seatPlans = {};   // 앱 id → [{ name:'1층', rows:{ A: 끝번호 } }] 또는 null(없음)
  async function loadSeatPlans() {
    const todo = allPresets().concat(getApps()).filter(p => p.kind !== 'data' && p.scheduleUrl && /schedule\.json/.test(p.scheduleUrl) && !(p.id in _seatPlans));
    await Promise.all(todo.map(async p => {
      _seatPlans[p.id] = null;
      try {
        const d = await fetch(p.scheduleUrl.replace(/schedule\.json(\?.*)?$/, 'seating.json'), { cache: 'no-cache' }).then(r => r.ok ? r.json() : null);
        if (!d || !Array.isArray(d.floors)) return;
        const plan = [];
        d.floors.forEach(f => {
          const name = String(f.name || '').replace(/\s*\(.*$/, '');   // '1층 (M~R)' → '1층'
          let fl = plan.find(x => x.name === name); if (!fl) plan.push(fl = { name, rows: {} });
          (f.rows || []).forEach(r => {
            const ends = [r.last, ...['l', 'm', 'r', 'merged'].map(k => (r[k] || [])[1]), ...(r.segments || []).map(g => g[2])].filter(v => typeof v === 'number');
            if (r.row != null && ends.length) fl.rows[String(r.row).toUpperCase()] = Math.max(...ends);
          });
        });
        if (plan.length) _seatPlans[p.id] = plan;
      } catch (e) {}
    }));
  }
  const impAppOk = w => !!_seatPlans[w.id] || APP_IMPORT_OK.includes(w.id);
  // 읽은 좌석 → 그 앱의 층·열·번. 앱 좌석표에 없는 자리는 좌석 칸에 넣지 않는다(bad → 원문을 메모에)
  function impAppSeat(seat, plan) {
    const none = { seatFloor: null, seatZone: null, seatNumber: null, left: '' };
    if (!seat) return none;
    if (!plan) return { seatFloor: seat.seatFloor ? seat.seatFloor + '층' : null, seatZone: seat.seatRow || seat.seatZone || null,
      seatNumber: seat.seatNumber ?? null, left: seat.seatRow ? seat.seatZone + '구역' : '' };
    const num = seat.seatNumber, fit = (fl, row) => fl && fl.rows[row] && num >= 1 && num <= fl.rows[row];
    const U = v => String(v || '').toUpperCase();
    if (seat.seatRow) {   // 'B구역 3열 5번' — 구역이 곧 그 앱의 층 칸인 앱(샤이닝)
      const zf = plan.find(f => f.name === U(seat.seatZone) + '구역');
      if (fit(zf, U(seat.seatRow))) return { seatFloor: zf.name, seatZone: U(seat.seatRow), seatNumber: num, left: '' };
    }
    const row = U(seat.seatRow || seat.seatZone), left = seat.seatRow ? seat.seatZone + '구역' : '';
    if (seat.seatFloor) {
      const fl = plan.find(f => f.name === seat.seatFloor + '층');
      return fit(fl, row) ? { seatFloor: fl.name, seatZone: row, seatNumber: num, left } : { ...none, bad: true };
    }
    const cand = plan.filter(f => fit(f, row));
    if (!cand.length) return { ...none, bad: true };
    // 층을 안 적었고 같은 열이 여러 층에 있으면 층은 비운다
    return { seatFloor: cand.length === 1 ? cand[0].name : null, seatZone: row, seatNumber: num, left };
  }
  function parseCsv(text) {
    const rows = [], t = text.replace(/^\uFEFF/, '');
    let row = [], cell = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  const noSpace = t => (t || '').replace(/\s+/g, '');
  const impShowName = t => t.replace(/^뮤지컬\s*/, '').replace(/[〈〉<>]/g, '');   // 🎭 일정에 적는 이름
  const impNorm = t => (t || '').normalize('NFKC').replace(/^뮤지컬\s*/, '').replace(/[〈〉<>《》「」\[\]()\s.,:·!?'"-]/g, '').toLowerCase();
  // 좌석: 'A16' → A열 16번, '1층 B구역 2열 7번' → 구역·열·번, 못 읽으면 null (원문은 메모에)
  function impSeat(raw) {
    const t = (raw || '').trim(); if (!t) return null;
    let m = t.match(/^([A-Za-z]{1,2})\s*(\d{1,3})$/);
    if (m) return { seatZone: m[1].toUpperCase(), seatNumber: +m[2] };
    m = t.match(/(?:(\d+)층\s*)?([A-Za-z가-힣]+)구역\s*(\d+)열\s*(\d+)번?$/);
    if (m) return { ...(m[1] ? { seatFloor: m[1] } : {}), seatZone: m[2], seatRow: m[3], seatNumber: +m[4] };
    m = t.match(/^([A-Za-z]|\d+)열\s*(\d+)번?$/);
    if (m) return { seatZone: m[1], seatNumber: +m[2] };
    m = t.match(/^(\d+)층\s*([A-Za-z]|\d+)열\s*(\d+)번?$/);   // '1층 C열 7번'
    if (m) return { seatFloor: m[1], seatZone: m[2].toUpperCase(), seatNumber: +m[3] };
    return null;
  }
  // ── 일정 붙여넣기 (JSON 글) ── 공연 일정만. 읽은 뒤에는 CSV 가져오기와 같은 길(미리보기 → 회차 예매 기록 / 🎭 내 일정)로 넣는다 (11/19)
  const PASTE_EX = `[
  { "name": "나르치스와 골드문트", "date": "2026-12-26", "time": "15:00",
    "place": "예스24스테이지 1관", "seat": "C열 7번", "price": 55000, "memo": "첫공 주간" },
  { "이름": "레미제라블", "날짜": "2027-01-10", "시간": "14:00" }
]`;
  // 항목 이름은 영어·한글 둘 다 받는다
  const PASTE_F = {
    name: ['name', 'title', 'show', '제목', '이름', '공연', '공연명', '작품', '작품명'],
    date: ['date', 'datetime', '날짜', '일자', '일시', '공연일'],
    time: ['time', '시간', '시각', '공연시간'],
    place: ['place', 'venue', 'theater', '장소', '극장', '공연장'],
    seat: ['seat', '좌석', '자리'],
    price: ['price', 'cost', '금액', '가격', '티켓가'],
    cast: ['cast', 'actors', '출연', '캐스트', '캐스팅', '배우'],
    vendor: ['vendor', 'site', '구매처', '예매처'],
    memo: ['memo', 'note', 'notes', 'comment', '메모', '리뷰', '비고'],
    status: ['status', '상태', '예매'],
  };
  function pasteWhen(dv, tv) {
    const d = String(dv ?? ''), m = d.match(/(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
    if (!m) return null;
    const ds = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`, chk = new Date(ds + 'T00:00:00');
    if (isNaN(chk) || chk.getMonth() + 1 !== +m[2] || chk.getDate() !== +m[3]) return null;
    // 시간은 시간 칸 먼저, 없으면 날짜 뒤에 붙은 것('2026-12-26 15:00', '…T15:00')
    const t = String(tv ?? '').trim() || d.slice(m.index + m[0].length);
    const tm = t.match(/(\d{1,2})\s*(?::|시)\s*(\d{1,2})?/);
    if (!tm) return { ds, time: '' };
    let h = +tm[1]; const mi = +(tm[2] || 0);
    if (/오후|pm/i.test(t) && h < 12) h += 12;
    if (/오전|am/i.test(t) && h === 12) h = 0;
    if (h > 23 || mi > 59) return { ds, time: '' };
    return { ds, time: String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') };
  }
  // 글 → 가져오기 줄(CSV 와 같은 열 이름). 못 읽은 항목은 errs 에 몇 번째·왜
  function parsePaste(text) {
    let t = (text || '').replace(/^\uFEFF/, '').trim();
    const f = t.match(/```(?:json)?\s*([\s\S]*?)```/i); if (f) t = f[1].trim();      // AI 가 준 ```json 묶음
    t = t.replace(/[\u201C\u201D\u201E]/g, '"').replace(/[\u2018\u2019]/g, "'")       // 휴대폰이 바꾼 둥근 따옴표
         .replace(/,\s*([\]}])/g, '$1');                                              // 끝에 남은 쉼표
    if (!t) return { fail: '붙여넣은 글이 없어요' };
    let data;
    try { data = JSON.parse(t); } catch (e) { return { fail: 'JSON 으로 읽지 못했어요 · 괄호·따옴표·쉼표를 확인해 주세요 (' + e.message + ')' }; }
    if (isObj(data)) data = Object.values(data).find(Array.isArray) || [data];        // { "schedules": [...] } 또는 한 건
    if (!Array.isArray(data)) return { fail: '일정 목록( [ … ] )이 아니에요' };
    const rows = [], errs = [];
    data.forEach((o, i) => {
      if (!isObj(o)) { errs.push(`${i + 1}번째: 항목 모양( { … } )이 아니에요`); return; }
      const low = Object.fromEntries(Object.entries(o).map(([k, v]) => [k.trim().toLowerCase(), v]));
      const get = f => { const k = PASTE_F[f].find(k => low[k] !== undefined && low[k] !== null && low[k] !== ''); return k === undefined ? '' : low[k]; };
      const str = v => (Array.isArray(v) ? v.join(', ') : String(v ?? '')).trim();
      const name = str(get('name'));
      if (!name) { errs.push(`${i + 1}번째: 이름(name)이 없어요`); return; }
      const w = pasteWhen(get('date'), get('time'));
      if (!w) { errs.push(`${i + 1}번째 ${name}: 날짜(date)를 읽지 못했어요 · 2026-12-26 처럼 적어 주세요`); return; }
      const price = String(get('price')).replace(/[^\d.]/g, '');
      rows.push({ '제목': name, '일시': w.ds + (w.time ? ' ' + w.time : ''), _ds: w.ds, _time: w.time,
        '출연': str(get('cast')), '장소': str(get('place')), '좌석': str(get('seat')), '금액': price, '구매처': str(get('vendor')), '리뷰/메모': str(get('memo')),
        // "status": "미정" — 볼지 고민 중 (11/20)
        // "status": "양도" — 남에게 넘긴 표 (12/5, 내 일정으로 들어갈 때만 양도로 남는다)
        _sold: /양도|transferred/i.test(str(get('status'))),
        _tent: /미정|고민|maybe|tentative|undecided/i.test(str(get('status'))) || get('status') === false });
    });
    return { rows, errs };
  }
  // ── 링크로 일정 받기 (숨은 기능) ── 주소 끝 #add=<일정 JSON> 으로 열면 붙여넣기 미리보기를 띄운다 (11/19)
  // 보내는 쪽: 허브주소 + '#add=' + encodeURIComponent(JSON.stringify(일정목록))  (base64url 도 받는다)
  // 저절로 저장하지 않는다 — 미리보기에서 '가져오기'를 눌러야 들어간다. 띄운 뒤에는 주소에서 지운다(새로 고침에 다시 안 뜨게)
  function hashAddText() {
    const m = location.hash.match(/^#add=(.*)$/s);
    if (!m) return null;
    let raw = m[1], t = raw;
    try { t = decodeURIComponent(raw); } catch (e) {}
    if (!/^\s*[\[{`]/.test(t)) {   // JSON 으로 시작하지 않으면 base64url 로 본다
      try {
        const b = atob(raw.replace(/-/g, '+').replace(/_/g, '/'));
        t = new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)));
      } catch (e) {}
    }
    return t;
  }
  async function takeHashAdd() {
    const t = hashAddText();
    if (t === null) return;
    history.replaceState(null, '', location.pathname + location.search);
    closeOverlays();
    openSettings();
    if (document.getElementById('set-lab').hidden) toggleLab();
    openPaste();
    document.getElementById('paste-text').value = t;
    await readPaste();
    document.getElementById('set-import').scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', takeHashAdd);
  function toggleLab() {
    const box = document.getElementById('set-lab');
    box.hidden = !box.hidden;
    document.getElementById('lab-arrow').textContent = box.hidden ? '▾' : '▴';
    if (box.hidden) { _imp = null; document.getElementById('set-import').innerHTML = ''; }
  }
  function openPaste() {
    _imp = null;
    document.getElementById('set-import').innerHTML = `<div class="rs-box imp">
      <b>일정 붙여넣기</b>
      <div class="imp-note">공연 일정을 JSON 글로 붙여넣어요. 이름·날짜만 있으면 되고, 넣기 전에 한 번 보여 드려요.</div>
      <textarea class="imp-paste" id="paste-text" placeholder='[ { "name": "공연 이름", "date": "2026-12-26", "time": "15:00" } ]'></textarea>
      <details class="imp-ex"><summary>형식 보기</summary><pre>${escHtml(PASTE_EX)}</pre>
        <div>쓸 수 있는 항목 — name 이름 · date 날짜 · time 시간 · place 장소 · seat 좌석 · price 금액 · cast 출연 · memo 메모 (한글 이름도 돼요)</div>
        <button onclick="copyTransferText(PASTE_EX, '📋 예시를 복사했어요')">예시 복사</button></details>
      <div class="imp-err" id="paste-err"></div>
      <div class="rs-btns"><button class="pri" onclick="readPaste()">확인</button><button onclick="document.getElementById('set-import').innerHTML=''">취소</button></div></div>`;
  }
  async function readPaste() {
    const P = parsePaste(document.getElementById('paste-text').value), err = document.getElementById('paste-err');
    if (P.fail || !P.rows.length) { err.innerHTML = escHtml(P.fail || '넣을 수 있는 일정이 없어요') + (P.errs || []).map(e => '<br>' + escHtml(e)).join(''); return; }
    toast('공연 정보를 맞춰 보는 중…');
    await ensureCatalog(); await loadSeatPlans();
    // 직접 적은 일정이라 기간은 전체부터
    _imp = { rows: P.rows, errs: P.errs, paste: true, range: 'all', from: '', to: '', take: { match: true, show: true, again: false } };
    renderImport();
  }
  function pickImport(input) {
    const f = input.files && input.files[0]; input.value = '';
    if (!f) return;
    const rd = new FileReader();
    rd.onload = async () => {
      const rows = parseCsv(rd.result), head = rows[0] || [];
      const col = n => head.indexOf(n);
      if (col('제목') < 0 || col('일시') < 0) { toast('가져올 수 없는 파일이에요 · 제목·일시 열이 있는 CSV 가 필요해요'); return; }
      toast('공연 정보를 맞춰 보는 중…');
      await ensureCatalog(); await loadSeatPlans();
      _imp = { rows: rows.slice(1).filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()]))),
        range: 'year', from: '', to: '', take: { match: true, show: true, again: false } };
      renderImport();
    };
    rd.readAsText(f, 'utf-8');
  }
  // ── 빈 좌석·가격 채우기 (12/8) ── 좌석 없이 적어 둔 표가 있는 회차에 좌석·가격이 있는 줄이 오면 그 표에 채운다
  // 좌석이 비었다 = 기록 창 좌석 칸(열·번)이 비었다. 층만 있는 표도 빈 좌석으로 본다(층은 비었을 때만 채운다)
  const impBlank = v => v == null || v === '';
  const impSeatEmpty = t => impBlank(t.seatZone) && impBlank(t.seatRow) && impBlank(t.seatNumber);
  // 이 줄로 채울 수 있는 것 — 좌석(그 작품 기록 모양대로)·가격. 좌석표에 없는 자리는 채우지 않는다(새 표라면 메모로 갈 것). 없으면 null
  function impFillOf(r, w) {
    const seat = impSeat(r['좌석']), price = Math.round(parseFloat(r['금액'])) || null;
    let st = null;
    if (seat && w.kind === 'data') st = { ...seat };
    else if (seat) { const a = impAppSeat(seat, _seatPlans[w.id]); if (!a.bad && !impSeatEmpty(a)) st = { seatFloor: a.seatFloor, seatZone: a.seatZone, seatNumber: a.seatNumber }; }
    return st || price ? { seat: st, price } : null;
  }
  const impSameSeat = (t, st) => !!st && !impSeatEmpty(t) && ['seatZone', 'seatRow', 'seatNumber'].every(k => String(t[k] ?? '').toUpperCase() === String(st[k] ?? '').toUpperCase());
  // 한 줄을 어디에 넣을지 정한다 — 넣지는 않는다
  function impPlan() {
    const led = jget(IMPORT_KEY, {}), works = catalog('all').works.filter(w => w.kind !== 'extra');
    const byName = works.map(w => [impNorm(w.fullName || w.name), w]).concat(works.map(w => [impNorm(w.name), w]));
    const custom = getCustom(), att = getAttended();
    const out = { empty: 0, out: 0, list: [] };
    const claimed = new Set(), hitN = {};   // 채울 표는 줄 순서대로 한 장씩 / 회차마다 좌석·가격 있는 줄 수
    const y0 = todayStr.slice(0, 4);
    for (const r of _imp.rows) {
      if (!r['제목']) { out.empty++; continue; }
      let ds = r._ds, time = r._time || '';   // 붙여넣은 일정은 날짜·시간을 이미 읽어 두었다
      if (!ds) {
        const m = (r['일시'] || '').match(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일.*?(\d{1,2}):(\d{2})/);
        if (!m) { out.empty++; continue; }
        ds = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; time = `${m[4].padStart(2, '0')}:${m[5]}`;
      }
      const R = _imp.range;
      if ((R === 'future' && ds < todayStr) || (R === 'year' && ds.slice(0, 4) < y0) ||
          (R === 'custom' && ((_imp.from && ds.slice(0, 7) < _imp.from) || (_imp.to && ds.slice(0, 7) > _imp.to)))) { out.out++; continue; }
      const key = r['제목'] + '|' + r['일시'];
      const n = impNorm(r['제목']);
      let w = (byName.find(([k]) => k === n) || [])[1];
      if (!w) { const c = [...new Set(byName.filter(([k]) => k && (k.includes(n) || n.includes(k))).map(x => x[1]))]; if (c.length === 1) w = c[0]; }
      // 시간을 안 적었어도 그날 회차가 하나뿐이면 그 회차로
      const day = w ? rowsOf(w).filter(x => x.date === ds) : [];
      const s = time ? day.find(x => (x.time || '') === time) || null : day.length === 1 ? day[0] : null;
      if (s && !time) time = s.time || '';
      let kind = s ? 'match' : 'show';
      if (s && w.kind !== 'data' && !impAppOk(w)) kind = 'show';   // 좌석표가 없는 옛 전용 앱은 공연 일정으로
      const item = { r, key, ds, time, w, s, kind };
      const mine = kind === 'match' ? (att[ds] || []).filter(x => recHit(x, w.id, s)) : [];
      if (led[key]) item.state = 'again';                                  // 예전에 가져온 줄
      else if (mine.length) {
        // 그 회차에 내 표가 있다 — 같은 좌석 표가 있으면 이미 있음 / 좌석 빈 표가 남았으면 그 표에 채움 /
        // 표보다 줄이 많으면 남는 줄은 새 표 / 그 밖은 이미 있음 (좌석·가격 없는 줄은 예전처럼 이미 있음)
        const fill = impFillOf(r, w), gk = w.id + '|' + ds + '|' + (s.time || '') + '|' + (s._showId || '');
        const n = fill ? (hitN[gk] = (hitN[gk] || 0) + 1) : 0;
        const t = fill && !mine.some(x => impSameSeat(x, fill.seat))
          && mine.find(x => !claimed.has(w.id + '|' + x.rid) && impSeatEmpty(x) && (fill.seat || !x.price));
        if (t) { claimed.add(w.id + '|' + t.rid); Object.assign(item, { state: 'fill', rid: t.rid, fill }); }
        else item.state = fill && n > mine.length && !mine.some(x => impSameSeat(x, fill.seat)) ? 'new' : 'have';
      }
      // 내 일정과 겹치는지 — 같은 날·같은 시간 + 이름이 띄어쓰기만 빼고 같으면 건너뛴다(낮·밤 구분)
      else if (kind === 'show' && custom.some(e => e.date === ds && (e.time || '') === time && [r['제목'], impShowName(r['제목'])].some(t => noSpace(t) === noSpace(e.name)))) item.state = 'have';
      else item.state = 'new';
      out.list.push(item);
    }
    return out;
  }
  // 붙여넣은·링크로 온 일정은 무엇이 어디로 들어가는지 한 줄씩 보여 준다 — 숫자만으로는 뭔지 알 수 없었다(11/19)
  function impListHtml(L) {
    const tag = x => x.state === 'have' ? ['이미 있음', 'off'] : x.state === 'again' ? ['예전에 넣음', 'off']
      : x.state === 'fill' ? ['좌석 채움', 'on'] : x.kind === 'match' ? [x.r._tent ? '🎫 예매 기록 · 미정' : '🎫 예매 기록', 'on'] : [x.r._sold ? '🎭 내 일정 · 양도' : x.r._tent ? '🎭 내 일정 · 미정' : '🎭 내 일정', ''];
    // 항목마다 체크 — 끄면 그 일정만 빼고 넣는다 (11/19)
    const row = (x, i) => {
      const r = x.r, [t, c] = tag(x);
      const can = x.state === 'new' || (x.state === 'fill' && _imp.take.fill) || (x.state === 'again' && _imp.take.again), skip = (_imp.skip || {})[x.key];
      const sub = [r['장소'], r['좌석'], r['금액'] ? Number(r['금액']).toLocaleString() + '원' : ''].filter(Boolean).join(' · ');
      return `<label class="imp-item${(c === 'off' || x.state === 'fill') && !can || skip ? ' off' : ''}"><div class="imp-item-main">${can ? `<input type="checkbox" ${skip ? '' : 'checked'} onchange="impToggle(${i})">` : ''}<span class="imp-item-when">${ymdDow(x.ds)}${x.time ? ' ' + x.time : ''}</span>
        <b>${escHtml(x.w && x.kind === 'match' ? (x.w.fullName || x.w.name) : impShowName(r['제목']))}</b><span class="imp-item-tag ${c}">${t}</span></div>
        ${sub ? `<div class="imp-item-sub">${escHtml(sub)}</div>` : ''}</label>`;
    };
    const sorted = L.slice().sort((a, b) => (a.ds + a.time).localeCompare(b.ds + b.time)), MAX = 40;
    _imp.keys = sorted.map(x => x.key);
    return `<div class="imp-list">${sorted.slice(0, MAX).map(row).join('')}${sorted.length > MAX ? `<div class="imp-note">… 외 ${sorted.length - MAX}건</div>` : ''}</div>`;
  }
  function impToggle(i) {
    const k = _imp.keys[i]; _imp.skip = _imp.skip || {};
    if (_imp.skip[k]) delete _imp.skip[k]; else _imp.skip[k] = 1;
    renderImport();
  }
  function renderImport() {
    const box = document.getElementById('set-import'); if (!box || !_imp) return;
    const P = impPlan(), L = P.list, skip = _imp.skip || {};
    const cnt = (k, st) => L.filter(x => x.kind === k && x.state === st && !skip[x.key]).length;
    const again = L.filter(x => x.state === 'again').length, have = L.filter(x => x.state === 'have').length;
    // 빈 좌석·가격 채우기 — 채울 줄이 있으면 처음엔 켜 둔다 (12/8)
    const fills = L.filter(x => x.state === 'fill').length;
    if (_imp.take.fill === undefined && fills) _imp.take.fill = true;
    const chk = (k, label, n) => `<label class="imp-row"><input type="checkbox" ${_imp.take[k] ? 'checked' : ''} onchange="_imp.take.${k}=this.checked;renderImport()"> ${label} <b>${n}</b></label>`;
    const R = _imp.range, rb = (v, l) => `<button class="${R === v ? 'on' : ''}" onclick="_imp.range='${v}';renderImport()">${l}</button>`;
    box.innerHTML = `<div class="rs-box imp">
      <b>${_imp.paste ? '붙여넣은 일정' : '가져올 기록'} ${_imp.rows.length}${_imp.paste ? '건' : '줄'}</b>
      ${(_imp.errs || []).length ? `<div class="imp-err">못 읽은 항목 ${_imp.errs.length}건 — 넣지 않아요<br>${_imp.errs.map(escHtml).join('<br>')}</div>` : ''}
      <div class="imp-range">${rb('future', '오늘 이후')}${rb('year', '올해부터')}${rb('all', '전체')}${rb('custom', '직접')}</div>
      ${R === 'custom' ? `<div class="imp-range"><input type="month" value="${_imp.from}" onchange="_imp.from=this.value;renderImport()"> ~ <input type="month" value="${_imp.to}" onchange="_imp.to=this.value;renderImport()"></div>` : ''}
      ${_imp.paste ? impListHtml(L) : ''}
      ${chk('match', 'mu:di 회차에 예매 기록으로', cnt('match', 'new'))}
      ${fills ? chk('fill', '빈 좌석·가격 채우기', cnt('match', 'fill')) : ''}
      ${chk('show', '🎭 공연 일정으로 (다른 시즌·없는 작품)', cnt('show', 'new'))}
      ${again ? chk('again', '예전에 가져온 것 다시 넣기', again) : ''}
      <div class="imp-note">이미 기록 있음 ${have} · 기간 밖 ${P.out} · 빈 줄 ${P.empty} — 넣지 않아요</div>
      <div class="rs-btns"><button class="pri" onclick="applyImport()">가져오기</button><button onclick="_imp=null;document.getElementById('set-import').innerHTML=''">취소</button></div></div>`;
  }
  async function applyImport() {
    const P = impPlan(), led = jget(IMPORT_KEY, {});
    const go = P.list.filter(x => !(_imp.skip || {})[x.key] && ((x.state === 'new' && _imp.take[x.kind]) || (x.state === 'fill' && _imp.take.fill)
      || (x.state === 'again' && _imp.take.again && _imp.take[x.kind])));
    if (!go.length) { toast('넣을 게 없어요'); return; }
    // 되돌리기 — 복원과 같은 자리(직전 상태 한 번)
    const before = {}; backupKeys().forEach(k => { before[k] = localStorage.getItem(k); });
    const custom = getCustom(), notes = getNotes();
    let nMatch = 0, nShow = 0, nFill = 0;
    try {
    for (const x of go) {
      if (x.state === 'fill') {
        // 고르게 된 표 한 장에 빈 칸만 — 좌석(열·번, 층은 비었을 때만)·가격. 상태·메모·회차 메모·사진·id 는 그대로 (12/8)
        // 저장은 기록 창과 같은 곳(그 작품 기록 키 — 전용 앱은 앱 저장소 <앱>_records)
        const app = getApps().find(a => a.id === x.w.id); if (!app) continue;
        const list = extraRecords(app.recordsKey), i = list.findIndex((t, k) => (t.id || '#' + k) === x.rid);
        if (i < 0) continue;
        const t = list[i], f = x.fill;
        if (f.seat && impSeatEmpty(t)) Object.entries(f.seat).forEach(([k, v]) => { if (!impBlank(v) && impBlank(t[k])) t[k] = v; });
        if (f.price && !Number(t.price)) t.price = f.price;
        t.updatedAt = new Date().toISOString();
        saveExtraRecords(list, app.recordsKey); nFill++;
        led[x.key] = 1;
        continue;
      }
      const r = x.r, seat = impSeat(r['좌석']), price = Math.round(parseFloat(r['금액'])) || null;
      const memo = [r['구매처'], r['리뷰/메모'], seat || !r['좌석'] ? '' : '좌석 ' + r['좌석']].filter(Boolean).join(' · ');
      if (x.kind === 'match') {
        if (!(await addPresetById(x.w.id, true))) continue;
        const app = getApps().find(a => a.id === x.w.id);
        const list = extraRecords(app.recordsKey), id = 'p' + Date.now().toString(36) + nMatch;
        if (x.w.kind === 'data') {
          // 메모는 그 표의 표 메모 (11/29 — 예전엔 회차 메모 notes 에)
          list.push({ id, date: x.ds, time: x.time, ...(seat || {}), price, status: '', transferTo: '', ...(memo ? { memo } : {}), ...(r._tent ? { tentative: true } : {}), importKey: x.key });
        } else {   // 전용 앱 기록 모양 — 좌석표 있는 앱은 모두 같다. 할인·도장 같은 앱 칸은 비워 둔다
          const cast = Object.fromEntries(getActorFields(x.s).map(k => [k, x.s[k]]));
          // 앱 좌석은 '층 + 열 + 번' — 그 앱 좌석표에 맞춰 넣고, 구역·없는 자리는 메모에
          const as = impAppSeat(seat, _seatPlans[x.w.id]), now = new Date().toISOString();
          list.push({ id, date: x.ds, time: x.time, ...cast, isBooked: !r._tent, castManual: false, status: '관람', transferTo: '',
            seatFloor: as.seatFloor, seatZone: as.seatZone, seatNumber: as.seatNumber,
            price, discountType: null, paidDiff: false, rating: 0, comment: '',
            memo: [memo, as.left, as.bad ? '좌석 ' + r['좌석'] : ''].filter(Boolean).join(' · '),
            createdAt: now, updatedAt: now, importKey: x.key });
        }
        saveExtraRecords(list, app.recordsKey); nMatch++;
      } else {
        // 회차 카드와 같은 칸으로 나눠 둔다 — 출연·장소·금액·예매처 (11/20, 예전 것은 메모 한 줄 그대로)
        const st = (seat || {}).seatRow ? { seatZone: seat.seatZone, seatRow: seat.seatRow, seatNumber: seat.seatNumber }
          : seat ? { seatZone: (seat.seatFloor ? seat.seatFloor + '층 ' : '') + seat.seatZone, seatNumber: seat.seatNumber } : {};
        const cm = [r['리뷰/메모'], seat || !r['좌석'] ? '' : '좌석 ' + r['좌석']].filter(Boolean).join(' · ');
        custom.push({ id: Date.now() + nShow, kind: 'show', date: x.ds, time: x.time, name: impShowName(r['제목']),
          ...(r['출연'] ? { cast: r['출연'] } : {}), ...(r['장소'] ? { place: r['장소'] } : {}), ...(price ? { price } : {}),
          ...(r['구매처'] ? { vendor: r['구매처'] } : {}), ...(r._sold ? { transferred: true, transferTo: '' } : r._tent ? { tentative: true } : {}),
          comment: cm, color: COLOR_PALETTE[0], photoIds: [], ...st, importKey: x.key });
        nShow++;
      }
      led[x.key] = 1;
    }
    saveCustom(custom); saveNotes(notes);
    localStorage.setItem(IMPORT_KEY, JSON.stringify(led));
    } catch (e) {
      // 저장 공간이 차는 등 중간에 실패하면 반쯤 들어간 채로 두지 않는다
      backupKeys().forEach(k => localStorage.removeItem(k));
      Object.entries(before).forEach(([k, v]) => { try { localStorage.setItem(k, v); } catch (e2) {} });
      toast('가져오지 못해 원래대로 두었어요 (' + e.message + ')');
      return;
    }
    if (!saveUndo(before)) toast('저장 공간이 모자라 되돌리기는 남기지 못했어요');
    _imp = null;
    toast(`가져왔어요 · 예매 기록 ${nMatch}${nFill ? ` · 좌석 채움 ${nFill}` : ''} · 공연 일정 ${nShow}`);
    setTimeout(() => location.reload(), 700);
  }
