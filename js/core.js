/* PAWS · 상태 저장 · 주기 계산 · 펫 성장 · 루틴 필터 · Gemini 분석 */
(function () {
  'use strict';

  const KEY = 'paws.v1';
  const LEVEL_EXP = [0, 40, 110, 210, 330, 470, 630, 820, 1040, 1290];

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
  function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function todayISO() { return iso(new Date()); }
  function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
  function daysBetween(a, b) {
    const A = parseISO(a), B = parseISO(b);
    return Math.round((Date.UTC(B.getFullYear(), B.getMonth(), B.getDate()) - Date.UTC(A.getFullYear(), A.getMonth(), A.getDate())) / 86400000);
  }
  function won(n) { return Math.round(n).toLocaleString('ko-KR'); }

  function defaultState() {
    return {
      v: 1,
      createdAt: todayISO(),
      profile: { name: '', baseKcal: 1550, weightStart: null },
      settings: { geminiKey: '', sound: true },
      cycle: { lastStart: todayISO(), cycleLen: 28, periodLen: 5 },
      goal: { water: 1800 },
      pet: null,
      album: [],
      seen: [],
      days: {}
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
  if (!Array.isArray(S.seen)) S.seen = [];

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간 부족 */ }
  }

  function day(date) {
    const d = date || todayISO();
    if (!S.days[d]) S.days[d] = { water: 0, foods: [], workouts: [], weight: null, condition: { symptoms: [], areas: [], saved: false } };
    const dd = S.days[d];
    if (!dd.condition) dd.condition = { symptoms: [], areas: [], saved: false };
    if (!Array.isArray(dd.foods)) dd.foods = [];
    if (!Array.isArray(dd.workouts)) dd.workouts = [];
    return dd;
  }

  /* ── 주기 ─────────────────────────────────────────────── */
  function cycleDay(date) {
    const d = date || todayISO();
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

  function targetKcal() {
    const p = currentPhase();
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
    if (!S.pet) return { levelUp: false };
    const before = levelOf(S.pet.exp);
    S.pet.exp += Math.max(0, Math.round(n));
    S.pet.records = (S.pet.records || 0) + 1;
    const after = levelOf(S.pet.exp);
    return { levelUp: after > before, level: after, stageUp: stageOf(after) > stageOf(before) };
  }

  function recordFood(item) {
    const d = day();
    const entry = Object.assign({ at: Date.now() }, item);
    d.foods.push(entry);
    if (S.pet) {
      S.pet.hunger = Math.min(100, (S.pet.hunger ?? 70) + 12);
      S.pet.happy = Math.min(100, (S.pet.happy ?? 60) + 3);
    }
    const r = addExp(8);
    save();
    return r;
  }
  function removeFood(at) {
    const d = day();
    d.foods = d.foods.filter(f => f.at !== at);
    save();
  }
  function addWater(ml) {
    const d = day();
    const amount = ml == null ? 200 : ml;
    d.water = Math.max(0, (d.water || 0) + amount);
    let r = { levelUp: false };
    if (amount > 0) {
      if (S.pet) S.pet.happy = Math.min(100, (S.pet.happy ?? 60) + 1);
      r = addExp(3);
    }
    save();
    return r;
  }
  function setWeight(kg) {
    const d = day();
    const first = d.weight == null;
    d.weight = kg;
    if (!S.profile.weightStart) S.profile.weightStart = kg;
    const r = first ? addExp(10) : { levelUp: false };
    save();
    return r;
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
  function setCondition(symptoms, areas) {
    const d = day();
    const first = !d.condition.saved;
    d.condition = { symptoms: symptoms.slice(), areas: areas.slice(), saved: true };
    const r = first ? addExp(5) : { levelUp: false };
    save();
    return r;
  }
  function completeWorkout(routine, elapsedRatio) {
    const d = day();
    const ratio = Math.max(0, Math.min(1, elapsedRatio == null ? 1 : elapsedRatio));
    const kcal = Math.round(routine.kcal * ratio);
    d.workouts.push({ id: routine.id, name: routine.name, kcal, min: Math.round(routine.min * ratio), at: Date.now() });
    if (S.pet) S.pet.happy = Math.min(100, (S.pet.happy ?? 60) + 5);
    const r = addExp(Math.max(4, Math.round(kcal / 3)));
    save();
    return { kcal, exp: Math.max(4, Math.round(kcal / 3)), levelUp: r.levelUp };
  }

  function totals(dateIso) {
    const d = day(dateIso);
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

  function streak() {
    let n = 0;
    let cursor = todayISO();
    const active = (k) => {
      const d = S.days[k];
      return d && ((d.water || 0) > 0 || d.foods.length || d.workouts.length || d.weight != null || d.condition.saved);
    };
    if (!active(cursor)) cursor = addDays(cursor, -1);
    while (active(cursor)) { n++; cursor = addDays(cursor, -1); }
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
      tick: Date.now(), records: 0
    };
    if (!S.seen.includes(id)) S.seen.push(id);
    save();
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
    save();
    return true;
  }
  function petOf(id) { return window.PETS.find(p => p.id === id) || window.PETS[0]; }

  /* ── 루틴 필터 ─────────────────────────────────────────── */
  function filterRoutines(condition, phaseKey) {
    const c = condition || { symptoms: [], areas: [] };
    const areaInfo = {};
    (window.AREAS || []).forEach(a => areaInfo[a.key] = a);
    const ok = [], ex = [];
    for (const r of window.ROUTINES) {
      let reason = null;
      for (const a of c.areas) {
        if ((r.risk || []).includes(a)) { reason = areaInfo[a].label + ' 통증 — ' + areaInfo[a].reason; break; }
      }
      if (!reason && c.symptoms.includes('headache') && r.intensity !== 'low') reason = '두통 — 중·고강도 제외';
      if (!reason && (c.symptoms.includes('sleep') || c.symptoms.includes('fatigue')) && r.intensity === 'high') reason = '수면 부족·피로 — 고강도 제외';
      if (!reason && c.symptoms.includes('cramp') && (r.intensity === 'high' || (r.risk || []).includes('back'))) reason = '생리통 — 복부·고강도 부하 제외';
      if (!reason && phaseKey === 'menstrual' && r.intensity === 'high') reason = '생리기 — 고강도 제외';
      if (!reason && c.symptoms.includes('swelling') && r.intensity === 'high' && r.cat === 'cardio') reason = '붓기 — 착지 충격 큰 유산소 제외';
      if (reason) ex.push({ r, reason }); else ok.push(r);
    }
    const score = (r) => {
      let s = 0;
      if ((r.bestFor || []).includes(phaseKey)) s += 3;
      for (const a of c.areas) if ((r.helps || []).includes(a)) s += 4;
      if (c.symptoms.includes('swelling') && r.cat === 'stretch' && r.focus === '다리') s += 2;
      if (c.symptoms.includes('appetite') && r.cat === 'strength') s += 2;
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
        return { foods: json.foods.map(f => ({
          name: String(f.name || '음식'), serving: String(f.serving || '1인분'),
          kcal: Math.max(0, Math.round(+f.kcal || 0)), carb: Math.max(0, Math.round(+f.carb || 0)),
          protein: Math.max(0, Math.round(+f.protein || 0)), fat: Math.max(0, Math.round(+f.fat || 0))
        })), note: json.note || '' };
      } catch (e) { lastErr = e; if (e.status === 404) continue; break; }
    }
    throw lastErr || new Error('분석에 실패했어요');
  }

  /* ── 백업 ─────────────────────────────────────────────── */
  function exportJSON() { return JSON.stringify(S, null, 2); }
  function importJSON(text) {
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== 'object' || !obj.days) throw new Error('PAWS 백업 파일이 아니에요');
    S = Object.assign(defaultState(), obj);
    save();
    return true;
  }
  function reset() { S = defaultState(); save(); }

  window.PAWS = {
    KEY, PHASES, LEVEL_EXP,
    get state() { return S; },
    save, day, todayISO, addDays, daysBetween, iso, parseISO, won,
    cycleDay, phaseOfDay, currentPhase, nextPeriod, fertileWindow, dateMeta, ovulationDay, phaseDays,
    targetKcal, macros,
    recordFood, removeFood, addWater, setWeight, lastWeight, weightSeries, setCondition, completeWorkout, totals, streak, addExp,
    levelOf, stageOf, levelProgress, petStage, petTick, petDays, adopt, canGraduate, graduate, petOf,
    filterRoutines, analyzeFoodPhoto, exportJSON, importJSON, reset,
    defaultState
  };
})();
