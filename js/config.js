/* =========================================================
   사이트 설정 — 이 파일만 고쳐도 대부분 바꿀 수 있어요.
   ========================================================= */
window.RI_CONFIG = {
  // 스플래시/상단바에 표시되는 이름
  SITE_TITLE: '로도스 아일랜드',
  SITE_SUB: 'RHODES ISLAND',

  // 표시 연도 (고정)
  YEAR: 1102,

  // 날짜 기준 시간대. 모든 접속자가 이 시간대의 '오늘'을 공유합니다.
  TIMEZONE: 'Asia/Seoul',

  /* ---------- 데이터 시트 ----------
     구글 시트 주소 https://docs.google.com/spreadsheets/d/【이 부분】/edit 의 ID.
     시트는 '링크가 있는 모든 사용자 - 뷰어'로 공유되어 있어야 합니다.
     비워 두면 data/ 폴더의 파일을 읽습니다. 시트에서 못 읽은 탭도 data/ 파일로 대체됩니다. */
  DATA_SHEET_ID: '1CGQchJWpOJGw9kak_yYHjWufhgTmfXuxSFAPGTKah4w',
  SHEET_TABS: {
    operators: '오퍼레이터',
    whiteboard: '화이트보드',
    whiteboardResponses: '설문지 응답 시트1',
    cafeteria: '식당',
    events: '사건조우',
    ship: '함선지도',
  },

  /* ---------- 화이트보드 낙서 저장 (구글 폼) ----------
     방문자가 쓴 낙서는 이 폼으로 전송되어 위 시트의 '설문지 응답 시트1' 탭에 쌓이고, 자동으로 화이트보드에 뜹니다. */
  WB_FORM_ACTION: 'https://docs.google.com/forms/d/e/1FAIpQLScWAFI9ePSlif913zMowctCP3j024yt_P5h1Q4K2EoFHqNxcA/formResponse',
  WB_FORM_ENTRIES: { author: 'entry.1875766082', text: 'entry.34358248', color: 'entry.2026228031' },
  WB_MAX_LENGTH: 60,          // 낙서 최대 글자 수
  WB_DAILY_LIMIT: 5,          // 한 브라우저가 하루에 남길 수 있는 낙서 수
  // 데이터 시트의 시간대 (파일 → 설정 → 시간대). 폼 타임스탬프를 '오늘 쓴 글'로 판단할 때 씁니다.
  // 시트 시간대를 서울로 바꾸면 여기도 'Asia/Seoul'로 바꿔 주세요.
  SHEET_TIMEZONE: 'America/Los_Angeles',

  // 이 값을 바꾸면 '매일 뽑히는 어시스턴트' 순서가 통째로 다시 섞입니다.
  SEED_SALT: 'rhodes-1102',

  // true 로 하면 생일인 오퍼레이터가 그날 어시스턴트가 됩니다. (여러 명이면 그 중 랜덤)
  BIRTHDAY_ASSISTANT: false,

  // 보이스 파일이 없을 때 브라우저 TTS 로 대사를 읽게 할지
  TTS_FALLBACK: false,

  // 화이트보드에 하루에 보이는 낙서 수 (오늘 새로 쓰인 낙서는 우선 표시)
  WHITEBOARD_COUNT: 12,

  // 처음 접속 시 START 화면 보여주기
  SHOW_SPLASH: true,
};
