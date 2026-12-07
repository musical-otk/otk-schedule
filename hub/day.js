  // 날짜 상세 창(openDay) — index.html 에서 옮김. 순서: hub/README.md
  // ── 날짜 상세 ──
  // 전용 페이지 작품도 허브 기록 창으로 기록할 수 있나 — 좌석표로 앱 기록 모양을 아는 앱만 (11/27, 한 번만 볼 작품은 전용 페이지가 필요 없다)
  const hubRecOk = app => !!(app && app.kind !== 'data' && app.kind !== 'extra' && app.appUrl && impAppOk(app));
  const hubEditable = app => !!app && (app.kind === 'extra' || app.kind === 'data' || (canJump(app) && hubRecOk(app)));
  // 날짜 창 표 줄 — 표마다 한 줄(상태·좌석·표 메모), 누르면 그 표 수정. 양도 정보 복사도 표마다 그 표 좌석으로 (리뷰 11/29 B8·B9)
  // 시안 B (11/29): 상태 | 좌석 | 받은 사람 | 정보 복사, 표 메모는 그 아래 두 줄까지. 복사는 앞으로의 예매·미정만
  // 상태는 예매·미정·양도 셋 (12/5 — '양도 예정'은 없앴다. 옛 selling 기록은 getAttended 에서 미정으로 읽는다)
  const tkStOf = (r, past) => r.transferred ? ['sold', '양도'] : r.tentative ? ['tent', '미정'] : past ? ['seen', '관람'] : ['book', '예매'];
  // 누를 수 있는 표 줄은 끝에 회색 '수정 ›' (11/29 사용자 지적 — 누를 수 있는 줄인지 몰랐다). 내 일정은 첫 줄 '수정'이 있어 mark=false
  const tkLine = (st, lbl, seat, price, copy, memo, open, mark = !!open) =>
    `<div class="tk-row${st === 'sold' ? ' sold' : ''}${open ? ' tap' : ''}"${open ? ` onclick="${open}"` : ''}>` +
    `<span class="tk-st st-${st}"><i></i>${lbl}</span><span class="tk-seat">${seat}</span><span class="tk-price">${price}</span>${copy || '<span></span>'}` +
    `${mark ? '<span class="tk-edit">수정 ›</span>' : '<span></span>'}` +
    `${memo ? `<div class="tk-memo">${escHtml(memo)}</div>` : ''}</div>`;
  // viaEv: 회차 자세히 창(ov-ev)의 '내 기록' 줄 — 그 창을 닫고 아래 '수정' 버튼과 같은 길(evRec → sessTap)로 그 표를 연다 (11/30)
  function tkRowsHtml(app, ds, time, showId, recs, noCopy, viaEv) {
    const past = ds < todayStr, ed = hubEditable(app), jump = !ed && canJump(app);
    const sid = app.kind === 'extra' ? showId : '';
    if (!recs.length) return '';
    return `<div class="tk-list">${recs.map(r => {
      const [st, lbl] = tkStOf(r, past);
      const open = !ed && !jump ? '' : viaEv ? `evRec('${app.id}','${ds}','${jsq(time)}','${jsq(sid || r.showId || '')}','${jsq(r.rid)}')`
        : ed ? `openExtraRec('${ds}','${jsq(time)}','${app.id}','${jsq(sid || r.showId || '')}','${jsq(r.rid)}')`
        : `jumpToApp('${app.id}','${ds}','${jsq(time)}',true)`;
      // 양도는 받은 사람이 있으면 세 번째 칸에 '→ 이름' (11/29)
      const price = st === 'sold' && r.transferTo ? '→ ' + escHtml(r.transferTo) : '';
      const copy = !noCopy && !past && st !== 'sold'
        ? `<button class="tk-copy" onclick="event.stopPropagation();copyEvTransfer('${app.id}','${ds}','${jsq(time)}','${jsq(sid || r.showId || '')}','${jsq(r.rid)}')">정보 복사</button>` : '';
      return tkLine(st, lbl, fmtSeat(r), price, copy, r.memo, open);
    }).join('')}</div>`;
  }
  // 회차에 하나 — 기록이 없으면 보라 테두리 알약, 있으면 조용한 글자 버튼(한 장 더). 지난 회차는 '관람 기록' (리뷰 11/29 B11)
  const xrAddBtn = (app, ds, time, showId, n) =>
    `<button class="ds-act ds-add pill" onclick="openExtraRec('${ds}','${jsq(time)}','${app.id}','${jsq(showId)}'${n ? ",'new'" : ''})">+ ${ds < todayStr ? '관람 기록' : '예매 기록'}</button>`;
  // 첫 줄 공연장 — 회차에 걸린 '공연장: …' 이벤트(지방 투어)가 먼저, 없으면 작품 정보의 venue (기타 공연은 그 공연 것)
  const VENUE_EV = /^공연장\s*[:：]\s*(.+)$/;
  function dsVenue(app, showId, evs) {
    const m = (evs || []).map(e => VENUE_EV.exec(e.name || '')).find(Boolean);
    if (m) return m[1].trim();
    if (app.kind === 'extra') return ((extraShows.find(x => x.id === showId) || {}).venue || '').trim();
    return (((app.kind === 'data' ? infoOf(app) : appInfoOf(app)) || {}).venue || '').trim();
  }
  const dsTop = (time, venue, go) =>
    `<div class="ds-top"><span class="session-time">${escHtml(time)}</span><span class="ds-venue">${escHtml(venue || '')}</span>${go || ''}</div>`;
  // tap: 이름 줄을 누르면 그 회차 자세히(12/6 D1 — 어느 화면이든 회차 줄 = 회차 자세히). 끝에 작은 회색 '›'
  const dsName = (icon, name, mine, tap) =>
    `<div class="session-name${tap ? ' ds-tap' : ''}"${tap ? ` role="button" onclick="${tap}"` : ''}>${icon ? `<span class="ds-ic">${escHtml(icon)}</span>` : ''}${name}${mine ? '<small>내 일정</small>' : ''}${tap ? '<span class="ds-more" aria-hidden="true">›</span>' : ''}</div>`;
  // 날짜 창은 늘 맨 위에서 연다 — 지난번 내린 자리로 열려 첫 회차가 고정 머리 밑에 가렸다 (12/5).
  // keep: 기록·메모·내 일정 창에서 같은 날로 돌아오거나 열린 채 다시 그릴 때만 그 자리 그대로
  let _dayDs = '';
  async function openDay(ds, keep) {
    const top = !(keep && ds === _dayDs); _dayDs = ds;
    _customFormDs = ds;
    await loadSeatPlans();
    const attended = getAttended();
    document.getElementById('sheet-date').textContent = mdDow(ds);

    const dayAtt = attended[ds] || [];
    const apps   = getApps();
    const notes0 = getNotes();

    // 달력과 같은 규칙 — 필터에 안 걸려도 기록이나 사진이 있는 회차는 남긴다.
    // '내 기록' 보기에서는 그런 회차만 (필터에 걸린 회차는 빼고)
    const mineOnly = getCalMode() === 'mine';
    const sessions = apps.flatMap(app => {
      const sch = schedules[app.id] || [];
      return sch
        .filter(s => s.date === ds && ((!mineOnly && matchesFilter(s, app)) || dayAtt.some(r => recHit(r, app.id, s)) ||
                                       (notes0[noteKeyFor(app.id, ds, s)]?.photoIds || []).length > 0))
        .map(s => ({...s, _app: app}));
    }).sort((a,b) => (a.time||'').localeCompare(b.time||''));

    const customs = customOn(getCustom(), ds)
      .sort((a,b) => (a.time||'').localeCompare(b.time||''));

    // IndexedDB에서 이 날의 모든 사진 한번에 로드
    const notes = getNotes();
    const allIds = [
      ...sessions.flatMap(s => notes[noteKeyFor(s._app.id, ds, s)]?.photoIds || []),
      ...customs.flatMap(e => e.photoIds || []),
    ];
    const photoMap = await PhotoDB.getMany(allIds);

    _dayNotePhotos = {};
    const regularHtml = sessions.map(s => {
      const cast = castHtml(s._app, s);
      const attRecs = dayAtt.filter(r => recHit(r, s._app.id, s));
      const attHtml = tkRowsHtml(s._app, ds, s.time || '', s._showId || '', attRecs);
      const noteKey = noteKeyFor(s._app.id, ds, s);
      const note = notes[noteKey] || {};
      const photoIds = note.photoIds || [];
      const photos = photoIds.map(id => photoMap[id]).filter(Boolean);
      _dayNotePhotos[noteKey] = photos;
      const n = attRecs.length, tm = s.time || '';
      const hasNote = photos.length > 0 || !!note.memo;
      const nameQ = jsq(s._app.name);
      // 좌석도처럼 앱에만 있는 것들은 허브로 끌고 오지 않고 앱으로 보낸다. 기타·정보만 작품은 허브에서 예매를 기록한다.
      // 시안 B (11/29): 전용 앱은 첫 줄 오른쪽 '전용 ›', 동작 줄은 [회차 메모(메모·사진 없을 때, 12/6 관람 메모→회차 메모)][+ 예매 기록], 표 줄을 누르면 그 표 수정
      // '전용 ›' 은 전용 페이지 홈 (12/4 — 예전엔 그 표 수정 창을 바로 열었다. 표 수정은 표 줄 '수정 ›')
      const go = canJump(s._app) ? `<button class="ds-go" onclick="openAppHome('${s._app.id}')">전용 페이지 ›</button>` : '';
      const addBtn = canJump(s._app) && hubRecOk(s._app) ? xrAddBtn(s._app, ds, tm, '', n)
        : (s._app.kind === 'extra' || s._app.kind === 'data') ? xrAddBtn(s._app, ds, tm, s._showId || '', n) : '';
      const memoOpen = `openNoteForm('${noteKey}','${nameQ}')`;
      // 사진을 누르면 뷰어(그 사진부터, 이 회차 사진 전부), 글·줄을 누르면 메모 창 (0.18.5 처럼, 12/6)
      const memoRow = hasNote ? `<div class="ds-memo" onclick="${memoOpen}">${memoThumbsHtml(photos, i => `openPhotoViewerByKey('${noteKey}',${i})`)}${note.memo ? `<p>${escHtml(note.memo)}</p>` : ''}</div>` : '';
      const acts = (hasNote ? '' : `<button class="ds-act" onclick="${memoOpen}">회차 메모</button>`) + addBtn;
      const evAll = eventsOn(s._app.id, ds, s.time);
      const evs = evAll.filter(e => !VENUE_EV.test(e.name || ''));   // '공연장: …' 은 첫 줄 공연장으로
      return `<div class="session-row ${n ? 'ds-has' : 'ds-none'}" style="--c:${s._app.color}">
        ${dsTop(tm, dsVenue(s._app, s._showId || '', evAll), go)}
        ${dsName(s._app.icon, escHtml(sessName(s._app, s)), false, evWorkOf(s._app.id) ? `openEvSess('${s._app.id}','${ds}','${jsq(tm)}','${jsq(s._showId || '')}',-1)` : '')}
        <div class="session-cast">${cast}</div>
        ${attHtml}
        ${evs.length ? `<div class="session-evs">${evs.map(e => `<span class="ev-tap" onclick="openEvSess('${s._app.id}','${ds}','${tm}','${s._showId || ''}','${jsq(e.name)}')">${escHtml(e.name)}</span>`).join('<span class="ev-sep">·</span>')}</div>` : ''}
        ${memoRow}
        ${acts ? `<div class="ds-acts">${acts}</div>` : ''}
      </div>`;
    });

    // 회차를 못 찾은 내 기록 — 앱에 기록은 넣었는데 허브가 아직 새 스케줄을 못 받았을 때(샤이닝 2차, 11/26).
    // 달력엔 점만 찍히고 여기선 '일정 없음'만 떠서 기록이 사라진 줄 알았다
    const orphans = dayAtt.filter(r => !(schedules[r.appId] || []).some(s => s.date === ds && recHit(r, r.appId, s)));
    const orphanHtml = orphans.map(r => {
      const app = apps.find(a => a.id === r.appId); if (!app) return '';
      const go = canJump(app) ? `<button class="ds-go" onclick="openAppHome('${app.id}')">전용 페이지 ›</button>` : '';
      return `<div class="session-row ds-has" style="--c:${app.color}">
        ${dsTop(r.time || '—', dsVenue(app, r.showId || '', []), go)}
        ${dsName(app.icon, escHtml(app.name))}
        ${tkRowsHtml(app, ds, r.time || '', r.showId || '', [r], true)}
        <div class="ds-info cu-info">이 회차 정보를 아직 못 받았어요 · 새로고침하면 캐스팅이 나와요</div>
      </div>`;
    });

    // 내 일정 — 막대는 항상, 첫 줄 오른쪽 '수정', 동작 줄 없음. 시각이 없으면 '종일'(작은 달력 그날 상자와 같게, 12/6 B11)
    const customHtml = customs.map(e => {
      const col = e.color || COLOR_PALETTE[0];
      const cPhotoIds = e.photoIds || [];
      const cPhotos = cPhotoIds.map(id => photoMap[id]).filter(Boolean);
      _dayNotePhotos['custom_' + e.id] = cPhotos;
      const edit = `openCustomForm('${ds}',${cfIdArg(e.id)})`;
      const go = `<button class="ds-go ds-edit" onclick="${edit}">수정 ›</button>`;   // 표 줄 '수정 ›'(.tk-edit)과 같은 조용한 글자(12/6 3차 12)
      const photosRow = cPhotos.length ? `<div class="ds-memo" onclick="${edit}">${memoThumbsHtml(cPhotos, i => `openPhotoViewerByKey('custom_${jsq(e.id)}',${i})`)}</div>` : '';
      const comment = e.comment ? `<div class="ds-info cu-info">${escHtml(e.comment)}</div>` : '';
      if (customKind(e) === 'show') {
        // 상태는 표 줄과 같은 tkStOf — 양도면 '○ 양도' 회색 + '→ 받은 사람' (12/5)
        const cr = customRs(e)[0], [st, lbl] = tkStOf(cr, ds < todayStr);
        const to = st === 'sold' && cr.transferTo ? '→ ' + escHtml(cr.transferTo) : '';
        const info = [e.price ? Number(e.price).toLocaleString() + '원' : '', e.vendor].filter(Boolean).join(' · ');
        const move = (m => m ? `<div class="ds-move-row"><button class="ds-act cu-move" onclick="moveCustomToWork('${jsq(e.id)}','${jsq(m.w.id)}','${jsq(m.s.time || '')}','${jsq(m.s._showId || '')}')">등록된 공연 정보 가져오기</button></div>` : '')(customWorkMatch(e));
        return `<div class="session-row ds-has" style="--c:${escHtml(col)}">
        ${dsTop(e.time || '종일', e.place, go)}
        ${dsName(customIcon(e), escHtml(e.name), true)}
        ${castClean(e.cast).length ? `<div class="session-cast">${escHtml(castClean(e.cast).join(' · '))}</div>` : ''}
        ${info ? `<div class="ds-info cu-info">${escHtml(info)}</div>` : ''}
        ${comment}
        <div class="tk-list">${tkLine(st, lbl, fmtSeat(e), to, '', '', edit, false)}</div>
        ${photosRow}
        ${move}
      </div>`;
      }
      return `<div class="session-row ds-has" style="--c:${escHtml(col)}">
        ${dsTop(e.time || '종일', e.place, go)}
        ${dsName(customIcon(e), escHtml(e.name), true)}
        ${e.endDate ? `<div class="ds-info">${evMd(e.date)}~${evMd(e.endDate)}</div>` : ''}
        ${comment}
        ${photosRow}
      </div>`;
    });

    document.getElementById('sheet-content').innerHTML =
      mergeByTime([...sessions.map(s => s.time), ...orphans.map(r => r.time || '')], [...regularHtml, ...orphanHtml], customs.map(e => e.time), customHtml) || '<div style="padding:16px;color:var(--text3);font-size:var(--fs-b);">일정 없음</div>';

    if (top) document.getElementById('sheet-detail').scrollTop = 0;
    document.getElementById('ov-detail').classList.add('open');
  }

