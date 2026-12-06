/* 포미빗 · 작위(계급)·서식지·상점 데이터 */

/* 서식지 6종 */
window.HABITATS = {
  forest:  { key: 'forest',  label: '숲속 오솔길', short: '숲',   sky: '#dff0d2' },
  sea:     { key: 'sea',     label: '바다 산호초', short: '바다', sky: '#cdeaf5' },
  savanna: { key: 'savanna', label: '초원 사바나', short: '초원', sky: '#ffe6b8' },
  snow:    { key: 'snow',    label: '설원 빙하',   short: '설원', sky: '#dbe8f6' },
  jungle:  { key: 'jungle',  label: '열대 정글',   short: '정글', sky: '#cfe7c0' },
  sky:     { key: 'sky',     label: '구름 하늘',   short: '하늘', sky: '#fbe6f2' }
};

/* 동물별 서식지 */
window.HABITAT_OF = {
  poodle: 'savanna', squirrel: 'forest', bichon: 'savanna', corgi: 'savanna', shiba: 'savanna',
  cheesetabby: 'forest', ragdoll: 'forest', blackcat: 'forest', loprabbit: 'savanna', hamster: 'savanna',
  guineapig: 'savanna', hedgehog: 'forest', raccoon: 'forest', redpanda: 'forest', panda: 'forest',
  fennecfox: 'savanna', arcticfox: 'snow', quokka: 'forest', capybara: 'sea', otter: 'sea',
  seal: 'snow', penguin: 'snow', duck: 'sea', lovebird: 'jungle', owl: 'sky',
  chick: 'savanna', treefrog: 'jungle', turtle: 'sea', dolphin: 'sea', alpaca: 'savanna',
  deer: 'forest', unicorn: 'sky', russianblue: 'forest', chipmunk: 'forest', gecko: 'jungle',
  seahorse: 'sea', tiger: 'jungle', lion: 'savanna', elephant: 'savanna', rhino: 'savanna',
  giraffe: 'savanna', camel: 'savanna', chinchilla: 'snow', polarbear: 'snow', koala: 'forest',
  bear: 'forest', meerkat: 'savanna', flamingo: 'sea', ferret: 'savanna', dino: 'jungle'
};

/* 작위 9단계 — 졸업(완성체 앨범) 수로 오릅니다 */
window.RANKS = [
  { key: 'rookie',   title: '초보 사육사',     need: 0,  note: '첫 친구를 키우는 중' },
  { key: 'keeper',   title: '견습 집사',       need: 1,  note: '첫 졸업을 축하해요' },
  { key: 'baron',    title: '남작',            need: 2,  note: '농장이 조금씩 넓어져요' },
  { key: 'viscount', title: '자작',            need: 3,  note: '동물들이 서로를 알아봐요' },
  { key: 'count',    title: '백작',            need: 5,  note: '농장 소문이 퍼지기 시작' },
  { key: 'marquis',  title: '후작',            need: 7,  note: '먼 곳에서도 놀러 와요' },
  { key: 'duke',     title: '공작',            need: 10, note: '농장에 계절이 생겨요' },
  { key: 'archduke', title: '대공',            need: 14, note: '전설의 농장이 눈앞' },
  { key: 'legend',   title: '전설의 농장주',   need: 20, note: '이제 모두가 아는 농장' }
];

window.habitatOf = function (petId) {
  const key = window.HABITAT_OF[petId] || 'forest';
  return window.HABITATS[key] || window.HABITATS.forest;
};
