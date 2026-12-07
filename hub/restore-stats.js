  // 복원 합치기·되돌리기, 월별 통계, 설정 작품 목록 — index.html 에서 옮김. 순서: hub/README.md
  function renderRestoreBox() {
    const box = document.getElementById('set-restore'); if (!box) return;
    const u = getUndo();
    box.innerHTML = u ? `<div class="rs-box">${localStamp(u.at)} 복원 전으로 되돌릴 수 있어요 (하루 동안).
      <div class="rs-btns"><button onclick="undoRestore()">↩ 복원 되돌리기</button><button onclick="localStorage.removeItem(UNDO_KEY);renderRestoreBox()">되돌리기 안 함</button></div></div>` : '';
  }
  // 합치기 — 기록(id 가 있는 배열)은 id 합집합, 같은 id 는 updatedAt 늦은 쪽(없으면 기기). 같은 회차 다른 id 는 다른 표(여러 장) — 둘 다 둔다 (12/5)
  // id 없는 옛 표는 회차와 좌석(층·열·번)이 같을 때만 같은 표로 본다
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const sameSess = (a, b) => a.date && a.date === b.date && (a.time || '') === (b.time || '') && (a.appId || a.showId || '') === (b.appId || b.showId || '')
    && (a.kind || '') === (b.kind || '') && (a.name || '') === (b.name || '');   // 내 일정은 작품 id 가 없다 — 같은 날 다른 일정을 같은 것으로 보지 않게
  const sameSeat = (a, b) => ['seatFloor', 'seatZone', 'seatNumber'].every(k => String(a[k] ?? '') === String(b[k] ?? ''));
  const hasId = x => x.id !== undefined && x.id !== null && x.id !== '';
  function mergeVal(dev, bak) {
    if (dev === undefined || dev === null) return bak;
    if (bak === undefined || bak === null) return dev;
    if (Array.isArray(dev) && Array.isArray(bak)) {
      if ([...dev, ...bak].every(x => isObj(x) && ('id' in x || 'date' in x))) {
        const out = dev.slice();
        bak.forEach(b => {
          if (hasId(b)) {
            const i = out.findIndex(d => d.id === b.id);
            if (i >= 0) { if (b.updatedAt && out[i].updatedAt && b.updatedAt > out[i].updatedAt) out[i] = b; }
            else out.push(b);
          } else if (!out.some(d => !hasId(d) && sameSess(d, b) && sameSeat(d, b))) out.push(b);
        });
        return out;
      }
      const seen = new Set(dev.map(x => JSON.stringify(x)));
      return dev.concat(bak.filter(x => !seen.has(JSON.stringify(x))));
    }
    if (isObj(dev) && isObj(bak)) {
      if ('photoIds' in dev || 'memo' in dev) return dev;   // 메모·사진 한 칸은 통째로 기기 쪽
      const out = { ...dev };
      Object.keys(bak).forEach(k => { out[k] = mergeVal(dev[k], bak[k]); });
      return out;
    }
    return dev;
  }
  // keep: 같은 기기 백업이라 사진 번호가 이 기기 것 — 그대로 둔다. 아니면 새로 받은 사진만 남기고 모르는 번호는 버린다
  function remapPhotos(v, map, keep) {
    if (Array.isArray(v)) return v.map(x => remapPhotos(x, map, keep));
    if (!isObj(v)) return v;
    const out = {};
    Object.keys(v).forEach(k => {
      out[k] = k === 'photoIds' && Array.isArray(v[k])
        ? v[k].map(id => map[id] !== undefined ? map[id] : (keep ? id : null)).filter(id => id !== null)
        : remapPhotos(v[k], map, keep);
    });
    return out;
  }
  async function applyRestore(mode) {
    const d = _restoreData; if (!d) return;
    if (mode === 'overwrite' && !confirm('이 기기의 기록을 백업 내용으로 바꿀까요? (한 번 되돌릴 수 있어요)')) return;
    // 직전 상태 보관 (사진은 지우지 않으니 보관하지 않는다)
    const before = {}; backupKeys().forEach(k => { before[k] = localStorage.getItem(k); });
    // 사진 — 새 id 를 받고 기록 속 photoIds 를 바꾼다
    const map = {}, sameDevice = !d.photos && !!d.device && d.device === deviceId();
    if (d.photos) for (const [old, src] of Object.entries(d.photos)) { try { map[old] = await PhotoDB.put(src); } catch (e) {} }
    const want = {};
    Object.entries(d.hub).forEach(([k, v]) => { if (!HUB_SKIP.includes(k)) want[HUB_NS + k] = v; });
    Object.entries(d.apps || {}).forEach(([k, v]) => { want[k] = v; });
    try {
      if (mode === 'overwrite') backupKeys().forEach(k => localStorage.removeItem(k));
      Object.entries(want).forEach(([k, raw]) => {
        let v = pj(raw);
        if (k.startsWith(HUB_NS)) v = remapPhotos(v, map, sameDevice);
        if (mode === 'merge' && localStorage.getItem(k) !== null) {
          const logical = k.startsWith(HUB_NS) ? k.slice(HUB_NS.length) : k;
          if (HUB_KEEP.includes(logical) || /_settings$/.test(k)) return;
          v = mergeVal(pj(localStorage.getItem(k)), v);
        }
        localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      });
    } catch (e) {
      // 저장 공간이 차는 등 중간에 실패하면 원래대로
      backupKeys().forEach(k => localStorage.removeItem(k));
      Object.entries(before).forEach(([k, v]) => localStorage.setItem(k, v));
      toast('복원하지 못해 원래대로 두었어요 (' + e.message + ')');
      return;
    }
    _restoreData = null;
    const undoOk = saveUndo(before);
    toast((mode === 'merge' ? '합쳤어요' : '덮어썼어요') + (undoOk ? '' : ' · 저장 공간이 모자라 되돌리기는 남기지 못했어요'));
    setTimeout(() => location.reload(), 600);
  }
  function undoRestore() {
    const u = getUndo();
    if (!u) { renderRestoreBox(); return; }
    const after = u.after || {};
    const changed = backupKeys().filter(undoRecKey).filter(k => k in after ? strHash(localStorage.getItem(k)) !== after[k] : !!localStorage.getItem(k));
    const warn = changed.length ? `

⚠️ 복원한 뒤에 바뀐 기록이 있어요 (${changed.length}곳). 되돌리면 그 사이 넣거나 고친 기록도 사라져요.` : '';
    if (!confirm('복원하기 전 상태로 되돌릴까요?' + warn)) return;
    backupKeys().forEach(k => localStorage.removeItem(k));
    Object.entries(u.keys).forEach(([k, v]) => localStorage.setItem(k, v));
    localStorage.removeItem(UNDO_KEY);
    toast('되돌렸어요');
    setTimeout(() => location.reload(), 600);
  }

  // 앱 기록 다시 읽기 — 네트워크 없이 각 앱 기록(localStorage)만 다시 읽어 달력을 그린다
  function reloadRecords() {
    renderTabs(); renderCalendar();
    const n = Object.values(getAttended()).reduce((a, v) => a + v.length, 0);
    toast(`기록 ${n}건을 불러왔어요`);
  }
  // ── 월별 통계 (11/27) ──
  // 관람 = 지난 날짜 · 예정 = 오늘부터. 양도·미정은 세지 않고 아래 한 줄로만.
  // 배우: 허브 회차 캐스팅(동명이인은 '#id' 그대로) + 내 일정 공연의 출연 칸(castIds 로 고른 사람, 표에 있는데 안 고른 이름은 '(?)')
  let _stMonth = '', _stOpen = null;
  // 회차 기준으로 센다 (11/29 B14): 같은 회차 여러 장 = 1. 그 회차에 예매가 한 장이라도 있으면 관람·예정,
  // 아니면 미정이 있으면 미정, 다 넘겼으면 양도 — 미정·양도는 따로 한 줄
  function statsItems() {
    const out = [], att = getAttended(), apps = getApps();
    Object.entries(att).forEach(([ds, recs]) => {
      const by = new Map();
      recs.forEach(r => {
        const row = (schedules[r.appId] || []).find(s => s.date === ds && recHit(r, r.appId, s));
        const k = r.appId + '|' + (r.time || (row && row.time) || '') + '|' + (r.showId || (row && row._showId) || '');
        if (!by.has(k)) by.set(k, { r, row, recs: [] });
        by.get(k).recs.push(r);
      });
      by.forEach(({ r, row, recs: rs }) => {
        const app = apps.find(a => a.id === r.appId); if (!app) return;
        const cast = row ? getActorFields(row).map(k => row[k]).filter(v => typeof v === 'string' && v) : [];
        const skip = rs.some(x => !x.transferred && !x.tentative) ? '' : rs.some(x => x.tentative) ? 'tent' : 'trans';
        out.push({ ds, time: r.time || (row && row.time) || '', key: r.appId + '|' + (r.showId || (row && row._showId) || ''),
          name: sessName(app, row), icon: app.icon || '🎭', color: app.color || '#888', cast, skip });
      });
    });
    getCustom().filter(e => customKind(e) === 'show' && e.date).forEach(e => {
      const cast = castNames(e.cast).map(n => e.castIds && e.castIds[n] ? n + NAME_TAG + e.castIds[n] : PEOPLE[n] ? n + '(?)' : n);
      out.push({ ds: e.date, time: e.time || '', key: 'c|' + norm(e.name), name: e.name, icon: customIcon(e), color: e.color || '#888', cast,
        skip: e.transferred ? 'trans' : e.tentative ? 'tent' : '' });   // 양도한 내 일정은 표 양도처럼 세지 않는다 (12/5)
    });
    return out;
  }
  function openStats() {
    _stMonth = _stMonth || todayStr.slice(0, 7); _stOpen = null;
    renderStats();
    document.getElementById('ov-stats').classList.add('open');
  }
  function stShift(d) {
    const [y, m] = _stMonth.split('-').map(Number), t = new Date(y, m - 1 + d, 1);
    _stMonth = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0'); _stOpen = null; renderStats();
  }
  function stToggle(k) { _stOpen = _stOpen === k ? null : k; renderStats(); }
  function renderStats() {
    const all = statsItems(), mon = all.filter(x => x.ds.slice(0, 7) === _stMonth);
    const live = mon.filter(x => !x.skip), past = live.filter(x => x.ds < todayStr), next = live.filter(x => x.ds >= todayStr);
    const [y, m] = _stMonth.split('-').map(Number);
    const by = {};
    live.forEach(x => { const g = by[x.key] = by[x.key] || { ...x, past: 0, next: 0, list: [] }; x.ds < todayStr ? g.past++ : g.next++; g.list.push(x); });
    const works = Object.values(by).sort((a, b) => (b.past + b.next) - (a.past + a.next) || a.name.localeCompare(b.name, 'ko'));
    const max = Math.max(1, ...works.map(g => g.past + g.next));
    const actors = {};
    live.forEach(x => new Set(x.cast).forEach(n => { actors[n] = (actors[n] || 0) + 1; }));
    const top = Object.entries(actors).sort((a, b) => b[1] - a[1] || bareName(a[0]).localeCompare(bareName(b[0]), 'ko')).slice(0, 8);
    const trans = mon.filter(x => x.skip === 'trans').length, tent = mon.filter(x => x.skip === 'tent').length;
    const skipTxt = [trans && '양도 ' + trans, tent && '미정 ' + tent].filter(Boolean).join(' · ');
    const fmtD = x => { const d = new Date(x.ds + 'T00:00:00'); return `${+x.ds.slice(5, 7)}/${+x.ds.slice(8)}(${DOW[d.getDay()]}) ${escHtml(x.time)}`; };
    // 최근 6개월 — 고른 달이 맨 오른쪽
    const months = [...Array(6)].map((_, i) => { const t = new Date(y, m - 6 + i, 1); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0'); });
    const cnt = months.map(k => all.filter(x => !x.skip && x.ds.slice(0, 7) === k).length), cmax = Math.max(1, ...cnt);
    document.getElementById('st-body').innerHTML = `
      <div class="st-nav"><button onclick="slideStats(-1)">‹</button><div class="st-month">${y}년 ${m}월</div><button onclick="slideStats(1)">›</button></div>
      ${live.length ? `<div class="st-sum"><b>${past.length}</b>회 관람${next.length ? ` · 예정 ${next.length}회` : ''} · 작품 ${works.length}개</div>
      ${skipTxt ? `<div class="st-sub">${skipTxt}</div>` : ''}
      <div class="section-title">작품별</div>
      ${works.map(g => `<div class="st-row" onclick="stToggle('${jsq(g.key)}')">
          <span class="st-name">${escHtml(g.icon)} ${escHtml(g.name)}</span>
          <span class="st-bar"><span class="st-fill" style="width:${(g.past + g.next) / max * 100}%"><i style="width:${g.past / (g.past + g.next) * 100}%;background:${escHtml(g.color)}"></i><i style="flex:1;background:${escHtml(g.color)};opacity:.35"></i></span></span>
          <span class="st-n">${g.past + g.next}</span></div>
        ${_stOpen === g.key ? `<div class="st-list">${g.list.sort((a, b) => (a.ds + a.time).localeCompare(b.ds + b.time)).map(x =>
          `<div onclick="document.getElementById('ov-stats').classList.remove('open');openDay('${x.ds}')">${fmtD(x)}${x.ds >= todayStr ? ' · 예정' : ''}${x.cast.length ? ' · ' + escHtml(x.cast.map(bareName).join(' ')) : ''}</div>`).join('')}</div>` : ''}`).join('')}
      ${top.length ? `<div class="section-title">많이 본 배우</div>
      <div class="st-actors">${top.map(([n, c]) => `<span>${escHtml(n.endsWith('(?)') ? n : actorLabel(n))}<b>${c}</b></span>`).join('')}</div>` : ''}`
      : `<div class="st-empty">이 달 기록이 없어요${skipTxt ? ` (${skipTxt})` : ''}</div>`}
      <div class="section-title">최근 6개월</div>
      <div class="st-trend">${months.map((k, i) => `<div class="${k === _stMonth ? 'on' : ''}" onclick="_stMonth='${k}';_stOpen=null;renderStats()">
        <span>${cnt[i] || ''}</span><i style="height:${cnt[i] / cmax * 56}px"></i><span>${+k.slice(5)}월</span></div>`).join('')}</div>`;
  }
  function closeSettings() { document.getElementById('ov-settings').classList.remove('open'); }

  // 종료된 공연은 목록에서도 접어둔다. 지우기는 애매하고, 펼쳐 놓으면 계속 길어진다.
  let _finishedOpen = false;
  function toggleFinishedApps() {
    _finishedOpen = !_finishedOpen;
    renderSettingsAppList();
  }

  function appListRow(app, vis) {
    const mode     = vis[app.id] || 'auto';
    const finished = isFinished(app.id);
    const last     = lastShowDate(app.id);
    const pre      = presetOf(app.id);
    const preset   = pre ? pre.icon : null;
    const iconOff  = pre && ((preset && app.icon !== preset) ||
                             (pre.color && app.color !== pre.color));

    const note = mode === 'show' ? '항상 표시'
               : mode === 'hide' ? '항상 숨김'
               : finished ? `공연 종료 (~${endMd(last)}) · 자동 숨김`
               : last ? `~${endMd(last)}` : '스케줄 없음';   // 날짜는 '~01/17' (12/6 3차 11, DESIGN.md 2절)

    // 눈알 아이콘은 무슨 상태인지 읽히지 않았다. 현재 값을 글자로 적는다.
    const label = mode === 'show' ? '표시' : mode === 'hide' ? '숨김' : '자동';

    return `
      <div class="app-list-item">
        <div class="app-list-name">
          ${app.icon ? escHtml(app.icon) + ' ' : ''}${escHtml(app.name)}
          <div class="app-list-note">${note}</div>
        </div>
        ${iconOff ? `<button class="app-list-mini" title="프리셋 아이콘·색으로 되돌리기"
            onclick="resetIconToPreset('${app.id}')">${preset || '🎨'}↩</button>` : ''}
        <button class="app-list-vis mode-${mode}"
                title="가로탭 표시 · 자동/표시/숨김 순환"
                onclick="cycleVisibility('${app.id}')">${label}</button>
        <button class="app-list-del" onclick="deleteApp('${app.id}')">✕</button>
      </div>`;
  }

  function renderSettingsAppList() {
    const apps = getApps().filter(a => !a.viaActor);
    const vis  = getVisibility();
    if (!apps.length) {
      document.getElementById('app-list-ui').innerHTML =
        '<div style="font-size:var(--fs-s);color:var(--text3);padding:6px 0">등록된 앱이 없어요</div>';
      return;
    }

    const live = apps.filter(a => !isFinished(a.id));
    const done = apps.filter(a =>  isFinished(a.id));

    const doneHtml = done.length ? `
      <button class="app-group" onclick="toggleFinishedApps()">
        <span>종료된 공연 ${done.length}</span>
        <span class="app-group-caret">${_finishedOpen ? '▴' : '▾'}</span>
      </button>
      ${_finishedOpen ? done.map(a => appListRow(a, vis)).join('') : ''}` : '';

    document.getElementById('app-list-ui').innerHTML =
      live.map(a => appListRow(a, vis)).join('') + doneHtml;
  }

  // ON/OFF — 고른 값이 자동 판정과 같으면 자동으로 돌려 둔다 (그래야 막공 3일 뒤 자동으로 꺼진다)
  function cycleVisibility(id) {
    const app = getApps().find(a => a.id === id) || { id };
    const want = !isTabVisible(app);
    setVisibility(id, want === !autoHidden(id) ? 'auto' : want ? 'show' : 'hide');
  }

