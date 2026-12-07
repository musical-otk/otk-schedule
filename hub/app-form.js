  // 앱 추가 폼 — index.html 에서 옮김. 순서: hub/README.md
  // ── 앱 추가 폼 ──
  let _presetFormId = null; // 프리셋에서 채운 폼이면 해당 프리셋 id, 직접 추가면 null

  function openAppForm() {
    _presetFormId = null;
    document.getElementById('af-name').value = '';
    document.getElementById('af-icon').value = '';
    document.getElementById('af-schedule-url').value = '';
    document.getElementById('af-app-url').value = '';
    document.getElementById('af-records-key').value = '';
    renderColorPicker('af-colors', COLOR_PALETTE[0]);
    renderPresets();
    loadPresetDates();
    setManualForm(false);
    document.getElementById('ov-settings').classList.remove('open');
    document.getElementById('ov-app-form').classList.add('open');
  }

  function renderPresets() { renderPresetList(); }

  // 끝난 공연은 접어둔다. 저장소에 계속 쌓이는데 새로 추가할 일은 거의 없다.
  // 이름으로 걸러내면 작품이 끝날 때마다 코드를 고쳐야 하므로 날짜로 판단한다.
  let _donePresetsOpen = false;
  function toggleDonePresets() {
    _donePresetsOpen = !_donePresetsOpen;
    renderPresetList();
  }

  function renderPresetList() {
    const added = new Set(getApps().map(a => a.scheduleUrl));

    const row = p => {
      const isAdded = added.has(p.scheduleUrl);
      const tail = p.lastDate
        ? `<div class="preset-date">${p.lastDate < todayStr ? '종료 ' : '~'}${endMd(p.lastDate)}</div>`
        : '';
      return `<div class="preset-item${isAdded ? ' added' : ''}" onclick="fillPresetForm('${p.id}')">
        <div class="preset-name">${p.icon ? escHtml(p.icon) + ' ' : ''}${escHtml(p.name)}${p.kind === 'data' ? ' <span class="preset-kind">정보만</span>' : ''}</div>
        ${tail}
        <div class="preset-add">${isAdded ? '추가됨' : '+ 추가'}</div>
      </div>`;
    };

    const list = allPresets().filter(p => p.kind !== 'data');
    const live = list.filter(p => !p.lastDate || p.lastDate >= todayStr);
    const done = list.filter(p =>  p.lastDate && p.lastDate <  todayStr);

    const doneHtml = done.length ? `
      <button class="app-group" onclick="toggleDonePresets()">
        <span>종료된 공연 ${done.length}</span>
        <span class="app-group-caret">${_donePresetsOpen ? '▴' : '▾'}</span>
      </button>
      ${_donePresetsOpen ? done.map(row).join('') : ''}` : '';

    const extraRow = !getApps().some(a => a.id === EXTRA_ID)
      ? `<div class="preset-item" onclick="addExtraApp()">
          <div class="preset-name">${EXTRA_APP.icon} 기타 공연 (콘서트 등)</div>
          <div class="preset-add">+ 추가</div>
        </div>` : '';
    document.getElementById('preset-list').innerHTML =
      live.map(row).join('') + extraRow + doneHtml +
      `<button class="add-app-btn" style="margin-top:8px" onclick="discoverApps(false)">
        🔄 저장소에서 새 작품 찾기
      </button>`;
  }

  function setManualForm(open) {
    document.getElementById('af-manual').hidden = !open;
    document.querySelector('#af-manual-toggle .app-group-caret').textContent = open ? '▴' : '▾';
  }
  function toggleManualForm() {
    const open = document.getElementById('af-manual').hidden;
    if (open) {
      // 프리셋으로 채워졌던 값이 남아 있으면 안 된다
      _presetFormId = null;
      ['af-name','af-icon','af-schedule-url','af-app-url','af-records-key']
        .forEach(id => document.getElementById(id).value = '');
      renderColorPicker('af-colors', COLOR_PALETTE[0]);
    }
    setManualForm(open);
    if (open) document.getElementById('af-name').scrollIntoView({block: 'center', behavior: 'smooth'});
  }

  // 알려진 앱은 고칠 게 거의 없어 폼을 거치지 않고 바로 추가한다.
  // 여러 개를 연달아 넣을 수 있게 창은 열어둔다.
  function fillPresetForm(id, viaActor) {
    const preset = allPresets().find(p => p.id === id);
    if (!preset) return false;
    if (getApps().find(a => a.scheduleUrl === preset.scheduleUrl)) return false;
    _presetFormId = id;
    document.getElementById('af-name').value = preset.name;
    document.getElementById('af-icon').value = preset.icon;
    document.getElementById('af-schedule-url').value = preset.scheduleUrl;
    document.getElementById('af-app-url').value = preset.appUrl;
    document.getElementById('af-records-key').value = preset.recordsKey || '';
    renderColorPicker('af-colors', preset.color);
    return saveAppForm(true, viaActor).then(() => true);   // 스케줄까지 받은 뒤 끝난다 (addPresetById 가 기다림)
  }

  function closeAppForm() {
    document.getElementById('ov-app-form').classList.remove('open');
    showHearts();
  }

  async function saveAppForm(keepOpen, viaActor) {
    const name        = document.getElementById('af-name').value.trim();
    const icon        = document.getElementById('af-icon').value.trim();
    const scheduleUrl = document.getElementById('af-schedule-url').value.trim();
    const appUrl      = document.getElementById('af-app-url').value.trim();
    const recordsKey  = document.getElementById('af-records-key').value.trim();
    if (!name || !scheduleUrl) { alert('앱 이름과 스케줄 URL을 입력해주세요'); return; }
    // 선택된 칸이 없으면 프리셋 색을 쓴다. 팔레트 기본값으로 떨어뜨리면
    // 서로 다른 작품이 전부 같은 색이 되어버린다.
    const presetColor = _presetFormId ? (allPresets().find(p => p.id === _presetFormId) || {}).color : null;
    const color = document.querySelector('#af-colors .color-swatch.selected')?.dataset.hex
                  || presetColor || COLOR_PALETTE[0];
    const id = _presetFormId || ('app_' + Date.now());
    const app = { id, name, icon, scheduleUrl, appUrl, color, recordsKey: recordsKey || null };
    const preset = _presetFormId ? allPresets().find(p => p.id === _presetFormId) : null;
    if (preset && preset.kind) app.kind = preset.kind;
    if (viaActor) app.viaActor = true;
    else { const h = getHearts(); if (!h.works.includes(id)) saveHearts({ ...h, works: [...h.works, id] }); }
    if (preset && preset.deepLink === false) app.deepLink = false;
    const apps = getApps();
    apps.push(app);
    saveApps(apps);
    // 스케줄은 3초까지만 기다린다 — 망이 멈추면 저장(addPresetById 를 기다림)이 끝없이 멈춘 것처럼 보였다.
    // 늦으면 찾기에서 받아 둔 회차로 먼저 그리고, 다 받으면 달력·열린 날짜 창·찾기를 다시 그린다
    const load = loadSchedule(app).then(rows => { schedules[id] = rows; return true; }, () => false);
    const quick = await Promise.race([load, new Promise(r => setTimeout(() => r('slow'), 3000))]);
    if (quick === 'slow') load.then(ok => {
      if (!ok || !getApps().some(a => a.id === id)) return;
      renderCalendar();
      if (document.getElementById('ov-detail').classList.contains('open') && _customFormDs) openDay(_customFormDs, true);
      if (!document.getElementById('home-search').hidden) renderSearch();
    });
    // 못 받았거나 아직이면 찾기에서 이미 받아 둔 회차를 쓴다
    if (!(schedules[id] || []).length && (_catalogRows[id] || []).length) schedules[id] = _catalogRows[id];
    loadEvents([app]);
    _presetFormId = null;
    renderTabs();
    renderFrames();
    refreshStatus();
    renderCalendar();
    if (keepOpen) {
      renderPresetList();
      toast(`${name} 추가됨`);
      return;
    }
    document.getElementById('ov-app-form').classList.remove('open');
    showHearts();
  }

