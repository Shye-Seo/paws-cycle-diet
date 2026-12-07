/* 포미빗 · 앱 이름과 공용 설정
   이름을 바꾸려면 아래 name/enName/title/manifest 쪽만 고치면 됩니다. */
window.APP_CONFIG = {
  name: '포미빗',
  en: 'Pomibit',
  title: '포미빗 · 생리주기 다이어트 펫 다이어리',
  tagline: '50종 도트펫과 함께하는 생리주기 다이어트',
  desc: '50종 도트펫과 함께하는 생리주기·다이어트 기록. 컨디션에 맞춤 운동 루틴과 640여 종 음식 칼로리, 다마고치처럼 돌보는 펫까지.',
  version: '2.3',
  copyright: '© 2026 서승혜 · All rights reserved',
  shop: { price: 120, reset: 70, size: 3 },
  /* 기록 보상 코인 — 물 +1 · 식단 +2 · 운동 +5 (체중·컨디션·주기는 그대로) */
  coin: { food: 2, water: 1, weight: 5, condition: 8, workout: 5, cycle: 15, stage: 50, graduate: 200 },
  /* 기록 종류별 1일 코인 지급 상한 — 날짜마다 따로 셉니다 */
  coinCap: { food: 4, water: 5, workout: 2, weight: 1, condition: 1, cycle: 1 },
  /* 다마고치 돌보기 — 하루 최대 횟수와, 기록할 때마다 충전되는 이용권 */
  care: {
    startFeed: 1, maxFeed: 3, /* 밥 주기: 시작 1장, 식단·물 기록마다 +1, 하루 3회 */
    startPlay: 1, maxPlay: 2, /* 놀아주기: 시작 1장, 운동 기록마다 +1, 하루 2회 */
    feedCoins: 1, playCoins: 1, /* 돌볼 때 주는 코인 */
    petAffection: 4, feedAffection: 10, playAffection: 12,
    goal: 100 /* 애정도가 이만큼 차면 선물 */
  },
  welcome: 100 /* 가입 축하 코인 */
};

/* 앱 이름 상수 — 이름을 바꿀 때는 위 name/en/title과 이 값을 함께 고치면 됩니다. */
window.APP_NAME = window.APP_CONFIG.name;
