/* 포미빗 · 앱 이름과 공용 설정
   이름을 바꾸려면 아래 name/enName/title/manifest 쪽만 고치면 됩니다. */
window.APP_CONFIG = {
  name: '포미빗',
  en: 'Pomibit',
  title: '포미빗 · 생리주기 다이어트 펫 다이어리',
  tagline: '50종 도트펫과 함께하는 생리주기 다이어트',
  desc: '50종 도트펫과 함께하는 생리주기·다이어트 기록. 컨디션에 맞는 맞춤 운동 루틴과 음식 사진 칼로리 분석까지.',
  version: '2.1',
  copyright: '© 2026 서승혜 · All rights reserved',
  shop: { price: 120, reset: 70, size: 3 },
  coin: { food: 6, water: 2, weight: 5, condition: 8, workout: 10, cycle: 15, stage: 50, graduate: 200 },
  /* 기록 종류별 1일 코인 지급 상한 — 날짜마다 따로 셉니다(삭제 후 재등록해도 늘지 않음) */
  coinCap: { food: 4, water: 4, workout: 2, weight: 1, condition: 1, cycle: 1 }
};

/* 앱 이름 상수 — 이름을 바꿀 때는 위 name/en/title과 이 값을 함께 고치면 됩니다. */
window.APP_NAME = window.APP_CONFIG.name;
