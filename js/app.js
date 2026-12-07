/* 포미빗 · 화면과 상호작용 */
(function () {
  'use strict';
  const P = window.POMIBIT;
  const CFG = window.APP_CONFIG || {};
  const APP = CFG.name || '포미빗';
  const view = document.getElementById('view');
  const modal = document.getElementById('modal');
  const toastEl = document.getElementById('toast');

  const state = {
    tab: 'home',
    date: P.todayISO(),
    cycleCursor: new Date(),
    foodQuery: '',
    cat: 'all',
    farmTab: 'shop',
    search: '',
    timer: null,
    pendingPhoto: null,
    onboarding: false,
    adoptPick: null,
    customIntensity: 'mid',
    evo: null,
    foodCat: 'all'
  };

  /* ── 무대 위 캐릭터 상태 ───────────────────────────────── */
  const actor = { state: 'idle', x: 50, dir: 1, timer: null, busy: false };
  const STATE_LABEL = {
    idle: '가만히 쉬는 중', walk: '돌아다니는 중', eat: '밥 먹는 중',
    play: '신나게 노는 중', sleep: '자는 중', hungry: '배고파하는 중'
  };

  /* ── 유틸 ───────────────────────────────────────────── */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n) => 'assets/sprites/ui/' + n + '.webp';
  /* 스프라이트·썸네일은 주소에 판올림 번호를 붙여, 예전 빈 파일이 브라우저 캐시에 남아 엑박이 뜨는 일을 막습니다 */
  const ASSET_V = '?v=2.3';
  const petImg = (id, stage) => 'assets/sprites/pets/' + id + '-' + stage + '.webp' + ASSET_V;
  const thumb = (id) => 'assets/sprites/thumbs/' + id + '.webp' + ASSET_V;
  const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
  const mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const catLabel = (k) => ((window.CATS || []).find(x => x.key === k) || {}).label || '';

  function dateLabel(d) {
    const dt = P.parseISO(d);
    return (dt.getMonth() + 1) + '월 ' + dt.getDate() + '일 (' + DOW[dt.getDay()] + ')';
  }
  function dayTag(d) {
    const today = P.todayISO();
    if (d === today) return '오늘';
    if (d === P.addDays(today, -1)) return '어제';
    const diff = P.daysBetween(d, today);
    if (diff > 1 && diff <= 7) return diff + '일 전';
    return '';
  }

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2400);
  }

  function petName() {
    const pet = P.state.pet;
    if (!pet) return '';
    return pet.nick || P.petOf(pet.id).ko;
  }
  function coinGain(n) { return n > 0 ? ' · +' + n + '코인' : ''; }
  const CAP_TEXT = {
    food: '오늘 식단 코인은 모두 받았어요',
    water: '오늘 물 코인은 모두 받았어요',
    workout: '오늘 운동 코인은 모두 받았어요',
    weight: '오늘 체중 코인은 이미 받았어요',
    condition: '오늘 컨디션 코인은 이미 받았어요',
    cycle: '오늘 생리주기 코인은 이미 받았어요'
  };
  /* 코인 안내 — 1일 상한에 닿았으면 이유를 짧게 덧붙입니다 */
  function coinNote(r) {
    if (!r) return '';
    if (r.capped) return (r.coins > 0 ? coinGain(r.coins) : '') + ' · ' + (CAP_TEXT[r.coinKind] || '오늘 코인은 모두 받았어요');
    return coinGain(r.coins);
  }
  /* 기록을 지울 때 코인을 돌려놓았는지 안내 */
  function revokeNote(rv) {
    if (!rv) return '';
    if (rv.revoked) return ' · 코인 ' + rv.revoked + '개 돌려놓음';
    if (rv.short) return ' · 이미 코인을 써서 돌려놓지 못했어요(다음 기록에서 차감)';
    return '';
  }
  function firstAdoptState(S) { return !S.pet && S.seen.length === 0 && S.album.length === 0; }

  function expResult(r) {
    if (!r) return;
    if (r.stageUp) {
      setTimeout(() => playEvolution(), 260);
      return;
    }
    if (r.levelUp) setTimeout(() => toast('레벨 업! Lv.' + r.level + ' 🎉'), 280);
  }

  /* ── 라우팅 ─────────────────────────────────────────── */
  function paintTabs() {
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('is-on', b.dataset.nav === state.tab));
  }
  function nav(tab) {
    state.tab = tab;
    paintTabs();
    render();
    view.scrollTo({ top: 0, behavior: 'auto' });
  }
  function render(keepScroll) {
    P.petTick();
    updateTop();
    const fn = { home: viewHome, cycle: viewCycle, workout: viewWorkout, food: viewFood, farm: viewFarm }[state.tab] || viewHome;
    const y = view.scrollTop;
    view.innerHTML = fn();
    bindInputs();
    if (keepScroll) view.scrollTop = y;
    if (state.tab === 'home' && P.state.pet) actorStart();
    else clearTimeout(actor.timer);
  }
  function updateTop() {
    const el = document.getElementById('coinNum');
    if (el) el.textContent = fmt(P.state.coins);
  }

  /* ── 날짜 바 ─────────────────────────────────────────── */
  function dateBar() {
    const d = state.date;
    const isToday = d === P.todayISO();
    const tag = dayTag(d);
    return `
      <div class="datebar">
        <button class="db-arrow" data-act="datePrev" aria-label="이전 날">‹</button>
        <label class="db-center">
          <span class="db-kicker">기록 날짜</span>
          <span class="db-value">${dateLabel(d)}${tag ? ` <em>${tag}</em>` : ''}</span>
          <input type="date" id="dateInput" value="${d}" max="${P.todayISO()}" aria-label="기록 날짜 선택" />
        </label>
        <button class="db-arrow" data-act="dateNext" ${isToday ? 'disabled' : ''} aria-label="다음 날">›</button>
        <button class="db-today ${isToday ? 'off' : ''}" data-act="dateToday" ${isToday ? 'disabled' : ''}>오늘</button>
      </div>`;
  }

  function setDate(d) {
    state.date = P.normDate(d);
    render();
  }

  /* ── 홈 ─────────────────────────────────────────────── */
  function bubbleText(date) {
    const pet = P.state.pet;
    if (!pet) return '';
    const t = P.totals(date);
    if (actor.state === 'sleep') return '쿨쿨… ' + (nightNow() ? '밤이라 자는 중이에요' : '잠깐 졸고 있어요');
    if (actor.state === 'eat') return '냠냠, 맛있어요!';
    if (actor.state === 'play') return '신나요! 하나 더 놀아요!';
    if (pet.hunger < 25) return '배에서 꼬르륵… 밥 시간이에요!';
    if (pet.happy < 30) return '심심해요, 잠깐 놀아줄래요?';
    if (P.levelOf(pet.exp) >= 10) return '다 컸어요! 졸업 앨범에 남길까요?';
    const stage = P.petStage();
    const isToday = date === P.todayISO();
    if (t.workoutMin > 0) return isToday ? '오늘 운동 멋졌어요! 내일도 같이 해요.' : '이 날도 운동을 남겨뒀네요!';
    if (!t.kcal && t.water === 0) {
      const ph = P.phaseOn(date);
      return { menstrual: '오늘은 푹 쉬어도 괜찮아요.', follicular: '몸이 가벼운 날이에요!', ovulation: '에너지가 넘치는 하루예요.', luteal: '달달한 게 당기는 날이죠…' }[ph.key];
    }
    if (stage === 3) return '완성체가 되어 빛이 나요 ✨';
    return isToday ? '기록해줘서 고마워요. 같이 조금씩 가요!' : '그날 기록을 채워볼래요?';
  }

  /* ── 무대(다마고치) ───────────────────────────────────── */
  function nightNow() { const h = new Date().getHours(); return h >= 22 || h < 6; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function actorEl() { return document.getElementById('actor'); }
  function paintActor() {
    const el = actorEl();
    if (!el) return;
    el.dataset.state = actor.state;
    el.dataset.dir = actor.dir < 0 ? '-1' : '1';
    el.style.setProperty('--ax', actor.x + '%');
    const chip = document.getElementById('stateChip');
    if (chip) chip.textContent = STATE_LABEL[actor.state] || '';
    const bub = document.querySelector('.bubble');
    if (bub) bub.textContent = bubbleText(state.date);
    const fx = document.getElementById('actorFx');
    if (fx) {
      fx.innerHTML = '';
      if (actor.state === 'sleep') {
        for (let i = 0; i < 3; i++) {
          const z = document.createElement('span');
          z.className = 'fx-z';
          z.textContent = 'Z';
          z.style.animationDelay = (i * 0.55) + 's';
          fx.appendChild(z);
        }
      } else if (actor.state === 'hungry') {
        const s = document.createElement('span');
        s.className = 'fx-sweat';
        s.textContent = '💧';
        fx.appendChild(s);
      }
    }
  }
  function setActor(st) {
    actor.state = st;
    paintActor();
  }
  function walkTo(x) {
    const el = actorEl();
    if (!el) return;
    actor.dir = x >= actor.x ? 1 : -1;
    actor.x = x;
    actor.state = 'walk';
    paintActor();
  }
  function actorTick() {
    clearTimeout(actor.timer);
    if (state.tab !== 'home' || !P.state.pet || actor.busy || !actorEl()) return;
    const pet = P.state.pet;
    const cs = P.careState(state.date);
    const roll = Math.random();
    if (nightNow() && roll < 0.55) setActor('sleep');
    else if ((pet.happy < 20 || pet.hunger < 20) && roll < 0.5) setActor('sleep');
    else if (cs.feedLeft > 0 && !cs.fed && roll < 0.24) setActor('hungry');
    else if (roll < 0.62) walkTo(rand(22, 78));
    else setActor('idle');
    actor.timer = setTimeout(actorTick, 2400 + Math.random() * 2400);
  }
  function actorStart() {
    if (state.tab !== 'home' || !P.state.pet) return;
    actor.x = 50; actor.dir = 1; actor.busy = false;
    actor.state = nightNow() ? 'sleep' : 'idle';
    paintActor();
    clearTimeout(actor.timer);
    actor.timer = setTimeout(actorTick, 1600);
  }
  function fxBurst(kind, n) {
    const scene = document.getElementById('scene');
    if (!scene) return;
    const chars = { heart: '♥', note: '♪', sparkle: '✦', crumb: '·' };
    for (let i = 0; i < (n || 3); i++) {
      const el = document.createElement('span');
      el.className = 'fx-pop ' + kind;
      el.textContent = chars[kind] || '♥';
      el.style.left = (32 + Math.random() * 36) + '%';
      el.style.bottom = (36 + Math.random() * 22) + '%';
      el.style.animationDelay = (i * 0.1) + 's';
      scene.appendChild(el);
      setTimeout(() => el.remove(), 1500);
    }
  }
  function propEl(kind) {
    const pet = P.state.pet;
    if (!pet) return null;
    const play = window.petPlay(pet.id);
    const name = kind === 'food' ? play.food : play.toy;
    const el = document.getElementById('actorProp');
    if (!el) return null;
    el.src = 'assets/sprites/props/' + name + '.png';
    el.dataset.kind = kind;
    el.hidden = false;
    return el;
  }
  function playCareAnim(kind) {
    actor.busy = true;
    clearTimeout(actor.timer);
    const el = actorEl();
    if (!el) { actor.busy = false; return; }
    el.dataset.state = kind;
    const chip = document.getElementById('stateChip');
    if (chip) chip.textContent = STATE_LABEL[kind] || '';
    const bub = document.querySelector('.bubble');
    if (bub) bub.textContent = bubbleText(state.date);
    const prop = propEl(kind);
    if (prop) { prop.classList.remove('pop'); void prop.offsetWidth; prop.classList.add('pop'); }
    if (kind === 'eat') {
      setTimeout(() => fxBurst('crumb', 4), 500);
      setTimeout(() => fxBurst('heart', 2), 1400);
    } else {
      setTimeout(() => fxBurst('note', 3), 300);
      setTimeout(() => fxBurst('sparkle', 2), 1200);
    }
    setTimeout(() => {
      if (prop) prop.hidden = true;
      actor.busy = false;
      setActor('idle');
      render(true);
    }, kind === 'eat' ? 2600 : 2400);
  }

  function sceneHTML() {
    const S = P.state;
    const pet = S.pet;
    const date = state.date;
    const t = P.totals(date);
    const target = P.targetKcal(date);
    const hab = pet ? window.habitatOf(pet.id) : window.HABITATS.forest;
    const stage = pet ? P.petStage() : 1;
    const lv = pet ? P.levelOf(pet.exp) : 1;
    const name = pet ? petName() : '';
    const firstAdopt = firstAdoptState(S);

    const body = pet ? `
        <div class="bubble">${esc(bubbleText(date))}</div>
        <div class="hab-name"><img src="${ico('leaf')}" alt="" />${esc(hab.label)}</div>
        <div class="actor st-${stage}" id="actor" data-act="petTap" data-state="${actor.state}" data-dir="${actor.dir < 0 ? '-1' : '1'}" style="--ax:${actor.x}%" aria-label="${esc(name)} 쓰다듬기">
          <span class="pet-halo" aria-hidden="true"></span>
          <span class="pet-aura" aria-hidden="true"></span>
          <div class="actor-flip">
            <img class="actor-img" src="${petImg(pet.id, stage)}" alt="${esc(name)}" draggable="false" />
          </div>
          ${stage === 3 ? '<span class="pet-crown" aria-hidden="true"><img src="' + ico('crown') + '" alt="" /></span>' : ''}
          <img class="actor-prop" id="actorProp" alt="" hidden />
          <span class="actor-fx" id="actorFx" aria-hidden="true"></span>
        </div>
        <div class="scene-foot">
          <span class="pet-name">${stage === 2 ? '<img class="name-ribbon" src="' + ico('ribbon') + '" alt="" />' : ''}${esc(name)} <span class="lv">Lv.${lv}</span> <span class="stage-tag s${stage}">${P.stageName(stage)}</span></span>
          <button class="state-chip" id="stateChip" data-act="stateSheet">${STATE_LABEL[actor.state] || '가만히 쉬는 중'}</button>
        </div>` : `
        <div class="scene-empty">
          <div class="big">아직 농장이 비어 있어요</div>
          <div class="small muted">50종 중 한 친구를 맞이하면<br/>기록할 때마다 같이 자라요.</div>
          <button class="btn primary" data-act="${firstAdopt ? 'openAdopt' : 'goFarm'}">${firstAdopt ? '🎲 친구 3마리 보기' : '친구 맞이하기'}</button>
        </div>`;

    return `
      <div class="scene hab-${hab.key}" id="scene">
        <img class="scene-bg" src="assets/img/hab-${hab.key}.webp" alt="${esc(hab.label)} 배경" />
        <div class="scene-shade"></div>
        <div class="scene-top">
          <span class="scene-chip"><img src="${ico('chart')}" alt="" />${fmt(t.kcal)} / ${fmt(target)}</span>
          <span class="scene-chip"><img src="${ico('water')}" alt="" />${t.water}ml</span>
        </div>
        ${body}
      </div>`;
  }

  /* ── 다마고치 돌보기 바 ───────────────────────────────── */
  function careBar() {
    const cs = P.careState(state.date);
    const play = window.petPlay(P.state.pet.id);
    const off = (n) => (n ? '' : ' off');
    return `
      <div class="care-bar">
        <button class="care-btn feed${off(cs.feedLeft)}" data-act="feedPet" aria-label="밥 주기">
          <img class="care-ico" src="assets/sprites/props/ricebowl.png" alt="" />
          <span class="care-txt"><b>밥 주기</b><i>${cs.feedLeft}/${cs.feedMax}</i></span>
        </button>
        <button class="care-btn play${off(cs.playLeft)}" data-act="playPet" aria-label="놀아주기">
          <img class="care-ico" src="assets/sprites/props/${play.toy}.png" alt="" />
          <span class="care-txt"><b>놀아주기</b><i>${cs.playLeft}/${cs.playMax}</i></span>
        </button>
        <button class="care-btn pat" data-act="petTap" aria-label="쓰다득기">
          <img class="care-ico" src="${ico('heart')}" alt="" />
          <span class="care-txt"><b>쓰다듬기</b><i>+${P.CARE.petAffection}</i></span>
        </button>
      </div>`;
  }

  function viewHome() {
    const S = P.state;
    const date = state.date;
    const isToday = date === P.todayISO();
    const t = P.totals(date);
    const ph = P.phaseOn(date);
    const target = P.targetKcal(date);
    const mac = P.macros(target);
    const cd = P.cycleDay(date);
    const np = P.nextPeriod();
    const pet = S.pet;
    const lvInfo = pet ? P.levelProgress(pet.exp) : null;
    const stage = pet ? P.petStage() : null;
    const rank = P.rankInfo();
    const nextStageExp = pet && stage < 3 ? [0, 0, 210, 630][stage] : 0;
    const toNextStage = pet && stage < 3 ? Math.max(0, nextStageExp - pet.exp) : 0;

    return `
      ${dateBar()}
      ${sceneHTML()}
      ${pet ? `<div class="pet-status">
        <div class="ps-row">
          <div class="ps-item"><span class="ps-label">포만감</span><span class="meter-track"><i class="meter-fill hunger" style="width:${Math.round(pet.hunger)}%"></i></span></div>
          <div class="ps-item"><span class="ps-label">행복도</span><span class="meter-track"><i class="meter-fill happy" style="width:${Math.round(pet.happy)}%"></i></span></div>
          <span class="ps-streak">${P.streak() ? P.streak() + '일 연속' : '첫 기록'}</span>
        </div>
        <div class="ps-row">
          <div class="ps-item"><span class="ps-label">애정도</span><span class="meter-track"><i class="meter-fill aff" style="width:${Math.round(pet.affection || 0)}%"></i></span><b class="aff-num">${Math.round(pet.affection || 0)}</b></div>
          <button class="bag-btn" data-act="bagSheet" aria-label="선물 보관함"><img src="${ico('ribbon')}" alt="" />${P.state.bag.length}</button>
        </div>
      </div>` : ''}

      ${pet ? careBar() : ''}

      <div class="quick">
        <button data-act="water"><img src="${ico('water')}" alt="" /><b>물 +200</b>${Math.round(t.water / 200)}잔</button>
        <button data-act="goFood"><img src="${ico('meal')}" alt="" /><b>식단</b>${t.foodCount}개</button>
        <button data-act="goWorkout"><img src="${ico('workout')}" alt="" /><b>운동</b>${t.workoutMin}분</button>
        <button data-act="weightSheet"><img src="${ico('scale')}" alt="" /><b>체중</b>${P.day(date).weight != null ? P.day(date).weight.toFixed(1) : (isToday && P.lastWeight() ? P.lastWeight().toFixed(1) : '-')}kg</button>
        <button data-act="conditionSheet"><img src="${ico('target')}" alt="" /><b>컨디션</b>${P.day(date).condition.saved ? '완료' : '체크'}</button>
      </div>

      <div class="phase-banner">
        <div class="phase-badge ${ph.tone}">${ph.label}<br/>${cd == null ? '주기 전' : 'D+' + cd}</div>
        <div class="phase-main">
          <div class="t">${ph.label} · ${cd == null ? (date < S.cycle.lastStart ? '주기 시작 전' : '주기를 설정해 주세요') : '주기 ' + cd + '일차'}</div>
          <div class="s">${isToday && np.days != null ? '다음 생리까지 D-' + np.days + ' · ' : ''}목표 ${fmt(target)}kcal</div>
        </div>
        <div class="phase-go" data-act="navCycle">주기표 ›</div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('chart')}" alt="" />${isToday ? '오늘' : dateLabel(date)} 먹은 것 <span class="more"><b>${fmt(t.kcal)}</b> / ${fmt(target)} kcal</span></div>
        <div class="kcal-head">
          <span class="kcal-now">${fmt(t.kcal)}</span><span class="kcal-goal">kcal</span>
          <span class="kcal-left">${t.kcal > target ? (t.kcal - target) + 'kcal 초과' : (target - t.kcal) + 'kcal 남음'}</span>
        </div>
        <div class="bar"><i style="width:${Math.min(100, (t.kcal / target) * 100)}%"></i></div>
        <div class="macro-row">
          <div class="macro"><div class="m">탄수화물</div><div class="v">${Math.round(t.carb)}<span> / ${mac.carb}g</span></div></div>
          <div class="macro"><div class="m">단백질</div><div class="v">${Math.round(t.protein)}<span> / ${mac.protein}g</span></div></div>
          <div class="macro"><div class="m">지방</div><div class="v">${Math.round(t.fat)}<span> / ${mac.fat}g</span></div></div>
        </div>
        <div class="mini-stats">
          <div class="mini"><img src="${ico('water')}" alt="" /><div><div class="m">물</div><div class="v">${t.water} / ${S.goal.water}ml</div></div></div>
          <div class="mini"><img src="${ico('workout')}" alt="" /><div><div class="m">운동</div><div class="v">${t.workoutMin}분 · ${t.workoutKcal}kcal</div></div></div>
        </div>
      </div>

      <div class="card grow-card" data-act="goFarm" role="button" tabindex="0">
        <div class="grow-top">
          <span class="rank-mark"><img src="${ico('crown')}" alt="" /></span>
          <div class="grow-name">
            <div class="t">${esc(rank.title)}</div>
            <div class="s">졸업 ${rank.totalGraduated}마리 · ${rank.next ? '다음 작위까지 ' + rank.remain + '번' : '최고 작위예요'}</div>
          </div>
          <span class="coin-mini"><img src="${ico('coin')}" alt="" />${fmt(S.coins)}</span>
        </div>
        <div class="rank-bar"><i style="width:${Math.round(rank.pct * 100)}%"></i></div>
        ${pet ? `
        <div class="grow-stage">
          <span class="stage-pill s${stage}">${P.stageName(stage)}</span>
          <span class="stage-hint">${stage === 3
            ? (pet.exp >= 1290 ? '졸업 준비 완료 · 앨범에 남길 수 있어요' : '졸업까지 경험치 ' + (1290 - pet.exp))
            : '다음 모습까지 경험치 ' + toNextStage}</span>
        </div>
        <div class="xp"><i style="width:${Math.round((stage === 3 ? Math.min(1, Math.max(0, (pet.exp - 630) / 660)) : lvInfo.pct) * 100)}%"></i></div>` : ''}
        <div class="grow-foot">오늘 <b>+${fmt(Math.max(0, P.coinsToday()))}</b>코인 · 농장에서 상점·도감 보기 ›</div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('sparkle')}" alt="" />${isToday ? '오늘의 코치' : '이날의 코치'} <span class="more">${ph.label}</span></div>
        <div class="coach">
          <img class="coach-ava" src="${pet ? petImg(pet.id, stage) : ico('paw')}" alt="" />
          <div>
            <p>${esc(ph.summary)}</p>
            <p style="margin-top:5px"><b>움직임</b> · ${esc(ph.move)}</p>
            <p style="margin-top:3px"><b>마음</b> · ${esc(ph.mind)}</p>
          </div>
        </div>
        <div class="divider"></div>
        <div class="small muted">${ph.nutrition.map(n => '· ' + esc(n)).join('<br/>')}</div>
      </div>

      <div class="foot">${esc(APP)} · 하루 한 장, 같이 자라는 다이어리</div>
    `;
  }

  /* ── 농장 (작위·상점·도감) ────────────────────────────── */
  function viewFarm() {
    const S = P.state;
    const rank = P.rankInfo();
    const R = window.RANKS || [];
    const seg = state.farmTab;

    const rankCard = `
      <div class="rank-hero">
        <div class="rank-hero-top">
          <div class="rank-emblem">
            <img src="${ico('crown')}" alt="" />
            <span class="rank-lv">${rank.index + 1}/${rank.total}</span>
          </div>
          <div class="rank-hero-name">
            <div class="rk-kicker">나의 작위</div>
            <div class="rk-title">${esc(rank.title)}</div>
            <div class="rk-note">${esc(rank.note)}</div>
          </div>
          <div class="rank-coin"><img src="${ico('coin')}" alt="" /><b>${fmt(S.coins)}</b><span>코인</span></div>
        </div>
        <div class="rank-bar big"><i style="width:${Math.round(rank.pct * 100)}%"></i></div>
        <div class="rank-hero-foot">
          <span>졸업 <b>${rank.totalGraduated}</b>마리</span>
          <span>${rank.next ? '다음 <b>' + esc(rank.next.title) + '</b>까지 ' + rank.remain + '번' : '최고 작위 · 전설의 농장주'}</span>
        </div>
        <div class="rank-dots">${R.map((r, i) => `<i class="${i <= rank.index ? 'on' : ''}" title="${esc(r.title)}"></i>`).join('')}</div>
      </div>`;

    const shop = state.farmTab === 'shop' ? shopHTML() : '';
    const dex = state.farmTab === 'dex' ? dexHTML() : '';
    const album = state.farmTab === 'album' ? albumHTML() : '';

    return `
      ${rankCard}
      <div class="seg" role="tablist">
        <button class="${seg === 'shop' ? 'on' : ''}" data-act="farmTab" data-key="shop">오늘의 상점</button>
        <button class="${seg === 'dex' ? 'on' : ''}" data-act="farmTab" data-key="dex">도감 ${S.seen.length}/50</button>
        <button class="${seg === 'album' ? 'on' : ''}" data-act="farmTab" data-key="album">앨범 ${S.album.length}</button>
      </div>
      ${shop}${dex}${album}
      <div class="foot">${esc(APP)} · 농장에서 친구를 맞이하고 기록으로 코인을 모아요</div>
    `;
  }

  function shopHTML() {
    const S = P.state;
    if (firstAdoptState(S)) return firstAdoptShopHTML();
    const lineup = P.shopLineup();
    const resetPrice = (CFG.shop && CFG.shop.reset) || 70;
    const pet = S.pet;
    const now = new Date();
    const left = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
    const hh = Math.floor(left / 3600000), mm = Math.floor((left % 3600000) / 60000);
    const today = P.todayISO();

    const cards = lineup.map((item, i) => {
      const p = item.pet;
      const hab = window.habitatOf(p.id);
      const seen = S.seen.includes(p.id);
      const owned = pet && pet.id === p.id;
      const can = S.coins >= item.price;
      return `
        <div class="shop-card ${i === 0 ? 'featured' : ''}">
          <div class="shop-stage" style="background-image:url(assets/img/hab-${hab.key}.webp)">
            <img src="${petImg(p.id, 1)}" alt="${esc(p.ko)}" />
            ${i === 0 ? '<span class="shop-flag">오늘의 추천</span>' : ''}
          </div>
          <div class="shop-body">
            <div class="shop-name">${esc(p.ko)} ${seen ? '<span class="mini-tag">도감</span>' : ''}</div>
            <div class="shop-hab">${esc(hab.label)}</div>
            <div class="shop-blurb">${esc(p.blurb)}</div>
            <div class="shop-buy">
              <span class="price ${can ? '' : 'short'}"><img src="${ico('coin')}" alt="" />${item.price}</span>
              <button class="btn ${can ? 'primary' : 'ghost'} sm" data-act="buyPet" data-id="${p.id}" ${owned ? 'disabled' : ''}>${owned ? '함께하는 중' : (can ? '입양하기' : '코인 부족')}</button>
            </div>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="card shop-head-card">
        <div class="row between">
          <div class="card-title" style="margin:0"><img src="${ico('coin')}" alt="" />오늘의 친구 3명</div>
          <span class="refresh">${hh}시간 ${String(mm).padStart(2, '0')}분 뒤 새로 와요</span>
        </div>
        <div class="small muted" style="margin-top:4px">매일 자정에 50종 중 3명이 새로 찾아와요. 코인으로 입양하면 바로 함께 지내요.</div>
      </div>
      <div class="shop-list">${cards}</div>

      <div class="card reset-card">
        <div class="card-title"><img src="${ico('ribbon')}" alt="" />지금 친구 처음부터 키우기</div>
        <div class="small muted">${pet ? esc(petName()) + '를 아기(1단계)로 되돌려요. 기록·앨범은 그대로 남아요.' : '지금은 키우는 친구가 없어요.'}</div>
        <div class="row between" style="margin-top:9px">
          <span class="price ${S.coins >= resetPrice ? '' : 'short'}"><img src="${ico('coin')}" alt="" />${resetPrice}</span>
          <button class="btn sm ${S.coins >= resetPrice && pet ? 'mint' : 'ghost'}" data-act="resetPet" ${pet && S.coins >= resetPrice ? '' : 'disabled'}>되돌리기</button>
        </div>
      </div>

      <div class="card coin-guide">
        ${coinGuideBody()}
      </div>`;
  }

  /* 첫 입양 전 — 코인 상점 대신 50종 중 3마리 무료 맞이하기 */
  function firstAdoptShopHTML() {
    return `
      <div class="card first-adopt-card">
        <div class="card-title"><img src="${ico('sparkle')}" alt="" />첫 친구 맞이 <span class="more">무료</span></div>
        <div class="small muted" style="line-height:1.55">아직 농장이 비어 있어요. <b>50종 중 3마리</b>를 계속 새로 보여드릴게요. 마음에 드는 친구를 고르면 코인 없이 바로 함께 지내요.</div>
        <button class="btn primary block" style="margin-top:10px" data-act="openAdopt">🎲 친구 3마리 보기</button>
        <div class="note" style="margin-top:8px">첫 친구를 맞이한 뒤부터는 매일 자정에 바뀌는 상점에서 코인으로 새 친구를 맞이해요.</div>
      </div>

      <div class="card coin-guide">
        ${coinGuideBody()}
      </div>`;
  }

  function coinGuideBody() {
    const C = CFG.coin || {};
    const cap = P.COIN_CAP || {};
    const row = (label, coin, limit) => `<span>${label} <b>+${coin}</b><i>${limit}</i></span>`;
    return `
        <div class="card-title"><img src="${ico('coin')}" alt="" />코인 모으는 법</div>
        <div class="coin-rows">
          ${row('식단 기록', C.food, '하루 ' + cap.food + '회')}
          ${row('물 200ml', C.water, '하루 ' + cap.water + '잔')}
          ${row('운동 완료', C.workout, '하루 ' + cap.workout + '회')}
          ${row('체중 기록', C.weight, '하루 1회')}
          ${row('컨디션 저장', C.condition, '하루 1회')}
          ${row('생리주기 기록', C.cycle, '하루 1회')}
          <span>새 모습 진화 <b>+${C.stage}</b><i>단계마다</i></span>
          <span>졸업 <b>+${C.graduate}</b><i>한 번</i></span>
        </div>
        <div class="note" style="margin-top:8px">같은 날 여러 번 기록해도 위 횟수까지만 코인이 쌓여요. 기록 자체는 계속할 수 있어요.
          <br/>기록을 지우면 받은 코인을 돌려놓고 다시 기록할 수 있어요. 이미 코인을 다 쓴 뒤라 돌려놓을 수 없으면, 그만큼은 다음 기록에서 차감돼요.
          <br/>오늘 모은 코인 <b>+${fmt(Math.max(0, P.coinsToday()))}</b> · 상점 가격은 매일 같아요(첫 번째 친구가 가장 싸요).</div>`;
  }

  function dexHTML() {
    const S = P.state;
    const albumIds = S.album.map(a => a.id);
    const dex = window.PETS.map(p => {
      const seen = S.seen.includes(p.id);
      return `<button class="dex ${seen ? '' : 'locked'} ${albumIds.includes(p.id) ? 'album' : ''}" data-act="petDetail" data-id="${p.id}">
        <img src="${thumb(p.id)}" alt="${seen ? esc(p.ko) : '미발견'}" />
        <div class="nm">${seen ? esc(p.ko) : '???'}</div>
      </button>`;
    }).join('');
    return `
      <div class="card">
        <div class="card-title"><img src="${ico('book')}" alt="" />50종 도감 <span class="more">${S.seen.length} / 50 발견</span></div>
        <div class="dex-grid">${dex}</div>
        <div class="note" style="margin-top:10px">친구를 눌러 1→2→3단계 진화 모습과 사는 곳을 볼 수 있어요. 미리보기는 기록에 영향을 주지 않아요.</div>
      </div>`;
  }

  function albumHTML() {
    const S = P.state;
    const grads = S.album.slice().reverse().map(a => `
      <div class="album-row">
        <img src="${thumb(a.id)}" alt="" />
        <div class="nm">${esc(a.nick || P.petOf(a.id).ko)}<small>${esc(P.petOf(a.id).ko)} · ${a.adoptedAt.slice(5).replace('-', '/')} ~ ${a.graduatedAt.slice(5).replace('-', '/')}</small></div>
        <div class="tiny muted">${a.days}일 · ${a.records}회</div>
      </div>`).join('');
    const retired = S.retired.slice().reverse().map(a => `
      <div class="album-row retired">
        <img src="${thumb(a.id)}" alt="" />
        <div class="nm">${esc(a.nick || P.petOf(a.id).ko)}<small>${esc(P.petOf(a.id).ko)} · ${a.adoptedAt.slice(5).replace('-', '/')} ~ ${a.leftAt.slice(5).replace('-', '/')}</small></div>
        <div class="tiny muted">Lv.${a.level} · 보냄</div>
      </div>`).join('');
    return `
      <div class="card">
        <div class="card-title"><img src="${ico('medal')}" alt="" />졸업 앨범 <span class="more">${S.album.length}마리</span></div>
        ${grads || '<div class="empty">아직 졸업한 친구가 없어요. Lv.10까지 키워보세요.</div>'}
      </div>
      ${S.retired.length ? `<div class="card"><div class="card-title"><img src="${ico('paw')}" alt="" />떠나보낸 친구 <span class="more">${S.retired.length}마리</span></div>${retired}</div>` : ''}`;
  }

  /* ── 주기 ─────────────────────────────────────────────── */
  function viewCycle() {
    const S = P.state;
    const ph = P.currentPhase();
    const cd = P.cycleDay();
    const np = P.nextPeriod();
    const fw = P.fertileWindow();
    const ovu = P.ovulationDay();

    const cur = state.cycleCursor;
    const y = cur.getFullYear(), m = cur.getMonth();
    const first = new Date(y, m, 1);
    const startDow = first.getDay();
    const daysIn = new Date(y, m + 1, 0).getDate();
    const prevDays = new Date(y, m, 0).getDate();
    const today = P.todayISO();
    let cells = '';
    for (let i = 0; i < startDow; i++) cells += `<div class="cal-cell dim">${prevDays - startDow + 1 + i}</div>`;
    for (let d = 1; d <= daysIn; d++) {
      const di = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const meta = P.dateMeta(di);
      const hasRec = P.hasRecord(di);
      const future = di > today;
      let cls = 'cal-cell';
      if (meta.period) cls += ' period';
      else if (meta.fertile) cls += ' fertile';
      if (meta.cd === ovu && meta.fertile) cls += ' ovu';
      if (di === today) cls += ' today';
      if (di === state.date) cls += ' picked';
      if (future) cls += ' future';
      cells += `<${future ? 'div' : 'button'} class="${cls}" ${future ? 'aria-disabled="true"' : `data-act="calDay" data-date="${di}"`}>${d}${hasRec ? '<span class="dot"></span>' : ''}</${future ? 'div' : 'button'}>`;
    }
    const tail = (7 - ((startDow + daysIn) % 7)) % 7;
    for (let i = 1; i <= tail; i++) cells += `<div class="cal-cell dim">${i}</div>`;

    const nextMonthLocked = (y === new Date().getFullYear() && m === new Date().getMonth());

    const phaseChips = Object.values(P.PHASES).map(p => `
      <div class="card flat phase-chip ${p.key === ph.key ? 'on' : ''}">
        <div class="row between">
          <span class="pill ${p.tone === 'pink' ? 'pink' : p.tone === 'mint' ? 'mint' : p.tone === 'butter' ? 'butter' : ''}">${p.label}</span>
          <span class="tiny muted">${P.phaseDays(p.key)}</span>
        </div>
        <div class="small" style="margin-top:5px;color:var(--ink-2)">${esc(p.summary)}</div>
        <div class="tiny muted" style="margin-top:4px">목표 ${p.delta === 0 ? '유지' : (p.delta > 0 ? '+' + p.delta : p.delta) + 'kcal'}</div>
      </div>`).join('');

    return `
      <div class="card">
        <div class="row between">
          <div class="row" style="gap:8px">
            <span class="phase-badge ${ph.tone}" style="width:42px;height:42px;font-size:9px">${ph.short}</span>
            <div>
              <div class="bold" style="font-size:15px">${ph.label}</div>
              <div class="tiny muted">${cd == null ? '시작일을 입력해 주세요' : '주기 ' + cd + '일차 · ' + ph.dayLabel}</div>
            </div>
          </div>
          <div class="center">
            <div class="tiny muted">다음 생리</div>
            <div class="bold" style="font-size:16px">${np.days == null ? '-' : 'D-' + np.days}</div>
            <div class="tiny muted">${np.date ? np.date.slice(5).replace('-', '/') : ''}</div>
          </div>
        </div>
        <div class="divider"></div>
        <div class="row between tiny muted">
          <span>배란 예상 ${ovu}일차</span>
          <span>가임기 ${fw ? fw.start.slice(5).replace('-', '/') + ' ~ ' + fw.end.slice(5).replace('-', '/') : '-'}</span>
        </div>
        <div class="small" style="margin-top:8px;color:var(--ink-2);line-height:1.55">${esc(ph.summary)}</div>
      </div>

      <div class="card">
        <div class="cal-head">
          <div class="cal-title">${y}년 ${m + 1}월</div>
          <div class="cal-nav">
            <button data-act="calPrev" aria-label="이전 달">‹</button>
            <button data-act="calNext" aria-label="다음 달" ${nextMonthLocked ? 'disabled' : ''}>›</button>
          </div>
        </div>
        <div class="cal-grid">
          ${DOW.map((w, i) => `<div class="cal-dow" style="color:${i === 0 ? '#d98ca4' : i === 6 ? '#7aa8c9' : 'var(--muted)'}">${w}</div>`).join('')}
          ${cells}
        </div>
        <div class="legend">
          <span><i style="background:#ffe1ea"></i>생리 예측</span>
          <span><i style="background:#eee6fb"></i>가임기</span>
          <span><i style="background:#d9c9f5"></i>배란</span>
          <span><i style="background:var(--mint-2);border-radius:50%"></i>기록 있음</span>
        </div>
        <div class="note" style="margin-top:8px">날짜를 누르면 그날 기록을 확인하고 채울 수 있어요. 오늘 이후 날짜는 아직 기록할 수 없어요.</div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('calendar')}" alt="" />주기 설정</div>
        <div class="field">
          <label for="lastStart">마지막 시작일</label>
          <input type="date" id="lastStart" value="${S.cycle.lastStart}" max="${today}" data-change="lastStart" />
        </div>
        <div class="field">
          <label>주기 길이</label>
          <div class="stepper">
            <button data-act="cycleLen" data-delta="-1">−</button>
            <span>${S.cycle.cycleLen}일</span>
            <button data-act="cycleLen" data-delta="1">+</button>
          </div>
        </div>
        <div class="field">
          <label>생리 기간</label>
          <div class="stepper">
            <button data-act="periodLen" data-delta="-1">−</button>
            <span>${S.cycle.periodLen}일</span>
            <button data-act="periodLen" data-delta="1">+</button>
          </div>
        </div>
        <div class="field">
          <label>목표 칼로리</label>
          <div class="stepper">
            <button data-act="baseKcal" data-delta="-50">−</button>
            <span>${fmt(S.profile.baseKcal)}</span>
            <button data-act="baseKcal" data-delta="50">+</button>
          </div>
        </div>
        <button class="btn mint block" style="margin-top:10px" data-act="periodToday">오늘 생리 시작으로 설정</button>
        <div class="note" style="margin-top:7px">목표 칼로리는 단계에 따라 자동으로 조정돼요. (난포·배란 −50, 황체 +100)</div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('book')}" alt="" />단계별 가이드</div>
        <div style="display:flex;flex-direction:column;gap:8px">${phaseChips}</div>
      </div>
    `;
  }

  /* ── 운동 ─────────────────────────────────────────────── */
  function conditionHTML(compact) {
    const d = P.day(state.date);
    const c = d.condition;
    const sym = window.SYMPTOMS.map(s => `<button class="chip ${c.symptoms.includes(s.key) ? 'on' : ''}" data-act="toggleSym" data-key="${s.key}">${s.label}</button>`).join('');
    const area = window.AREAS.map(a => `<button class="chip mint ${c.areas.includes(a.key) ? 'on' : ''}" data-act="toggleArea" data-key="${a.key}">${a.label}</button>`).join('');
    return `
      <div class="chips">${sym}</div>
      <div class="chip-label">불편한 부위</div>
      <div class="chips">${area}</div>
      ${compact ? '' : `<button class="btn primary block" style="margin-top:11px" data-act="saveCondition">${state.date === P.todayISO() ? '오늘' : dateLabel(state.date)} 컨디션 저장</button>`}`;
  }

  const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  /* 한글 초성 블록(U+1100~)과 호환 자모(U+3131~)를 같은 글자로 맞춥니다 */
  function normJamo(ch) {
    const c = ch.charCodeAt(0);
    if (c >= 0x1100 && c <= 0x1112) return CHO[c - 0x1100];
    if (c >= 0x3131 && c <= 0x314E) return ch;
    return null;
  }
  function choseong(s) {
    return Array.from(String(s)).map(ch => {
      const c = ch.charCodeAt(0);
      if (c >= 0xAC00 && c <= 0xD7A3) return CHO[Math.floor((c - 0xAC00) / 588)];
      const j = normJamo(ch);
      if (j) return j;
      return ch.toLowerCase();
    }).join('');
  }
  function isConsonantQuery(q) {
    return q.length > 0 && Array.from(q).every(ch => CHO.includes(ch));
  }
  function normQuery(q) {
    return Array.from(q).map(ch => normJamo(ch) || ch).join('').toLowerCase();
  }
  function searchRoutines(q) {
    const raw = normQuery(q.trim()).replace(/\s+/g, '');
    if (!raw) return [];
    const cons = isConsonantQuery(raw);
    return (window.ROUTINES || []).filter(r => {
      const full = r.name + ' ' + (r.focus || '') + ' ' + catLabel(r.cat) + ' ' + (r.equip || ' ') + ' ' +
        (r.steps || []).map(x => x[0]).join(' ');
      const hay = full.toLowerCase().replace(/\s+/g, '');
      if (hay.includes(raw)) return true;
      if (cons && choseong(full).replace(/\s+/g, '').includes(raw)) return true;
      return false;
    });
  }

  function routineRow(r, opts) {
    const c = P.day(state.date).condition;
    const helpful = (c.areas || []).some(a => (r.helps || []).includes(a)) || (c.symptoms.includes('swelling') && r.focus === '다리');
    const key = 'r:' + r.id;
    const fav = P.state.favs.includes(key);
    return `
      <div class="routine">
        <div class="ico"><img src="${ico({ pilates: 'sparkle', stretch: 'heart', strength: 'workout', cardio: 'sun', rehab: 'target', yoga: 'moon' }[r.cat] || 'workout')}" alt="" /></div>
        <div class="body">
          <div class="name">${esc(r.name)}</div>
          <div class="meta">
            <span>${catLabel(r.cat)}</span>
            <span>${r.min}분</span>
            <span>${r.kcal}kcal</span>
            <span>${'●'.repeat(r.level)}${'○'.repeat(3 - r.level)}</span>
            ${r.equip && r.equip !== '없음' ? `<span>${esc(r.equip)}</span>` : ''}
            ${helpful ? '<span class="hl">추천</span>' : ''}
          </div>
        </div>
        <button class="fav ${fav ? 'on' : ''}" data-act="favRoutine" data-key="${key}" aria-label="즐겨찾기">★</button>
        <button class="go" data-act="startRoutine" data-id="${r.id}" aria-label="${esc(r.name)} 시작">▶</button>
      </div>`;
  }

  function chipLabel(key) {
    const w = P.findWorkout(key);
    return w ? w.name.replace(/\s*\d+분$/, '') : '';
  }

  function viewWorkout() {
    const S = P.state;
    const date = state.date;
    const d = P.day(date);
    const c = d.condition;
    const ph = P.phaseOn(date);
    const { ok, ex } = P.filterRoutines(c, ph.key);
    const list = state.cat === 'all' ? ok : ok.filter(r => r.cat === state.cat);
    const q = state.search.trim();
    const hits = searchRoutines(q).slice(0, 12);
    const favs = S.favs.map(P.findWorkout).filter(Boolean);
    const recents = S.recent.map(P.findWorkout).filter(Boolean).slice(0, 6);
    const isToday = date === P.todayISO();

    const cards = list.map(r => routineRow(r)).join('');
    const reasonLines = ex.slice(0, 12).map(e => `<li><b>${esc(e.r.name)}</b> · ${esc(e.reason)}</li>`).join('');
    const hitCards = hits.map(r => routineRow(r)).join('');

    const chip = (w) => `<button class="w-chip" data-act="chipWorkout" data-key="${w.key}">
        <span class="wc-ico">${w.kind === 'routine' ? '▶' : '+'}</span>
        <span class="wc-name">${esc(chipLabel(w.key))}</span>
        <span class="wc-meta">${w.min}분 · ${w.kcal}kcal</span>
      </button>`;

    return `
      ${dateBar()}
      <div class="card">
        <div class="card-title"><img src="${ico('target')}" alt="" />${isToday ? '오늘' : dateLabel(date)} 컨디션 체크
          <span class="more">${c.saved ? '<b>저장됨</b>' : '선택'}</span></div>
        <div class="small muted" style="margin-bottom:8px">증상과 아픈 부위를 체크하면 아래 루틴이 자동으로 바뀌어요.</div>
        ${conditionHTML(false)}
      </div>

      <div class="card search-card">
        <div class="card-title"><img src="${ico('sparkle')}" alt="" />운동 찾기 <span class="more">${(window.ROUTINES || []).length}종</span></div>
        <div class="search-row">
          <input class="input" id="workoutSearch" type="search" placeholder="운동 이름·부위·초성 검색 (예: 스쿼트, 하체, ㅅㅋㅌ)" value="${esc(state.search)}" autocomplete="off" />
          <button class="btn primary sm" data-act="customWorkout">직접 입력</button>
        </div>
        <div id="workoutResults">${q ? `<div class="search-results ws">${hitCards || `<div class="empty">'${esc(q)}'와 맞는 운동이 없어요. 직접 입력으로 기록해 보세요.</div>`}</div>` : ''}</div>
      </div>

      ${favs.length || recents.length ? `
      <div class="card chip-card">
        <div class="card-title"><img src="${ico('heart')}" alt="" />한 번에 기록하기</div>
        ${favs.length ? `<div class="chip-label">즐겨찾기</div><div class="w-scroll">${favs.map(chip).join('')}</div>` : ''}
        ${recents.length ? `<div class="chip-label">최근 운동</div><div class="w-scroll">${recents.map(chip).join('')}</div>` : ''}
        <div class="note" style="margin-top:6px">루틴 오른쪽 ★를 누르면 즐겨찾기에 담겨요.</div>
      </div>` : `
      <div class="card tight">
        <div class="row" style="gap:7px"><img src="${ico('clock')}" alt="" class="ico-inline" /><div class="tiny muted">루틴 오른쪽 ★를 누르면 즐겨찾기에 담겨 다음부터 한 번에 시작할 수 있어요.</div></div>
      </div>`}

      <div class="safety">
        <img src="${ico('sparkle')}" alt="" />
        <div>${c.areas.length || c.symptoms.length
          ? `체크한 <b>${[...c.areas.map(a => (window.AREAS.find(x => x.key === a) || {}).label), ...c.symptoms.map(s => (window.SYMPTOMS.find(x => x.key === s) || {}).label)].filter(Boolean).join('·')}</b> 때문에 ${ex.length}개 루틴을 뺐어요. 남은 ${ok.length}개 중에서 골라보세요.`
          : '체크한 조건이 없어 전체 루틴을 보여드려요. 컨디션을 체크하면 더 안전한 루틴만 남겨요.'}</div>
      </div>

      <div class="filter-scroll">
        ${window.CATS.map(cat => `<button class="filter-chip ${state.cat === cat.key ? 'on' : ''}" data-act="catFilter" data-key="${cat.key}">${cat.label}</button>`).join('')}
      </div>

      <div>${cards || `<div class="card center small muted">이 카테고리에는 지금 조건에서 추천할 루틴이 없어요.<br/>컨디션을 바꾸거나 다른 카테고리를 봐주세요.</div>`}</div>

      ${ex.length ? `<details class="excluded"><summary>제외된 루틴 ${ex.length}개 · 이유 보기</summary><ul>${reasonLines}</ul></details>` : ''}

      ${d.workouts.length ? `<div class="card">
        <div class="card-title"><img src="${ico('workout')}" alt="" />${isToday ? '오늘' : dateLabel(date)} 운동 기록 <span class="more">${d.workouts.reduce((a, w) => a + w.min, 0)}분</span></div>
        ${d.workouts.slice().reverse().map(w => `<div class="log-item"><div class="nm">${esc(w.name)}<small>${w.min}분 · ${w.kcal}kcal${w.intensity === 'low' ? ' · 가볍게' : w.intensity === 'high' ? ' · 힘들게' : ''}</small></div><button class="del" data-act="delWorkout" data-at="${w.at}">✕</button></div>`).join('')}
      </div>` : ''}

      <div class="card tight">
        <div class="row" style="gap:7px"><img src="${ico('clock')}" alt="" class="ico-inline" /><div class="tiny muted">루틴을 끝내면 소모 칼로리와 친구 경험치, 코인이 자동으로 기록돼요.</div></div>
      </div>
    `;
  }

  /* ── 기록(식단) ───────────────────────────────────────── */
  function foodMatch(f, q) {
    if (!q) return true;
    if (f.name.includes(q) || f.tags.includes(q) || f.serving.includes(q)) return true;
    const nq = normQuery(q).replace(/\s+/g, '');
    if (nq && isConsonantQuery(nq) && choseong(f.name).replace(/\s+/g, '').includes(nq)) return true;
    return false;
  }

  function foodHit(f) {
    return `
      <button class="food-hit" data-act="addFood" data-name="${esc(f.name)}" data-kcal="${f.kcal}" data-carb="${f.carb}" data-protein="${f.protein}" data-fat="${f.fat}" data-serving="${esc(f.serving)}">
        <span class="nm">${esc(f.name)}<small>${esc(f.serving)} · 탄 ${f.carb} 단 ${f.protein} 지 ${f.fat}</small></span>
        <span class="kc">${f.kcal}kcal</span><span class="plus">+</span>
      </button>`;
  }

  function foodResults() {
    const q = state.foodQuery.trim();
    const cat = state.foodCat || 'all';
    const cats = window.FOOD_CATS || [];
    const chips = `<div class="cat-scroll">` +
      `<button class="filter-chip ${cat === 'all' ? 'on' : ''}" data-act="foodCat" data-key="all">전체 ${window.FOODS.length}</button>` +
      cats.map(c => `<button class="filter-chip ${cat === c.key ? 'on' : ''}" data-act="foodCat" data-key="${c.key}">${esc(c.label)}</button>`).join('') +
      `</div>`;

    if (!q) {
      const recents = (P.state.recentFoods || []).map(name => window.foodByName(name)).filter(Boolean).slice(0, 8);
      const pool = window.FOODS.filter(f => cat === 'all' || f.cat === cat);
      const recent = recents.length
        ? `<div class="chip-label">최근 먹은 것</div><div class="recent-food">${recents.map(f => `<button class="rf-chip" data-act="addFood" data-name="${esc(f.name)}" data-kcal="${f.kcal}" data-carb="${f.carb}" data-protein="${f.protein}" data-fat="${f.fat}" data-serving="${esc(f.serving)}">${esc(f.name)} <i>${f.kcal}</i></button>`).join('')}</div>`
        : `<div class="chip-label">이런 음식은 어때요</div><div class="recent-food">${pool.slice(0, 6).map(f => `<button class="rf-chip" data-act="addFood" data-name="${esc(f.name)}" data-kcal="${f.kcal}" data-carb="${f.carb}" data-protein="${f.protein}" data-fat="${f.fat}" data-serving="${esc(f.serving)}">${esc(f.name)} <i>${f.kcal}</i></button>`).join('')}</div>`;
      return chips + recent;
    }

    const all = window.FOODS.filter(f => (cat === 'all' || f.cat === cat) && foodMatch(f, q));
    const hits = all.slice(0, 60);
    const body = hits.length
      ? `<div class="search-results">${hits.map(foodHit).join('')}</div>`
      : `<div class="empty">'${esc(q)}' 검색 결과가 없어요. 아래 직접 입력으로 추가해 주세요.</div>`;
    const more = all.length > hits.length ? ` · ${all.length - hits.length}개 더 있어요. 단어를 더 넣어 보세요` : '';
    return chips + `<div class="tiny muted" style="margin:2px 0 0">${all.length}개 찾았어요${more}</div>` + body;
  }

  function waterCoinNote(date) {
    const cap = (P.COIN_CAP && P.COIN_CAP.water) || 4;
    const used = Math.min(cap, P.coinUsed('water', date));
    if (used >= cap) return '물 코인은 ' + (date === P.todayISO() ? '오늘' : '이 날') + ' 모두 받았어요(' + cap + '잔까지). 기록은 계속할 수 있어요.';
    return '물 코인 ' + used + ' / ' + cap + '잔 · 한 잔마다 +' + ((CFG.coin && CFG.coin.water) || 2) + '코인';
  }

  function weightGraph() {    const data = P.weightSeries(30);
    if (data.length < 2) return `<div class="empty">체중을 두 번 이상 기록하면 변화 그래프가 그려져요.</div>`;
    const W = 320, H = 120, pl = 30, pr = 12, pt = 14, pb = 22;
    const ws = data.map(d => d.w);
    let min = Math.min(...ws), max = Math.max(...ws);
    if (max - min < 1) { min -= 0.5; max += 0.5; }
    const pad = (max - min) * 0.18;
    min -= pad; max += pad;
    const x = (i) => pl + (i / (data.length - 1)) * (W - pl - pr);
    const y = (w) => pt + (1 - (w - min) / (max - min)) * (H - pt - pb);
    const pts = data.map((d, i) => x(i) + ',' + y(d.w)).join(' ');
    const area = `${pl},${H - pb} ` + pts + ` ${x(data.length - 1)},${H - pb}`;
    const last = data[data.length - 1];
    const first = data[0];
    const diff = (last.w - first.w);
    return `
      <div class="row between tiny muted" style="margin-bottom:4px">
        <span>최근 ${data.length}회</span>
        <span style="color:${diff <= 0 ? 'var(--mint-ink)' : 'var(--pink-ink)'}">${diff === 0 ? '변화 없음' : (diff > 0 ? '+' : '') + diff.toFixed(1) + 'kg'}</span>
      </div>
      <svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="체중 변화 그래프">
        <polygon points="${area}" fill="#e6f5ee" opacity=".8"></polygon>
        <polyline points="${pts}" fill="none" stroke="#7cc7a9" stroke-width="2.5" stroke-linejoin="round"></polyline>
        ${data.map((d, i) => `<circle cx="${x(i)}" cy="${y(d.w)}" r="${i === data.length - 1 ? 4 : 2.4}" fill="${i === data.length - 1 ? '#ef8ba5' : '#7cc7a9'}"></circle>`).join('')}
        <text x="${x(data.length - 1) - 4}" y="${y(last.w) - 8}" text-anchor="end" font-size="9" fill="#4a3a30">${last.w.toFixed(1)}</text>
        <text x="${pl}" y="${H - 8}" font-size="8" fill="#a3907f">${first.date.slice(5)}</text>
        <text x="${W - pr}" y="${H - 8}" font-size="8" fill="#a3907f" text-anchor="end">${last.date.slice(5)}</text>
      </svg>`;
  }

  function viewFood() {
    const S = P.state;
    const date = state.date;
    const isToday = date === P.todayISO();
    const d = P.day(date);
    const t = P.totals(date);
    const target = P.targetKcal(date);
    const mac = P.macros(target);
    const hasKey = !!(S.settings.geminiKey || '').trim();
    const cups = Math.min(9, Math.round((t.water || 0) / 200));
    const w = d.weight != null ? d.weight : P.lastWeight();

    const logs = d.foods.length ? d.foods.slice().reverse().map(f => `
      <div class="log-item">
        <div class="nm">${esc(f.name)}<small>${esc(f.serving || '1인분')} · 탄 ${Math.round(f.carb || 0)} 단 ${Math.round(f.protein || 0)} 지 ${Math.round(f.fat || 0)}</small></div>
        <div class="kc">${fmt(f.kcal)}</div>
        <button class="del" data-act="delFood" data-at="${f.at}" aria-label="삭제">✕</button>
      </div>`).join('') : `<div class="empty">아직 기록한 음식이 없어요.</div>`;

    return `
      ${dateBar()}
      <div class="photo-card">
        <img class="cam" src="${ico('camera')}" alt="" />
        <div class="t">사진으로 칼로리 분석</div>
        <div class="s">${hasKey ? '음식 사진이나 영양성분표를 올리면 이름·칼로리·탄단지를 채워드려요.' : 'Gemini 키를 넣으면 사진 한 장으로 칼로리와 탄단지를 자동으로 채워요.'}</div>
        <div class="btn-row" style="margin-top:10px">
          <button class="btn primary" data-act="pickPhoto">${hasKey ? '사진 찍기 / 올리기' : '키 넣고 시작하기'}</button>
        </div>
        <input type="file" id="photoInput" accept="image/*" capture="environment" hidden />
        <div class="note" style="margin-top:7px">${hasKey ? 'AI가 추정한 값이에요. 저장 전에 꼭 확인해 주세요.' : '키는 이 브라우저에만 저장되고 외부로 보내지 않아요.'}</div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('chart')}" alt="" />${isToday ? '오늘' : dateLabel(date)} 합계 <span class="more"><b>${fmt(t.kcal)}</b> / ${fmt(target)} kcal</span></div>
        <div class="bar"><i style="width:${Math.min(100, (t.kcal / target) * 100)}%"></i></div>
        <div class="macro-row">
          <div class="macro"><div class="m">탄수화물</div><div class="v">${Math.round(t.carb)}<span> / ${mac.carb}g</span></div></div>
          <div class="macro"><div class="m">단백질</div><div class="v">${Math.round(t.protein)}<span> / ${mac.protein}g</span></div></div>
          <div class="macro"><div class="m">지방</div><div class="v">${Math.round(t.fat)}<span> / ${mac.fat}g</span></div></div>
        </div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('food')}" alt="" />음식 추가 <span class="more">${window.FOODS.length}종 빠른 검색</span></div>
        <input class="input" id="foodSearch" type="search" placeholder="예: 김밥, 마라탕, 닭가슴살, ㄱㅂ" value="${esc(state.foodQuery)}" autocomplete="off" />
        <div id="foodResults">${foodResults()}</div>
        <button class="btn ghost block sm" style="margin-top:9px" data-act="customFood">목록에 없는 음식 직접 입력</button>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('water')}" alt="" />물 <span class="more"><b>${t.water}</b> / ${S.goal.water}ml</span></div>
        <div class="water-cups">${Array.from({ length: 9 }).map((_, i) => `<i class="${i < cups ? 'on' : ''}"></i>`).join('')}</div>
        <div class="btn-row">
          <button class="btn" data-act="waterMinus">− 200</button>
          <button class="btn primary" data-act="water">+ 200ml</button>
        </div>
        <div class="note" style="margin-top:7px">${waterCoinNote(date)}</div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('scale')}" alt="" />체중 <span class="more">${w ? '<b>' + w.toFixed(1) + '</b>kg' : '기록 없음'}</span></div>
        ${weightGraph()}
        <button class="btn mint block sm" style="margin-top:8px" data-act="weightSheet">${isToday ? '오늘' : dateLabel(date)} 체중 기록</button>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('meal')}" alt="" />${isToday ? '오늘' : dateLabel(date)} 먹은 것 <span class="more">${d.foods.length}개</span></div>
        ${logs}
      </div>

      ${d.workouts.length ? `<div class="card">
        <div class="card-title"><img src="${ico('workout')}" alt="" />운동 <span class="more">${t.workoutMin}분 · ${t.workoutKcal}kcal</span></div>
        ${d.workouts.slice().reverse().map(x => `<div class="log-item"><div class="nm">${esc(x.name)}<small>${x.min}분 · ${x.kcal}kcal</small></div><button class="del" data-act="delWorkout" data-at="${x.at}">✕</button></div>`).join('')}
      </div>` : ''}
    `;
  }

  /* ── 모달 ───────────────────────────────────────────── */
  function openSheet(title, body, cls) {
    toastEl.hidden = true;
    clearTimeout(toastTimer);
    modal.hidden = false;
    modal.innerHTML = `
      <div class="modal-dim" data-act="closeSheet"></div>
      <div class="sheet ${cls || ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="sheet-head"><h2>${esc(title)}</h2><button class="x" data-act="closeSheet" aria-label="닫기">✕</button></div>
        <div class="sheet-body">${body}</div>
      </div>`;
    document.body.classList.add('modal-open');
    bindSheetInputs();
  }
  function closeSheet() {
    modal.hidden = true;
    modal.innerHTML = '';
    document.body.classList.remove('modal-open');
  }

  function weightSheet() {
    const d = P.day(state.date);
    const last = P.lastWeight();
    openSheet('체중 기록', `
      <div class="sheet-date">${dateLabel(state.date)}</div>
      <div class="card">
        <div class="field"><label for="wIn">체중</label><input id="wIn" type="number" inputmode="decimal" step="0.1" min="25" max="200" placeholder="${last ? last.toFixed(1) : '55.0'}" value="${d.weight != null ? d.weight : ''}" /><span class="small muted">kg</span></div>
      </div>
      <button class="btn primary block" data-act="saveWeight" style="margin-top:10px">저장</button>
      ${d.weight != null ? `<button class="btn ghost block sm" data-act="delWeight" style="margin-top:6px;color:var(--pink-ink)">이 날 체중 기록 삭제</button>` : ''}
      <div class="note center" style="margin-top:8px">아침 공복에 재면 가장 일정해요. 기록하면 친구가 경험치와 코인을 받아요.<br/>삭제하면 받은 코인은 돌려놓아요(이미 썼다면 재지급되지 않아요).</div>
    `);
  }

  function conditionSheet() {
    openSheet('컨디션 체크', `
      <div class="sheet-date">${dateLabel(state.date)}</div>
      ${conditionHTML(false)}
      <div class="note" style="margin-top:10px">체크한 내용은 그날의 운동 루틴 추천에 바로 반영돼요. 통증이 심하면 운동보다 진료를 먼저 생각해 주세요.</div>
    `);
  }

  function customFoodSheet() {
    openSheet('음식 직접 입력', `
      <div class="sheet-date">${dateLabel(state.date)} 기록</div>
      <div class="card">
        <div class="field"><label>음식 이름</label><input id="cName" type="text" placeholder="예: 어머니표 미역국" /></div>
        <div class="field"><label>칼로리</label><input id="cKcal" type="number" inputmode="numeric" placeholder="0" /><span class="small muted">kcal</span></div>
        <div class="field"><label>탄수화물</label><input id="cCarb" type="number" inputmode="numeric" placeholder="0" /><span class="small muted">g</span></div>
        <div class="field"><label>단백질</label><input id="cProtein" type="number" inputmode="numeric" placeholder="0" /><span class="small muted">g</span></div>
        <div class="field"><label>지방</label><input id="cFat" type="number" inputmode="numeric" placeholder="0" /><span class="small muted">g</span></div>
      </div>
      <button class="btn primary block" data-act="saveCustomFood" style="margin-top:10px">기록에 추가</button>
    `);
  }

  function photoResultSheet(result) {
    state.pendingPhoto = result;
    const items = result.foods.map((f, i) => `
      <div class="card" style="margin-bottom:8px;padding:10px 11px">
        <div class="row between"><div class="bold" style="font-size:12px">${esc(f.name)}</div><div class="tiny muted">${esc(f.serving)}</div></div>
        <div class="row" style="gap:6px;margin-top:7px">
          <input class="input" type="number" id="pk${i}" value="${f.kcal}" style="height:32px" /><span class="tiny muted">kcal</span>
        </div>
        <div class="tiny muted" style="margin-top:4px">탄 ${f.carb}g · 단 ${f.protein}g · 지 ${f.fat}g</div>
      </div>`).join('');
    openSheet('사진 분석 결과', `
      <div class="sheet-date">${dateLabel(state.date)} 기록</div>
      <div class="row" style="gap:6px;margin-bottom:9px"><img src="${ico('sparkle')}" alt="" class="ico-inline ico-16" /><div class="small muted">AI 추정값이에요. 맞는지 확인하고 칼로리만 고쳐도 돼요.</div></div>
      ${items}
      ${result.note ? `<div class="note">${esc(result.note)}</div>` : ''}
      <button class="btn primary block" data-act="savePhotoFoods" style="margin-top:10px">이 내용으로 기록</button>
      <button class="btn ghost block sm" data-act="closeSheet" style="margin-top:5px">취소</button>
    `);
  }

  /* ── 애정도 선물·보관함·상태 ────────────────────── */
  function giftSheet(g) {
    openSheet('선물을 줬어요!', `
      <div class="gift-card">
        <div class="gift-emoji">${g.emoji || '🎁'}</div>
        <div class="gift-name">${esc(g.name)}</div>
        <div class="gift-desc">${esc(g.desc || '')}</div>
      </div>
      <button class="btn primary block" data-act="closeSheet" style="margin-top:10px">받기</button>
      <button class="btn ghost block sm" data-act="bagSheet" style="margin-top:6px">보관함에서 보기</button>
      <div class="note center" style="margin-top:8px">선물을 쓰면 친구가 바로 기뻐해요. 보관함에서 꺼내 쓰세요.</div>
    `);
  }

  function bagSheet() {
    const items = P.bagList();
    openSheet('선물 보관함', items.length ? `
      <div class="sheet-date">애정도가 100% 찰 때마다 친구가 선물을 줘요</div>
      ${items.slice().reverse().map(it => `
        <div class="bag-row">
          <span class="bag-emoji">${it.emoji || '🎁'}</span>
          <div class="bag-nm">${esc(it.name)}<small>${esc(it.desc || '')}</small></div>
          <button class="btn sm primary" data-act="useItem" data-uid="${it.uid}">사용</button>
        </div>`).join('')}
      <div class="note" style="margin-top:8px">사용한 선물은 바로 효과가 적용돼요.</div>
    ` : `<div class="empty">아직 받은 선물이 없어요</div><div class="note center">밥 주기·놀아주기·쓰다듬기로 애정도를 100까지 채워보세요.</div>`);
  }

  function stateSheet() {
    const pet = P.state.pet;
    if (!pet) return;
    openSheet('지금 ' + petName() + '는', `
      <div class="sheet-date">${STATE_LABEL[actor.state] || ''}</div>
      <div class="state-grid">
        ${Object.keys(STATE_LABEL).map(k => `<button class="state-pick ${actor.state === k ? 'on' : ''}" data-act="setState" data-key="${k}">${STATE_LABEL[k]}</button>`).join('')}
      </div>
      <div class="note" style="margin-top:9px">받은 소품: 밥 <b>${esc(window.petPlay(pet.id).foodName)}</b> · 장난감 <b>${esc(window.petPlay(pet.id).toyName)}</b><br/>밤(22시~06시)에는 알아서 잔다요. 낮에 자는 모습이나 배고픈 모습을 눌러 구경할 수 있어요.</div>
    `);
  }

  function petDetailSheet(id) {    const p = P.petOf(id);
    const S = P.state;
    const seen = S.seen.includes(id);
    const album = S.album.filter(a => a.id === id);
    const cur = S.pet && S.pet.id === id;
    const hab = window.habitatOf(id);
    const stages = [1, 2, 3].map(s => `
      <div class="stage-cell ${cur && P.petStage() === s ? 'now' : ''}">
        <img src="${petImg(id, s)}" alt="" />
        <div class="lb">${P.stageName(s)}</div>
      </div>`).join('');
    openSheet(p.ko, `
      <div class="stage-strip">${stages}</div>
      <div class="hab-strip"><img src="assets/img/hab-${hab.key}.webp" alt="" /><span>사는 곳 · ${esc(hab.label)}</span></div>
      <div class="note" style="margin-top:8px">${esc(p.blurb)}</div>
      <div class="row" style="margin-top:9px;gap:5px">
        ${seen ? '<span class="pill mint">발견함</span>' : '<span class="pill">미발견</span>'}
        ${album.length ? '<span class="pill butter">졸업 ' + album.length + '회</span>' : ''}
        ${cur ? '<span class="pill pink">함께하는 중</span>' : ''}
      </div>
      ${!S.pet ? `<button class="btn primary block" data-act="goFarm" style="margin-top:12px">농장 상점에서 친구 맞이하기</button>` : ''}
      <div class="note center" style="margin-top:9px">미리보기로 진화 모습을 봐도 경험치나 기록은 변하지 않아요.</div>
    `);
  }

  /* 50종 중 랜덤 n마리 (중복 없이) */
  function randomPets(n) {
    const all = (window.PETS || []).map(p => p.id);
    const picks = [];
    const count = Math.min(n, all.length);
    while (picks.length < count) picks.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]);
    return picks;
  }
  function starterCard(id, on) {
    const p = P.petOf(id);
    const hab = window.habitatOf(id);
    return `
      <button class="onb-pet ${on ? 'on' : ''}" data-act="pickStarter" data-id="${id}">
        <img src="${thumb(id)}" alt="" />
        <div class="nm">${esc(p.ko)}</div>
        <div class="hab">${esc(hab.short)}</div>
      </button>`;
  }

  function adoptSheet() {
    const S = P.state;
    const picks = randomPets(3);
    openSheet('첫 친구 맞이', `
      ${state.onboarding ? `<div class="onb-hero"><div class="logo">${esc(APP)}</div><div class="sub">${esc(CFG.tagline || '')}</div></div>` : ''}
      <div class="small muted" style="margin-bottom:6px"><b>50종 중 3마리</b>를 보여드려요. 마음에 들 때까지 다시 뽑고, 원하는 친구를 골라 주세요.</div>
      <div class="onb-pets" id="adoptPicks">${picks.map((id, i) => starterCard(id, i === 0)).join('')}</div>
      <button class="btn mint block" data-act="reroll">🎲 다른 친구 3마리 보기</button>
      <div class="field" style="margin-top:10px"><label for="petNick">이름</label><input id="petNick" type="text" maxlength="10" placeholder="예: 몽이" /></div>
      <div class="field"><label for="onbStart">생리 시작일</label><input type="date" id="onbStart" value="${S.cycle.lastStart}" max="${P.todayISO()}" /></div>
      <div class="note" style="margin:6px 0 0">주기를 알면 오늘 단계에 맞는 칼로리와 운동을 골라드려요. 나중에 주기 탭에서 바꿀 수 있어요.</div>
      <button class="btn primary block" style="margin-top:11px" data-act="confirmAdopt">이 친구와 함께 시작</button>
      <div class="note center" style="margin-top:9px">첫 친구는 코인 없이 무료예요. 입양 뒤부터는 매일 바뀌는 상점에서 코인으로 맞이해요.<br/>기록할 때마다 경험치가 쌓여 아기 → 성장기 → 완성체로 자라요.</div>
    `);
    state.adoptPick = picks[0];
  }

  const INT_LABEL = { low: '가볍게', mid: '보통', high: '힘들게' };
  function updateCustomKcal() {
    const minEl = document.getElementById('cwMin');
    const out = document.getElementById('cwKcal');
    const note = document.getElementById('cwKcalNote');
    const min = parseFloat(minEl && minEl.value) || 0;
    const kcal = min > 0 ? P.estimateKcal(min, state.customIntensity) : 0;
    if (out) out.textContent = kcal ? String(kcal) : '–';
    if (note) note.textContent = '체중 ' + (P.lastWeight() || 55).toFixed(1) + 'kg · ' + (INT_LABEL[state.customIntensity] || '보통') + ' 강도';
  }

  function workoutCustomSheet(prefill) {
    const p = prefill || { name: '', min: 20, intensity: 'mid' };
    state.customIntensity = p.intensity || 'mid';
    const kcal = P.estimateKcal(p.min, state.customIntensity);
    openSheet('운동 직접 입력', `
      <div class="sheet-date">${dateLabel(state.date)} 기록</div>
      <div class="card">
        <div class="field"><label for="cwName">운동 이름</label><input id="cwName" type="text" maxlength="20" placeholder="예: 계단 오르내리기" value="${esc(p.name)}" /></div>
        <div class="field"><label for="cwMin">운동 시간</label><input id="cwMin" type="number" inputmode="numeric" min="1" max="240" value="${p.min}" /><span class="small muted">분</span></div>
        <div class="field"><label>강도</label>
          <div class="seg mini" id="cwInt">
            <button class="${state.customIntensity === 'low' ? 'on' : ''}" data-act="customInt" data-key="low">가볍게</button>
            <button class="${state.customIntensity === 'mid' ? 'on' : ''}" data-act="customInt" data-key="mid">보통</button>
            <button class="${state.customIntensity === 'high' ? 'on' : ''}" data-act="customInt" data-key="high">힘들게</button>
          </div>
        </div>
        <div class="kcal-preview">
          <div class="kp-main"><small>예상 약</small><span id="cwKcal">${kcal}</span><small>kcal</small></div>
          <em id="cwKcalNote">체중 ${(P.lastWeight() || 55).toFixed(1)}kg · ${INT_LABEL[state.customIntensity]} 강도</em>
        </div>
      </div>
      <button class="btn primary block" data-act="saveCustomWorkout" style="margin-top:10px">이 운동 기록하기</button>
      <div class="note center" style="margin-top:8px">MET × 체중 × 시간으로 계산해요. 시간이나 강도를 바꾸면 바로 다시 계산돼요.</div>
    `);
  }

  function daySheet(dateIso) {
    const t = P.totals(dateIso);
    const meta = P.dateMeta(dateIso);
    const d = P.day(dateIso);
    openSheet(dateLabel(dateIso), `
      <div class="sheet-date">${dayTag(dateIso) || ''} ${meta.phase ? '· ' + meta.phase.label + ' ' + meta.cd + '일차' : ''}</div>
      <div class="card day-sum">
        <div class="day-sum-row"><span>섭취</span><b>${fmt(t.kcal)}kcal</b></div>
        <div class="day-sum-row"><span>물</span><b>${t.water}ml</b></div>
        <div class="day-sum-row"><span>운동</span><b>${t.workoutMin}분 · ${t.workoutKcal}kcal</b></div>
        <div class="day-sum-row"><span>체중</span><b>${d.weight != null ? d.weight.toFixed(1) + 'kg' : '-'}</b></div>
        <div class="day-sum-row"><span>기록</span><b>${d.foods.length}끼 · ${d.workouts.length}운동</b></div>
      </div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn primary" data-act="dayGoFood">식단 기록</button>
        <button class="btn mint" data-act="dayGoWorkout">운동</button>
      </div>
      <div class="btn-row" style="margin-top:7px">
        <button class="btn" data-act="dayWeight">체중</button>
        <button class="btn" data-act="dayCondition">컨디션</button>
      </div>
      <div class="note center" style="margin-top:9px">이 날짜로 이동해서 기록·수정할 수 있어요.</div>
    `);
  }

  function playEvolution() {
    const pet = P.state.pet;
    if (!pet) return;
    const stage = P.petStage();
    const el = document.createElement('div');
    el.className = 'evo-root';
    el.id = 'evoRoot';
    el.innerHTML = `
      <div class="evo-flash"></div>
      <div class="evo-card">
        <div class="evo-kicker">새로운 모습</div>
        <div class="evo-title">진화!</div>
        <div class="evo-pet"><img src="${petImg(pet.id, stage)}" alt="" /><span class="evo-stars">✦ ✦ ✦</span></div>
        <div class="evo-stage">${P.stageName(stage)}가 되었어요</div>
        <div class="evo-note">${stage === 3 ? '완성체가 되어 농장에 빛이 나요' : '몸집과 장식이 자랐어요. 더 키워볼까요?'}</div>
        <button class="btn primary block" data-act="closeEvo">좋아!</button>
      </div>`;
    document.body.appendChild(el);
    state.evo = el;
    setTimeout(() => closeEvo(), 3600);
  }
  function closeEvo() {
    if (state.evo) { state.evo.remove(); state.evo = null; }
  }

  function settingsSheet() {
    const S = P.state;
    const hasKey = !!(S.settings.geminiKey || '').trim();
    openSheet('설정', `
      <div class="card">
        <div class="card-title"><img src="${ico('paw')}" alt="" />내 정보</div>
        <div class="field"><label for="profName">이름</label><input id="profName" type="text" maxlength="12" value="${esc(S.profile.name)}" placeholder="승혜" /></div>
        <div class="field"><label>목표 칼로리</label><div class="stepper"><button data-act="baseKcal" data-delta="-50">−</button><span>${fmt(S.profile.baseKcal)}</span><button data-act="baseKcal" data-delta="50">+</button></div></div>
        <div class="field"><label>물 목표</label><div class="stepper"><button data-act="waterGoal" data-delta="-200">−</button><span>${S.goal.water}ml</span><button data-act="waterGoal" data-delta="200">+</button></div></div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('camera')}" alt="" />Gemini 사진 분석 <span class="more ${hasKey ? 'key-ok' : 'key-no'}">${hasKey ? '연결됨' : '키 없음'}</span></div>
        <input class="input" id="gKey" type="password" placeholder="AIza... (Google AI Studio 키)" value="${esc(S.settings.geminiKey)}" autocomplete="off" spellcheck="false" />
        <div class="btn-row" style="margin-top:8px">
          <button class="btn primary" data-act="saveKey">키 저장</button>
          <button class="btn ghost" data-act="clearKey">삭제</button>
        </div>
        <div class="note" style="margin-top:8px">
          · <b>aistudio.google.com/apikey</b> 에서 무료 키를 만들 수 있어요.<br/>
          · 키는 이 브라우저(localStorage)에만 저장되고 서버로 보내지 않아요.<br/>
          · 사진은 분석할 때만 Google Gemini API로 전송돼요.<br/>
          · 키가 없어도 빠른 검색·직접 입력으로 기록할 수 있어요.
        </div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('book')}" alt="" />데이터</div>
        <div class="btn-row">
          <button class="btn" data-act="export">JSON 내보내기</button>
          <button class="btn" data-act="import">불러오기</button>
        </div>
        <input type="file" id="importInput" accept="application/json,.json" hidden />
        <div class="note" style="margin-top:8px">내보낸 파일은 다른 기기에서 그대로 불러올 수 있어요. 기록은 이 브라우저에만 저장돼요.</div>
        <button class="btn ghost block sm" data-act="reset" style="margin-top:10px;color:var(--pink-ink)">모든 기록 초기화</button>
      </div>

      <div class="note center">${esc(APP)} v${esc(CFG.version || '2.0')} · ${esc(CFG.tagline || '')}<br/>${esc(CFG.copyright || '')}</div>
    `);
  }

  /* ── 운동 타이머 ────────────────────────────────────── */
  function beep(freq) {
    try {
      if (!P.state.settings.sound) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = freq || 660;
      g.gain.value = 0.05;
      o.connect(g); g.connect(ctx.destination);
      o.start();
      setTimeout(() => { o.stop(); ctx.close(); }, 120);
    } catch (e) { /* ignore */ }
  }

  function startRoutine(id) {
    const r = (window.ROUTINES || []).find(x => x.id === id);
    if (!r) return;
    if (state.date !== P.todayISO()) {
      const total = r.kcal;
      openSheet('이 날짜로 기록', `
        <div class="sheet-date">${dateLabel(state.date)}</div>
        <div class="card center">
          <div class="bold" style="font-size:13px">${esc(r.name)}</div>
          <div class="small muted" style="margin-top:4px">${r.min}분 · ${total}kcal</div>
        </div>
        <button class="btn primary block" data-act="logPastRoutine" data-id="${r.id}" style="margin-top:10px">이 날 운동으로 기록</button>
        <div class="note center" style="margin-top:8px">타이머는 오늘 날짜에서만 돌아가요.</div>
      `);
      return;
    }
    const total = r.steps.reduce((a, s) => a + s[1], 0);
    state.timer = { r, i: 0, left: r.steps[0][1], total, elapsed: 0, paused: false, id: null, done: false };
    paintTimer();
    state.timer.id = setInterval(tickTimer, 1000);
  }

  function paintTimer() {
    const t = state.timer;
    let root = document.getElementById('timerRoot');
    if (!root) {
      root = document.createElement('div');
      root.id = 'timerRoot';
      root.className = 'timer-root';
      document.body.appendChild(root);
    }
    root.hidden = false;
    if (t.done) {
      root.innerHTML = `
        <div class="timer">
          <div class="timer-done">
            <img class="done-pet" src="${P.state.pet ? petImg(P.state.pet.id, P.petStage()) : ico('paw')}" alt="" />
            <h3>루틴 완료!</h3>
            <div class="small muted">${esc(t.r.name)}</div>
            <div class="sum">
              <div>소모 칼로리<b>${t.kcal}kcal</b></div>
              <div>친구 경험치<b>+${t.exp}</b></div>
              <div>코인<b>+${t.coins || 0}</b></div>
            </div>
            <button class="btn primary block" data-act="closeTimer">기록 확인하기</button>
          </div>
        </div>`;
      return;
    }
    const step = t.r.steps[t.i];
    const pct = 1 - t.left / step[1];
    const C = 2 * Math.PI * 80;
    root.innerHTML = `
      <div class="timer">
        <div class="timer-head">
          <div class="t">${esc(t.r.name)}</div>
          <button class="x" data-act="stopTimer" aria-label="그만하기">✕</button>
        </div>
        <div class="timer-body">
          <div class="timer-step">STEP ${t.i + 1} / ${t.r.steps.length} · ${t.r.min}분 루틴</div>
          <div class="timer-name">${esc(step[0])}</div>
          <div class="timer-tip">${esc(step[2] || '')}</div>
          <div class="ring-wrap">
            <svg width="186" height="186" viewBox="0 0 186 186">
              <circle class="ring-bg" cx="93" cy="93" r="80"></circle>
              <circle class="ring-fg" cx="93" cy="93" r="80" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - pct)).toFixed(1)}"></circle>
            </svg>
            <div class="ring-time"><div class="t">${mmss(t.left)}</div><div class="s">${t.paused ? '일시정지' : '남은 시간'}</div></div>
          </div>
          <div class="timer-ctrls">
            <button class="btn" data-act="pauseTimer">${t.paused ? '계속하기' : '일시정지'}</button>
            <button class="btn primary" data-act="nextStep">${t.i + 1 < t.r.steps.length ? '다음 동작' : '마무리'}</button>
          </div>
        </div>
      </div>`;
  }

  function tickTimer() {
    const t = state.timer;
    if (!t || t.done || t.paused) return;
    t.left--; t.elapsed++;
    if (t.left <= 0) {
      beep(760);
      if (t.i + 1 < t.r.steps.length) {
        t.i++; t.left = t.r.steps[t.i][1];
      } else {
        finishTimer();
        return;
      }
    }
    const ring = document.querySelector('.ring-fg');
    const timeEl = document.querySelector('.ring-time .t');
    const step = t.r.steps[t.i];
    if (ring) {
      const C = 2 * Math.PI * 80;
      const pct = 1 - t.left / step[1];
      ring.style.strokeDashoffset = (C * (1 - pct)).toFixed(1);
    }
    if (timeEl) timeEl.textContent = mmss(t.left);
  }

  function finishTimer() {
    const t = state.timer;
    t.done = true;
    clearInterval(t.id);
    const res = P.completeWorkout(t.r, 1, P.todayISO());
    t.kcal = res.kcal; t.exp = res.exp; t.coins = res.coins;
    paintTimer();
    beep(920);
  }

  function stopTimer() {
    const t = state.timer;
    if (!t) return;
    clearInterval(t.id);
    const ratio = t.total ? t.elapsed / t.total : 0;
    if (ratio >= 0.2) {
      const res = P.completeWorkout(t.r, ratio, P.todayISO());
      toast(Math.round(ratio * 100) + '% 진행한 만큼 기록했어요 · ' + res.kcal + 'kcal' + coinNote(res));
      closeTimer(true);
    } else {
      closeTimer(true);
      toast('기록 없이 닫았어요');
    }
  }

  function closeTimer(silent) {
    const root = document.getElementById('timerRoot');
    if (root) root.remove();
    state.timer = null;
    render();
    if (!silent) toast('운동 기록 완료! 친구가 기뻐해요');
  }

  /* ── 사진 분석 ─────────────────────────────────────── */
  async function handlePhoto(file) {
    if (!P.state.settings.geminiKey) { settingsSheet(); toast('먼저 Gemini 키를 넣어 주세요'); return; }
    toast('사진을 살펴보는 중이에요…');
    try {
      const { base64, mime } = await compressImage(file);
      const result = await P.analyzeFoodPhoto(base64, mime);
      photoResultSheet(result);
    } catch (e) {
      const msg = e && e.code === 'NO_KEY' ? '키를 먼저 저장해 주세요'
        : e && (e.status === 400 || e.status === 403) ? '키가 올바르지 않아요. 설정에서 다시 확인해 주세요'
          : e && e.status === 429 ? '오늘 무료 사용량을 넘었어요. 잠시 뒤 다시 시도해 주세요'
            : '분석하지 못했어요. 다른 사진으로 시도하거나 직접 입력해 주세요';
      toast(msg);
    }
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 1024;
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
          resolve({ base64: dataUrl.split(',')[1], mime: 'image/jpeg' });
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ── 입력 바인딩 ────────────────────────────────────── */
  function bindInputs() {
    const search = document.getElementById('foodSearch');
    if (search) {
      search.addEventListener('input', (e) => {
        state.foodQuery = e.target.value;
        const box = document.getElementById('foodResults');
        if (box) box.innerHTML = foodResults();
      });
      search.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    }
    const wsearch = document.getElementById('workoutSearch');
    if (wsearch) {
      wsearch.addEventListener('input', (e) => {
        state.search = e.target.value;
        const q = state.search.trim();
        const hits = searchRoutines(q).slice(0, 12);
        const box = document.getElementById('workoutResults');
        if (box) {
          box.innerHTML = q
            ? `<div class="search-results ws">${hits.map(r => routineRow(r)).join('') || `<div class="empty">'${esc(q)}'와 맞는 운동이 없어요. 직접 입력으로 기록해 보세요.</div>`}</div>`
            : '';
        }
      });
      wsearch.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    }
    const cwMin = document.getElementById('cwMin');
    if (cwMin) cwMin.addEventListener('input', updateCustomKcal);
    const dateInput = document.getElementById('dateInput');
    if (dateInput) {
      const apply = () => {
        if (!dateInput.value) return;
        const v = P.normDate(dateInput.value);
        if (v !== dateInput.value) {
          dateInput.value = v;
          toast('오늘 이후 날짜는 기록할 수 없어요');
        }
        state.date = v;
        render();
      };
      dateInput.addEventListener('change', apply);
      dateInput.addEventListener('input', apply);
    }
    const photo = document.getElementById('photoInput');
    if (photo) {
      photo.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) handlePhoto(f);
        e.target.value = '';
      });
    }
  }

  /* 모달이 열릴 때 그 안의 입력칸을 바로 연결합니다(render 밖에서도 동작) */
  function bindSheetInputs() {
    const cwMin = document.getElementById('cwMin');
    if (cwMin) cwMin.addEventListener('input', updateCustomKcal);
    const profName = document.getElementById('profName');
    if (profName) {
      profName.addEventListener('change', () => {
        P.state.profile.name = profName.value.trim();
        P.save();
        toast('이름을 저장했어요');
      });
    }
    const imp = document.getElementById('importInput');
    if (imp) {
      imp.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            P.importJSON(String(r.result));
            closeSheet();
            render();
            toast('백업을 불러왔어요');
          } catch (err) { toast('불러오지 못했어요. 포미빗 백업 파일인지 확인해 주세요'); }
        };
        r.readAsText(f);
      });
    }
  }

  /* ── 이벤트 ─────────────────────────────────────────── */
  document.addEventListener('click', (e) => {
    const navEl = e.target.closest('[data-nav]');
    if (navEl) { e.preventDefault(); nav(navEl.dataset.nav); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const S = P.state;

    switch (act) {
      case 'closeSheet': closeSheet(); break;
      case 'navCycle': nav('cycle'); break;
      case 'goFood': nav('food'); break;
      case 'goWorkout': nav('workout'); break;
      case 'goFarm': nav('farm'); break;

      case 'datePrev': setDate(P.addDays(state.date, -1)); break;
      case 'dateNext': if (state.date < P.todayISO()) setDate(P.addDays(state.date, 1)); break;
      case 'dateToday': setDate(P.todayISO()); toast('오늘로 돌아왔어요'); break;

      case 'water': {
        const r = P.addWater(200, state.date);
        render(); expResult(r); toast('물 200ml 추가' + coinNote(r));
        break;
      }
      case 'waterMinus': {
        const r = P.addWater(-200, state.date);
        render();
        if (r.revoked) toast('물 200ml 취소 · 코인 ' + r.revoked + '개 돌려밭음');
        else if (r.short) toast('물 코인은 이미 썼으니 돌려밭지 못해요(재적립 없음)');
        else toast('물 200ml 취소');
        break;
      }

      case 'feedPet': {
        const r = P.feedPet(state.date);
        if (!r.ok) { toast('밥 줄 이용권이 없어요 · 식단·물을 기록하면 채워져요'); break; }
        playCareAnim('eat');
        updateTop();
        toast('밥을 맛있게 먹었어요 · 애정도 ' + r.affection + '%' + (r.coins ? ' · +' + r.coins + '코인' : ''));
        if (r.gift) setTimeout(() => giftSheet(r.gift), 2800);
        break;
      }
      case 'playPet': {
        const r = P.playPet(state.date);
        if (!r.ok) { toast('놀아줄 이용권이 없어요 · 운동을 기록하면 채워져요'); break; }
        playCareAnim('play');
        updateTop();
        toast('같이 신나게 놀았어요 · 애정도 ' + r.affection + '%' + (r.coins ? ' · +' + r.coins + '코인' : ''));
        if (r.gift) setTimeout(() => giftSheet(r.gift), 2600);
        break;
      }
      case 'petTap': {
        const pet = S.pet; if (!pet) break;
        const r = P.petPet();
        const wrap = document.getElementById('actor');
        if (wrap) {
          wrap.classList.add('happy');
          setTimeout(() => wrap.classList.remove('happy'), 900);
        }
        fxBurst('heart', 3);
        if (modal.hidden) {
          const aff = document.querySelector('.meter-fill.aff');
          if (aff) aff.style.width = Math.round(r.affection) + '%';
          const num = document.querySelector('.aff-num');
          if (num) num.textContent = Math.round(r.affection);
        } else {
          render(true);
        }
        if (r.gift) setTimeout(() => giftSheet(r.gift), 700);
        break;
      }
      case 'stateSheet': stateSheet(); break;
      case 'setState': {
        const k = el.dataset.key;
        closeSheet();
        actor.busy = true;
        setActor(k);
        setTimeout(() => { actor.busy = false; actor.timer = setTimeout(actorTick, 2000); }, 4000);
        break;
      }
      case 'bagSheet': bagSheet(); break;
      case 'useItem': {
        const r = P.useItem(el.dataset.uid, state.date);
        if (!r.ok) { toast('이미 사용했어요'); break; }
        bagSheet();
        updateTop();
        toast(r.name + ' 사용' + (r.coins ? ' · +' + r.coins + '코인' : '') + (r.exp ? ' · 경험치 +' + r.exp : ''));
        break;
      }
      case 'foodCat': {
        state.foodCat = el.dataset.key;
        const box = document.getElementById('foodResults');
        if (box) box.innerHTML = foodResults();
        else render(true);
        break;
      }

      case 'conditionSheet': conditionSheet(); break;
      case 'weightSheet': weightSheet(); break;
      case 'saveWeight': {
        const v = parseFloat((document.getElementById('wIn') || {}).value);
        if (!v || v < 25 || v > 200) { toast('체중을 정확히 입력해 주세요'); break; }
        const r = P.setWeight(Math.round(v * 10) / 10, state.date);
        closeSheet(); render(); expResult(r); toast('체중 ' + v.toFixed(1) + 'kg 저장' + coinNote(r));
        break;
      }

      case 'toggleSym': {
        const key = el.dataset.key;
        const c = P.day(state.date).condition;
        c.symptoms = c.symptoms.includes(key) ? c.symptoms.filter(x => x !== key) : c.symptoms.concat(key);
        P.save();
        if (modal.hidden) render(); else conditionSheet();
        break;
      }
      case 'toggleArea': {
        const key = el.dataset.key;
        const c = P.day(state.date).condition;
        c.areas = c.areas.includes(key) ? c.areas.filter(x => x !== key) : c.areas.concat(key);
        P.save();
        if (modal.hidden) render(); else conditionSheet();
        break;
      }
      case 'saveCondition': {
        const c = P.day(state.date).condition;
        const r = P.setCondition(c.symptoms, c.areas, state.date);
        closeSheet(); render(); expResult(r); toast('컨디션을 저장했어요' + coinNote(r));
        break;
      }

      case 'catFilter': state.cat = el.dataset.key; render(true); break;
      case 'favRoutine': {
        const on = P.toggleFav(el.dataset.key);
        render(true);
        toast(on ? '즐겨찾기에 담았어요 ★' : '즐겨찾기에서 뺐어요');
        break;
      }
      case 'chipWorkout': {
        const w = P.findWorkout(el.dataset.key);
        if (!w) break;
        if (w.kind === 'routine') {
          startRoutine(w.routine.id);
        } else {
          const res = P.recordWorkoutEntry({ id: w.custom.id, key: w.key, kind: 'custom', name: w.name, min: w.min, kcal: w.kcal, intensity: w.custom.intensity }, state.date);
          render(); expResult(res);
          toast(w.name + ' ' + w.kcal + 'kcal 기록' + coinNote(res));
        }
        break;
      }
      case 'startRoutine': startRoutine(el.dataset.id); break;
      case 'logPastRoutine': {
        const r = (window.ROUTINES || []).find(x => x.id === el.dataset.id);
        if (!r) break;
        const res = P.completeWorkout(r, 1, state.date);
        closeSheet(); render(); expResult(res);
        toast(r.name + ' 기록 · ' + res.kcal + 'kcal' + coinNote(res));
        break;
      }
      case 'pauseTimer': { const t = state.timer; if (t) { t.paused = !t.paused; paintTimer(); } break; }
      case 'nextStep': {
        const t = state.timer; if (!t || t.done) break;
        beep(700);
        if (t.i + 1 < t.r.steps.length) { t.i++; t.left = t.r.steps[t.i][1]; paintTimer(); }
        else finishTimer();
        break;
      }
      case 'stopTimer': stopTimer(); break;
      case 'closeTimer': closeTimer(false); break;

      case 'customWorkout': workoutCustomSheet(null); break;
      case 'customInt': {
        state.customIntensity = el.dataset.key;
        const box = document.getElementById('cwInt');
        if (box) box.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.key === state.customIntensity));
        updateCustomKcal();
        break;
      }
      case 'saveCustomWorkout': {
        const name = ((document.getElementById('cwName') || {}).value || '').trim();
        const min = parseFloat((document.getElementById('cwMin') || {}).value);
        if (!name) { toast('운동 이름을 입력해 주세요'); break; }
        if (!min || min < 1) { toast('운동 시간을 1분 이상 입력해 주세요'); break; }
        const item = P.addCustom(name, min, state.customIntensity);
        const res = P.recordWorkoutEntry({ id: item.id, key: 'c:' + item.id, kind: 'custom', name: item.name, min: item.min, kcal: item.kcal, intensity: item.intensity }, state.date);
        closeSheet(); render(); expResult(res);
        toast(item.name + ' ' + item.kcal + 'kcal 기록' + coinNote(res));
        break;
      }
      case 'delWorkout': {
        const rv = P.removeWorkout(Number(el.dataset.at), state.date);
        render();
        toast('운동 기록을 지웠어요' + revokeNote(rv));
        break;
      }

      case 'calPrev': state.cycleCursor = new Date(state.cycleCursor.getFullYear(), state.cycleCursor.getMonth() - 1, 1); render(); break;
      case 'calNext': {
        const now = new Date();
        const next = new Date(state.cycleCursor.getFullYear(), state.cycleCursor.getMonth() + 1, 1);
        if (next.getFullYear() > now.getFullYear() || (next.getFullYear() === now.getFullYear() && next.getMonth() > now.getMonth())) break;
        state.cycleCursor = next; render(); break;
      }
      case 'calDay': daySheet(el.dataset.date); break;
      default: break;
    }
  });

  /* 캘린더에서 고른 날짜를 모달 버튼이 이어받도록 */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'calDay') { window.__dayPick = el.dataset.date; return; }
    if (!window.__dayPick) return;
    if (act === 'dayGoFood') { state.date = P.normDate(window.__dayPick); closeSheet(); nav('food'); }
    else if (act === 'dayGoWorkout') { state.date = P.normDate(window.__dayPick); closeSheet(); nav('workout'); }
    else if (act === 'dayWeight') { state.date = P.normDate(window.__dayPick); weightSheet(); }
    else if (act === 'dayCondition') { state.date = P.normDate(window.__dayPick); conditionSheet(); }
  }, true);

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const S = P.state;
    switch (act) {
      case 'cycleLen': {
        S.cycle.cycleLen = Math.min(45, Math.max(15, S.cycle.cycleLen + Number(el.dataset.delta)));
        P.save(); render(); break;
      }
      case 'periodLen': {
        S.cycle.periodLen = Math.min(10, Math.max(2, S.cycle.periodLen + Number(el.dataset.delta)));
        P.save(); render(); break;
      }
      case 'baseKcal': {
        S.profile.baseKcal = Math.min(3000, Math.max(1000, S.profile.baseKcal + Number(el.dataset.delta)));
        P.save();
        if (!modal.hidden) settingsSheet(); else render();
        toast('목표 ' + fmt(S.profile.baseKcal) + 'kcal');
        break;
      }
      case 'waterGoal': {
        S.goal.water = Math.min(4000, Math.max(600, S.goal.water + Number(el.dataset.delta)));
        P.save();
        if (!modal.hidden) settingsSheet(); else render();
        break;
      }
      case 'periodToday': {
        const r = P.setCycleStart(P.todayISO());
        render(); toast('오늘부터 새 주기로 계산해요' + coinGain(r.coins));
        break;
      }
      case 'addFood': {
        const r = P.recordFood({
          name: el.dataset.name, serving: el.dataset.serving,
          kcal: +el.dataset.kcal, carb: +el.dataset.carb, protein: +el.dataset.protein, fat: +el.dataset.fat
        }, state.date);
        state.foodQuery = '';
        render(); expResult(r); toast(el.dataset.name + ' ' + el.dataset.kcal + 'kcal 기록' + coinNote(r));
        break;
      }
      case 'delFood': {
        const rv = P.removeFood(Number(el.dataset.at), state.date);
        render();
        toast('기록을 지웠어요' + revokeNote(rv));
        break;
      }
      case 'delWeight': {
        const rv = P.removeWeight(state.date);
        closeSheet(); render();
        toast('체중 기록을 지웠어요' + revokeNote(rv));
        break;
      }
      case 'customFood': customFoodSheet(); break;
      case 'saveCustomFood': {
        const name = (document.getElementById('cName') || {}).value;
        const kcal = parseFloat((document.getElementById('cKcal') || {}).value);
        if (!name || !name.trim()) { toast('음식 이름을 입력해 주세요'); break; }
        if (!kcal || kcal < 0) { toast('칼로리를 입력해 주세요'); break; }
        const r = P.recordFood({
          name: name.trim(), serving: '직접 입력', kcal: Math.round(kcal),
          carb: Math.round(parseFloat((document.getElementById('cCarb') || {}).value) || 0),
          protein: Math.round(parseFloat((document.getElementById('cProtein') || {}).value) || 0),
          fat: Math.round(parseFloat((document.getElementById('cFat') || {}).value) || 0)
        }, state.date);
        closeSheet(); render(); expResult(r); toast('기록에 추가했어요' + coinNote(r));
        break;
      }
      case 'pickPhoto': {
        if (!(P.state.settings.geminiKey || '').trim()) { settingsSheet(); toast('Gemini 키를 먼저 넣어 주세요'); break; }
        const input = document.getElementById('photoInput');
        if (input) input.click();
        break;
      }
      case 'savePhotoFoods': {
        const res = state.pendingPhoto; if (!res) break;
        let coins = 0, capped = false;
        res.foods.forEach((f, i) => {
          const v = parseFloat((document.getElementById('pk' + i) || {}).value);
          const kcal = Number.isFinite(v) ? Math.round(v) : f.kcal;
          const r = P.recordFood({ name: f.name, serving: f.serving, kcal, carb: f.carb, protein: f.protein, fat: f.fat }, state.date);
          coins += (r.coins || 0);
          if (r.capped) capped = true;
        });
        state.pendingPhoto = null;
        closeSheet(); render();
        toast(res.foods.length + '개 음식을 기록했어요' + coinNote({ coins, capped, coinKind: 'food' }));
        break;
      }

      case 'petDetail': petDetailSheet(el.dataset.id); break;
      case 'openAdopt': state.onboarding = firstAdoptState(S); adoptSheet(); break;
      case 'adopt': P.adopt(el.dataset.id, ''); closeSheet(); render(); toast('새 친구와 함께 시작해요!'); break;
      case 'pickStarter': {
        state.adoptPick = el.dataset.id;
        document.querySelectorAll('#adoptPicks .onb-pet').forEach(b => b.classList.toggle('on', b.dataset.id === state.adoptPick));
        break;
      }
      case 'reroll': {
        const picks = randomPets(3);
        const box = document.getElementById('adoptPicks');
        if (box) {
          box.innerHTML = picks.map((id, i) => starterCard(id, i === 0)).join('');
          box.classList.remove('reroll');
          void box.offsetWidth;
          box.classList.add('reroll');
          state.adoptPick = picks[0];
        }
        break;
      }
      case 'confirmAdopt': {
        const nick = ((document.getElementById('petNick') || {}).value || '').trim();
        const start = (document.getElementById('onbStart') || {}).value;
        if (start) P.setCycleStart(start); else P.save();
        const res = P.adopt(state.adoptPick, nick);
        closeSheet(); render();
        updateTop();
        if (res && res.welcome) {
          toast('가입 축하 코인 +' + res.welcome + '개! ' + (nick ? nick + '' : '새 친구') + '와 함께 시작해요!');
          setTimeout(() => openSheet('가입 축하 코인 +' + res.welcome, `
            <div class="gift-card">
              <div class="gift-emoji">🪙</div>
              <div class="gift-name">가입 축하 코인 +${res.welcome}</div>
              <div class="gift-desc">처음 만난 기념으로 드려요. 농장 상점에서 새 친구를 맞이하거나, 친구를 다시 키울 때 쓸 수 있어요.</div>
            </div>
            <button class="btn primary block" data-act="closeSheet" style="margin-top:10px">좋아요</button>
            <div class="note center" style="margin-top:8px">지금 쓰지 않아도 사라지지 않아요.</div>
          `), 500);
        } else {
          toast(nick ? nick + '와 함께 시작해요!' : '새 친구와 함께 시작해요!');
        }
        break;
      }
      case 'graduate': {
        if (!P.canGraduate()) { toast('Lv.10이 되면 졸업할 수 있어요'); break; }
        if (!confirm('졸업 앨범에 남기고 새 친구를 맞이할까요?\n기록과 함께한 날은 앨범에 남아요.')) break;
        P.graduate(); render(); nav('farm'); toast('졸업 앨범에 남겼어요 🎓' + coinGain((CFG.coin && CFG.coin.graduate) || 200));
        break;
      }

      case 'farmTab': state.farmTab = el.dataset.key; render(true); break;
      case 'buyPet': {
        const pet = P.shopLineup().find(x => x.id === el.dataset.id);
        if (!pet) break;
        const petInfo = P.petOf(pet.id);
        if (S.coins < pet.price) { toast('코인이 ' + (pet.price - S.coins) + '개 부족해요'); break; }
        const msg = S.pet
          ? '지금 키우는 ' + petName() + '는 떠나보내고 ' + petInfo.ko + '를 ' + pet.price + '코인으로 맞이할까요?\n지금 친구는 앨범에 남지 않아요.'
          : petInfo.ko + '를 ' + pet.price + '코인으로 맞이할까요?';
        if (!confirm(msg)) break;
        const res = P.adoptWithCoins(pet.id, pet.price);
        if (!res.ok) { toast('코인이 부족해요'); break; }
        render(); toast(petInfo.ko + '와 함께하게 됐어요! 새 서식지로 이동했어요');
        break;
      }
      case 'resetPet': {
        if (!confirm(petName() + '를 아기(1단계)로 되돌릴까요?\n기록과 앨범은 그대로 남아요.')) break;
        const res = P.resetPet();
        if (!res.ok) { toast(res.reason === 'coins' ? '코인이 부족해요' : '지금은 되돌릴 친구가 없어요'); break; }
        render(); toast('아기 시절로 돌아갔어요. 다시 키워봐요!');
        break;
      }

      case 'closeEvo': closeEvo(); break;
      case 'settings': settingsSheet(); break;
      case 'saveKey': {
        const v = ((document.getElementById('gKey') || {}).value || '').trim();
        P.state.settings.geminiKey = v; P.save(); settingsSheet();
        toast(v ? '키를 저장했어요' : '키를 지웠어요');
        break;
      }
      case 'clearKey': P.state.settings.geminiKey = ''; P.save(); settingsSheet(); toast('키를 지웠어요'); break;
      case 'export': {
        const blob = new Blob([P.exportJSON()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'pomibit-backup-' + P.todayISO() + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        toast('백업 파일을 저장했어요');
        break;
      }
      case 'import': { const i = document.getElementById('importInput'); if (i) i.click(); break; }
      case 'reset': {
        if (!confirm('모든 기록·친구·앨범·코인을 지울까요?\n되돌릴 수 없어요. 먼저 JSON으로 백업해 두는 걸 권해요.')) break;
        P.reset(); closeSheet(); nav('home'); toast('처음 상태로 돌아갔어요');
        break;
      }
      default: break;
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.change === 'lastStart') {
      if (el.value) {
        const r = P.setCycleStart(el.value);
        render(); toast('주기 시작일을 바꿨어요' + coinGain(r.coins));
      }
    }
  });

  document.getElementById('btnSettings').addEventListener('click', () => settingsSheet());

  /* ── 시작 ───────────────────────────────────────────── */
  /* 헤더·타이틀도 APP_CONFIG 한 곳에서 */
  const brandWord = document.getElementById('brandWord');
  const brandSub = document.getElementById('brandSub');
  if (brandWord) brandWord.textContent = APP;
  if (brandSub) brandSub.textContent = CFG.en || '';
  if (CFG.title) document.title = CFG.title;
  P.petTick();
  paintTabs();
  render();
  if (!P.state.pet && P.state.seen.length === 0) {
    state.onboarding = true;
    setTimeout(() => adoptSheet(), 320);
  }
  setInterval(() => { P.petTick(); updateTop(); }, 60000);
})();
