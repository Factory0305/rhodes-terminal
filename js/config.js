/* =========================================================
   사이트 설정 — 이 파일만 고쳐도 대부분 바꿀 수 있어요.
   ========================================================= */
window.RI_CONFIG = {
  // 스플래시/상단바에 표시되는 이름
  SITE_TITLE: '로도스 아일랜드',
  // 처음 START 화면(대문)에 크게 나오는 이름
  SPLASH_TITLE: '무지성 진은참 PRTS',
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
    bgm: 'BGM',
    weather: '날씨',
    news: '뉴스',
    shop: '상점',
    dock: '정박지',        // 다음 정박 구역 (지역, 영문, 설명) — 달마다 한 곳이 무작위로 뽑혀요
  },

  /* ---------- 화이트보드 낙서 저장 (구글 폼) ----------
     방문자가 쓴 낙서는 이 폼으로 전송되어 위 시트의 '설문지 응답 시트1' 탭에 쌓이고, 자동으로 화이트보드에 뜹니다. */
  WB_FORM_ACTION: 'https://docs.google.com/forms/d/e/1FAIpQLScWAFI9ePSlif913zMowctCP3j024yt_P5h1Q4K2EoFHqNxcA/formResponse',
  WB_FORM_ENTRIES: { author: 'entry.1875766082', text: 'entry.34358248', color: 'entry.2026228031' },
  WB_MAX_LENGTH: 60,          // 낙서 최대 글자 수
  WB_DAILY_LIMIT: 10,         // 한 브라우저가 하루에 붙일 수 있는 낙서+스티커 수
  WB_BOARD_MAX: 40,           // 오늘 붙은 것 중 보드에 보여 줄 최대 개수 (최근 것부터)
  // 데이터 시트의 시간대 (파일 → 설정 → 시간대). 폼 타임스탬프를 '오늘 쓴 글'로 판단할 때 씁니다.
  // 시트 시간대를 서울로 바꾸면 여기도 'Asia/Seoul'로 바꿔 주세요.
  SHEET_TIMEZONE: 'America/Los_Angeles',

  /* ---------- BGM ----------
     곡 목록은 데이터 시트의 'BGM' 탭(제목, 주소)에서 관리합니다. 못 읽으면 data/bgm.csv 를 읽습니다.
     주소에는 mp3/ogg 같은 음원 파일 주소, 또는 유튜브 링크를 넣을 수 있습니다. */
  BGM_SHEET_ID: '',   // 비워 두면 위 데이터 시트의 'BGM' 탭을 읽습니다
  BGM_AUTOPLAY: true,   // START 를 누르면 BGM 자동 재생 (브라우저 정책상 START 화면을 건너뛰면 직접 눌러야 재생)
  BGM_VOLUME: 40,       // 처음 볼륨 (0~100). 방문자가 바꾼 볼륨은 그 브라우저에 기억됩니다.
  BGM_SHUFFLE: false,   // 다음 곡을 랜덤으로

  // 이 값을 바꾸면 '매일 뽑히는 어시스턴트' 순서가 통째로 다시 섞입니다.
  SEED_SALT: 'rhodes-1102',

  // true 로 하면 생일인 오퍼레이터가 그날 어시스턴트가 됩니다. (여러 명이면 그 중 랜덤)
  BIRTHDAY_ASSISTANT: false,

  // 보이스 파일이 없을 때 브라우저 TTS 로 대사를 읽게 할지
  TTS_FALLBACK: false,

  // 화이트보드에 하루에 보이는 낙서 수 (오늘 새로 쓰인 낙서는 우선 표시)
  WHITEBOARD_COUNT: 14,

  // 전신 이미지에서 화면에 꼭 들어와야 하는 영역 (이미지 크기 대비 %). 모든 오퍼레이터에 공통 적용.
  IMAGE_CROP: { x0: 29, y0: 11, x1: 82, y1: 76.4 },

  // 뉴스 띠에 하루 동안 돌아가는 뉴스 개수
  NEWS_COUNT: 6,

  // 상점: 방문자에게 매일 주는 용돈(LMD). 구매 기록은 그 브라우저에만 남고 다음 날 초기화됩니다.
  SHOP_NAME: '클로저의 상시 편의점',
  SHOP_DAILY_LMD: 100,

  // 시트 '얼굴' 칸이 비어 있을 때 쓰는 얼굴 위치 [x%, y%, 얼굴 폭%] (PRTS 2048px 정사각 일러스트 기준)
  FACE_DEFAULT: [55, 20, 6],

  // 함선 일일 업무: 매일 시설 중 몇 곳을 업무로 배정할지
  DUTY_COUNT: 5,

  // 창고의 '오늘의 선물' 상품 이름, 그리고 가격에 따른 확률 (1 = 가격에 반비례, 클수록 비싼 물건이 더 드묾)
  GIFT_ITEM: '오늘의 선물',
  GIFT_PRICE_POWER: 1,

  // 헤드헌팅 확률(%) — 성급별
  GACHA_RATES: { 6: 2, 5: 8, 4: 50, 3: 40 },

  // 처음 접속 시 START 화면 보여주기
  SHOW_SPLASH: true,
};
