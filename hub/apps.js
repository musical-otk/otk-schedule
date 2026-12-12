  // 공통 상수·저장 키, 작품 목록(PRESET_APPS·apps.json 찾기), 정보만·기타 공연, 동명이인, 일정 불러오기 — index.html 에서 옮김. 순서: hub/README.md
  // 테스트 사본(/otk-test/)은 같은 주소(origin)라 실제 허브와 저장소를 같이 쓴다.
  // 설정 키만 따로 두어 섞이지 않게 한다. 관람 기록(<작품>_records)은 그대로 같이 읽는다.
  const IS_TEST_HUB = location.pathname.startsWith('/otk-test/');
  // 사이트 주소 — 지금 열린 주소를 쓴다(github.io 든 다른 주소든 허브·앱이 같은 주소 아래 있어야 기록을 같이 읽는다).
  // 내 PC 로컬 서버에서만 실제 사이트를 본다(앱 폴더가 로컬에 다 있지 않다)
  const OLD_SITE = 'https://musical-otk.github.io';
  const SITE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? OLD_SITE : location.origin;
  // 저장된 앱 주소가 다른 주소(github.io ↔ mu-di.vercel.app)로 되어 있으면 지금 주소로 — 기록이 두 주소로 갈라지지 않게
  // 한국 공휴일(대체공휴일 포함) — 달력에서 일요일처럼 빨갛게 (사용자 12/10 "크리스마스는 빨간 날").
  // 음력 명절·선거일은 해마다 다르니 해가 바뀌기 전에 다음 해를 더한다
  // 제헌절은 2026-01-29 국회 통과로 18년 만에 다시 공휴일(국경일 전부 공휴일) — 2027 은 토요일이라 7/19 대체공휴일
  const KR_HOLIDAYS = new Set([
    // 2026
    '2026-01-01', '2026-02-16', '2026-02-17', '2026-02-18', '2026-03-01', '2026-03-02', '2026-05-05', '2026-05-24', '2026-05-25',
    '2026-06-03', '2026-06-06', '2026-07-17', '2026-08-15', '2026-08-17', '2026-09-24', '2026-09-25', '2026-09-26', '2026-10-03', '2026-10-05',
    '2026-10-09', '2026-12-25',
    // 2027
    '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-03-01', '2027-05-05', '2027-05-13', '2027-06-06',
    '2027-07-17', '2027-07-19', '2027-08-15', '2027-08-16', '2027-09-14', '2027-09-15', '2027-09-16', '2027-10-03', '2027-10-04', '2027-10-09', '2027-10-11',
    '2027-12-25', '2027-12-27',
  ]);
  const isRedDay = (ds, dow) => dow === 0 || KR_HOLIDAYS.has(ds);
  const KNOWN_SITES = [OLD_SITE, 'https://mu-di.vercel.app'];
  const siteUrl = u => { if (typeof u !== 'string') return u; const o = KNOWN_SITES.find(x => x !== SITE && u.startsWith(x + '/')); return o ? SITE + u.slice(o.length) : u; };
  const HUB_NS = IS_TEST_HUB ? 'test_hub_' : 'hub_';
  const APPS_KEY   = HUB_NS + 'apps';
  const PREFS_KEY  = HUB_NS + 'prefs';
  const THEME_KEY  = HUB_NS + 'theme';
  const CUSTOM_KEY = HUB_NS + 'custom';
  // '이번에 바뀐 점'(settings.js) 용 — 이 기기에 예전부터 허브 데이터가 있었나. 시작 코드가 키를 쓰기 전에 맨 먼저 본다 (12/7)
  // ♥·작품 목록·내 일정·메모·허브 예매 기록(HUB_NS 붙은 것), 또는 전용 앱 기록(<작품>_records)
  const HAD_HUB_DATA = (() => {
    try {
      return Object.keys(localStorage).some(k =>
        (k.startsWith(HUB_NS) && /^(hearts|apps|custom|notes|extra_records|rec_.+)$/.test(k.slice(HUB_NS.length))) || /^[a-z0-9]+_records$/.test(k));
    } catch { return false; }
  })();
  const DOW        = ['일','월','화','수','목','금','토'];
  // 제목·머리 날짜는 모두 'MM/DD(요)' (12/4, DESIGN.md) — 'YYYY-MM-DD' 를 받는다
  const mdDow = ds => `${ds.slice(5, 10).replace('-', '/')}(${DOW[new Date(ds.slice(0, 10) + 'T00:00:00').getDay()]})`;
  // 12/6 B10 — 올해가 아니면 앞에 'YYYY.' ('2027.01/10(일)'). 백업·되돌리기·붙여넣기처럼 해가 다를 수 있는 하루
  const ymdDow = ds => (ds.slice(0, 4) !== todayStr.slice(0, 4) ? ds.slice(0, 4) + '.' : '') + mdDow(ds);
  // 기간 'MM/DD~MM/DD' (붙여 쓰고 두 자리). 해를 넘겨도 해는 안 적는다 — 앞뒤로 뜻이 분명하다.
  // 시작이 지난해 이전이면 시작에만 'YYYY.' ('2025.12/22~03/14'). 하루면 'MM/DD(요)'
  // 끝나는 날 하나(설정 앱 목록·알려진 앱·숨겨진 공연 '~01/17' · '종료 11/30', 12/6 3차 11). 지난해 이전에 끝났으면 앞에 'YYYY.'
  const endMd = ds => !ds ? '' : (ds.slice(0, 4) < todayStr.slice(0, 4) ? ds.slice(0, 4) + '.' : '') + ds.slice(5, 10).replace('-', '/');
  const mdRange = (a, b) => !a ? '' : (a.slice(0, 4) < todayStr.slice(0, 4) ? a.slice(0, 4) + '.' : '')
    + (!b || b === a ? mdDow(a) : a.slice(5, 10).replace('-', '/') + '~' + b.slice(5, 10).replace('-', '/'));

  const COLOR_PALETTE = [
    '#7aacff','#f06070','#a78bfa','#f472b6',
    '#fb923c','#facc15','#4ade80','#22d3ee','#f87171',
  ];

  function hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1,3),16);
    const g = parseInt(hex.slice(3,5),16);
    const b = parseInt(hex.slice(5,7),16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function appStyle(color) {
    return `background:${hexToRgba(color,0.16)};color:${color};border:1px solid ${hexToRgba(color,0.36)}`;
  }

  // ── 앱 설정 ──
  const PRESET_APPS = [
    {
      id: 'app_outcasts',
      name: '아웃캐스트',
      icon: '🦌',
      scheduleUrl: SITE + '/outcasts2026/schedule.json',
      appUrl: SITE + '/outcasts2026/',
      color: '#7aacff',
      recordsKey: 'outcasts_records',
      deepLink: false,   // ?date= 처리가 없는 구버전 앱
    },
    {
      id: 'app_eoduk',
      name: '어둑시니',
      icon: '🌕',
      scheduleUrl: SITE + '/sinimuni2026/schedule.json',
      appUrl: SITE + '/sinimuni2026/',
      color: '#f06070',
      recordsKey: 'eoduk_records',
      deepLink: false,   // ?date= 처리가 없는 구버전 앱
    },
    {
      id: 'app_widerstand',
      name: '비더슈탄트',
      icon: '⚔️',
      scheduleUrl: SITE + '/widerstand2026/schedule.json',
      appUrl: SITE + '/widerstand2026/',
      color: '#C09870',
      recordsKey: 'wider_records',
    },
    {
      id: 'app_ikkisup',
      name: '이끼숲',
      icon: '🌿',
      scheduleUrl: SITE + '/ikkisup2026/schedule.json',
      appUrl: SITE + '/ikkisup2026/',
      color: '#1A6B72',
      recordsKey: 'ikkisup_records',
    },
    {
      id: 'app_dive',
      name: '다이브',
      icon: '🫧',
      scheduleUrl: SITE + '/dive2026/schedule.json',
      appUrl: SITE + '/dive2026/',
      color: '#0284c7',
      recordsKey: 'dive_records',
    },
    {
      id: 'app_fated',
      name: 'FATED',
      alias: '페이티드',   // 찾기에서 한글로도 나오게
      icon: '🗡️',   // 비더슈탄트가 ⚔️ 를 쓰고 있어 한 자루 검으로 구분 (로고도 검 한 자루)
      scheduleUrl: SITE + '/fated2026/schedule.json',
      appUrl: SITE + '/fated2026/',
      color: '#12161F',
      recordsKey: 'fated_records',
    },
    {
      id: 'app_william',
      name: '윌리엄들',
      fullName: '윌리엄과 윌리엄의 윌리엄들',   // 탭은 짧은 이름, 찾기·관심함은 정식 제목
      icon: '📜',
      scheduleUrl: SITE + '/william2026/schedule.json',
      appUrl: SITE + '/william2026/',
      color: '#3A2414',
      recordsKey: 'william_records',
    },
    {
      id: 'app_shining',
      name: '샤이닝',
      icon: '✨',
      scheduleUrl: SITE + '/shining2026/schedule.json',
      appUrl: SITE + '/shining2026/',
      color: '#55515F',
      recordsKey: 'shining_records',
    },
  ];

  // ── 프리셋 자동 발견 ──
  // 새 작품을 만들 때마다 PRESET_APPS 를 손으로 고쳐야 했다.
  // musical-otk 계정의 저장소를 훑어 schedule.json 이 있는 것을 프리셋 후보로 만든다.
  // (musical-otk 은 조직이 아니라 사용자 계정이라 /users 를 쓴다. /orgs 는 404)
  const ORG = 'musical-otk';
  const NON_DIARY = ['admin', 'sample', 'otk-schedule', 'otk-test', 'musical-otk.github.io', '.github', 'letter2026', 'stone2026'];
  // 저장소 하나에 작품을 폴더로 모은 경우의 목록. [{ "path": "ever2026/" }] — 나머지 정보는 앱에서 읽는다.
  // 실제: musical-otk.github.io 저장소 루트 / 테스트 사본: /otk-test/apps.json
  const APPS_INDEX_URL = IS_TEST_HUB
    ? new URL('apps.json', location.href.replace(/[^/]*$/, '')).href
    : `${SITE}/apps.json`;
  const DISCOVERED_KEY = HUB_NS + 'discovered';

  // ── 기타 공연 (콘서트처럼 앱 없이 일정만 있는 공연) ──
  // extras/ 폴더에 공연마다 파일 하나(정보 + schedule 배열)를 두고, apps.json 에 { "path": "extras/<공연>.json", "app": false } 한 줄.
  // (예전 모양 — 폴더에 show.json + schedule.json — 도 그대로 읽는다)
  // 허브에서는 공연마다 작품을 만들지 않고 '기타' 하나로 묶는다. 회차에는 공연 이름(_show)을 붙인다.
  // schedule.json 의 배우 칸(cast1, cast2 …)은 작품 앱과 같은 모양이라 배우 필터가 그대로 걸린다.
  const EXTRA_ID = 'app_extra';
  const EXTRA_OFF_KEY = HUB_NS + 'extra_off';   // 사용자가 '기타'를 지웠으면 다시 넣지 않는다
  const EXTRA_APP = {
    id: EXTRA_ID, name: '기타', icon: '🎤', color: '#8A8A99', kind: 'extra',
    scheduleUrl: APPS_INDEX_URL + '#extra', appUrl: '', deepLink: false,
    recordsKey: HUB_NS + 'extra_records',      // 앱이 없으니 예매 기록은 허브가 갖는다
  };
  let extraShows = [];   // [{ id, name, icon, venue, price, url, firstDate, lastDate }]

  // app:false 줄은 두 종류다 — '기타'로 묶는 공연(group:"extra", extras/)과 작품마다 따로 보이는 '정보만' 작품(shows/)
  const isExtraEntry = x => x.group === 'extra' || /^extras\//.test(x.path);
  async function appsIndex() {
    try {
      const r = await fetch(APPS_INDEX_URL, { cache: 'no-cache' });
      if (!r.ok) return [];
      const list = await r.json();
      return (Array.isArray(list) ? list : []).filter(x => x && typeof x.path === 'string' && x.path);
    } catch { return []; }
  }
  async function dataShowUrls() {
    return (await appsIndex()).filter(x => x.app === false && !isExtraEntry(x) && /\.json$/.test(x.path))
      .map(x => new URL(x.path, APPS_INDEX_URL).href);
  }
  async function extraEntries() {
    try {
      const r = await fetch(APPS_INDEX_URL, { cache: 'no-cache' });
      if (!r.ok) return [];
      const list = await r.json();
      return (Array.isArray(list) ? list : [])
        .filter(x => x && x.app === false && typeof x.path === 'string' && x.path && isExtraEntry(x))
        .map(x => new URL(/\.json$/.test(x.path) ? x.path : x.path.replace(/\/?$/, '/'), APPS_INDEX_URL).href);
    } catch { return []; }
  }
  async function loadExtraSchedule() {
    const urls = await extraEntries();
    const shows = [], rows = [];
    await Promise.all(urls.map(async base => {
      try {
        let info, sch;
        if (/\.json$/.test(base)) {               // extras/<공연>.json — 정보와 회차가 한 파일
          info = await fetch(base, { cache: 'no-cache' }).then(r => r.json());
          sch  = info.schedule;
        } else {                                   // <공연>/show.json + schedule.json
          [info, sch] = await Promise.all([
            fetch(base + 'show.json', { cache: 'no-cache' }).then(r => r.json()),
            fetch(base + 'schedule.json', { cache: 'no-cache' }).then(r => r.json()),
          ]);
        }
        if (!Array.isArray(sch)) return;
        const id = base.replace(/\/$/, '').split('/').pop().replace(/\.json$/, '');
        const dates = sch.map(s => s.date).filter(Boolean).sort();
        shows.push({ id, name: info.name || id, icon: info.icon || '', venue: info.venue || '',
                     price: info.price || '', url: info.url || '', firstDate: dates[0], lastDate: dates[dates.length - 1] });
        sch.forEach(s => rows.push({ ...s, _show: info.name || id, _showId: id }));
      } catch {}
    }));
    extraShows = shows.sort((a, b) => (a.firstDate || '').localeCompare(b.firstDate || ''));
    return rows;
  }
  // 작품 앱은 schedule.json 하나, '기타'는 여러 공연을 모은다
  const dataInfo = {};   // 정보만 작품의 show 파일 (극장·기간·예매처·이벤트)
  // ── 동명이인 ── people.json(apps.json 옆 — 실제는 통합 저장소 루트, 테스트는 /otk-test/):
  //   { "김도현": [{ "id": "1", "works": [허브 작품 id] }, { "id": "2", "works": [...] }] }
  // 회차를 받을 때 그 이름을 '김도현#1' 로 바꿔 둔다 — 찾기·♡·필터·달력이 모두 다른 사람으로 본다(♡ 에는 이 값이 저장돼 바뀌지 않는다).
  // 화면에는 actorLabel 로 '김도현 · <그 사람의 가장 최근 작품>' — 대표작은 정할 수 없어 최근 작품으로 (사용자 11/23).
  // 캐스팅 줄에는 bareName 으로 이름만. 표에 없는 작품의 같은 이름은 그대로(순회 때 표에 넣는다)
  const NAME_TAG = '#';
  let PEOPLE = {};
  const peopleReady = fetch(new URL('people.json', APPS_INDEX_URL).href, { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))
    .then(p => { PEOPLE = p && typeof p === 'object' ? p : {}; });
  const bareName = n => String(n).split(NAME_TAG)[0].split(' · ')[0];   // ' · ' 는 v180 의 예전 꼬리표
  const personOf = n => { const [b, id] = String(n).split(NAME_TAG); return id && (PEOPLE[b] || []).find(p => String(p.id) === id); };
  // 그 사람이 나오는 작품 중 가장 늦게까지 하는 작품 이름
  function latestWorkName(person) {
    let best = null, bestDate = '';
    (person.works || []).forEach(id => {
      const w = getApps().find(a => a.id === id) || allPresets().find(a => a.id === id);
      if (!w) return;
      const rows = schedules[id] || _catalogRows[id] || [];
      const last = rows.reduce((m, r) => (r.date && r.date > m ? r.date : m), w.lastDate || '');
      if (!best || last > bestDate) { best = w; bestDate = last; }
    });
    return best ? best.name : '';
  }
  function actorLabel(n) {
    const p = personOf(n); if (!p) return bareName(n);
    const w = latestWorkName(p);
    return bareName(n) + (w ? ' · ' + w : '');
  }
  function tagRows(appId, rows) {
    if (!Array.isArray(rows) || !Object.keys(PEOPLE).length) return rows;
    rows.forEach(r => getActorFields(r).forEach(k => {
      const n = r[k], who = typeof n === 'string' && PEOPLE[n];
      if (!who) return;
      const id = r._showId ? 'show_' + r._showId : appId;
      const p = who.find(x => (x.works || []).includes(id));
      if (p) r[k] = n + NAME_TAG + p.id;
    }));
    return rows;
  }
  async function loadSchedule(app, opts) {
    const rows = await loadScheduleRaw(app, opts);
    await peopleReady;
    return tagRows(app.id, rows);
  }
  // 표가 생기기 전에 ♡ 한 '김도현'(또는 v180 의 '김도현 · 콰이어 오브 맨') — 어느 사람인지 한 번 묻는다
  let _hmKey = null;
  function askHomonymHearts() {
    const h = getHearts();
    const key = h.actors.find(n => (PEOPLE[bareName(n)] || []).length > 1 && !personOf(n));
    if (!key || document.getElementById('ov-homonym')) return;
    const name = bareName(key);
    _hmKey = key;
    const ov = document.createElement('div');
    ov.id = 'ov-homonym'; ov.className = 'hm-dim';
    ov.innerHTML = `<div class="hm-box"><div class="hm-q">관심 배우 <b>${name}</b> 은 이름이 같은 분이 여러 명이에요.<br>어느 분인가요?</div>
      ${PEOPLE[name].map((p, i) => `<button class="set-btn" onclick="pickHomonym(${i})">${actorLabel(name + NAME_TAG + p.id)}</button>`).join('')}
      <button class="set-btn" onclick="pickHomonym(-1)">모두</button></div>`;
    document.body.appendChild(ov);
  }
  function pickHomonym(i) {
    const key = _hmKey, name = bareName(key), h = getHearts();
    const keys = (i < 0 ? PEOPLE[name] : [PEOPLE[name][i]]).map(p => name + NAME_TAG + p.id);
    saveHearts({ ...h, actors: [...new Set(h.actors.flatMap(n => n === key ? keys : [n]))] });
    document.getElementById('ov-homonym').remove();
    renderTabs(); renderCalendar();
    askHomonymHearts();   // 다른 이름도 있으면 이어서
  }
  async function loadScheduleRaw(app, opts) {
    if (app.kind === 'extra') return loadExtraSchedule();
    if (app.kind === 'data') {
      const info = await fetch(app.scheduleUrl, opts || { cache: 'no-cache' }).then(r => r.json());
      dataInfo[app.id] = info;
      appEvents[app.id] = Array.isArray(info.events) ? info.events : [];   // events.json 대신 같은 파일에
      return Array.isArray(info.schedule) ? info.schedule : [];
    }
    const r = await fetch(app.scheduleUrl, opts);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  // '기타'는 기본으로 켜지 않는다 — 찾기에서 ♡ 하거나 기타 공연을 예매 기록하면 들어온다 (사용자 결정 2026-11-10)
  // 예전에 저절로(♥ 까지) 들어온 '기타'는 한 번만 정리한다 — 예매 기록이 있으면 다른 작품처럼 ♥ 없이 예매 회차만, 없으면 뺀다
  const EXTRA_TIDY_KEY = HUB_NS + 'extra_tidied';
  async function ensureExtraApp() {
    if (localStorage.getItem(EXTRA_TIDY_KEY)) return;
    localStorage.setItem(EXTRA_TIDY_KEY, '1');
    const apps = getApps(), app = apps.find(a => a.id === EXTRA_ID);
    if (!app) return;
    const h = getHearts(); saveHearts({ ...h, works: h.works.filter(x => x !== EXTRA_ID) });
    if (extraRecords(EXTRA_APP.recordsKey).length) { app.viaActor = true; saveApps(apps); }
    else saveApps(apps.filter(a => a.id !== EXTRA_ID));
  }
  // '기타'에 있던 공연이 작품 하나(정보만 작품, show_<id>)로 옮겨 가면, 기타로 남긴 예매·메모를 그 작품으로 옮긴다
  // (H.WINTER 가 그랬다, 2026-11-10). 옮길 작품이 아직 목록에 없으면 다음에 다시 본다
  async function migrateExtraShows() {
    const list = extraRecords();
    const ids = [...new Set(list.map(r => r.showId).filter(Boolean))].filter(id => allPresets().some(p => p.id === 'show_' + id));
    if (!ids.length) return;
    const notes = getNotes();
    for (const id of ids) {
      const wid = 'show_' + id;
      if (!(await addPresetById(wid, true))) continue;
      const key = recKeyOf(wid), mine = extraRecords(key);
      list.filter(r => r.showId === id).forEach(r => {
        const { showId, show, ...rec } = r;
        if (!mine.some(x => x.date === rec.date && (x.time || '') === (rec.time || ''))) mine.push(rec);
        const ok = noteKeyFor(EXTRA_ID, r.date, { time: r.time, _showId: id }), nk = noteKeyFor(wid, r.date, { time: r.time });
        if (notes[ok] && !notes[nk]) { notes[nk] = notes[ok]; delete notes[ok]; }
      });
      saveExtraRecords(mine, key);
      saveExtraRecords(extraRecords().filter(r => r.showId !== id));
    }
    saveNotes(notes);
    if (!extraRecords().length && !getHearts().works.includes(EXTRA_ID)) dropApp(EXTRA_ID);   // 기타에 남은 게 없으면 뺀다
    renderTabs(); renderCalendar();
  }
  // 정보만 작품이 전용 앱으로 바뀌면(shows/<id>.json → <id>/) 예전 항목이 내 목록에 남아 찾기에 두 번 나온다(리플리 11/13).
  // ♥·필터를 앱으로 옮기고 예전 항목을 뺀다. 허브에 예매 기록이 남아 있으면 잃지 않게 그대로 둔다.
  async function migrateDataToApps() {
    const found = getDiscovered();
    for (const a of getApps().filter(x => x.kind === 'data')) {
      const appId = 'app_' + a.id.replace(/^show_/, '');
      if (found.some(d => d.id === a.id) || !found.some(d => d.id === appId)) continue;
      // 앱이 허브 기록·메모를 가져갔으면(기록 importedFrom 'hub:<id>', 메모는 app_ 키로 복사) 남아 있어도 옮겨진 것으로 본다 (날골 11/18)
      const target = found.find(d => d.id === appId);
      let moved = new Set();
      try { moved = new Set((JSON.parse(localStorage.getItem(target && target.recordsKey)) || []).map(r => r.importedFrom).filter(Boolean)); } catch {}
      if (extraRecords(a.recordsKey).some(r => !moved.has('hub:' + r.id))) continue;
      const notes = getNotes();
      if (Object.keys(notes).some(k => k.startsWith(a.id + '__') && !notes[appId + k.slice(a.id.length)])) continue;   // 사진·메모만 남긴 회차도 잃지 않게
      const hearted = getHearts().works.includes(a.id);
      const off = getFilter().offWorks.includes(a.id);
      if (hearted && !(await addPresetById(appId, false))) continue;
      dropApp(a.id);
      const h = getHearts();
      saveHearts({ ...h, works: [...new Set(h.works.map(x => x === a.id ? appId : x))].filter(x => hearted || x !== a.id) });
      if (off) { const f = getFilter(); if (!f.offWorks.includes(appId)) f.offWorks.push(appId); saveFilter(f); }
    }
    renderTabs(); renderCalendar();
  }
  // viaActor: 예매만 저장할 때 — 다른 작품처럼 ♥ 없이, 탭 없이 예매한 회차만 달력에
  function addExtraApp(viaActor) {
    localStorage.removeItem(EXTRA_OFF_KEY);
    const apps = getApps();
    if (!apps.some(a => a.id === EXTRA_ID)) { apps.push(viaActor ? { ...EXTRA_APP, viaActor: true } : { ...EXTRA_APP }); saveApps(apps); }
    if (!viaActor) { const h = getHearts(); if (!h.works.includes(EXTRA_ID)) saveHearts({ ...h, works: [...h.works, EXTRA_ID] }); }
    loadSchedule(EXTRA_APP).then(rows => {
      schedules[EXTRA_ID] = rows;
      renderTabs(); renderFrames(); renderCalendar(); renderPresetList();
    });
  }
  // 회차 이름 — '기타'는 공연 이름으로
  const sessName = (app, s) => (s && s._show) || app.name;
  const PALETTE_FALLBACK = ['#7aacff','#f06070','#C09870','#0284c7','#1A6B72','#8B1A1A','#7B3FC4','#4CAF50'];

  function getDiscovered() {
    // 저장해 둔 목록에도 뺀 저장소(NON_DIARY)가 남아 있을 수 있다 — 읽을 때 거른다
    // 저장소 앱(/<저장소>/schedule.json)만 본다 — 정보만 작품은 /otk-test/shows/… 라 걸리면 안 된다
    const skip = d => { try { const m = new URL(d.scheduleUrl || '').pathname.match(/^\/([^/]+)\/schedule\.json$/); return !!m && NON_DIARY.includes(m[1]); } catch { return false; } };
    try { return (JSON.parse(localStorage.getItem(DISCOVERED_KEY)) || []).filter(d => !skip(d))
      .map(d => ({ ...d, scheduleUrl: siteUrl(d.scheduleUrl), appUrl: siteUrl(d.appUrl) })); }
    catch { return []; }
  }

  // 앱이 자기 정보를 갖고 있다. 저장소 이름을 쓰는 대신 그걸 읽는다.
  //   manifest.json — 작품명(short_name), 색(theme_color)
  //   index.html    — 이모지(<title>), 기록 키(APP_PREFIX), 딥링크 지원 여부
  // recordsKey 를 못 읽으면 허브 달력에 관람 기록이 하나도 안 뜬다. 그게 핵심이다.
  // manifest 는 작아서 매번 다시 읽는다 — 작품 색·이름을 바꾸면 다음 탐색 때 바로 따라온다
  async function readManifestMeta(appUrl) {
    try {
      const m = await (await fetch(appUrl + 'manifest.json', { cache: 'no-cache' })).json();
      return { name: m.short_name || m.name || '', color: m.theme_color || '', alias: m.alias || '' };   // alias: 찾기 별칭(날골)
    } catch { return {}; }
  }
  async function readAppMeta(appUrl) {
    const meta = { name: '', icon: '', color: '', recordsKey: null, deepLink: undefined,
                   ...(await readManifestMeta(appUrl)) };

    try {
      const html = await (await fetch(appUrl + 'index.html', { cache: 'no-cache' })).text();

      const t = html.match(/<title>([^<]*)<\/title>/);
      if (t) {
        const raw = t[1].trim();
        const em  = raw.match(/^(\p{Extended_Pictographic}[\p{Extended_Pictographic}️‍]*)/u);
        if (em) meta.icon = em[1];
        if (!meta.name) {
          meta.name = raw.replace(/^(\p{Extended_Pictographic}[\p{Extended_Pictographic}️‍]*)\s*/u, '')
                         .replace(/\s*관극\s*다이어리\s*$/, '').trim();
        }
      }

      const p = html.match(/APP_PREFIX\s*=\s*['"]([^'"]+)['"]/);
      if (p) meta.recordsKey = p[1] + 'records';

      // ?date= 를 처리하는 앱만 '앱에서 보기' 버튼을 띄운다
      if (!/function openFromHub/.test(html)) meta.deepLink = false;
    } catch {}

    return meta;
  }

  // 폴더 작품 목록 — 파일이 없거나 깨져도 저장소 탐색은 계속한다
  async function folderAppUrls() {
    try {
      const r = await fetch(APPS_INDEX_URL, { cache: 'no-cache' });
      if (!r.ok) return [];
      const list = await r.json();
      return (Array.isArray(list) ? list : [])
        .filter(x => x && x.app !== false && typeof x.path === 'string' && x.path)   // app:false 는 '기타' 공연
        .map(x => new URL(x.path.replace(/\/?$/, '/'), APPS_INDEX_URL).href);
    } catch { return []; }
  }

  async function discoverApps(silent) {
    // ① 저장소마다 앱 하나 (기존 방식) ② 통합 저장소 안 폴더마다 앱 하나 (apps.json)
    // 둘 중 하나가 막혀도(GitHub API 제한 등) 나머지는 살린다
    let repoErr = null;
    const repoUrls = await (async () => {
      try {
        const res = await fetch(`https://api.github.com/users/${ORG}/repos?per_page=100&sort=updated`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const repos = await res.json();
        return repos
          .map(r => r.name)
          .filter(n => !n.startsWith('_') && !NON_DIARY.includes(n))
          .map(n => `${SITE}/${n}/`);
      } catch (e) { repoErr = e; return []; }
    })();
    const folderUrls = await folderAppUrls();
    // 같은 주소가 두 번 나오면 한 번만 (폴더 이름이 저장소 이름과 겹치면 저장소가 그 주소를 차지한다)
    const appUrls = [...new Set([...repoUrls, ...folderUrls])];
    if (!appUrls.length && repoErr) {
      if (!silent) alert('작품 목록을 불러오지 못했어요: ' + repoErr.message);
      return getDiscovered();
    }

    // schedule.json 이 실제로 있는 앱만 남긴다
    const found = [];
    // 이미 읽어둔 것은 다시 받지 않는다. 앱 코드가 190KB 라 매번 받으면 무겁다.
    const cached = {};
    getDiscovered().forEach(d => { if (d.recordsKey) cached[d.scheduleUrl] = d; });

    await Promise.all(appUrls.map(async (appUrl, i) => {
      const url = appUrl + 'schedule.json';
      // 저장소 이름이든 폴더 이름이든 주소의 마지막 칸
      const name = appUrl.replace(/\/$/, '').split('/').pop();
      try {
        const r = await fetch(url, { method: 'GET', cache: 'no-cache' });
        if (!r.ok) return;
        const rows = await r.json();
        if (!Array.isArray(rows) || !rows.length) return;
        const last = rows.reduce((m, x) => (x.date && x.date > m ? x.date : m), '');
        // index.html(190KB)은 한 번만 읽고, manifest 의 이름·색은 매번 새로
        const meta = cached[url]
          ? { ...cached[url], ...Object.fromEntries(Object.entries(await readManifestMeta(appUrl)).filter(([, v]) => v)) }
          : await readAppMeta(appUrl);
        found.push({
          id: 'app_' + name.replace(/[^a-z0-9]/gi, '_'),
          // 저장소 이름(ikkisup2026, stone2026_v2)이 그대로 뜨면 알아보기 어렵다.
          name: meta.name || name,
          alias: meta.alias || '',
          icon: meta.icon || '',
          scheduleUrl: url,
          appUrl,
          color: meta.color || PALETTE_FALLBACK[i % PALETTE_FALLBACK.length],
          recordsKey: meta.recordsKey || null,
          deepLink: meta.deepLink,
          lastDate: last
        });
      } catch {}
    }));

    // 정보만 작품 (shows/<id>.json) — 앱이 없으니 기록은 허브가 작품마다 따로 갖는다
    await Promise.all((await dataShowUrls()).map(async url => {
      try {
        const info = await fetch(url, { cache: 'no-cache' }).then(r => r.json());
        const sch = Array.isArray(info.schedule) ? info.schedule : [];
        if (!sch.length) return;
        const sid = url.split('/').pop().replace(/\.json$/, '');
        found.push({
          id: 'show_' + sid.replace(/[^a-z0-9]/gi, '_'), kind: 'data',
          name: info.name || sid, icon: info.icon || '', color: info.color || PALETTE_FALLBACK[0], alias: info.alias || '',   // 찾기 별칭(WBB 등)
          scheduleUrl: url, appUrl: '', deepLink: false, recordsKey: HUB_NS + 'rec_' + sid,
          lastDate: sch.reduce((m, x) => (x.date && x.date > m ? x.date : m), ''),
        });
      } catch {}
    }));

    // 저장소 목록을 못 받은 날(API 한도 등)은 예전에 찾은 앱을 그대로 이어 둔다 — 찾기·비교 지문에서 빠지지 않게
    if (repoErr) getDiscovered().forEach(o => { if (o.kind !== 'data' && !found.some(f => f.id === o.id)) found.push(o); });
    found.sort((a, b) => (b.lastDate || '').localeCompare(a.lastDate || ''));
    localStorage.setItem(DISCOVERED_KEY, JSON.stringify(found));
    // 앱 추가 창을 열어둔 채 백그라운드 발견이 끝나면 날짜 분류를 다시 그린다
    if (!silent || document.getElementById('ov-app-form').classList.contains('open')) renderPresetList();
    // 공연 정보(카탈로그)를 이미 받기 시작했으면 새로 찾은 작품 것도 받는다 — 발견보다 카탈로그가 먼저 끝나면
    // 정보만 작품(합창·까마귀 김도현 등)이 다음에 누가 ensureCatalog 를 부를 때까지 빠져 있었다(12/6, 출연 자동완성 동명이인 검사가 가끔 실패)
    if (_catalogTried.size) ensureCatalog().then(() => { if (!document.getElementById('home-search').hidden) renderSearch(); });
    return found;
  }

  // 프리셋 schedule.json 에서 읽은 마지막 공연일 {scheduleUrl: 'YYYY-MM-DD'}
  const _presetLast = {};
  async function loadPresetDates() {
    const todo = PRESET_APPS.filter(p => !_presetLast[p.scheduleUrl]);
    if (!todo.length) return;
    await Promise.all(todo.map(async p => {
      try {
        const rows = await fetch(p.scheduleUrl, { cache: 'no-cache' }).then(r => r.json());
        const last = Array.isArray(rows) && rows.reduce((m, x) => (x.date && x.date > m ? x.date : m), '');
        if (last) _presetLast[p.scheduleUrl] = last;
      } catch {}
    }));
    renderPresetList();
  }

  // 코드에 박힌 프리셋 + 자동 발견분을 합친다. 코드 쪽 값(아이콘·색)이 우선.
  function allPresets() {
    // 코드 프리셋에는 마지막 공연일이 없어 끝난 공연도 진행 중으로 분류됐다.
    // 날짜는 자동 발견 때 schedule.json 에서 읽어둔 것을 빌려 쓴다.
    // 자동 발견은 GitHub API 제한에 막힐 수 있어, 앱 추가 창을 열 때 직접 읽은 값을 먼저 쓴다.
    const found = getDiscovered();
    const merged = PRESET_APPS.map(p => {
      const d = found.find(x => x.scheduleUrl === p.scheduleUrl);
      const last = _presetLast[p.scheduleUrl] || (d && d.lastDate);
      return last ? { ...p, lastDate: last } : p;
    });
    found.forEach(d => {
      if (!merged.some(p => p.scheduleUrl === d.scheduleUrl)) merged.push(d);
    });
    return merged;
  }

  // 작품 목록은 백업 복원으로 남이 만든 값이 들어올 수 있다 — 화면 곳곳의 onclick·style·src 에 그대로 들어가는 칸은 읽을 때 막는다(12/4).
  // id 는 글자·숫자·_.- 만(아니면 뺀다), 색에 ; " 같은 글자가 있으면 기본색, 이름·아이콘의 < > " 는 지운다, 전용 페이지 주소는 javascript:/data: 금지
  const appTxt = v => typeof v === 'string' ? v.replace(/[<>"`]/g, '') : v;
  const appSafe = a => a && typeof a.id === 'string' && /^[\w.-]+$/.test(a.id);
  function getApps() {
    try {
      return (JSON.parse(localStorage.getItem(APPS_KEY)) || []).filter(appSafe)
        .map(a => ({ ...a, name: appTxt(a.name), icon: appTxt(a.icon),
          color: typeof a.color === 'string' && /[^#\w\s,.()%-]/.test(a.color) ? COLOR_PALETTE[0] : a.color,
          scheduleUrl: siteUrl(a.scheduleUrl),   // 옛 주소로 저장된 것도 지금 주소로
          appUrl: /^\s*(javascript|data|vbscript):/i.test(a.appUrl || '') ? '' : siteUrl(a.appUrl) }));
    } catch { return []; }
  }
  // 저장 공간이 차면 말없이 실패하지 않게 알리고 다시 던진다(부르는 쪽이 되돌릴 수 있게)
  function lsSet(k, v) {
    try { localStorage.setItem(k, v); }
    catch (e) { if (/quota/i.test((e && (e.name + ' ' + e.message)) || '')) toast('저장 공간이 꽉 찼어요 — 사진이나 지난 기록을 정리해 주세요'); throw e; }
  }
  function saveApps(list) { lsSet(APPS_KEY, JSON.stringify(list)); }

  // 이미 추가된 프리셋 앱 중 아이콘이 비어있는 경우만 최신 PRESET_APPS 값으로 채움
  // (사용자가 직접 바꾼 아이콘은 덮어쓰지 않음)
  function syncPresetIcons() {
    const apps = getApps();
    let changed = false;
    apps.forEach(app => {
      // 자동 발견분에도 맞춰야 한다. 저장소에서 찾아 추가한 앱은
      // recordsKey 가 비어 있어 관람 기록이 하나도 안 뜬 채로 저장돼 있다.
      const preset = allPresets().find(p => p.id === app.id) ||
                     allPresets().find(p => p.scheduleUrl === app.scheduleUrl);
      if (!preset) return;

      if (!app.icon && preset.icon) { app.icon = preset.icon; changed = true; }

      // 기록 키는 앱의 APP_PREFIX 라는 사실이지 사용자가 고르는 값이 아니다.
      // 비어 있을 때만 채운다 — 직접 넣은 값은 건드리지 않는다.
      if (!app.recordsKey && preset.recordsKey) { app.recordsKey = preset.recordsKey; changed = true; }

      // deepLink 도 앱의 능력이라 프리셋 값을 그대로 따라간다.
      if (app.deepLink !== preset.deepLink) { app.deepLink = preset.deepLink; changed = true; }
      if (preset.kind && app.kind !== preset.kind) { app.kind = preset.kind; changed = true; }
      // 이름도 작품 쪽(manifest)을 따른다 — 이름을 바꾸는 기능이 없어, 추가할 때 저장한 옛 이름('날골')이 탭에 남았다 (11/18)
      if (preset.name && app.name !== preset.name) { app.name = preset.name; changed = true; }
    });
    if (changed) saveApps(apps);
  }

  // 저장된 아이콘이 프리셋과 달라도 자동으로 덮어쓰지는 않는다.
  // 대신 설정에서 '되돌리기'를 누를 때만 맞춘다.
  function presetOf(id) {
    return allPresets().find(x => x.id === id) || null;
  }
  function presetIconOf(id) {
    const p = presetOf(id);
    return p ? p.icon : null;
  }
  // 색도 함께 되돌린다. 프리셋 색이 팔레트에 없어서 저장할 때 기본 파란색으로
  // 떨어진 앱들이 이미 있고, 그건 아이콘과 달리 사용자가 고른 값이 아니다.
  function resetIconToPreset(id) {
    const apps = getApps();
    const app  = apps.find(a => a.id === id);
    const p    = presetOf(id);
    if (!app || !p) return;
    if (p.icon)  app.icon  = p.icon;
    if (p.color) app.color = p.color;
    saveApps(apps);
    renderSettingsAppList(); renderTabs(); renderCalendar();
  }

