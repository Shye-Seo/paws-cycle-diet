/* 포미빗 · 50종 캐릭터별 밥·장난감 소품 매핑
   소품 그림은 assets/sprites/props/*.png (16×16 도트를 6배 확대) */
window.PROP_LABEL = {
  ricebowl: '따뜻한 밥', meat: '고기 한 점', fish: '싱싱한 생선', carrot: '당근',
  apple: '사과', acorn: '도토리', seed: '씨앗', bamboo: '대나무', leaf: '나뭇잎',
  flower: '들꽃', honey: '꿀단지', grass: '풀', bread: '빵', lettuce: '상추',
  peanut: '땅콩', egg: '달걀', shrimp: '새우',
  ball: '공', bone: '뼈다귀', yarn: '실타래', shell: '조개껍데기', starfish: '불가사리',
  ice: '얼음 조각', snowball: '눈덩이', branch: '나뭇가지', feather: '깃털',
  bubbles: '물방울', star: '별', orange: '유자', wood: '나무토막', wheel: '쳇바퀴'
};

window.PET_PLAY = {
  poodle:      { food: 'meat',      toy: 'ball' },
  squirrel:    { food: 'acorn',     toy: 'branch' },
  bichon:      { food: 'meat',      toy: 'ball' },
  corgi:       { food: 'meat',      toy: 'ball' },
  shiba:       { food: 'meat',      toy: 'ball' },
  cheesetabby: { food: 'fish',      toy: 'yarn' },
  ragdoll:     { food: 'fish',      toy: 'yarn' },
  blackcat:    { food: 'fish',      toy: 'yarn' },
  loprabbit:   { food: 'carrot',    toy: 'flower' },
  hamster:     { food: 'seed',      toy: 'wheel' },
  guineapig:   { food: 'lettuce',   toy: 'carrot' },
  hedgehog:    { food: 'apple',     toy: 'leaf' },
  raccoon:     { food: 'fish',      toy: 'bubbles' },
  redpanda:    { food: 'bamboo',    toy: 'leaf' },
  panda:       { food: 'bamboo',    toy: 'leaf' },
  fennecfox:   { food: 'egg',       toy: 'ball' },
  arcticfox:   { food: 'meat',      toy: 'snowball' },
  quokka:      { food: 'leaf',      toy: 'flower' },
  capybara:    { food: 'leaf',      toy: 'orange' },
  otter:       { food: 'fish',      toy: 'shell' },
  seal:        { food: 'fish',      toy: 'ice' },
  penguin:     { food: 'fish',      toy: 'ice' },
  duck:        { food: 'bread',     toy: 'bubbles' },
  lovebird:    { food: 'seed',      toy: 'branch' },
  owl:         { food: 'meat',      toy: 'branch' },
  chick:       { food: 'seed',      toy: 'feather' },
  treefrog:    { food: 'leaf',      toy: 'bubbles' },
  turtle:      { food: 'lettuce',   toy: 'bubbles' },
  dolphin:     { food: 'fish',      toy: 'ball' },
  alpaca:      { food: 'grass',     toy: 'ball' },
  deer:        { food: 'leaf',      toy: 'flower' },
  unicorn:     { food: 'flower',    toy: 'star' },
  russianblue: { food: 'fish',      toy: 'yarn' },
  chipmunk:    { food: 'acorn',     toy: 'branch' },
  gecko:       { food: 'shrimp',    toy: 'leaf' },
  seahorse:    { food: 'shrimp',    toy: 'bubbles' },
  tiger:       { food: 'meat',      toy: 'ball' },
  lion:        { food: 'meat',      toy: 'ball' },
  elephant:    { food: 'grass',     toy: 'ball' },
  rhino:       { food: 'grass',     toy: 'ball' },
  giraffe:     { food: 'leaf',      toy: 'ball' },
  camel:       { food: 'grass',     toy: 'ball' },
  chinchilla:  { food: 'seed',      toy: 'wood' },
  polarbear:   { food: 'fish',      toy: 'snowball' },
  koala:       { food: 'leaf',      toy: 'branch' },
  bear:        { food: 'honey',     toy: 'ball' },
  meerkat:     { food: 'shrimp',    toy: 'ball' },
  flamingo:    { food: 'shrimp',    toy: 'bubbles' },
  ferret:      { food: 'meat',      toy: 'ball' },
  dino:        { food: 'leaf',      toy: 'ball' }
};

/* 먹이 상자(밥 주기 시작 장면)에 같이 놓이는 그릇 */
window.petPlay = function (petId) {
  const p = window.PET_PLAY[petId] || { food: 'ricebowl', toy: 'ball' };
  return {
    food: p.food, toy: p.toy,
    foodName: window.PROP_LABEL[p.food] || '밥',
    toyName: window.PROP_LABEL[p.toy] || '장난감'
  };
};
