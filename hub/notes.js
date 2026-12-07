  // 사진 저장소(IndexedDB), 메모·사진, 사진 뷰어 — index.html 에서 옮김. 순서: hub/README.md
  // ── PhotoDB (IndexedDB) ──
  const PhotoDB = (() => {
    const DB_NAME = 'otk-photos', STORE = 'photos';
    let _db = null;
    function open() {
      if (_db) return Promise.resolve(_db);
      return new Promise((res, rej) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = e => e.target.result.createObjectStore(STORE, {autoIncrement: true});
        req.onsuccess = e => { _db = e.target.result; res(_db); };
        req.onerror = e => rej(e.target.error);
      });
    }
    async function put(dataUrl) {
      const db = await open();
      return new Promise((res, rej) => {
        const req = db.transaction(STORE,'readwrite').objectStore(STORE).add(dataUrl);
        req.onsuccess = e => res(e.target.result);
        req.onerror = e => rej(e.target.error);
      });
    }
    async function remove(id) {
      const db = await open();
      return new Promise((res, rej) => {
        const req = db.transaction(STORE,'readwrite').objectStore(STORE).delete(id);
        req.onsuccess = () => res();
        req.onerror = e => rej(e.target.error);
      });
    }
    async function getMany(ids) {
      if (!ids || !ids.length) return {};
      const db = await open();
      return new Promise((res, rej) => {
        const result = {}, tx = db.transaction(STORE);
        let pending = ids.length;
        ids.forEach(id => {
          const req = tx.objectStore(STORE).get(id);
          req.onsuccess = e => { result[id] = e.target.result; if (!--pending) res(result); };
          req.onerror = e => rej(e.target.error);
        });
      });
    }
    async function all() {
      const db = await open();
      return new Promise((res, rej) => {
        const out = {}, req = db.transaction(STORE).objectStore(STORE).openCursor();
        req.onsuccess = e => { const c = e.target.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); };
        req.onerror = e => rej(e.target.error);
      });
    }
    return {put, remove, getMany, all};
  })();

  // ── 메모/사진 ──
  const NOTES_KEY = HUB_NS + 'notes';
  function getNotes() { try { return JSON.parse(localStorage.getItem(NOTES_KEY)) || {}; } catch { return {}; } }
  function saveNotes(n) { lsSet(NOTES_KEY, JSON.stringify(n)); }

  let _noteKey = '', _notePendingPhotos = []; // base64[] in memory during editing
  let _noteFromEv = null;    // 회차 자세히(ov-ev)의 회차 메모에서 열었나 — 그 창(search.js _evCur). 닫거나 저장하면 그 창을 다시 연다 (12/6 B7)
  let _noteFromDay = false;   // 날짜 상세에서 열었나 — 취소·✕·바깥·뒤로로 닫으면 날짜 상세로 돌아간다 (12/4)
  let _noteFromSheet = '';    // 기록 창(ov-extra-rec)·내 일정 폼(ov-custom) 메모 칸 아래 '회차 메모' 줄에서 열었나 — 그 창을 그대로 다시 연다(적던 값 그대로, 12/6)

  async function openNoteForm(key, appName) {
    _noteKey = key;
    const note = getNotes()[key] || {};
    // 어느 회차 메모인지 — '이끼숲 · 12/05(토) 19:00 메모' (키 = 작품__날짜__시각[__작품id], 12/5 리뷰 A6)
    const [, kds, ktm] = key.split('__');
    document.getElementById('note-form-title').textContent = appName + (/^\d{4}-\d\d-\d\d$/.test(kds || '') ? ` · ${mdDow(kds)}${ktm ? ' ' + ktm : ''}` : '') + ' 메모';
    document.getElementById('note-memo-input').value = note.memo || '';
    const photoMap = await PhotoDB.getMany(note.photoIds || []);
    _notePendingPhotos = (note.photoIds || []).map(id => photoMap[id]).filter(Boolean);
    renderPhotoField('note');
    const det = document.getElementById('ov-detail');
    _noteFromDay = det.classList.contains('open');
    det.classList.remove('open');
    document.getElementById('ov-note').classList.add('open');
    document.getElementById('sheet-note').scrollTop = 0;   // 지난번 내린 자리로 열리지 않게 (12/5)
  }
  function closeNoteForm() {
    document.getElementById('ov-note').classList.remove('open');
    if (_noteFromDay) { _noteFromDay = false; document.getElementById('ov-detail').classList.add('open'); }
    if (_noteFromEv) { const st = _noteFromEv; _noteFromEv = null; evShow(st); }
    if (_noteFromSheet) { const id = _noteFromSheet; _noteFromSheet = ''; document.getElementById(id).classList.add('open'); xrNoteBack(); }
  }

  // ── 사진 칸 ── 회차 메모 창(note)·기록 창(xr, 회차 메모 사진을 같이 고친다 12/6)·내 일정 폼(cf)이 같은 칸 모양을 쓴다.
  // list 는 지금 고치는 사진 배열(dataURL[], 저장 전엔 메모리에만)을 돌려준다 — 창을 열 때마다 새 배열로 바뀌니 함수로
  const PHOTO_FIELDS = {
    note: { area: 'note-photos-area', file: 'note-file',      list: () => _notePendingPhotos },
    xr:   { area: 'xr-photos-area',   file: 'xr-photo-file',  list: () => (_xr && _xr.photos) || [] },
    cf:   { area: 'cf-photos-area',   file: 'cf-photo-file',  list: () => _customPendingPhotos },
  };
  function renderPhotoField(f) {
    const P = PHOTO_FIELDS[f], photos = P.list();
    const thumbs = photos.map((src, i) => `
      <div class="note-thumb-item">
        <img class="note-large-thumb" src="${src}" onclick="openPhotoViewer(PHOTO_FIELDS.${f}.list(),${i})">
        <div class="note-thumb-item-del" onclick="removeFieldPhoto('${f}',${i});event.stopPropagation()">✕</div>
      </div>`).join('');
    document.getElementById(P.area).innerHTML =
      thumbs + `<div class="note-photo-add" onclick="document.getElementById('${P.file}').click()">+</div>`;
  }
  function removeFieldPhoto(f, idx) {
    PHOTO_FIELDS[f].list().splice(idx, 1);
    renderPhotoField(f);
  }
  function addFieldPhotos(f, input) {
    const files = [...input.files];
    if (!files.length) return;
    input.value = '';
    const list = PHOTO_FIELDS[f].list();   // 다 줄이기 전에 창이 바뀌면 옛 배열에 들어가고 새 창엔 안 들어간다
    let done = 0;
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = e => {
        resizeImage(e.target.result, 1400, 1800, 0.82, resized => {
          list.push(resized);
          if (++done === files.length && list === PHOTO_FIELDS[f].list()) renderPhotoField(f);
        });
      };
      reader.readAsDataURL(file);
    });
  }
  // 옛 이름 — index.html·검사가 부른다
  function renderNotePhotosArea() { renderPhotoField('note'); }
  function removeNotePendingPhoto(idx) { removeFieldPhoto('note', idx); }
  function handleNotePhotos(input) { addFieldPhotos('note', input); }

  // 회차 메모 사진(notes[key].photoIds) — 기록 창이 읽고 쓴다. 읽은 그대로({id, src}[])를 두었다가 저장할 때 안 바뀐 사진은 id 를 그대로 쓴다
  async function loadNotePhotos(key) {
    const ids = (getNotes()[key] || {}).photoIds || [];
    const map = await PhotoDB.getMany(ids);
    return ids.filter(id => map[id]).map(id => ({ id, src: map[id] }));
  }
  // photos(dataURL[])를 그 회차 메모 사진으로 — 메모 글은 그대로. orig 는 loadNotePhotos 로 읽은 것. 안 바뀌었으면 아무것도 안 한다
  async function saveNotePhotos(key, photos, orig) {
    if (photos.length === orig.length && photos.every((s, i) => s === orig[i].src)) return;
    const pool = orig.slice();
    // 새 사진을 먼저 넣고 저장한 뒤 빠진 사진을 지운다 — 중간에 실패해도 잃지 않게 (메모 창과 같은 순서)
    const photoIds = await Promise.all(photos.map(src => {
      const k = pool.findIndex(p => p.src === src);
      return k >= 0 ? pool.splice(k, 1)[0].id : PhotoDB.put(src);
    }));
    const notes = getNotes(), old = notes[key] || {};
    if (!old.memo && !photoIds.length) delete notes[key];
    else notes[key] = { ...old, memo: old.memo || '', photoIds };
    saveNotes(notes);
    await Promise.all(pool.map(p => PhotoDB.remove(p.id).catch(() => {})));
  }

  function resizeImage(dataUrl, maxW, maxH, quality, cb) {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      cb(canvas.toDataURL('image/jpeg', quality));
    };
    img.src = dataUrl;
  }

  async function saveNoteForm() {
    const notes = getNotes();
    const memo = document.getElementById('note-memo-input').value.trim();
    const newPhotos = _notePendingPhotos;
    const oldIds = notes[_noteKey]?.photoIds || [];
    // 새 사진을 먼저 넣고 옛 사진은 그다음에 지운다 — 넣다가 실패해도 잃지 않게
    const photoIds = await Promise.all(newPhotos.map(src => PhotoDB.put(src)));
    if (!memo && !photoIds.length) delete notes[_noteKey];
    else notes[_noteKey] = { memo, photoIds };
    saveNotes(notes);
    await Promise.all(oldIds.map(id => PhotoDB.remove(id)));
    const back = _noteFromDay, fromEv = !!_noteFromEv, fromSheet = !!_noteFromSheet;
    closeNoteForm();   // 회차 자세히에서 왔으면 바뀐 메모로 그 창을 다시 그린다 · 기록 창에서 왔으면 그 창으로(날짜 창은 기록 창을 닫을 때)
    if (!fromSheet && (!fromEv || back)) openDay(_customFormDs, back);
  }

  // ── 사진 뷰어 ──
  let _pvPhotos = [], _pvIdx = 0;
  let _dayNotePhotos = {}; // noteKey → photos[], populated in openDay
  const _pv = { scale: 1, x: 0, y: 0, startDist: 0, startScale: 1, startX: 0, startY: 0, lastTap: 0 };

  function pvClampPan() {
    const img = document.getElementById('photo-viewer-img');
    const nw = img.naturalWidth, nh = img.naturalHeight;
    if (!nw || !nh) return;
    const box = document.getElementById('ov-photo-view');
    const vw = box.clientWidth, vh = box.clientHeight;
    const containScale = Math.min(1, vw / nw, vh / nh);
    const scaledW = nw * containScale * _pv.scale;
    const scaledH = nh * containScale * _pv.scale;
    const maxX = Math.max(0, (scaledW - vw) / 2);
    const maxY = Math.max(0, (scaledH - vh) / 2);
    _pv.x = Math.min(maxX, Math.max(-maxX, _pv.x));
    _pv.y = Math.min(maxY, Math.max(-maxY, _pv.y));
  }
  function pvApply() {
    const img = document.getElementById('photo-viewer-img');
    pvClampPan();
    img.style.transform = `translate(${_pv.x}px,${_pv.y}px) scale(${_pv.scale})`;
    img.classList.toggle('pv-zoomed', _pv.scale > 1);
  }
  function pvReset() { _pv.scale = 1; _pv.x = 0; _pv.y = 0; pvApply(); }
  function pvFitWidthScale() {
    const img = document.getElementById('photo-viewer-img');
    const nw = img.naturalWidth, nh = img.naturalHeight;
    if (!nw || !nh) return 2.5;
    const box = document.getElementById('ov-photo-view');
    const vw = box.clientWidth, vh = box.clientHeight;
    const containScale  = Math.min(1, vw / nw, vh / nh);
    const renderedWidth = nw * containScale;
    if (!renderedWidth) return 2.5;
    return Math.min(6, Math.max(1, vw / renderedWidth));
  }
  function pvToggleZoom() {
    const img = document.getElementById('photo-viewer-img');
    img.classList.add('pv-zoom-anim');
    _pv.scale = _pv.scale > 1 ? 1 : pvFitWidthScale();
    _pv.x = 0; _pv.y = 0;
    pvApply();
    setTimeout(() => img.classList.remove('pv-zoom-anim'), 250);
  }

  function pvNav(dir) {
    _pvIdx = (_pvIdx + dir + _pvPhotos.length) % _pvPhotos.length;
    pvReset();
    document.getElementById('photo-viewer-img').src = _pvPhotos[_pvIdx];
    pvUpdateCounter();
  }
  function pvUpdateCounter() {
    const el = document.getElementById('pv-counter');
    el.textContent = _pvPhotos.length > 1 ? `${_pvIdx + 1} / ${_pvPhotos.length}` : '';
    document.getElementById('pv-prev').style.display = _pvPhotos.length > 1 ? '' : 'none';
    document.getElementById('pv-next').style.display = _pvPhotos.length > 1 ? '' : 'none';
  }

  function openPhotoViewerByKey(key, idx) {
    const photos = _dayNotePhotos[key] || [];
    if (photos.length) openPhotoViewer(photos, idx);
  }

  // 회차 메모 사진을 그 자리에서 읽어 뷰어로 — 회차 자세히 썸네일(그 창은 사진을 미리 읽어 두지 않는다, 12/6)
  async function openNotePhotos(key, idx) {
    const ids = (getNotes()[key] || {}).photoIds || [], map = await PhotoDB.getMany(ids);
    const photos = ids.map(id => map[id]).filter(Boolean);
    if (photos.length) openPhotoViewer(photos, Math.min(idx || 0, photos.length - 1));
  }
  // 썸네일 줄 — 날짜 창·회차 자세히 회차 메모 줄(.ds-memo)이 같이 쓴다. 3장까지, 더 있으면 셋째 장에 '+N'.
  // 누르면 그 사진부터 뷰어(open(i) = 'openPhotoViewerByKey(…,i)' 같은 글), 줄의 나머지(글)를 누르면 메모 창 — stopPropagation 으로 줄 onclick 을 막는다.
  // 사진(dataURL) 대신 photoIds 를 주면(lazy) img 는 비워 두고, 줄(data-nk=회차 메모 키)을 fillPhotoThumbs 가 나중에 채운다
  function memoThumbsHtml(list, open, lazy) {
    return list.slice(0, 3).map((x, i) => `<span class="ds-ph" onclick="event.stopPropagation();${open(i)}"><img ${lazy ? '' : `src="${x}"`} alt="">${
      i === 2 && list.length > 3 ? `<b class="ds-ph-more">+${list.length - 3}</b>` : ''}</span>`).join('');
  }
  async function fillPhotoThumbs(root) {
    await Promise.all([...root.querySelectorAll('[data-nk]')].map(async el => {
      const ids = ((getNotes()[el.dataset.nk] || {}).photoIds || []).slice(0, 3);
      const map = await PhotoDB.getMany(ids).catch(() => ({}));
      el.querySelectorAll('.ds-ph img').forEach((img, i) => { if (map[ids[i]]) img.src = map[ids[i]]; });
    }));
  }

  function openPhotoViewer(photos, idx) {
    _pvPhotos = Array.isArray(photos) ? photos : [photos];
    _pvIdx = idx || 0;
    pvReset();
    document.getElementById('photo-viewer-img').src = _pvPhotos[_pvIdx];
    pvUpdateCounter();
    document.getElementById('ov-photo-view').classList.add('open');
  }
  function closePhotoViewer() { document.getElementById('ov-photo-view').classList.remove('open'); }
  function pvDownload() {
    const src = _pvPhotos[_pvIdx];
    if (!src) return;
    const a = document.createElement('a');
    a.href = src;
    a.download = `photo_${Date.now()}.jpg`;
    a.click();
  }

  function pvTouchStart(e) {
    e.preventDefault();
    if (e.touches.length === 2) {
      _pv.startDist = Math.hypot(e.touches[1].clientX - e.touches[0].clientX, e.touches[1].clientY - e.touches[0].clientY);
      _pv.startScale = _pv.scale;
    } else if (e.touches.length === 1) {
      _pv.startX = e.touches[0].clientX - _pv.x;
      _pv.startY = e.touches[0].clientY - _pv.y;
      const now = Date.now();
      if (now - _pv.lastTap < 280) pvToggleZoom();
      _pv.lastTap = now;
    }
  }
  function pvTouchMove(e) {
    e.preventDefault();
    if (e.touches.length === 2) {
      const d = Math.hypot(e.touches[1].clientX - e.touches[0].clientX, e.touches[1].clientY - e.touches[0].clientY);
      _pv.scale = Math.min(6, Math.max(1, _pv.startScale * (d / _pv.startDist)));
      if (_pv.scale <= 1) { _pv.x = 0; _pv.y = 0; }
      pvApply();
    } else if (e.touches.length === 1 && _pv.scale > 1) {
      _pv.x = e.touches[0].clientX - _pv.startX;
      _pv.y = e.touches[0].clientY - _pv.startY;
      pvApply();
    }
  }
  function pvTouchEnd() { if (_pv.scale < 1.05) { _pv.scale = 1; _pv.x = 0; _pv.y = 0; pvApply(); } }

  function closeOnBg(e, id) {
    if (e.target === document.getElementById(id))
      document.getElementById(id).classList.remove('open');
  }

