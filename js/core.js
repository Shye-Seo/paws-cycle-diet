/* 포미빗 · 상태 저장 · 주기 계산 · 펫 성장 · 작위·코인 · 서식지 상점 · 루틴 필터 · Gemini 분석 */
(function () {
  'use strict';

  const KEY = 'paws.v1'; /* 이전 버전과 같은 저장 키를 써서 기록을 그대로 이어받습니다 */
  const CFG = window.APP_CONFIG || {};
  const COIN = CFG.coin || { food: 2, water: 1, weight: 5, condition: 8, workout: 5, cycle: 15, stage: 50, graduate: 200 };
  /* 기록 종류별 1일 코인 지급 상한 (날짜 기준) */
  const CAP = Object.assign({ food: 4, water: 5, workout: 2, weight: 1, condition: 1, cycle: 1 }, CFG.coinCap || {});
  /* 다마고치 돌보기 설정 */
  const CARE = Object.assign({ startFeed: 1, maxFeed: 3, startPlay: 1, maxPlay: 2, feedCoins: 1, playCoins: 1, petAffection: 4, feedAffection: 10, playAffection: 12, goal: 100 }, CFG.care || {});
  const WELCOME = CFG.welcome == null ? 100 : CFG.welcome;
  const LEVEL_EXP = [0, 40, 110, 210, 330, 470, 630, 820, 1040, 1290];
  const STAGE_NAMES = ['아기', '성장기', '완성체'];

  const PHASES = {
    menstrual: {
      key: 'menstrual', label: '생리기', short: '생리', dayLabel: '1–5일차', tone: 'pink', delta: 0,
      summary: '몸이 쉬고 싶어 하는 시기예요. 무리하지 말고 철분과 수분을 챙겨요.',
      nutrition: ['철분이 많은 붉은 살코기·시금치·콩', '따뜻한 물과 생강차로 몸을 데우기', '짠 음식은 붓기를 키워요'],
      move: '저강도 스트레칭·산책 10~20분. 고강도는 쉬어가요.',
      mind: '컨디션이 떨어지는 게 당연해요. 오늘은 회복에 점수를 주세요.'
    },
    follicular: {
      key: 'follicular', label: '난포기', short: '황금기', dayLabel: '6–13일차', tone: 'mint', delta: -50,
      summary: '에너지가 올라오는 황금기예요. 근력·유산소를 가장 잘 받는 때입니다.',
      nutrition: ['단백질을 한 끼에 20g 이상', '현미·귀리 같은 복합 탄수화물', '채소로 식이섬유 채우기'],
      move: '근력·인터벌·필라테스처럼 조금 도전적인 루틴이 잘 맞아요.',
      mind: '새로운 기록을 시작하기 좋은 때예요. 목표를 하나만 세워봐요.'
    },
    ovulation: {
      key: 'ovulation', label: '배란기', short: '배란', dayLabel: '14–16일차', tone: 'lav', delta: -50,
      summary: '컨디션은 좋지만 관절이 조금 느슨해질 수 있어요. 무리한 점프는 조심해요.',
      nutrition: ['항산화 채소·베리류', '수분 1.8L 이상', '카페인은 오후에 줄이기'],
      move: '유산소와 가벼운 근력. 자세가 흐트러지는 고강도는 피해요.',
      mind: '기분이 좋은 날이에요. 그 에너지를 기록으로 남겨봐요.'
    },
    luteal: {
      key: 'luteal', label: '황체기', short: 'PMS', dayLabel: '17–28일차', tone: 'butter', delta: 100,
      summary: '식욕과 붓기가 올라오는 시기예요. 목표 칼로리를 조금 넉넉하게 잡았어요.',
      nutrition: ['마그네슘이 많은 견과·바나나·다크초콜릿', '염분 줄이고 칼륨 채소 늘리기', '단 간식 대신 단백질 간식'],
      move: '붓기 스트레칭·요가·걷기. 고강도는 컨디션 봐서.',
      mind: '식욕이 오르는 건 호르몬 때문이에요. 자책하지 말아요.'
    }
  };

  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
  function todayISO() { return iso(new Date()); }
  function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
  function daysBetween(a, b) {
    const A = parseISO(a), B = parseISO(b);
    return Math.round((Date.UTC(B.getFullYear(), B.getMonth(), B.getDate()) - Date.UTC(A.getFullYear(), A.getMonth(), A.getDate())) / 86400000);
  }
  function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  /** 기록 날짜는 오늘까지만 허용 */
  function normDate(s) {
    if (!isDate(s)) return todayISO();
    return s > todayISO() ? todayISO() : s;
  }
  function won(n) { return Math.round(n).toLocaleString('ko-KR'); }

  function defaultState() {
    return {
      v: 2,
      createdAt: todayISO(),
      profile: { name: '', baseKcal: 1550, weightStart: null },
      settings: { geminiKey: '', sound: true },
      cycle: { lastStart: todayISO(), cycleLen: 28, periodLen: 5 },
      goal: { water: 1800 },
      pet: null,
      album: [],
      retired: [],
      seen: [],
      days: {},
      coins: 0,
      coinLog: [],
      flags: {},
      favs: [],
      recent: [],
      custom: [],
      recentFoods: [],
      bag: [],
      welcomeBonusClaimed: false
    };
  }

  let S;
  try {
    S = JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch (e) { S = null; }
  if (!S || typeof S !== 'object' || !S.days) S = defaultState();
  S = Object.assign(defaultState(), S);
  S.profile = Object.assign({ name: '', baseKcal: 1550, weightStart: null }, S.profile);
  S.settings = Object.assign({ geminiKey: '', sound: true }, S.settings);
  S.cycle = Object.assign({ lastStart: todayISO(), cycleLen: 28, periodLen: 5 }, S.cycle);
  S.goal = Object.assign({ water: 1800 }, S.goal);
  if (!Array.isArray(S.album)) S.album = [];
  if (!Array.isArray(S.retired)) S.retired = [];
  if (!Array.isArray(S.seen)) S.seen = [];
  if (!Array.isArray(S.favs)) S.favs = [];
  if (!Array.isArray(S.recent)) S.recent = [];
  if (!Array.isArray(S.custom)) S.custom = [];
  if (!Array.isArray(S.coinLog)) S.coinLog = [];
  if (!Array.isArray(S.recentFoods)) S.recentFoods = [];
  if (!Array.isArray(S.bag)) S.bag = [];
  if (!S.flags || typeof S.flags !== 'object') S.flags = {};
  if (typeof S.coins !== 'number' || !isFinite(S.coins)) S.coins = 0;
  /* 이미 쓰던 사용자는 가입 축하 코인을 새로 받지 않습니다 */
  if (S.welcomeBonusClaimed !== true && (S.pet || S.album.length || S.retired.length || S.seen.length || S.coins > 0 || S.coinLog.length)) {
    S.welcomeBonusClaimed = true;
  }
  if (S.pet && typeof S.pet.affection !== 'number') S.pet.affection = 0;
  if (S.pet && typeof S.pet.gifts !== 'number') S.pet.gifts = 0;
  S.v = 2;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간 부족 */ }
  }

  function day(date) {
    const d = normDate(date);
    if (!S.days[d]) S.days[d] = { water: 0, foods: [], workouts: [], weight: null, condition: { symptoms: [], areas: [], saved: false } };
    const dd = S.days[d];
    if (!dd.condition) dd.condition = { symptoms: [], areas: [], saved: false };
    if (!Array.isArray(dd.foods)) dd.foods = [];
    if (!Array.isArray(dd.workouts)) dd.workouts = [];
    /* 코인 상한 집계 — 예전 기록은 이미 받은 것으로 채워 둡니다 */
    if (!dd.coin || typeof dd.coin !== 'object') {
      dd.coin = {
        water: Math.min(CAP.water, Math.max(0, Math.floor((dd.water || 0) / 200))),
        food: Math.min(CAP.food, dd.foods.length),
        workout: Math.min(CAP.workout, dd.workouts.length),
        weight: dd.weight != null ? 1 : 0,
        condition: dd.condition.saved ? 1 : 0,
        cycle: S.flags['cycleCoin'] === d ? 1 : 0
      };
    }
    /* 돌보기 이용권 — 받은 장수는 줄지 않고, 쓴 장수만 늘어납니다 */
    if (!dd.care || typeof dd.care !== 'object') {
      dd.care = { feed: 0, play: 0, feedUsed: 0, playUsed: 0 };
    }
    return dd;
  }

  /* ── 코인 1일 상한 ──────────────────────────────────────
     kind: food(회) · water(잔=200ml) · workout(회) · weight · condition · cycle
     이미 상한을 채웠으면 take=0, capped=true 를 돌려주고 코인은 지급하지 않습니다. */
  function claimCoin(kind, date, units) {
    const cap = CAP[kind] == null ? 1 : CAP[kind];
    const dd = day(date);
    const used = Math.max(0, Math.min(cap, (dd.coin && dd.coin[kind]) || 0));
    const want = Math.max(0, units == null ? 1 : units);
    const take = Math.max(0, Math.min(want, cap - used));
    dd.coin[kind] = used + take;
    return { take, cap, used: used + take, left: Math.max(0, cap - used - take), capped: take < want };
  }
  function coinUsed(kind, date) {
    const dd = day(date);
    return (dd.coin && dd.coin[kind]) || 0;
  }
  function coinLeft(kind, date) {
    const cap = CAP[kind] == null ? 1 : CAP[kind];
    return Math.max(0, cap - coinUsed(kind, date));
  }

  /* ── 코인 회수 ──────────────────────────────────────────
     기록을 지우면 그 기록이 받았던 코인을 되돌립니다.
     이미 코인을 상점·되돌리기에 써서 모자라면 회수하지 못하므로,
     지급 카운트도 그대로 두어 다시 입력해도 코인이 새로 쌓이지 않습니다. */
  function revokeCoin(kind, date, amount, reason) {
    const n = Math.max(0, Math.round(amount || 0));
    const dd = day(date);
    if (!n) return { revoked: 0, short: 0, ok: true };
    if (S.coins < n) {
      /* 이미 코인을 써버렸을 때 — 돌려밭지는 못하지만, 그만한 빚을 남겨
         다음 기록부터 같은 금액이 차감되어 다시 쌓이지 않게 합니다. */
      dd.coinDebt = (dd.coinDebt || 0) + n;
      return { revoked: 0, short: n, ok: false, need: n, debt: dd.coinDebt };
    }
    S.coins -= n;
    if (kind && dd.coin && dd.coin[kind] > 0) dd.coin[kind] = Math.max(0, dd.coin[kind] - 1);
    S.coinLog.push({ at: Date.now(), day: todayISO(), reason: '-' + (reason || '기록 삭제'), amount: -n });
    if (S.coinLog.length > 80) S.coinLog = S.coinLog.slice(-80);
    return { revoked: n, short: 0, ok: true };
  }

  /* 지난번에 돌려밭지 못한 코인 빚을 먼저 깜습니다 */
  function payDebt(date, amount) {
    const dd = day(date);
    const debt = Math.min(dd.coinDebt || 0, Math.max(0, amount));
    if (debt) dd.coinDebt = Math.max(0, (dd.coinDebt || 0) - debt);
    return Math.max(0, amount - debt);
  }

  /* ── 코인 ─────────────────────────────────────────────── */
  function grant(n, reason) {
    if (!n) return 0;
    S.coins = Math.max(0, Math.round(S.coins + n));
    S.coinLog.push({ at: Date.now(), day: todayISO(), reason: reason || '', amount: n });
    if (S.coinLog.length > 80) S.coinLog = S.coinLog.slice(-80);
    return n;
  }
  function spend(n, reason) {
    if (S.coins < n) return false;
    S.coins -= n;
    S.coinLog.push({ at: Date.now(), day: todayISO(), reason: reason || '', amount: -n });
    if (S.coinLog.length > 80) S.coinLog = S.coinLog.slice(-80);
    return true;
  }
  function oncePerDay(key) {
    const d = todayISO();
    if (S.flags[key] === d) return false;
    S.flags[key] = d;
    return true;
  }
  function coinsToday() {
    const d = todayISO();
    return S.coinLog.reduce((a, c) => a + (c.day === d ? c.amount : 0), 0);
  }

  /* ── 주기 ─────────────────────────────────────────────── */
  function cycleDay(date) {
    const d = isDate(date) ? date : todayISO();
    const diff = daysBetween(S.cycle.lastStart, d);
    if (diff < 0) return null;
    return (diff % S.cycle.cycleLen) + 1;
  }
  function phaseOfDay(cd) {
    if (cd == null) return null;
    const ovu = Math.max(S.cycle.periodLen + 3, S.cycle.cycleLen - 14);
    if (cd <= S.cycle.periodLen) return PHASES.menstrual;
    if (cd < ovu - 1) return PHASES.follicular;
    if (cd <= ovu + 1) return PHASES.ovulation;
    return PHASES.luteal;
  }
  function currentPhase() { return phaseOfDay(cycleDay()) || PHASES.follicular; }
  function phaseOn(date) { return phaseOfDay(cycleDay(date)) || PHASES.follicular; }
  function ovulationDay() { return Math.max(S.cycle.periodLen + 3, S.cycle.cycleLen - 14); }
  function nextPeriod() {
    const cd = cycleDay();
    if (cd == null) return { days: null, date: null };
    const left = S.cycle.cycleLen - cd + 1;
    return { days: left, date: addDays(todayISO(), left) };
  }
  function fertileWindow() {
    const ovu = ovulationDay();
    const cd = cycleDay();
    if (cd == null) return null;
    let diff = ovu - cd;
    if (diff < -1) diff += S.cycle.cycleLen;
    const start = addDays(todayISO(), diff - 1);
    const end = addDays(todayISO(), diff + 1);
    return { start, end, diff };
  }
  function dateMeta(dateIso) {
    const cd = cycleDay(dateIso);
    if (cd == null) return { cd: null, phase: null, period: false, fertile: false };
    const ovu = ovulationDay();
    return {
      cd: cd,
      phase: phaseOfDay(cd),
      period: cd <= S.cycle.periodLen,
      fertile: cd >= ovu - 1 && cd <= ovu + 1
    };
  }
  function phaseDays(key) {
    const ovu = ovulationDay();
    const r = {
      menstrual: [1, S.cycle.periodLen],
      follicular: [S.cycle.periodLen + 1, Math.max(S.cycle.periodLen + 1, ovu - 2)],
      ovulation: [Math.max(1, ovu - 1), ovu + 1],
      luteal: [ovu + 2, S.cycle.cycleLen]
    }[key];
    if (!r || r[0] > r[1]) return '';
    return r[0] + '–' + r[1] + '일차';
  }
  function setCycleStart(dateIso) {
    S.cycle.lastStart = normDate(dateIso);
    let coins = 0;
    if (oncePerDay('cycleCoin')) coins = grant(COIN.cycle, '생리주기 기록');
    save();
    return { coins };
  }

  function targetKcal(date) {
    const p = phaseOn(date);
    return Math.max(1100, Math.round((S.profile.baseKcal + p.delta) / 10) * 10);
  }
  function macros(kcal) {
    const w = lastWeight() || 55;
    const protein = Math.round(Math.min(140, Math.max(60, w * 1.5)));
    const fat = Math.round((kcal * 0.25) / 9);
    const carb = Math.max(60, Math.round((kcal - protein * 4 - fat * 9) / 4));
    return { protein, fat, carb };
  }

  /* ── 기록 ─────────────────────────────────────────────── */
  function addExp(n) {
    if (!S.pet) return { levelUp: false, stageUp: false };
    const before = levelOf(S.pet.exp);
    S.pet.exp += Math.max(0, Math.round(n));
    S.pet.records = (S.pet.records || 0) + 1;
    const after = levelOf(S.pet.exp);
    const stageUp = stageOf(after) > stageOf(before);
    let coins = 0;
    if (stageUp) coins += grant(COIN.stage, '새 모습으로 진화');
    return { levelUp: after > before, level: after, stageUp, stage: stageOf(after), coins };
  }

  function recordFood(item, date) {
    const d = day(date);
    const c = claimCoin('food', date, 1);
    const got = c.take ? grant(payDebt(date, COIN.food), '식단 기록') : 0;
    const entry = Object.assign({ at: Date.now(), coinEarned: got }, item);
    d.foods.push(entry);
    if (S.pet) {
      S.pet.hunger = Math.min(100, (S.pet.hunger ?? 70) + 12);
      S.pet.happy = Math.min(100, (S.pet.happy ?? 60) + 3);
    }
    d.care.feed = Math.min(CARE.maxFeed, (d.care.feed || 0) + 1);
    pushRecentFood(entry.name);
    const r = addExp(8);
    save();
    return Object.assign(r, { coins: got + (r.coins || 0), capped: c.capped, coinKind: 'food', entryAt: entry.at });
  }
  function removeFood(at, date) {
    const d = day(date);
    const hit = d.foods.find(f => f.at === at);
    d.foods = d.foods.filter(f => f.at !== at);
    const rv = hit && hit.coinEarned ? revokeCoin('food', date, hit.coinEarned, '식단 기록 삭제') : { revoked: 0, short: 0, ok: true };
    save();
    return rv;
  }
  function addWater(ml, date) {
    const d = day(date);
    const amount = ml == null ? 200 : ml;
    let r = { levelUp: false, stageUp: false, coins: 0, capped: false, coinKind: 'water', revoked: 0, short: 0 };
    if (amount < 0) {
      /* 물을 줄이면 그 잔이 받았던 코인을 돌려받습니다(코인이 모자라면 그대로 둠) */
      const cups = Math.max(0, Math.floor((d.water || 0) / 200));
      const paid = (d.coin && d.coin.water) || 0;
      d.water = Math.max(0, (d.water || 0) + amount);
      if (cups > 0 && paid > 0) {
        const rv = revokeCoin('water', date, COIN.water, '물 기록 줄이기');
        r.revoked = rv.revoked; r.short = rv.short;
        r.coins = -rv.revoked;
      }
      save();
      return r;
    }
    d.water = Math.max(0, (d.water || 0) + amount);
    if (amount > 0) {
      if (S.pet) S.pet.happy = Math.min(100, (S.pet.happy ?? 60) + 1);
      const units = Math.max(1, Math.round(amount / 200));
      const c = claimCoin('water', date, units);
      d.care.feed = Math.min(CARE.maxFeed, (d.care.feed || 0) + 1);
      r = addExp(3);
      r.coins = (r.coins || 0) + (c.take ? grant(payDebt(date, COIN.water * c.take), '물 마시기') : 0);
      r.capped = c.capped;
      r.coinKind = 'water';
    }
    save();
    return r;
  }
  function setWeight(kg, date) {
    const d = day(date);
    const first = d.weight == null;
    d.weight = kg;
    if (!S.profile.weightStart) S.profile.weightStart = kg;
    let r = { levelUp: false, stageUp: false, coins: 0, capped: false, coinKind: 'weight' };
    if (first) {
      const c = claimCoin('weight', date, 1);
      const got = c.take ? grant(payDebt(date, COIN.weight), '체중 기록') : 0;
      d.weightCoin = got;
      r = addExp(10);
      r.coins = (r.coins || 0) + got;
      r.capped = c.capped;
      r.coinKind = 'weight';
    }
    save();
    return r;
  }
  function removeWeight(date) {
    const d = day(date);
    if (d.weight == null) return { revoked: 0, short: 0, ok: true };
    const got = d.weightCoin || 0;
    d.weight = null;
    d.weightCoin = 0;
    const rv = got ? revokeCoin('weight', date, got, '체중 기록 삭제') : { revoked: 0, short: 0, ok: true };
    save();
    return rv;
  }
  function lastWeight(before) {
    const keys = Object.keys(S.days).filter(k => S.days[k].weight != null && (!before || k < before)).sort();
    if (!keys.length) return S.profile.weightStart || null;
    return S.days[keys[keys.length - 1]].weight;
  }
  function weightSeries(n) {
    const keys = Object.keys(S.days).filter(k => S.days[k].weight != null).sort().slice(-(n || 30));
    return keys.map(k => ({ date: k, w: S.days[k].weight }));
  }
  function setCondition(symptoms, areas, date) {
    const d = day(date);
    const first = !d.condition.saved;
    d.condition = { symptoms: symptoms.slice(), areas: areas.slice(), saved: true };
    let r = { levelUp: false, stageUp: false, coins: 0, capped: false, coinKind: 'condition' };
    if (first) {
      const c = claimCoin('condition', date, 1);
      r = addExp(5);
      r.coins = (r.coins || 0) + (c.take ? grant(COIN.condition, '컨디션 기록') : 0);
      r.capped = c.capped;
      r.coinKind = 'condition';
    }
    save();
    return r;
  }

  /* 운동 강도 → 소모 칼로리 (MET × 체중 × 시간) */
  function estimateKcal(min, intensity, weight) {
    const met = { low: 3.2, mid: 5.2, high: 7.4 }[intensity] || 5.2;
    const kg = weight || lastWeight() || 55;
    const m = Math.max(1, Math.min(240, Number(min) || 1));
    return Math.max(4, Math.round(met * 3.5 * kg / 200 * m));
  }

  function pushRecent(key) {
    S.recent = [key].concat(S.recent.filter(k => k !== key)).slice(0, 8);
  }
  /* 최근 먹은 음식 — 목록에서 바로 다시 기록 */
  function pushRecentFood(name) {
    if (!name) return;
    S.recentFoods = [name].concat(S.recentFoods.filter(n => n !== name)).slice(0, 10);
  }

  function recordWorkoutEntry(item, date) {
    const d = day(date);
    const kcal = Math.max(0, Math.round(item.kcal || 0));
    const min = Math.max(0, Math.round(item.min || 0));
    const c = claimCoin('workout', date, 1);
    const got = c.take ? grant(payDebt(date, COIN.workout), '운동 기록') : 0;
    d.workouts.push({ id: item.id || '', name: item.name, kcal, min, kind: item.kind || 'routine', intensity: item.intensity || '', at: Date.now(), coinEarned: got });
    if (S.pet) S.pet.happy = Math.min(100, (S.pet.happy ?? 60) + 5);
    if (item.key) pushRecent(item.key);
    d.care.play = Math.min(CARE.maxPlay, (d.care.play || 0) + 1);
    const r = addExp(Math.max(4, Math.round(kcal / 3)));
    save();
    return {
      kcal, min, exp: Math.max(4, Math.round(kcal / 3)), coins: got + (r.coins || 0),
      capped: c.capped, coinKind: 'workout', levelUp: r.levelUp, stageUp: r.stageUp
    };
  }
  function completeWorkout(routine, elapsedRatio, date) {
    const ratio = Math.max(0, Math.min(1, elapsedRatio == null ? 1 : elapsedRatio));
    return recordWorkoutEntry({
      id: routine.id, key: 'r:' + routine.id, kind: 'routine', name: routine.name,
      kcal: Math.round(routine.kcal * ratio), min: Math.round(routine.min * ratio)
    }, date);
  }
  function addCustom(name, min, intensity) {
    const item = {
      id: 'c' + Date.now().toString(36),
      name: String(name || '').trim() || '직접 입력 운동',
      min: Math.max(1, Math.min(240, Math.round(Number(min) || 1))),
      intensity: ['low', 'mid', 'high'].includes(intensity) ? intensity : 'mid',
      kcal: estimateKcal(min, intensity)
    };
    S.custom.push(item);
    S.custom = S.custom.slice(-30);
    save();
    return item;
  }
  function findWorkout(key) {
    if (!key) return null;
    if (key.startsWith('r:')) {
      const r = (window.ROUTINES || []).find(x => x.id === key.slice(2));
      return r ? { kind: 'routine', key, name: r.name, min: r.min, kcal: r.kcal, routine: r } : null;
    }
    if (key.startsWith('c:')) {
      const c = S.custom.find(x => x.id === key.slice(2));
      return c ? { kind: 'custom', key, name: c.name, min: c.min, kcal: c.kcal, custom: c } : null;
    }
    return null;
  }
  function toggleFav(key) {
    if (S.favs.includes(key)) S.favs = S.favs.filter(k => k !== key);
    else S.favs = S.favs.concat(key).slice(-12);
    save();
    return S.favs.includes(key);
  }
  function removeWorkout(at, date) {
    const d = day(date);
    const hit = d.workouts.find(w => w.at === at);
    d.workouts = d.workouts.filter(w => w.at !== at);
    const rv = hit && hit.coinEarned ? revokeCoin('workout', date, hit.coinEarned, '운동 기록 삭제') : { revoked: 0, short: 0, ok: true };
    save();
    return rv;
  }

  function totals(dateIso) {    const d = day(dateIso);
    const t = d.foods.reduce((a, f) => {
      a.kcal += f.kcal || 0; a.carb += f.carb || 0; a.protein += f.protein || 0; a.fat += f.fat || 0;
      return a;
    }, { kcal: 0, carb: 0, protein: 0, fat: 0 });
    t.foodCount = d.foods.length;
    t.water = d.water || 0;
    t.workoutMin = d.workouts.reduce((a, w) => a + (w.min || 0), 0);
    t.workoutKcal = d.workouts.reduce((a, w) => a + (w.kcal || 0), 0);
    return t;
  }

  function hasRecord(dateIso) {
    const d = S.days[dateIso];
    if (!d) return false;
    return (d.water || 0) > 0 || d.foods.length || d.workouts.length || d.weight != null || (d.condition && d.condition.saved);
  }
  function streak() {
    let n = 0;
    let cursor = todayISO();
    if (!hasRecord(cursor)) cursor = addDays(cursor, -1);
    while (hasRecord(cursor)) { n++; cursor = addDays(cursor, -1); }
    return n;
  }

  /* ── 펫 ───────────────────────────────────────────────── */
  function levelOf(exp) {
    let lv = 1;
    for (let i = 0; i < LEVEL_EXP.length; i++) if (exp >= LEVEL_EXP[i]) lv = i + 1;
    return lv;
  }
  function stageOf(level) { return level <= 3 ? 1 : level <= 6 ? 2 : 3; }
  function levelProgress(exp) {
    const lv = levelOf(exp);
    if (lv >= 10) return { lv, pct: 1, need: 0, into: 0 };
    const base = LEVEL_EXP[lv - 1], next = LEVEL_EXP[lv];
    return { lv, pct: Math.min(1, (exp - base) / (next - base)), need: next - exp, into: exp - base };
  }
  function petStage() { return S.pet ? stageOf(levelOf(S.pet.exp)) : null; }
  function stageName(stage) { return STAGE_NAMES[(stage || 1) - 1]; }
  function petTick() {
    if (!S.pet) return;
    const now = Date.now();
    const last = S.pet.tick || now;
    const hours = Math.max(0, (now - last) / 3600000);
    if (hours < 0.05) return;
    S.pet.hunger = Math.max(10, (S.pet.hunger ?? 70) - hours * 2.2);
    S.pet.happy = Math.max(15, (S.pet.happy ?? 60) - hours * 0.8);
    S.pet.tick = now;
    save();
  }
  function petDays() {
    return S.pet ? daysBetween(S.pet.adoptedAt, todayISO()) + 1 : 0;
  }
  function adopt(id, nick) {
    S.pet = {
      id, nick: nick || '', adoptedAt: todayISO(), exp: 0, hunger: 75, happy: 65,
      tick: Date.now(), records: 0, affection: 0, gifts: 0
    };
    if (!S.seen.includes(id)) S.seen.push(id);
    let welcome = 0;
    if (!S.welcomeBonusClaimed) {
      S.welcomeBonusClaimed = true;
      welcome = grant(WELCOME, '가입 축하 코인');
      S.coinLog.push({ at: Date.now(), day: todayISO(), reason: '가입 축하', amount: 0 });
      if (S.coinLog.length > 80) S.coinLog = S.coinLog.slice(-80);
    }
    save();
    return { welcome };
  }
  function canGraduate() { return S.pet && levelOf(S.pet.exp) >= 10; }
  function graduate() {
    if (!canGraduate()) return false;
    const lv = levelOf(S.pet.exp);
    S.album.push({
      id: S.pet.id, nick: S.pet.nick, adoptedAt: S.pet.adoptedAt, graduatedAt: todayISO(),
      days: petDays(), records: S.pet.records || 0, level: lv
    });
    S.pet = null;
    grant(COIN.graduate, '졸업');
    save();
    return true;
  }
  function petOf(id) { return (window.PETS || []).find(p => p.id === id) || (window.PETS || [])[0]; }

  /* ── 다마고치 돌보기 (밥·놀이·쓰다듬기) ────────────────── */
  function careState(date) {
    const d = day(date);
    const feedMax = CARE.maxFeed, playMax = CARE.maxPlay;
    const feedEarned = Math.min(feedMax, CARE.startFeed + (d.care.feed || 0));
    const playEarned = Math.min(playMax, CARE.startPlay + (d.care.play || 0));
    return {
      feedLeft: Math.max(0, feedEarned - (d.care.feedUsed || 0)),
      playLeft: Math.max(0, playEarned - (d.care.playUsed || 0)),
      feedUsed: d.care.feedUsed || 0,
      playUsed: d.care.playUsed || 0,
      feedMax, playMax,
      fed: (d.care.feedUsed || 0) > 0,
      played: (d.care.playUsed || 0) > 0
    };
  }
  function addAffection(n) {
    if (!S.pet) return { affection: 0, gift: null };
    S.pet.affection = Math.max(0, Math.min(CARE.goal, (S.pet.affection || 0) + Math.max(0, n)));
    return { affection: S.pet.affection, gift: S.pet.affection >= CARE.goal ? rollGift() : null };
  }
  function petPet() {
    const pet = S.pet;
    if (!pet) return null;
    pet.happy = Math.min(100, (pet.happy || 60) + 1);
    const a = addAffection(CARE.petAffection);
    const coins = 0; /* 쓰다듬기는 코인 없이 애정도만 올라갑니다 */
    pet.tick = pet.tick || Date.now();
    save();
    return { affection: a.affection, gift: a.gift, happy: pet.happy, coins };
  }
  function useCareTicket(kind, date) {
    const d = day(date);
    const cs = careState(date);
    const key = kind === 'feed' ? 'feed' : 'play';
    if ((key === 'feed' ? cs.feedLeft : cs.playLeft) <= 0) {
      return { ok: false, reason: 'empty', state: cs };
    }
    if (key === 'feed') d.care.feedUsed = (d.care.feedUsed || 0) + 1;
    else d.care.playUsed = (d.care.playUsed || 0) + 1;
    const gain = key === 'feed' ? CARE.feedAffection : CARE.playAffection;
    const coins = grant(key === 'feed' ? CARE.feedCoins : CARE.playCoins, key === 'feed' ? '밥 주기' : '놀아주기');
    const a = addAffection(gain);
    if (S.pet) {
      if (key === 'feed') {
        S.pet.hunger = Math.min(100, (S.pet.hunger ?? 70) + 18);
        S.pet.happy = Math.min(100, (S.pet.happy ?? 60) + 4);
      } else {
        S.pet.happy = Math.min(100, (S.pet.happy ?? 60) + 10);
        S.pet.hunger = Math.max(0, (S.pet.hunger ?? 70) - 3);
      }
    }
    save();
    return { ok: true, affection: a.affection, gift: a.gift, coins, state: careState(date) };
  }
  function feedPet(date) { return useCareTicket('feed', date); }
  function playPet(date) { return useCareTicket('play', date); }

  /* ── 애정도 선물 ──────────────────────────────────────── */
  const GIFTS = [
    { key: 'snack', name: '달콤 간식', emoji: '🍓', desc: '포만감 +25 · 행복도 +8' },
    { key: 'toy', name: '반짝 장난감', emoji: '🎀', desc: '오늘 놀아주기 1회권' },
    { key: 'pouch', name: '반짝 코인 주머니', emoji: '🪙', desc: '코인 +3~8' },
    { key: 'star', name: '성장 별사탕', emoji: '⭐', desc: '경험치 +15' },
    { key: 'clover', name: '행운의 클로버', emoji: '🍀', desc: '애정도 +20 · 경험치 +10' }
  ];
  function giftInfo(key) { return GIFTS.find(g => g.key === key) || null; }
  function rollGift() {
    if (!S.pet) return null;
    const g = GIFTS[Math.floor(Math.random() * GIFTS.length)];
    const item = { uid: 'g' + Date.now().toString(36) + Math.floor(Math.random() * 99), key: g.key, at: Date.now() };
    S.bag.push(item);
    S.bag = S.bag.slice(-40);
    S.pet.affection = Math.max(0, (S.pet.affection || 0) - CARE.goal);
    S.pet.gifts = (S.pet.gifts || 0) + 1;
    save();
    return Object.assign({ uid: item.uid }, g);
  }
  function bagList() {
    return S.bag.map(it => Object.assign({ uid: it.uid, at: it.at }, giftInfo(it.key) || { key: it.key, name: '선물', emoji: '🎁', desc: '' }));
  }
  function useItem(uid, date) {
    const idx = S.bag.findIndex(x => x.uid === uid);
    if (idx < 0) return { ok: false };
    const it = S.bag[idx];
    const info = giftInfo(it.key);
    S.bag.splice(idx, 1);
    const out = { ok: true, key: it.key, name: info ? info.name : '선물', coins: 0, exp: 0, affection: 0 };
    if (it.key === 'snack' && S.pet) {
      S.pet.hunger = Math.min(100, (S.pet.hunger ?? 70) + 25);
      S.pet.happy = Math.min(100, (S.pet.happy ?? 60) + 8);
    } else if (it.key === 'toy') {
      const d = day(date || todayISO());
      d.care.play = (d.care.play || 0) + 1;
    } else if (it.key === 'pouch') {
      out.coins = 3 + Math.floor(Math.random() * 6);
      grant(out.coins, '선물 코인 주머니');
    } else if (it.key === 'star') {
      out.exp = 15;
      addExp(15);
    } else if (it.key === 'clover') {
      out.exp = 10;
      addExp(10);
      const a = addAffection(20);
      out.affection = a.affection;
    }
    save();
    return out;
  }

  /* ── 작위 ─────────────────────────────────────────────── */
  function rankInfo() {
    const total = S.album.length;
    const ranks = window.RANKS || [{ title: '초보 사육사', need: 0, note: '' }];
    let idx = 0;
    for (let i = 0; i < ranks.length; i++) if (total >= ranks[i].need) idx = i;
    const cur = ranks[idx];
    const next = ranks[idx + 1] || null;
    return {
      index: idx, total: ranks.length, title: cur.title, note: cur.note,
      totalGraduated: total, next: next,
      remain: next ? Math.max(0, next.need - total) : 0,
      prevNeed: cur.need, nextNeed: next ? next.need : cur.need,
      pct: next ? Math.min(1, (total - cur.need) / Math.max(1, next.need - cur.need)) : 1
    };
  }

  /* ── 일일 상점 (날짜 시드 랜덤 3마리) ─────────────────── */
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rngFrom(seed) {
    let x = seed >>> 0;
    return function () {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return x / 4294967296;
    };
  }
  function shopLineup(dateIso) {
    const d = isDate(dateIso) ? dateIso : todayISO();
    const size = (CFG.shop && CFG.shop.size) || 3;
    const all = (window.PETS || []).map(p => p.id);
    const rng = rngFrom(hashStr('pomibit-shop-' + d + '-v2'));
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = all[i]; all[i] = all[j]; all[j] = t;
    }
    const price = (CFG.shop && CFG.shop.price) || 120;
    return all.slice(0, size).map((id, i) => ({ id, price: price + i * 20, slot: i, pet: petOf(id) }));
  }
  function adoptFromShop(id) {
    const price = (CFG.shop && CFG.shop.price) || 120;
    const lineup = shopLineup();
    const item = lineup.find(x => x.id === id);
    if (!item) return { ok: false, reason: 'lineup' };
    return adoptWithCoins(id, item.price);
  }
  function adoptWithCoins(id, price) {
    if (S.coins < price) return { ok: false, reason: 'coins' };
    if (!spend(price, '상점 입양 · ' + petOf(id).ko)) return { ok: false, reason: 'coins' };
    if (S.pet) {
      S.retired.push({
        id: S.pet.id, nick: S.pet.nick, adoptedAt: S.pet.adoptedAt, leftAt: todayISO(),
        level: levelOf(S.pet.exp), records: S.pet.records || 0
      });
      S.retired = S.retired.slice(-30);
    }
    adopt(id, '');
    save();
    return { ok: true, pet: petOf(id) };
  }
  function resetPet() {
    if (!S.pet) return { ok: false, reason: 'noPet' };
    const price = (CFG.shop && CFG.shop.reset) || 70;
    if (S.coins < price) return { ok: false, reason: 'coins' };
    if (!spend(price, '성장 되돌리기')) return { ok: false, reason: 'coins' };
    S.pet.exp = 0;
    S.pet.hunger = 80;
    S.pet.happy = 70;
    S.pet.tick = Date.now();
    save();
    return { ok: true };
  }

  /* ── 루틴 필터 ─────────────────────────────────────────── */
  function filterRoutines(condition, phaseKey) {
    const c = condition || { symptoms: [], areas: [] };
    const areaInfo = {};
    (window.AREAS || []).forEach(a => areaInfo[a.key] = a);
    const ok = [], ex = [];
    for (const r of (window.ROUTINES || [])) {
      let reason = null;
      for (const a of (c.areas || [])) {
        if ((r.risk || []).includes(a)) { reason = (areaInfo[a] ? areaInfo[a].label : a) + ' 통증 — ' + (areaInfo[a] ? areaInfo[a].reason : '부담 가는 동작'); break; }
      }
      if (!reason && (c.symptoms || []).includes('headache') && r.intensity !== 'low') reason = '두통 — 중·고강도 제외';
      if (!reason && ((c.symptoms || []).includes('sleep') || (c.symptoms || []).includes('fatigue')) && r.intensity === 'high') reason = '수면 부족·피로 — 고강도 제외';
      if (!reason && (c.symptoms || []).includes('cramp') && (r.intensity === 'high' || (r.risk || []).includes('back'))) reason = '생리통 — 복부·고강도 부하 제외';
      if (!reason && phaseKey === 'menstrual' && r.intensity === 'high') reason = '생리기 — 고강도 제외';
      if (!reason && (c.symptoms || []).includes('swelling') && r.intensity === 'high' && r.cat === 'cardio') reason = '붓기 — 착지 충격 큰 유산소 제외';
      if (reason) ex.push({ r, reason }); else ok.push(r);
    }
    const score = (r) => {
      let s = 0;
      if ((r.bestFor || []).includes(phaseKey)) s += 3;
      for (const a of (c.areas || [])) if ((r.helps || []).includes(a)) s += 4;
      if ((c.symptoms || []).includes('swelling') && r.cat === 'stretch' && r.focus === '다리') s += 2;
      if ((c.symptoms || []).includes('appetite') && r.cat === 'strength') s += 2;
      if (r.intensity === 'low') s += 1;
      return s;
    };
    ok.sort((a, b) => score(b) - score(a) || a.level - b.level);
    return { ok, ex };
  }

  /* ── Gemini 사진 분석 ─────────────────────────────────── */
  async function analyzeFoodPhoto(base64, mime) {
    const key = (S.settings.geminiKey || '').trim();
    if (!key) { const e = new Error('NO_KEY'); e.code = 'NO_KEY'; throw e; }
    const prompt = [
      '너는 한국 음식 사진 분석기다. 사진에 보이는 음식을 모두 찾아 아래 JSON만 출력해라.',
      '{"foods":[{"name":"음식 이름(한국어)","serving":"추정 1회량","kcal":0,"carb":0,"protein":0,"fat":0}],"note":"한 줄 메모"}',
      '규칙: kcal/carb/protein/fat은 숫자만. 여러 개면 배열에 나눠 담아라. 모르면 비슷한 한국 음식으로 추정하고 note에 적어라.',
      '영양성분표 사진이면 표의 1회 제공량 기준 값을 그대로 옮겨라.'
    ].join('\n');
    const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
    let lastErr = null;
    for (const model of models) {
      try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: base64 } }] }],
            generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = (data && data.error && data.error.message) || ('HTTP ' + res.status);
          const e = new Error(msg); e.status = res.status; lastErr = e;
          if (res.status === 404) continue;
          throw e;
        }
        const text = (((data.candidates || [])[0] || {}).content || {}).parts?.[0]?.text || '';
        const json = JSON.parse(String(text).replace(/```json|```/g, '').trim());
        if (!json.foods || !json.foods.length) throw new Error('음식을 찾지 못했어요');
        return {
          foods: json.foods.map(f => ({
            name: String(f.name || '음식'), serving: String(f.serving || '1인분'),
            kcal: Math.max(0, Math.round(+f.kcal || 0)), carb: Math.max(0, Math.round(+f.carb || 0)),
            protein: Math.max(0, Math.round(+f.protein || 0)), fat: Math.max(0, Math.round(+f.fat || 0))
          })), note: json.note || ''
        };
      } catch (e) { lastErr = e; if (e.status === 404) continue; break; }
    }
    throw lastErr || new Error('분석에 실패했어요');
  }

  /* ── 백업 ─────────────────────────────────────────────── */
  function exportJSON() { return JSON.stringify(S, null, 2); }
  function importJSON(text) {
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== 'object' || !obj.days) throw new Error('포미빗 백업 파일이 아니에요');
    S = Object.assign(defaultState(), obj);
    save();
    return true;
  }
  function reset() { S = defaultState(); save(); }

  window.POMIBIT = {
    KEY, PHASES, LEVEL_EXP, STAGE_NAMES, COIN, CARE,
    get state() { return S; },
    save, day, todayISO, addDays, daysBetween, iso, parseISO, normDate, won,
    cycleDay, phaseOfDay, phaseOn, currentPhase, nextPeriod, fertileWindow, dateMeta, ovulationDay, phaseDays, setCycleStart,
    targetKcal, macros,
    grant, spend, coinsToday, COIN_CAP: CAP, claimCoin, coinUsed, coinLeft, revokeCoin, payDebt,
    recordFood, removeFood, addWater, setWeight, removeWeight, lastWeight, weightSeries, setCondition,
    careState, feedPet, playPet, petPet, addAffection, GIFTS, giftInfo, bagList, useItem, pushRecentFood,
    estimateKcal, recordWorkoutEntry, completeWorkout, addCustom, findWorkout, toggleFav, removeWorkout,
    totals, hasRecord, streak, addExp,
    levelOf, stageOf, stageName, levelProgress, petStage, petTick, petDays, adopt, canGraduate, graduate, petOf,
    rankInfo, shopLineup, adoptFromShop, adoptWithCoins, resetPet,
    filterRoutines, analyzeFoodPhoto, exportJSON, importJSON, reset,
    defaultState
  };
})();
