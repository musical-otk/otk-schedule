  // 설정 창, 요청 폼, 공연 정보 새로 받기·비교, 백업 받기·복원 고르기 — index.html 에서 옮김. 순서: hub/README.md
  // ── 설정 ──
  function openSettings() {
    renderShowDiff(); renderRestoreBox(); renderDowHead(); renderTabOrder(); renderChipPick(); renderTabFold();
    document.getElementById('ov-settings').classList.add('open');
    // 버전은 sw.js 의 CACHE_NAME 을 읽는다 — 올릴 때마다 손으로 맞출 일이 없게
    fetch('sw.js', { cache: 'no-cache' }).then(r => r.text())
      .then(t => { const m = t.match(/otk-schedule-v?(\d+(?:\.\d+)*)/); document.getElementById('set-ver').textContent = 'mu:di ' + (m ? 'v' + m[1] : '') + (IS_TEST_HUB ? ' · 테스트' : ''); })
      .catch(() => {});
  }
  // ── 이번에 바뀐 점 (0.19, 12/7) ──
  // 예전 데이터가 있던 기기(HAD_HUB_DATA, apps.js)에서 업데이트 뒤 처음 열 때 한 번만. 새로 온 사람은 바로 본 것으로 적는다.
  // 어떻게 닫든(✕·확인·바탕·뒤로·사용법 보기) 본 것으로 — 다음 판에서 또 띄우려면 WHATSNEW_ID 만 바꾸고 #ov-whatsnew 글을 고친다
  const WHATSNEW_ID = '0.19';
  const WHATSNEW_KEY = HUB_NS + 'seen_whatsnew';
  function markWhatsNew() { try { lsSet(WHATSNEW_KEY, WHATSNEW_ID); } catch {} }
  function closeWhatsNew() { markWhatsNew(); document.getElementById('ov-whatsnew').classList.remove('open'); }
  // 다른 창(아래 창·동명이인 묻기·찾기·관심함)이 열려 있으면 그 위에 띄우지 않고 닫힐 때까지 기다린다 — 오래 걸리면 이번엔 건너뛰고 다음에
  function whatsNewBusy() {
    return !!document.querySelector('.overlay.open, #ov-homonym')
      || !document.getElementById('home-search').hidden || !document.getElementById('home-hearts').hidden;
  }
  function showWhatsNew(tries = 0) {
    if (localStorage.getItem(WHATSNEW_KEY) === WHATSNEW_ID) return;
    if (whatsNewBusy()) { if (tries < 40) setTimeout(() => showWhatsNew(tries + 1), 1500); return; }
    document.getElementById('ov-whatsnew').classList.add('open');
  }
  // init 끝에서 부른다 — 달력을 그린 뒤 잠깐 있다가
  function scheduleWhatsNew() {
    if (localStorage.getItem(WHATSNEW_KEY) === WHATSNEW_ID) return;
    if (!HAD_HUB_DATA) { markWhatsNew(); return; }
    setTimeout(showWhatsNew, 1200);
  }
  // 요청 폼(구글 설문지) — 작품명이 있으면 '새 작품 추가'로 미리 채운다
  const REQUEST_FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSdFhaJurpoWNMCLFHpoHRobKOl7Rt5tE-QU53BaeDCcKjUfNA/viewform';
  function openRequestForm(name) {
    const q = name ? '?usp=pp_url&entry.1282428703=' + encodeURIComponent('새 작품 추가') + '&entry.1932729430=' + encodeURIComponent(name) : '';
    window.open(REQUEST_FORM + q, '_blank', 'noopener');
  }
  // 앱이 옛 화면에 머물 때 — 이 주소의 캐시와 서비스워커만 지우고 다시 연다 (기록은 그대로)
  async function hardReload() {
    try {
      const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k)));
      const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister()));
    } catch (e) {}
    location.reload();
  }
  // 허브 데이터만 지운다(hub_ 로 시작하는 것) — 각 앱의 기록과 사진은 건드리지 않는다
  function wipeHubData() {
    if (!confirm('관심·필터와 여기서 입력한 예매 기록·메모를 모두 지울까요?\n전용 페이지의 기록은 남아요.')) return;
    if (!confirm('정말 지울까요? 되돌릴 수 없어요.')) return;
    Object.keys(localStorage).filter(k => k.startsWith(HUB_NS)).forEach(k => localStorage.removeItem(k));
    location.reload();
  }
  // ── 공연 정보 새로 받기 · 지난번과 비교 ──
  // 지문: 회차 'date time' → '역=배우|…', 이벤트 'name|start' → 'end|times'. 오늘 이후 회차만 담아 작게 둔다
  const SNAP_KEY = HUB_NS + 'snapshot', DIFF_KEY = HUB_NS + 'last_diff', NEWW_KEY = HUB_NS + 'new_works';
  const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  function showSnapshot() {
    const out = {};
    catalog('all').works.filter(w => w.kind !== 'extra').forEach(w => {
      const rows = rowsOf(w);
      if (!rows.length) return;   // 못 받은 작품은 지문을 만들지 않는다 — 전부 '없어짐'으로 보이지 않게
      const sess = {}, ev = {};
      rows.filter(r => r.date >= todayStr).forEach(r => {
        sess[r.date + ' ' + (r.time || '')] = getActorFields(r).map(k => k + '=' + bareName(r[k])).join('|');
      });
      eventsOf(w).forEach(e => { if (e.name) ev[e.name + '|' + e.startDate] = (e.endDate || '') + '|' + (e.times || []).join(','); });
      out[w.id] = { sess, ev };
    });
    return out;
  }
  function diffSnapshots(prev, next) {
    const works = [], newWorks = [];
    const nameOf = id => { const w = catalog('all').works.find(x => x.id === id) || {}; return { name: w.fullName || w.name || id, icon: w.icon || '' }; };
    Object.keys(next).forEach(id => {
      const a = prev[id], b = next[id];
      if (!a) { newWorks.push(id); return; }
      const w = catalog('all').works.find(x => x.id === id);
      const roles = w ? ((infoOf(w) || {}).roles || appInfoOf(w).roles || []) : [];
      const lbl = k => (roles.find(r => r.key === k) || {}).label || k;
      const parse = v => Object.fromEntries((v || '').split('|').filter(Boolean).map(x => x.split('=')));
      const added = Object.keys(b.sess).filter(k => !(k in a.sess));
      const gone = Object.keys(a.sess).filter(k => !(k in b.sess) && k.slice(0, 10) >= todayStr);
      // 이름이 같은 배역 칸(게스트 1~4 등)은 묶어서 견준다 — 칸 순서로 견주면 한 명 빠질 때 뒤가 다 당겨져 전부 바뀐 걸로 보였다(정찬콘 11/13)
      const cast = Object.keys(b.sess).filter(k => k in a.sess && a.sess[k] !== b.sess[k]).map(k => {
        const o = parse(a.sess[k]), n = parse(b.sess[k]), byLbl = {};
        [...new Set([...Object.keys(o), ...Object.keys(n)])].forEach(r => (byLbl[lbl(r)] = byLbl[lbl(r)] || []).push(r));
        return { k, t: Object.entries(byLbl).map(([L, ks]) => {
          const ov = ks.map(r => o[r]).filter(Boolean), nv = ks.map(r => n[r]).filter(Boolean);
          const out = ov.filter(x => !nv.includes(x)), inn = nv.filter(x => !ov.includes(x));
          if (!out.length && !inn.length) return '';
          if (out.length === 1 && inn.length === 1) return `${L} ${out[0]}→${inn[0]}`;
          return `${L} ${[...out.map(x => '빠짐 ' + x), ...inn.map(x => '추가 ' + x)].join(' · ')}`;
        }).filter(Boolean).join(', ') };
      }).filter(c => c.t);
      const ev = Object.keys(b.ev).filter(k => !(k in a.ev)).map(k => k.split('|')[0]);
      if (added.length || gone.length || cast.length || ev.length) works.push({ id, ...nameOf(id), added, gone, cast, ev });
    });
    return { works, newWorks };
  }
  async function refreshShowInfo() {
    const btn = document.getElementById('sync-btn');
    if (btn.classList.contains('spinning')) return;
    await syncNow(true);
    btn.classList.add('spinning');
    try {
      // 추가하지 않은 작품도 다시 받는다
      [_catalogRows, _catalogInfo, _catalogEvents].forEach(o => Object.keys(o).forEach(k => delete o[k]));
      _catalogTried.clear(); _cardRetried.clear();
      await ensureCatalog();
      const prev = jget(SNAP_KEY, null), next = showSnapshot();
      // 받지 못한 작품은 지난 지문을 그대로 둔다
      if (prev) Object.keys(prev).forEach(id => { if (!next[id] && catalog('all').works.some(w => w.id === id)) next[id] = prev[id]; });
      localStorage.setItem(SNAP_KEY, JSON.stringify(next));
      if (!prev) {
        localStorage.setItem(DIFF_KEY, JSON.stringify({ at: Date.now(), first: true, works: [] }));
        toast('받았어요 · 다음부터 바뀐 점을 알려 드려요');
      } else {
        const d = diffSnapshots(prev, next);
        localStorage.setItem(DIFF_KEY, JSON.stringify({ at: Date.now(), works: d.works }));
        if (d.newWorks.length) {
          const nw = jget(NEWW_KEY, {}); d.newWorks.forEach(id => { nw[id] = nw[id] || Date.now(); });
          localStorage.setItem(NEWW_KEY, JSON.stringify(nw));
        }
        toast(d.works.length || d.newWorks.length ? `바뀐 작품 ${d.works.length}${d.newWorks.length ? ` · 새 작품 ${d.newWorks.length}` : ''}` : '바뀐 점이 없어요');
      }
    } finally { btn.classList.remove('spinning'); }
    renderShowDiff(); renderTabs(); renderCalendar();
  }
  function renderShowDiff() {
    const box = document.getElementById('set-diff'); if (!box) return;
    const d = jget(DIFF_KEY, null);
    if (!d) { box.innerHTML = ''; return; }
    const at = localStamp(d.at);
    const md = k => k.slice(5, 10).replace('-', '/') + ' ' + k.slice(11);
    // 새 회차가 많으면(오픈 한 번에 수십 회) 날짜를 늘어놓지 않고 기간으로
    const span = arr => { if (arr.length <= 4) return few(arr, md); const d = [...arr].sort(); return `${d[0].slice(5, 10).replace('-', '/')}~${d[d.length - 1].slice(5, 10).replace('-', '/')} · ${arr.length}회차`; };
    const few = (arr, f) => arr.slice(0, 4).map(f).join(' · ') + (arr.length > 4 ? ` 외 ${arr.length - 4}` : '');
    // 회차마다 나뉜 같은 이벤트는 한 번만 — 몇 회차인지 붙인다
    const evNames = arr => { const c = {}; arr.forEach(x => { c[x] = (c[x] || 0) + 1; }); return Object.entries(c).map(([n, k]) => k > 1 ? `${n} (${k}회차)` : n); };
    const hearts = getHearts().works;
    const works = [...d.works].sort((a, b) => hearts.includes(b.id) - hearts.includes(a.id));
    // 받은 시각은 버튼 줄 오른쪽에 작게만. '바뀐 점 없음'·'다음부터 알려 드려요' 같은 문장은 안 쓴다 — 바뀐 게 있을 때만 아래에 목록 (11/28)
    const atEl = document.getElementById('sync-at'); if (atEl) atEl.textContent = at;
    box.innerHTML = works.length ? `<div class="sd-when">바뀐 점</div>` : '';
    // ♥ 작품만 펼치고 나머지는 '다른 작품 N개' 한 줄로 접는다(12/4 "지금도 엄청 기네"). ♥ 작품이 하나도 안 바뀌었으면 다 펼친다
    const one = w => `<div class="sd-work"><div class="sd-work-hd">${w.icon} ${w.name}${hearts.includes(w.id) ? ' ♥' : ''}</div>
        ${w.added.length ? `<div class="sd-line"><span class="sd-tag">새 회차</span>${span(w.added)}</div>` : ''}
        ${w.gone.length ? `<div class="sd-line"><span class="sd-tag">취소</span>${few(w.gone, md)}</div>` : ''}
        ${w.cast.map(c => `<div class="sd-line"><span class="sd-tag">캐스팅</span>${md(c.k)} ${c.t}</div>`).join('')}
        ${w.ev.length ? `<div class="sd-line"><span class="sd-tag">새 이벤트</span>${few(evNames(w.ev), x => x)}</div>` : ''}</div>`;
    const mine = works.filter(w => hearts.includes(w.id)), rest = works.filter(w => !hearts.includes(w.id));
    box.innerHTML += !mine.length ? works.map(one).join('') : mine.map(one).join('') + (rest.length ? `<details class="sd-more"><summary>다른 작품 ${rest.length}개 <span>${
      escHtml(rest.slice(0, 3).map(w => w.name).join(', '))}${rest.length > 3 ? ' …' : ''}</span></summary>${rest.map(one).join('')}</details>` : '');
  }
  // 새로 올라온 작품 — 찾기 첫 화면 목록 이름 옆 빨강 N 으로만 알린다 (12/3, 설정 맨 위 묶음은 뺌).
  // ♡ 하거나 7일 지나면 빠진다
  function newWorkIds() {
    const nw = jget(NEWW_KEY, {}), hearts = getHearts().works, now = Date.now();
    const ids = Object.keys(nw).filter(id => !hearts.includes(id) && now - nw[id] < 7 * 864e5);
    if (ids.length !== Object.keys(nw).length) localStorage.setItem(NEWW_KEY, JSON.stringify(Object.fromEntries(ids.map(id => [id, nw[id]]))));
    return ids;
  }

  // ── 백업·복원 ──
  // 담는 것: 이 허브(hub_ 또는 test_hub_)의 키 + 같은 주소의 작품 앱 기록. 빼는 것: 다른 허브 이름공간, 스케줄·이벤트 캐시, 비교 지문
  // 파일 안의 허브 키는 접두어를 뗀 이름으로 — 실제 허브와 테스트 사본 사이에도 옮길 수 있게
  const OTHER_NS = IS_TEST_HUB ? 'hub_' : 'test_hub_';
  const UNDO_KEY = HUB_NS + 'undo_restore';
  const HUB_SKIP = ['snapshot', 'last_diff', 'discovered', 'undo_restore', 'device', 'seen_whatsnew'];   // seen_whatsnew: 기기마다 한 번(12/7) — 백업에 안 담고, 덮어써도 남는다
  // 이 기기 표시 — 사진 없는 백업을 같은 기기에 복원할 때만 사진 번호를 그대로 쓴다(다른 기기면 그 번호는 남의 사진)
  function deviceId() {
    const k = HUB_NS + 'device'; let v = localStorage.getItem(k);
    if (!v) { v = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); try { localStorage.setItem(k, v); } catch (e) {} }
    return v;
  }
  // 되돌리기 보관본 — 하루만 둔다. 복원 뒤 기록이 바뀌었으면 되돌릴 때 알린다
  const UNDO_TTL = 24 * 3600 * 1000;
  const undoRecKey = k => /(_records|custom|notes)$/.test(k) || /(^|_)rec_/.test(k);
  const strHash = s => { s = s || ''; let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return s.length + ':' + h; };
  function saveUndo(before) {
    const after = {}; backupKeys().filter(undoRecKey).forEach(k => { after[k] = strHash(localStorage.getItem(k)); });
    try { localStorage.setItem(UNDO_KEY, JSON.stringify({ at: new Date().toISOString(), keys: before, after })); return true; }
    catch (e) { return false; }   // 저장 공간이 모자라면 되돌리기만 포기한다
  }
  function getUndo() {
    const u = pj(localStorage.getItem(UNDO_KEY) || 'null');
    if (!u || !u.keys) return null;
    if (!u.at || !(Date.now() - new Date(u.at).getTime() < UNDO_TTL)) { try { localStorage.removeItem(UNDO_KEY); } catch (e) {} return null; }
    return u;
  }
  // '12/06(일) 00:00' — 하루는 MM/DD(요), 올해가 아니면 앞에 해 (12/6 B10, DESIGN.md 2절)
  const localStamp = iso => { const d = new Date(iso); return isNaN(d) ? '' : `${ymdDow(localYmd(d))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const HUB_KEEP = ['theme', 'prefs', 'filter', 'cal_mode', 'cal_view', 'tab_visibility', 'recent_q', 'extra_off', 'tab_fold', 'tabs_open', 'actor_works'];   // 설정성 — 합치기에서 기기 값 유지
  function backupKeys() {
    return Object.keys(localStorage).filter(k => {
      if (k.startsWith(HUB_NS)) return !HUB_SKIP.includes(k.slice(HUB_NS.length));
      if (k.startsWith(OTHER_NS) || k.startsWith('test_hub_') || k.startsWith('hub_')) return false;
      return !/(_schedule|_events|^scheduleUpdatedAt|^eventsUpdatedAt)$/.test(k);
    });
  }
  const pj = v => { try { return JSON.parse(v); } catch (e) { return v; } };
  getUndo();   // 하루 지난 되돌리기 보관본은 열 때 바로 치운다(저장 공간)
  async function downloadBackup(withPhotos) {
    const hub = {}, apps = {};
    backupKeys().forEach(k => { const v = localStorage.getItem(k); if (k.startsWith(HUB_NS)) hub[k.slice(HUB_NS.length)] = v; else apps[k] = v; });
    const data = { app: 'mu:di', format: 1, at: new Date().toISOString(), device: deviceId(), hub, apps };
    // 사진은 이 허브의 메모·내 일정에 걸린 것만 (같은 브라우저의 테스트 사본 사진은 빼고)
    const photoIds = () => [...new Set([...Object.values(getNotes()).flatMap(n => (n && n.photoIds) || []), ...getCustom().flatMap(e => e.photoIds || [])])];
    if (withPhotos) { try { data.photos = Object.fromEntries(Object.entries(await PhotoDB.getMany(photoIds())).filter(([, v]) => v)); } catch (e) { toast('사진을 읽지 못해 사진 없이 저장할게요'); } }
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mudi_backup_${todayStr}${withPhotos ? '_photos' : ''}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(`백업 파일을 저장했어요 (${(blob.size / 1024).toFixed(0)}KB)`);
  }
  let _restoreData = null;
  function pickRestore(input) {
    const f = input.files && input.files[0]; input.value = '';
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let d; try { d = JSON.parse(rd.result); } catch (e) { d = null; }
      if (!d || !['mu:di', 'm.diary'].includes(d.app) || !d.hub) { toast('mu:di 백업 파일이 아니에요'); return; }   // 옛 이름(m.diary) 백업도 받는다
      _restoreData = d;
      const nRec = Object.values(d.apps || {}).concat(Object.entries(d.hub).filter(([k]) => /(^|_)rec_|records$/.test(k)).map(([, v]) => v))
        .reduce((a, v) => { const x = pj(v); return a + (Array.isArray(x) ? x.length : 0); }, 0);
      const nPh = d.photos ? Object.keys(d.photos).length : 0;
      document.getElementById('set-restore').innerHTML = `<div class="rs-box">
        <b>${d.at && !isNaN(new Date(d.at)) ? ymdDow(localYmd(new Date(d.at))) : ''}</b> 백업 · 기록 약 ${nRec}건${nPh ? ` · 사진 ${nPh}장` : ''}<br>
        <b>합치기</b>: 이 기기 기록은 두고, 없는 기록만 더합니다.<br>
        <b>덮어쓰기</b>: 이 기기 기록을 백업 내용으로 바꿉니다.<br>
        어느 쪽이든 직전 상태를 한 번 되돌릴 수 있어요.
        <div class="rs-btns"><button class="pri" onclick="applyRestore('merge')">합치기</button><button onclick="applyRestore('overwrite')">덮어쓰기</button><button onclick="_restoreData=null;renderRestoreBox()">취소</button></div></div>`;
    };
    rd.readAsText(f);
  }
