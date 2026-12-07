  // 초기화(init)·동기화, 토스트, 밀어서 넘기기, 시작 — index.html 에서 옮김. 순서: hub/README.md
  // ── 초기화 ──
  // localStorage base64 → IndexedDB 마이그레이션 (구버전 데이터 변환)
  async function migratePhotosToIndexedDB() {
    let migrated = false;
    const notes = getNotes();
    for (const key of Object.keys(notes)) {
      const note = notes[key];
      if (Array.isArray(note.photos) && note.photos.length > 0 && !note.photoIds) {
        const ids = [];
        for (const b64 of note.photos) {
          const id = await PhotoDB.put(b64);
          ids.push(id);
        }
        note.photoIds = ids;
        delete note.photos;
        migrated = true;
      }
    }
    if (migrated) localStorage.setItem(NOTES_KEY, JSON.stringify(notes));

    let customMigrated = false;
    const customs = getCustom();
    for (const e of customs) {
      if (Array.isArray(e.photos) && e.photos.length > 0 && !e.photoIds) {
        const ids = [];
        for (const b64 of e.photos) {
          const id = await PhotoDB.put(b64);
          ids.push(id);
        }
        e.photoIds = ids;
        delete e.photos;
        customMigrated = true;
      }
    }
    if (customMigrated) localStorage.setItem(CUSTOM_KEY, JSON.stringify(customs));
  }

  // 앱을 추가한 뒤에도 '앱을 추가해 주세요' 가 남아 있던 것을 막는다.
  // 상태 문구를 만드는 곳을 한 군데로 모은다.
  function refreshStatus(failed) {
    const status = document.getElementById('status');
    // 작품이 없을 때 안내는 달력 위 점선 상자(#hub-empty)가 한다 — 달력 아래 같은 문장은 뺐다 (12/4)
    if (!getApps().length) {
      status.style.display = 'none';
    } else if (failed && failed.length) {
      status.textContent = `⚠️ 스케줄을 못 불러온 작품: ${failed.join(', ')}`;
      status.style.display = '';
    } else {
      status.style.display = 'none';
    }
  }

  let _toastTimer = null;
  // detail: 알림 아래 작은 글(복사한 내용 등) — 있으면 읽을 시간만큼 조금 더 오래 (12/5)
  function toast(msg, detail) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    if (detail) { const d = document.createElement('div'); d.className = 'toast-detail'; d.textContent = detail; el.appendChild(d); }
    el.classList.add('show');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => el.classList.remove('show'), detail ? 4000 : 2200);
  }

  // ── 동기화 ──
  // 관람 기록은 각 앱이 같은 오리진의 localStorage 에 쓰므로 데이터 자체는 공유된다.
  // 문제는 허브가 다시 그릴 일이 없다는 것 — 앱에서 기록하고 돌아와도 화면이 그대로였다.
  let _syncing = false, _syncP = null;
  // 진행 중인 동기화가 있으면 그것을 기다린다 — 공연 정보 새로 받기가 옛 스케줄로 비교하지 않게
  function syncNow(silent) {
    if (_syncP) return _syncP;
    _syncP = syncRun(silent).finally(() => { _syncP = null; });
    return _syncP;
  }
  async function syncRun(silent) {
    _syncing = true;
    const btn = document.getElementById('sync-btn') || document.createElement('i');
    btn.classList.add('spinning');

    const apps = getApps();
    const failed = [];
    try {
      await Promise.all(apps.map(async app => {
        try {
          schedules[app.id] = await loadSchedule(app, { cache: 'no-cache' });
        } catch (e) {
          failed.push(`${app.name}(${e.message})`);
        }
      }));

      refreshStatus(failed);
      renderTabs();
      renderCalendar();        // getAttended() 가 여기서 각 앱 기록을 다시 읽는다
      await loadEvents(apps);
      await discoverApps(true);
    } finally {
      // 중간에 터지면 버튼이 계속 돌고 두 번 다시 못 누르게 된다
      btn.classList.remove('spinning');
      _syncing = false;
    }

    if (!silent) {
      if (failed.length) { toast(`⚠️ ${failed.join(', ')}`); }
      else {
        // 몇 건인지만 말하면 0건일 때 원인을 알 수 없다. 어디가 비었는지 보여준다.
        const att = getAttended();
        const n = Object.values(att).reduce((a, v) => a + v.length, 0);
        const noKey = apps.filter(a => !a.recordsKey).map(a => a.name);
        if (n > 0)            toast(`기록 ${n}건을 불러왔어요`);
        else if (noKey.length) toast(`기록을 못 읽은 작품: ${noKey.join(', ')}`);
        else                   toast('저장된 기록이 없어요');
      }
    }
  }

  // 앱 탭에서 기록하고 돌아오는 경우가 가장 흔하다. 그때는 알아서 다시 읽는다.
  function refreshRecords() {
    if (currentView === 'cal') { renderTabs(); renderCalendar(); }
  }
  // 다른 탭이나 별도로 띄운 앱에서 기록했을 때 (같은 오리진에서만 발생)
  addEventListener('storage', e => { if (e.key === HEARTS_KEY) _hearts = null; refreshRecords(); });
  // 홈 화면에서 다시 열었을 때
  addEventListener('visibilitychange', () => { if (!document.hidden) { refreshToday(); refreshRecords(); } });

  async function init() {
    applyTheme(getTheme()); applyStatsBtn(); applyChipStyle();
    renderDowHead();
    const t = new Date();
    currentYear = t.getFullYear(); currentMonth = t.getMonth();
    syncPresetIcons();
    await ensureExtraApp();
    renderTabs();
    renderFrames();
    await migratePhotosToIndexedDB();
    const apps = getApps();
    if (!apps.length) { refreshStatus(); renderTabs(); renderCalendar(); scheduleWhatsNew(); discoverApps(true).then(migrateExtraShows).then(migrateDataToApps).then(adoptBookedApps).then(syncActorWorks, syncActorWorks).then(takeHashAdd).then(() => peopleReady).then(askHomonymHearts); return; }
    // 스케줄 로드 실패를 조용히 삼키지 않는다. 어떤 앱이 안 떴는지 알려준다.
    const failed = [];
    await Promise.all(apps.map(async app => {
      try {
        schedules[app.id] = await loadSchedule(app);
      } catch (e) {
        failed.push(`${app.name}(${e.message})`);
      }
    }));

    refreshStatus(failed);

    renderTabs();          // 스케줄이 있어야 '공연 종료' 판정이 되므로 다시 그린다
    renderCalendar();
    loadEvents(apps);      // 주간 보기에 붙일 특전·이벤트 (백그라운드)
    scheduleWhatsNew();    // 0.19 '이번에 바뀐 점' — 예전 사용자에게 한 번 (settings.js)

    // 새 작품 자동 발견 (백그라운드, 실패해도 조용히) → 관심 배우가 나오는 새 작품을 달력에
    discoverApps(true).then(() => { syncPresetIcons(); renderTabs(); }).then(migrateExtraShows).then(migrateDataToApps).then(adoptBookedApps).then(syncActorWorks, syncActorWorks).then(takeHashAdd).then(() => peopleReady).then(askHomonymHearts);   // 새로 읽은 이름을 바로 탭에
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');

  // 키보드가 올라오면 보이는 영역만 줄어드는 브라우저가 있다 (iOS 사파리, 예전 안드로이드 크롬).
  // 그때 아래에 붙은 창(찾기·필터)이 키보드에 덮인다 → 창을 보이는 영역에 맞춘다
  if (window.visualViewport) {
    const vv = window.visualViewport;
    const fitVV = () => {
      const s = document.documentElement.style;
      s.setProperty('--vv-h', vv.height + 'px');
      s.setProperty('--vv-top', vv.offsetTop + 'px');
    };
    vv.addEventListener('resize', fitVV);
    vv.addEventListener('scroll', fitVV);
    fitVV();
  }

  // 사진 뷰어 터치 이벤트 (passive:false 필요)
  const _pvImg = document.getElementById('photo-viewer-img');
  _pvImg.addEventListener('touchstart', pvTouchStart, {passive: false});
  _pvImg.addEventListener('touchmove',  pvTouchMove,  {passive: false});
  _pvImg.addEventListener('touchend',   pvTouchEnd,   {passive: false});
  _pvImg.addEventListener('dblclick', (e) => { e.stopPropagation(); pvToggleZoom(); });

  // 뒤로가기 버튼: 오버레이 닫기 (PWA 앱 종료 방지)
  const OVERLAY_CLOSE_ORDER = ['ov-photo-view','ov-note','ov-custom','ov-extra-rec','ov-ev','ov-app-form','ov-filter','ov-hidden','ov-whatsnew','ov-settings','ov-detail'];
  history.pushState({pwa:true}, '');
  window.addEventListener('popstate', () => {
    history.pushState({pwa:true}, '');
    for (const id of OVERLAY_CLOSE_ORDER) {
      const el = document.getElementById(id);
      if (el?.classList.contains('open')) { if (id === 'ov-note') closeNoteForm(); else if (id === 'ov-custom') closeCustomForm(); else if (id === 'ov-extra-rec') closeExtraRec(); else if (id === 'ov-ev') closeEvSheet(); else if (id === 'ov-whatsnew') closeWhatsNew(); else el.classList.remove('open'); return; }   // 메모·내 일정·기록 창은 날짜 상세에서 열었으면 그리로
    }
    if (!document.getElementById('home-search').hidden) { closeSearch(); return; }
    if (!document.getElementById('home-hearts').hidden) { closeHearts(); return; }
  });

  // 달력을 옆으로 밀면 ‹ › 와 같다 (월간은 한 달, 주간은 한 주). 세로 스크롤과 헷갈리지 않게 가로로 충분히 밀었을 때만
  // 월별 통계도 같은 손짓으로 달을 넘긴다 (11/28). 찾기 카드 작은 달력도 같은 판정(11/30)
  // onSwipe(el, go, from): el 에서 가로로 60px 이상·세로의 1.5배 이상·700ms 안에 밀면 go(왼쪽 = 1 다음, 오른쪽 = -1 이전).
  // from(target) 이 있으면 그 요소 위에서 시작한 손짓만 본다(위임용). 세로 스크롤은 막지 않는다(passive)
  function onSwipe(el, go, from) {
    let x0 = null, y0 = 0, t0 = 0;
    el.addEventListener('touchstart', e => {
      if (e.touches.length !== 1 || (from && !from(e.target))) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    el.addEventListener('touchend', e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - t0 > 700) return;
      go(dx < 0 ? 1 : -1);
    }, { passive: true });
  }
  ['cal-grid', 'cal-week', 'st-body'].forEach(id =>
    onSwipe(document.getElementById(id), d => id === 'st-body' ? slideStats(d) : slideCal(d)));
  // 찾기 카드 작은 달력 — 다시 그려지므로 찾기 결과에 한 번만 붙인다. 격자(.mc-grid) 위에서만(그날 상자·목록은 무시)
  onSwipe(document.getElementById('srch-results'), d => {
    myCalMove(d);
    slideIn(document.querySelector('#srch-results .mycal .mc-grid'), d);
  }, t => !!(t.closest && t.closest('.mycal .mc-grid')));
  // 넘긴 쪽에서 새 달력이 미끄러져 들어온다. 움직임 줄이기 설정이면 그냥 바꾼다
  function slideIn(el, d) {
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.animate && el.animate([{ transform: `translateX(${d * 48}px)`, opacity: 0.25 }, { transform: 'none', opacity: 1 }],
      { duration: 220, easing: 'cubic-bezier(.2,.7,.3,1)' });
  }
  function slideStats(d) { stShift(d); slideIn(document.getElementById('st-body'), d); }
  function slideCal(d) {
    changeMonth(d);
    slideIn(document.getElementById(getCalView() === 'week' ? 'cal-week' : 'cal-grid'), d);
  }

  init();
