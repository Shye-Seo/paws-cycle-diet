/* PAWS · 화면과 상호작용 */
(function () {
  'use strict';
  const P = window.PAWS;
  const view = document.getElementById('view');
  const modal = document.getElementById('modal');
  const toastEl = document.getElementById('toast');

  const state = {
    tab: 'home',
    cycleCursor: new Date(),
    foodQuery: '',
    cat: 'all',
    bubble: '',
    timer: null,
    pendingPhoto: null,
    importing: false,
    onboardingShown: false
  };

  /* ── 유틸 ───────────────────────────────────────────── */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n) => 'assets/sprites/ui/' + n + '.webp';
  const petImg = (id, stage) => 'assets/sprites/pets/' + id + '-' + stage + '.webp';
  const thumb = (id) => 'assets/sprites/thumbs/' + id + '.webp';
  const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
  const mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2200);
  }

  function petName() {
    const pet = P.state.pet;
    if (!pet) return '';
    return pet.nick || P.petOf(pet.id).ko;
  }

  function expResult(r, extra) {
    if (!r) return;
    if (r.levelUp) setTimeout(() => toast('레벨 업! Lv.' + r.level + ' 🎉'), 300);
    if (r.stageUp) setTimeout(() => toast('새 모습으로 진화했어요! ✨'), 1200);
  }

  /* ── 라우팅 ─────────────────────────────────────────── */
  function nav(tab) {
    state.tab = tab;
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('is-on', b.dataset.nav === tab));
    render();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  function render() {
    P.petTick();
    updateStreak();
    const fn = { home: viewHome, cycle: viewCycle, workout: viewWorkout, food: viewFood, book: viewBook }[state.tab] || viewHome;
    view.innerHTML = fn();
    bindInputs();
  }

  function updateStreak() {
    const n = P.streak();
    const el = document.getElementById('streakChip');
    document.getElementById('streakNum').textContent = n + '일';
    el.title = '연속 기록 ' + n + '일';
  }

  /* ══ 홈 ══════════════════════════════════════════════ */
  function bubbleText() {
    const pet = P.state.pet;
    if (!pet) return '';
    const t = P.totals();
    if (pet.hunger < 25) return '배에서 꼬르륵… 밥 시간이에요!';
    if (pet.happy < 30) return '심심해요, 잠깐 놀아줄래요?';
    if (P.levelOf(pet.exp) >= 10) return '다 컸어요! 졸업 앨범에 남길까요?';
    if (t.workoutMin > 0) return '오늘 운동 멋졌어요! 내일도 같이 해요.';
    if (!t.kcal && t.water === 0) {
      const ph = P.currentPhase();
      return { menstrual: '오늘은 푹 쉬어도 괜찮아요.', follicular: '몸이 가벼운 날이에요!', ovulation: '에너지가 넘치는 하루예요.', luteal: '달달한 게 당기는 날이죠…' }[ph.key];
    }
    return '기록해줘서 고마워요. 같이 조금씩 가요!';
  }

  function viewHome() {
    const S = P.state;
    const t = P.totals();
    const ph = P.currentPhase();
    const target = P.targetKcal();
    const mac = P.macros(target);
    const cd = P.cycleDay();
    const np = P.nextPeriod();
    const pet = S.pet;
    const lvInfo = pet ? P.levelProgress(pet.exp) : null;
    const stage = pet ? P.petStage() : null;
    const name = pet ? petName() : '';

    const scene = pet ? `
      <div class="scene" id="scene">
        <img class="scene-bg" src="assets/img/room.webp" alt="" />
        <div class="scene-shade"></div>
        <div class="scene-top">
          <span class="scene-chip"><img src="${ico('chart')}" alt="" />${P.won(t.kcal)} / ${fmt(target)}</span>
          <span class="scene-chip"><img src="${ico('water')}" alt="" />${t.water}ml</span>
        </div>
        <div class="bubble">${esc(bubbleText())}</div>
        <div class="pet-wrap" data-act="petTap" id="petWrap">
          <img src="${petImg(pet.id, stage)}" alt="${esc(name)}" />
        </div>
        <div class="meters">
          <div class="meter-row"><span class="meter-label">포만감</span><span class="meter-track"><i class="meter-fill hunger" style="width:${Math.round(pet.hunger)}%"></i></span></div>
          <div class="meter-row"><span class="meter-label">행복도</span><span class="meter-track"><i class="meter-fill happy" style="width:${Math.round(pet.happy)}%"></i></span></div>
        </div>
        <div class="pet-name">${esc(name)} <span class="lv">Lv.${lvInfo.lv}</span></div>
      </div>` : `
      <div class="scene">
        <img class="scene-bg" src="assets/img/room.webp" alt="" />
        <div class="scene-shade"></div>
        <div class="scene-empty">
          <div class="big">아직 방이 비어 있어요</div>
          <div class="small muted">50종 중 한 친구를 입양하고<br/>기록할 때마다 같이 자라요.</div>
          <button class="btn primary" data-act="openAdopt">친구 입양하기</button>
        </div>
      </div>`;

    return `
      ${scene}

      <div class="quick">
        <button data-act="water"><img src="${ico('water')}" alt="" /><b>물 +200</b>${Math.round(t.water / 200)}잔</button>
        <button data-act="goFood"><img src="${ico('meal')}" alt="" /><b>식단</b>${t.foodCount}개</button>
        <button data-act="goWorkout"><img src="${ico('workout')}" alt="" /><b>운동</b>${t.workoutMin}분</button>
        <button data-act="weightSheet"><img src="${ico('scale')}" alt="" /><b>체중</b>${P.lastWeight() ? P.lastWeight().toFixed(1) : '-'}kg</button>
        <button data-act="conditionSheet"><img src="${ico('target')}" alt="" /><b>컨디션</b>${P.day().condition.saved ? '완료' : '체크'}</button>
      </div>

      <div class="phase-banner">
        <div class="phase-badge ${ph.tone}">${ph.label}<br/>D+${cd == null ? '-' : cd}</div>
        <div class="phase-main">
          <div class="t">${ph.label} · ${cd == null ? '주기를 설정해 주세요' : '주기 ' + cd + '일차'}</div>
          <div class="s">${np.days != null ? '다음 생리까지 D-' + np.days + ' · ' : ''}목표 ${fmt(target)}kcal</div>
        </div>
        <div class="phase-go" data-act="navCycle">주기표 ›</div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('chart')}" alt="" />오늘 먹은 것 <span class="more"><b>${fmt(t.kcal)}</b> / ${fmt(target)} kcal</span></div>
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

      <div class="card">
        <div class="card-title"><img src="${ico('sparkle')}" alt="" />오늘의 코치 <span class="more">${ph.label}</span></div>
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

      <div class="foot">PAWS · 포우즈 — 하루 한 장, 같이 자라는 다이어리</div>
    `;
  }

  /* ══ 주기 ════════════════════════════════════════════ */
  function viewCycle() {
    const S = P.state;
    const ph = P.currentPhase();
    const cd = P.cycleDay();
    const np = P.nextPeriod();
    const fw = P.fertileWindow();
    const ovu = P.ovulationDay();

    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    const cur = state.cycleCursor;
    const y = cur.getFullYear(), m = cur.getMonth();
    const first = new Date(y, m, 1);
    const startDow = first.getDay();
    const daysIn = new Date(y, m + 1, 0).getDate();
    const prevDays = new Date(y, m, 0).getDate();
    let cells = '';
    for (let i = 0; i < startDow; i++) {
      cells += `<div class="cal-cell dim">${prevDays - startDow + 1 + i}</div>`;
    }
    for (let d = 1; d <= daysIn; d++) {
      const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const meta = P.dateMeta(iso);
      const rec = S.days[iso];
      const hasRec = rec && ((rec.water || 0) > 0 || (rec.foods || []).length || (rec.workouts || []).length || rec.weight != null || (rec.condition && rec.condition.saved));
      let cls = 'cal-cell';
      if (meta.period) cls += ' period';
      else if (meta.fertile) cls += ' fertile';
      if (meta.cd === ovu && meta.fertile) cls += ' ovu';
      if (iso === P.todayISO()) cls += ' today';
      cells += `<div class="${cls}">${d}${hasRec ? '<span class="dot"></span>' : ''}</div>`;
    }
    const tail = (7 - ((startDow + daysIn) % 7)) % 7;
    for (let i = 1; i <= tail; i++) cells += `<div class="cal-cell dim">${i}</div>`;

    const phaseChips = Object.values(P.PHASES).map(p => `
      <div class="card flat" style="padding:10px 11px;border-color:${p.key === ph.key ? 'var(--pink-2)' : 'var(--line)'};background:${p.key === ph.key ? '#fff5f8' : '#fffaf2'}">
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
          <div>
            <div class="row" style="gap:6px">
              <span class="phase-badge ${ph.tone}" style="width:40px;height:40px;font-size:9px">${ph.short}</span>
              <div>
                <div class="bold" style="font-size:15px">${ph.label}</div>
                <div class="tiny muted">${cd == null ? '시작일을 입력해 주세요' : '주기 ' + cd + '일차 · ' + ph.dayLabel}</div>
              </div>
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
            <button data-act="calNext" aria-label="다음 달">›</button>
          </div>
        </div>
        <div class="cal-grid">
          ${weekdays.map((w, i) => `<div class="cal-dow" style="color:${i === 0 ? '#d98ca4' : i === 6 ? '#7aa8c9' : 'var(--muted)'}">${w}</div>`).join('')}
          ${cells}
        </div>
        <div class="legend">
          <span><i style="background:#ffe1ea"></i>생리 예측</span>
          <span><i style="background:#eee6fb"></i>가임기</span>
          <span><i style="background:#d9c9f5"></i>배란</span>
          <span><i style="background:var(--mint-2);border-radius:50%"></i>기록 있음</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('calendar')}" alt="" />주기 설정</div>
        <div class="field">
          <label for="lastStart">마지막 시작일</label>
          <input type="date" id="lastStart" value="${S.cycle.lastStart}" max="${P.todayISO()}" data-change="lastStart" />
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

  /* ══ 운동 ════════════════════════════════════════════ */
  function conditionHTML(compact) {
    const d = P.day();
    const c = d.condition;
    const sym = window.SYMPTOMS.map(s => `<button class="chip ${c.symptoms.includes(s.key) ? 'on' : ''}" data-act="toggleSym" data-key="${s.key}">${s.label}</button>`).join('');
    const area = window.AREAS.map(a => `<button class="chip mint ${c.areas.includes(a.key) ? 'on' : ''}" data-act="toggleArea" data-key="${a.key}">${a.label}</button>`).join('');
    return `
      <div class="chips">${sym}</div>
      <div class="chip-label">불편한 부위</div>
      <div class="chips">${area}</div>
      ${compact ? '' : `<button class="btn primary block" style="margin-top:11px" data-act="saveCondition">오늘 컨디션 저장</button>`}`;
  }

  function viewWorkout() {
    const S = P.state;
    const d = P.day();
    const c = d.condition;
    const ph = P.currentPhase();
    const { ok, ex } = P.filterRoutines(c, ph.key);
    const list = state.cat === 'all' ? ok : ok.filter(r => r.cat === state.cat);
    const catLabel = (k) => (window.CATS.find(x => x.key === k) || {}).label || '';

    const cards = list.map(r => `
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
            ${(c.areas.some(a => (r.helps || []).includes(a)) || (c.symptoms.includes('swelling') && r.focus === '다리')) ? '<span class="hl">오늘 도움</span>' : ''}
          </div>
        </div>
        <button class="go" data-act="startRoutine" data-id="${r.id}" aria-label="${esc(r.name)} 시작">▶</button>
      </div>`).join('');

    const reasonLines = ex.slice(0, 12).map(e => `<li><b>${esc(e.r.name)}</b> · ${esc(e.reason)}</li>`).join('');

    return `
      <div class="card">
        <div class="card-title"><img src="${ico('target')}" alt="" />오늘 컨디션 체크
          <span class="more">${c.saved ? '<b>저장됨</b>' : '선택'}</span></div>
        <div class="small muted" style="margin-bottom:8px">증상과 아픈 부위를 체크하면 아래 루틴이 자동으로 바뀌어요.</div>
        ${conditionHTML(false)}
      </div>

      <div class="safety">
        <img src="${ico('sparkle')}" alt="" />
        <div>${c.areas.length || c.symptoms.length
          ? `오늘 체크한 <b>${[...c.areas.map(a => (window.AREAS.find(x => x.key === a) || {}).label), ...c.symptoms.map(s => (window.SYMPTOMS.find(x => x.key === s) || {}).label)].filter(Boolean).join('·')}</b> 때문에 ${ex.length}개 루틴을 뺐어요. 남은 ${ok.length}개 중에서 골라보세요.`
          : '체크한 조건이 없어 전체 루틴을 보여드려요. 컨디션을 체크하면 더 안전한 루틴만 남겨요.'}</div>
      </div>

      <div class="filter-scroll">
        ${window.CATS.map(cat => `<button class="filter-chip ${state.cat === cat.key ? 'on' : ''}" data-act="catFilter" data-key="${cat.key}">${cat.label}</button>`).join('')}
      </div>

      <div>${cards || `<div class="card center small muted">이 카테고리에는 지금 조건에서 추천할 루틴이 없어요.<br/>컨디션을 바꾸거나 다른 카테고리를 봐주세요.</div>`}</div>

      ${ex.length ? `<details class="excluded"><summary>오늘 제외된 루틴 ${ex.length}개 · 이유 보기</summary><ul>${reasonLines}</ul></details>` : ''}

      <div class="card tight">
        <div class="row" style="gap:7px"><img src="${ico('clock')}" alt="" style="width:15px;height:15px;image-rendering:pixelated" /><div class="tiny muted">루틴을 끝내면 소모 칼로리와 펫 경험치가 자동으로 기록돼요.</div></div>
      </div>
    `;
  }

  /* ══ 식단/기록 ═══════════════════════════════════════ */
  function foodResults() {
    const q = state.foodQuery.trim();
    if (!q) return '';
    const hits = window.FOODS.filter(f => f.name.includes(q) || f.tags.includes(q)).slice(0, 8);
    if (!hits.length) return `<div class="empty">'${esc(q)}' 검색 결과가 없어요. 직접 입력으로 추가해 주세요.</div>`;
    return `<div class="search-results">${hits.map(f => `
      <button class="food-hit" data-act="addFood" data-name="${esc(f.name)}" data-kcal="${f.kcal}" data-carb="${f.carb}" data-protein="${f.protein}" data-fat="${f.fat}" data-serving="${esc(f.serving)}">
        <span class="nm">${esc(f.name)}<small>${esc(f.serving)} · 탄 ${f.carb} 단 ${f.protein} 지 ${f.fat}</small></span>
        <span class="kc">${f.kcal}kcal</span><span class="plus">+</span>
      </button>`).join('')}</div>`;
  }

  function weightGraph() {
    const data = P.weightSeries(30);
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
    const d = P.day();
    const t = P.totals();
    const target = P.targetKcal();
    const mac = P.macros(target);
    const hasKey = !!(S.settings.geminiKey || '').trim();
    const cups = Math.min(9, Math.round((t.water || 0) / 200));
    const w = P.lastWeight();

    const logs = d.foods.length ? d.foods.slice().reverse().map(f => `
      <div class="log-item">
        <div class="nm">${esc(f.name)}<small>${esc(f.serving || '1인분')} · 탄 ${Math.round(f.carb || 0)} 단 ${Math.round(f.protein || 0)} 지 ${Math.round(f.fat || 0)}</small></div>
        <div class="kc">${fmt(f.kcal)}</div>
        <button class="del" data-act="delFood" data-at="${f.at}" aria-label="삭제">✕</button>
      </div>`).join('') : `<div class="empty">아직 기록한 음식이 없어요.</div>`;

    return `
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
        <div class="card-title"><img src="${ico('chart')}" alt="" />오늘 합계 <span class="more"><b>${fmt(t.kcal)}</b> / ${fmt(target)} kcal</span></div>
        <div class="bar"><i style="width:${Math.min(100, (t.kcal / target) * 100)}%"></i></div>
        <div class="macro-row">
          <div class="macro"><div class="m">탄수화물</div><div class="v">${Math.round(t.carb)}<span> / ${mac.carb}g</span></div></div>
          <div class="macro"><div class="m">단백질</div><div class="v">${Math.round(t.protein)}<span> / ${mac.protein}g</span></div></div>
          <div class="macro"><div class="m">지방</div><div class="v">${Math.round(t.fat)}<span> / ${mac.fat}g</span></div></div>
        </div>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('food')}" alt="" />음식 추가 <span class="more">${window.FOODS.length}종 빠른 검색</span></div>
        <input class="input" id="foodSearch" type="search" placeholder="예: 김밥, 닭가슴살, 라떼" value="${esc(state.foodQuery)}" />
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
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('scale')}" alt="" />체중 <span class="more">${w ? '<b>' + w.toFixed(1) + '</b>kg' : '기록 없음'}</span></div>
        ${weightGraph()}
        <button class="btn mint block sm" style="margin-top:8px" data-act="weightSheet">오늘 체중 기록</button>
      </div>

      <div class="card">
        <div class="card-title"><img src="${ico('meal')}" alt="" />오늘 먹은 것 <span class="more">${d.foods.length}개</span></div>
        ${logs}
      </div>
    `;
  }

  /* ══ 도감 ════════════════════════════════════════════ */
  function viewBook() {
    const S = P.state;
    const pet = S.pet;
    const lv = pet ? P.levelOf(pet.exp) : 0;
    const lg = pet ? P.levelProgress(pet.exp) : null;
    const stage = pet ? P.petStage() : 0;
    const albumIds = S.album.map(a => a.id);

    const petCard = pet ? `
      <div class="card">
        <div class="pet-card">
          <div class="shot"><img src="${petImg(pet.id, stage)}" alt="${esc(petName())}" /></div>
          <div class="info">
            <div class="nm">${esc(petName())}</div>
            <div class="sub">${esc(P.petOf(pet.id).ko)} · Lv.${lv} · ${P.petDays()}일째</div>
            <div class="xp"><i style="width:${Math.round(lg.pct * 100)}%"></i></div>
            <div class="pet-stats"><span>경험치 <b>${fmt(pet.exp)}</b></span><span>기록 <b>${pet.records || 0}</b>회</span>${lv < 10 ? `<span>다음까지 <b>${lg.need}</b></span>` : '<span class="pill pink">졸업 가능</span>'}</div>
          </div>
        </div>
        <div class="divider"></div>
        ${lv >= 10
          ? `<button class="btn primary block" data-act="graduate">졸업 앨범에 남기기</button><div class="note center" style="margin-top:6px">졸업하면 새 친구를 입양할 수 있어요. 기록은 앨범에 남아요.</div>`
          : `<div class="note center">Lv.10이 되면 완성체로 졸업할 수 있어요. 완성체는 도감 카드에 ★로 표시돼요.</div>`}
      </div>` : `
      <div class="card center">
        <div class="bold" style="font-size:14px">지금은 빈 방이에요</div>
        <div class="small muted" style="margin:4px 0 10px">50종 중 한 친구를 골라 다시 시작해요.</div>
        <button class="btn primary" data-act="openAdopt">새 친구 입양하기</button>
      </div>`;

    const album = S.album.length ? `
      <div class="card">
        <div class="card-title"><img src="${ico('medal')}" alt="" />졸업 앨범 <span class="more">${S.album.length}마리</span></div>
        ${S.album.slice().reverse().map(a => `
          <div class="album-row">
            <img src="${thumb(a.id)}" alt="" />
            <div class="nm">${esc(a.nick || P.petOf(a.id).ko)}<small>${esc(P.petOf(a.id).ko)} · ${a.adoptedAt.slice(5).replace('-', '/')} ~ ${a.graduatedAt.slice(5).replace('-', '/')}</small></div>
            <div class="tiny muted">${a.days}일 · ${a.records}회</div>
          </div>`).join('')}
      </div>` : '';

    const dex = window.PETS.map(p => {
      const seen = S.seen.includes(p.id);
      return `<button class="dex ${seen ? '' : 'locked'} ${albumIds.includes(p.id) ? 'album' : ''}" data-act="petDetail" data-id="${p.id}">
        <img src="${thumb(p.id)}" alt="${esc(p.ko)}" />
        <div class="nm">${seen ? esc(p.ko) : '???'}</div>
      </button>`;
    }).join('');

    return `
      ${petCard}
      ${album}
      <div class="card">
        <div class="card-title"><img src="${ico('book')}" alt="" />50종 도감 <span class="more">${S.seen.length} / 50 발견</span></div>
        <div class="dex-grid">${dex}</div>
        <div class="note" style="margin-top:10px">친구를 눌러 1→2→3단계 진화 모습을 미리 볼 수 있어요. 미리보기는 기록에 영향을 주지 않아요.</div>
      </div>
      <div class="foot">© 2026 서승혜 · All rights reserved</div>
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
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    modal.hidden = true;
    modal.innerHTML = '';
    document.body.style.overflow = '';
  }

  function weightSheet() {
    const d = P.day();
    const last = P.lastWeight();
    openSheet('체중 기록', `
      <div class="card">
        <div class="field"><label for="wIn">오늘 체중</label><input id="wIn" type="number" inputmode="decimal" step="0.1" min="25" max="200" placeholder="${last ? last.toFixed(1) : '55.0'}" value="${d.weight != null ? d.weight : ''}" /><span class="small muted">kg</span></div>
      </div>
      <button class="btn primary block" data-act="saveWeight" style="margin-top:10px">저장</button>
      <div class="note center" style="margin-top:8px">아침 공복에 재면 가장 일정해요. 기록하면 펫이 경험치를 받아요.</div>
    `);
  }

  function conditionSheet() {
    openSheet('오늘 컨디션', `
      ${conditionHTML(false)}
      <div class="note" style="margin-top:10px">체크한 내용은 운동 루틴 추천에 바로 반영돼요. 통증이 심하면 운동보다 진료를 먼저 생각해 주세요.</div>
    `);
  }

  function customFoodSheet() {
    openSheet('음식 직접 입력', `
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
      <div class="row" style="gap:6px;margin-bottom:9px"><img src="${ico('sparkle')}" alt="" style="width:16px;height:16px;image-rendering:pixelated" /><div class="small muted">AI 추정값이에요. 맞는지 확인하고 칼로리만 고쳐도 돼요.</div></div>
      ${items}
      ${result.note ? `<div class="note">${esc(result.note)}</div>` : ''}
      <button class="btn primary block" data-act="savePhotoFoods" style="margin-top:10px">이 내용으로 기록</button>
      <button class="btn ghost block sm" data-act="closeSheet" style="margin-top:5px">취소</button>
    `);
  }

  function petDetailSheet(id) {
    const p = P.petOf(id);
    const S = P.state;
    const seen = S.seen.includes(id);
    const album = S.album.filter(a => a.id === id);
    const cur = S.pet && S.pet.id === id;
    const stages = [1, 2, 3].map(s => `
      <div class="stage-cell ${cur && P.petStage() === s ? 'now' : ''}">
        <img src="${petImg(id, s)}" alt="" />
        <div class="lb">${['아기', '성장기', '완성체'][s - 1]}</div>
      </div>`).join('');
    openSheet(p.ko, `
      <div class="stage-strip">${stages}</div>
      <div class="note" style="margin-top:10px">${esc(p.blurb)}</div>
      <div class="row" style="margin-top:9px;gap:5px">
        ${seen ? '<span class="pill mint">발견함</span>' : '<span class="pill">미발견</span>'}
        ${album.length ? '<span class="pill butter">졸업 ' + album.length + '회</span>' : ''}
        ${cur ? '<span class="pill pink">함께하는 중</span>' : ''}
      </div>
      ${!S.pet ? `<button class="btn primary block" data-act="adopt" data-id="${id}" style="margin-top:12px">이 친구 입양하기</button>` : ''}
      <div class="note center" style="margin-top:9px">미리보기로 진화 모습을 봐도 경험치나 기록은 변하지 않아요.</div>
    `);
  }

  function adoptSheet() {
    const S = P.state;
    const pool = window.STARTERS.filter(id => !S.seen.includes(id));
    const base = (pool.length ? pool : window.STARTERS).slice();
    const picks = [];
    while (picks.length < 3 && base.length) {
      picks.push(base.splice(Math.floor(Math.random() * base.length), 1)[0]);
    }
    const cards = picks.map((id, i) => `
      <button class="onb-pet ${i === 0 ? 'on' : ''}" data-act="pickStarter" data-id="${id}">
        <img src="${thumb(id)}" alt="" /><div class="nm">${esc(P.petOf(id).ko)}</div>
      </button>`).join('');
    openSheet('새 친구 입양', `
      ${state.onboarding ? `<div class="onb-hero"><div class="logo">PAWS</div><div class="sub">50종 도트펫과 함께하는 생리주기 다이어트</div></div>` : ''}
      <div class="small muted" style="margin-bottom:6px">마음에 드는 친구를 골라 주세요.</div>
      <div class="onb-pets" id="adoptPicks">${cards}</div>
      <div class="field"><label for="petNick">이름</label><input id="petNick" type="text" maxlength="10" placeholder="예: 몽이" /></div>
      <div class="field"><label for="onbStart">마지막 생리 시작일</label><input type="date" id="onbStart" value="${P.state.cycle.lastStart}" max="${P.todayISO()}" /></div>
      <div class="note" style="margin:6px 0 0">주기를 알면 오늘 단계에 맞는 칼로리와 운동을 골라드려요. 나중에 주기 탭에서 바꿀 수 있어요.</div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn" data-act="reroll">다른 친구</button>
        <button class="btn primary" data-act="confirmAdopt">함께 시작</button>
      </div>
      <div class="note center" style="margin-top:9px">기록할 때마다 경험치가 쌓여 아기 → 성장기 → 완성체로 자라요.</div>
    `);
    state.adoptPick = picks[0];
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

      <div class="note center">PAWS v1.0 · 생리주기 다이어트 펫 다이어리<br/>© 2026 서승혜 · All rights reserved</div>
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
    const r = window.ROUTINES.find(x => x.id === id);
    if (!r) return;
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
              <div>펫 경험치<b>+${t.exp}</b></div>
              <div>운동 시간<b>${t.r.min}분</b></div>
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
            <div class="ring-time"><div class="t">${mmss(t.paused ? t.left : t.left)}</div><div class="s">${t.paused ? '일시정지' : '남은 시간'}</div></div>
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
    const res = P.completeWorkout(t.r, 1);
    t.kcal = res.kcal; t.exp = res.exp;
    paintTimer();
    beep(920);
  }

  function stopTimer() {
    const t = state.timer;
    if (!t) return;
    clearInterval(t.id);
    const ratio = t.total ? t.elapsed / t.total : 0;
    if (ratio >= 0.2) {
      const res = P.completeWorkout(t.r, ratio);
      toast(Math.round(ratio * 100) + '% 진행한 만큼 기록했어요 · ' + res.kcal + 'kcal');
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
    if (!silent) toast('운동 기록 완료! 펫이 기뻐해요');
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
      search.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') e.preventDefault();
      });
    }
    const photo = document.getElementById('photoInput');
    if (photo) {
      photo.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) handlePhoto(f);
        e.target.value = '';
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
          } catch (err) { toast('불러오지 못했어요. PAWS 백업 파일인지 확인해 주세요'); }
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
      case 'goFood': state.tab = 'food'; document.querySelectorAll('.tab').forEach(b => b.classList.toggle('is-on', b.dataset.nav === 'food')); render(); break;
      case 'goWorkout': state.tab = 'workout'; document.querySelectorAll('.tab').forEach(b => b.classList.toggle('is-on', b.dataset.nav === 'workout')); render(); break;

      case 'water': { const r = P.addWater(200); render(); expResult(r); toast('물 200ml 추가'); break; }
      case 'waterMinus': { P.addWater(-200); P.save(); render(); break; }

      case 'petTap': {
        const pet = S.pet; if (!pet) break;
        pet.happy = Math.min(100, (pet.happy || 60) + 1);
        P.save();
        const wrap = document.getElementById('petWrap');
        if (wrap) {
          wrap.classList.add('happy');
          setTimeout(() => wrap.classList.remove('happy'), 1000);
        }
        const scene = document.getElementById('scene');
        if (scene) {
          for (let i = 0; i < 3; i++) {
            const h = document.createElement('span');
            h.className = 'heart-pop';
            h.textContent = '♥';
            h.style.left = (38 + Math.random() * 30) + '%';
            h.style.bottom = (42 + Math.random() * 18) + '%';
            h.style.animationDelay = (i * 0.12) + 's';
            scene.appendChild(h);
            setTimeout(() => h.remove(), 1200);
          }
        }
        break;
      }

      case 'conditionSheet': conditionSheet(); break;
      case 'weightSheet': weightSheet(); break;
      case 'saveWeight': {
        const v = parseFloat((document.getElementById('wIn') || {}).value);
        if (!v || v < 25 || v > 200) { toast('체중을 정확히 입력해 주세요'); break; }
        const r = P.setWeight(Math.round(v * 10) / 10);
        closeSheet(); render(); expResult(r); toast('체중 ' + v.toFixed(1) + 'kg 저장');
        break;
      }

      case 'toggleSym': {
        const key = el.dataset.key;
        const c = P.day().condition;
        c.symptoms = c.symptoms.includes(key) ? c.symptoms.filter(x => x !== key) : c.symptoms.concat(key);
        P.save();
        if (modal.hidden) render(); else conditionSheet();
        break;
      }
      case 'toggleArea': {
        const key = el.dataset.key;
        const c = P.day().condition;
        c.areas = c.areas.includes(key) ? c.areas.filter(x => x !== key) : c.areas.concat(key);
        P.save();
        if (modal.hidden) render(); else conditionSheet();
        break;
      }
      case 'saveCondition': {
        const c = P.day().condition;
        const r = P.setCondition(c.symptoms, c.areas);
        closeSheet(); render(); expResult(r); toast('오늘 컨디션을 저장했어요');
        break;
      }

      case 'catFilter': state.cat = el.dataset.key; render(); break;
      case 'startRoutine': startRoutine(el.dataset.id); break;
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

      case 'calPrev': state.cycleCursor = new Date(state.cycleCursor.getFullYear(), state.cycleCursor.getMonth() - 1, 1); render(); break;
      case 'calNext': state.cycleCursor = new Date(state.cycleCursor.getFullYear(), state.cycleCursor.getMonth() + 1, 1); render(); break;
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
        P.save(); render(); toast('목표 ' + fmt(S.profile.baseKcal) + 'kcal');
        break;
      }
      case 'waterGoal': {
        S.goal.water = Math.min(4000, Math.max(600, S.goal.water + Number(el.dataset.delta)));
        P.save(); render(); break;
      }
      case 'periodToday': {
        S.cycle.lastStart = P.todayISO(); P.save(); render(); toast('오늘부터 새 주기로 계산해요');
        break;
      }

      case 'addFood': {
        const r = P.recordFood({
          name: el.dataset.name, serving: el.dataset.serving,
          kcal: +el.dataset.kcal, carb: +el.dataset.carb, protein: +el.dataset.protein, fat: +el.dataset.fat
        });
        state.foodQuery = '';
        render(); expResult(r); toast(el.dataset.name + ' ' + el.dataset.kcal + 'kcal 기록');
        break;
      }
      case 'delFood': P.removeFood(Number(el.dataset.at)); render(); toast('기록을 지웠어요'); break;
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
        });
        closeSheet(); render(); expResult(r); toast('기록에 추가했어요');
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
        res.foods.forEach((f, i) => {
          const v = parseFloat((document.getElementById('pk' + i) || {}).value);
          const kcal = Number.isFinite(v) ? Math.round(v) : f.kcal;
          P.recordFood({ name: f.name, serving: f.serving, kcal, carb: f.carb, protein: f.protein, fat: f.fat });
        });
        state.pendingPhoto = null;
        closeSheet(); render(); toast(res.foods.length + '개 음식을 기록했어요');
        break;
      }

      case 'petDetail': petDetailSheet(el.dataset.id); break;
      case 'openAdopt': state.onboarding = !S.pet && S.seen.length === 0; adoptSheet(); break;
      case 'adopt': {
        P.adopt(el.dataset.id, '');
        closeSheet(); render(); toast('새 친구와 함께 시작해요!');
        break;
      }
      case 'pickStarter': {
        state.adoptPick = el.dataset.id;
        document.querySelectorAll('#adoptPicks .onb-pet').forEach(b => b.classList.toggle('on', b.dataset.id === state.adoptPick));
        break;
      }
      case 'reroll': {
        const pool = window.STARTERS.filter(id => id !== state.adoptPick);
        const picks = [];
        while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
        const box = document.getElementById('adoptPicks');
        if (box) {
          box.innerHTML = picks.map((id, i) => `<button class="onb-pet ${i === 0 ? 'on' : ''}" data-act="pickStarter" data-id="${id}"><img src="${thumb(id)}" alt="" /><div class="nm">${esc(P.petOf(id).ko)}</div></button>`).join('');
          state.adoptPick = picks[0];
        }
        break;
      }
      case 'confirmAdopt': {
        const nick = ((document.getElementById('petNick') || {}).value || '').trim();
        const start = (document.getElementById('onbStart') || {}).value;
        if (start) { S.cycle.lastStart = start; }
        P.adopt(state.adoptPick, nick);
        closeSheet(); render();
        toast(nick ? nick + '와 함께 시작해요!' : '새 친구와 함께 시작해요!');
        break;
      }
      case 'graduate': {
        if (!P.canGraduate()) { toast('Lv.10이 되면 졸업할 수 있어요'); break; }
        if (!confirm('졸업 앨범에 남기고 새 친구를 맞이할까요?\n기록과 함께한 날은 앨범에 남아요.')) break;
        P.graduate(); render(); nav('book'); toast('졸업 앨범에 남겼어요 🎓');
        break;
      }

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
        a.download = 'paws-backup-' + P.todayISO() + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        toast('백업 파일을 저장했어요');
        break;
      }
      case 'import': { const i = document.getElementById('importInput'); if (i) i.click(); break; }
      case 'reset': {
        if (!confirm('모든 기록·펫·앨범을 지울까요?\n되돌릴 수 없어요. 먼저 JSON으로 백업해 두는 걸 권해요.')) break;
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
        P.state.cycle.lastStart = el.value;
        P.save(); render(); toast('주기 시작일을 바꿨어요');
      }
    }
  });

  document.getElementById('btnSettings').addEventListener('click', () => settingsSheet());
  document.getElementById('streakChip').addEventListener('click', () => {
    toast(P.streak() ? '오늘까지 ' + P.streak() + '일 연속 기록 중이에요!' : '오늘 첫 기록을 남겨보세요');
  });

  /* ── 시작 ───────────────────────────────────────────── */
  P.petTick();
  render();
  if (!P.state.pet && P.state.seen.length === 0) {
    state.onboarding = true;
    setTimeout(() => adoptSheet(), 320);
  }
  setInterval(() => { P.petTick(); updateStreak(); }, 60000);
})();
