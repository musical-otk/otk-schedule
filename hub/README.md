# hub/ — 허브 화면 코드 지도

화면 규칙(색·대비·누르는 영역·달력 모양)은 `DESIGN.md`.

예전 한 파일 index.html 을 빌드 없이 나눈 것(0.19.0o). index.html 에는 HTML 뼈대만 남고, 아래 파일을 **이 순서대로** 부른다.
JS 는 type=module 이 아닌 일반 `<script src>` 라 전역(함수·const)을 같이 쓴다 — onclick 에서 부르는 이름은 그대로다.
순서를 바꾸지 말 것(맨 위에서 바로 실행되는 코드가 앞 파일 것을 쓴다). 새 파일을 만들면 sw.js 의 PRECACHE_URLS 에도 넣는다(`_tests/lint.py` 가 확인).

## CSS (index.html `<head>`)
- `base.css` — 바탕색·글자 토큰(:root), 머리 줄·탭, 기타 공연 탭, 두 칸 고르기 버튼
- `search.css` — 필터 창, 찾기 화면·찾기 카드(작은 달력·회차 목록·이벤트·하트), 내 일정 자동완성
- `calendar.css` — 월/주 토글, 주간·월간 달력, 칩, 달력 모양, 아래에서 올라오는 창 바탕(.overlay/.sheet)
- `sheets.css` — 날짜 상세·표 줄, 설정 창, 예매·관람 기록 창, 메모·사진, 사진 뷰어

## JS (index.html `<body>` 끝)
1. `apps.js` — 공통 상수·저장 키(HUB_NS 등), 작품 목록(PRESET_APPS·apps.json 찾기), 정보만·기타 공연, 동명이인, 일정 불러오기
2. `tabs.js` — 탭 숨기기·그리기·순서, iframe, 색 고르기, 상태(schedules·이벤트·오늘), 앱으로 점프, 뷰 전환
3. `extra.js` — 기타 공연 탭, 예매·관람 기록 창(xr*)·양도, 정보 복사, 숨긴 탭, 오늘로
4. `prefs.js` — 테마·칩 모양, 필터, ♡ 넣고 빼기(작품·배우)
5. `custom.js` — 내 일정(커스텀 이벤트) 폼·자동완성·기록 칸, 허브 작품 회차로 옮기기
6. `calendar.js` — 관람 기록 모으기(getAttended), 시간 포맷, 달력 모드, 월간·주간 달력 그리기
7. `day.js` — 날짜 상세 창(openDay)
8. `settings.js` — 설정 창, 요청 폼, 공연 정보 새로 받기·비교, 백업 받기·복원 고르기
9. `import.js` — 실험실: 다른 앱 기록 CSV 가져오기, 일정 붙여넣기, #add= 링크
10. `restore-stats.js` — 복원 합치기·되돌리기, 월별 통계, 설정 작품 목록
11. `catalog.js` — 카탈로그(안 넣은 작품 일정), 배우 필터 목록, 관심함
12. `search.js` — 찾기: 작은 달력, 최근 검색어, 이벤트·회차 창, 찾기 카드 그리기(renderSearch)
13. `app-form.js` — 앱 추가 폼
14. `notes.js` — 사진 저장소(IndexedDB), 메모·사진, 사진 뷰어
15. `init.js` — 초기화(init)·동기화, 토스트, 밀어서 넘기기, 시작(`init()` 호출)

공통 도우미 중 자주 찾는 것: `escHtml`·`jsq` → custom.js, `localYmd`·`todayStr` → tabs.js, `toast` → init.js, `getNotes` → notes.js, `lsSet`·`getApps` → apps.js.
