/* IPL Lite Pro v6 (Part 1/3) — Live Broadcast, Stadiums, 30s Walk-In Break, Lineup Strip & Autoplay Director Mode */

const TEAM_VENUES = {
  MI:   { stadium: 'Wankhede Stadium', city: 'Mumbai', defaultPitch: 'Batting Paradise' },
  CSK:  { stadium: 'M. A. Chidambaram Stadium', city: 'Chennai', defaultPitch: 'Spin-Friendly' },
  RCB:  { stadium: 'M. Chinnaswamy Stadium', city: 'Bengaluru', defaultPitch: 'Batting Paradise' },
  KKR:  { stadium: 'Eden Gardens', city: 'Kolkata', defaultPitch: 'Balanced Surface' },
  SRH:  { stadium: 'Rajiv Gandhi Intl. Stadium', city: 'Hyderabad', defaultPitch: 'Batting Paradise' },
  GT:   { stadium: 'Narendra Modi Stadium', city: 'Ahmedabad', defaultPitch: 'Balanced Surface' },
  DC:   { stadium: 'Arun Jaitley Stadium', city: 'New Delhi', defaultPitch: 'Batting Paradise' },
  RR:   { stadium: 'Sawai Mansingh Stadium', city: 'Jaipur', defaultPitch: 'Spin-Friendly' },
  PBKS: { stadium: 'Maharaja Yadavindra Singh Stadium', city: 'Mullanpur', defaultPitch: 'Seam Movement' },
  LSG:  { stadium: 'Ekana Cricket Stadium', city: 'Lucknow', defaultPitch: 'Spin-Friendly' }
};

const PITCH_PROFILES = {
  'Batting Paradise': { icon: '🔥', par: 192, desc: 'Flat deck & fast outfield — batters can trust the bounce and clear the ropes.' },
  'Spin-Friendly':    { icon: '🌀', par: 162, desc: 'Dry surface with grip and turn — spinners will dictate the middle overs.' },
  'Seam Movement':    { icon: '⚡', par: 168, desc: 'Fresh grass & carry early — pacers will get movement with the new ball.' },
  'Balanced Surface': { icon: '⚖️', par: 176, desc: 'True bounce with help for both pace and stroke-makers — even contest.' }
};

let walkInContinueFn = null;
let autoDraft = null;

function getVenueForMatch(m) {
  if (m && m.venue) return m.venue;
  if (m && m.stage && m.stage !== 'League') {
    const finalsMap = { 'Qualifier 1': 'GT', 'Eliminator': 'MI', 'Qualifier 2': 'KKR', 'Final': 'GT' };
    return TEAM_VENUES[finalsMap[m.stage] || 'GT'];
  }
  return TEAM_VENUES[m && m.t1] || { stadium: 'IPL Neutral Arena', city: 'India', defaultPitch: 'Balanced Surface' };
}

function rollPitchForVenue(venue) {
  const keys = Object.keys(PITCH_PROFILES);
  const type = Math.random() < 0.65 && PITCH_PROFILES[venue.defaultPitch]
    ? venue.defaultPitch
    : keys[Math.floor(Math.random() * keys.length)];
  return { type, ...PITCH_PROFILES[type] };
}

function getOrderedTeams(m) {
  if (m && m.innings && m.innings.length > 0 && m.innings[0].batId) {
    return [m.innings[0].batId, m.innings[0].bowlId];
  }
  return [m.t1, m.t2];
}

function fmtWinMargin(shortId, type, margin) {
  if (type === 'wickets') return `${shortId} won by ${margin} ${margin === 1 ? 'wicket' : 'wickets'}`;
  return `${shortId} won by ${margin} ${margin === 1 ? 'run' : 'runs'}`;
}

/* Fix any existing singular wording typos like "1 wickets" or "1 runs" */
function fixSingularResults() {
  (state.seasons || []).forEach(s => {
    [...(s.matches || []), ...(s.playoffs || [])].forEach(m => {
      if (m.resultText) {
        m.resultText = m.resultText.replace(/\bby 1 wickets\b/g, 'by 1 wicket').replace(/\bby 1 runs\b/g, 'by 1 run');
      }
    });
  });
}

/* Pitch-Aware Win Probability */
calcWinProb = function(m, inn) {
  const par = (m && m.pitch && m.pitch.par) ? m.pitch.par : 174;
  if (m.innings.length === 1) {
    const proj = inn.legalBalls > 0 ? (inn.runs / inn.legalBalls) * 120 - inn.wkts * 4 : par;
    const batP = Math.max(15, Math.min(85, Math.round(50 + (proj - par) * 0.65)));
    return { batId: inn.batId, bowlId: inn.bowlId, batP, bowlP: 100 - batP };
  } else {
    const target = m.innings[0].runs + 1, need = Math.max(0, target - inn.runs), remB = Math.max(1, 120 - inn.legalBalls);
    if (need === 0) return { batId: inn.batId, bowlId: inn.bowlId, batP: 100, bowlP: 0 };
    if (inn.wkts >= 10) return { batId: inn.batId, bowlId: inn.bowlId, batP: 0, bowlP: 100 };
    const rrr = (need / remB) * 6, wktsLeft = 10 - inn.wkts;
    const parRpo = par / 20;
    const score = 55 + (parRpo + 0.5 - rrr) * 6.5 + (wktsLeft - 5) * 4.5;
    const batP = Math.max(4, Math.min(96, Math.round(score)));
    return { batId: inn.batId, bowlId: inn.bowlId, batP, bowlP: 100 - batP };
  }
};

/* Toss Flow with Stadium & Pitch Report */
const _origOpenTossModalV6 = openTossModal;
openTossModal = function(matchId) {
  const m = findMatch(matchId);
  if (!m) return;
  const venue = getVenueForMatch(m);
  const pitch = m.pitch || rollPitchForVenue(venue);
  _origOpenTossModalV6(matchId);
  if (tossState) {
    tossState.venue = venue;
    tossState.pitch = pitch;
    renderTossFlow();
  }
};

const _origRenderTossFlowV6 = renderTossFlow;
renderTossFlow = function() {
  const ts = tossState;
  if (!ts || ts.step !== 'toss') { _origRenderTossFlowV6(); return; }
  const t1 = getTeam(ts.t1), t2 = getTeam(ts.t2);
  const v = ts.venue || getVenueForMatch({ t1: ts.t1, t2: ts.t2 });
  const p = ts.pitch || rollPitchForVenue(v);
  ts.venue = v; ts.pitch = p;
  openModal(`
    <h3>🪙 Coin Toss: ${t1.short} vs ${t2.short}</h3>
    <div class="intel-box" style="margin-bottom:10px">
      <div class="row">🏟️ <strong>${v.stadium}</strong>, ${v.city}</div>
      <div class="row">${p.icon} <strong>Pitch Report:</strong> ${p.type} (Par ~${p.par})</div>
      <div class="muted" style="margin-top:3px">${p.desc}</div>
      <div style="margin-top:6px">
        <select onchange="tossState.pitch={type:this.value,...PITCH_PROFILES[this.value]};renderTossFlow()" style="width:100%;padding:5px;border-radius:6px;border:1px solid var(--border);background:var(--card);color:var(--text);font-size:11.5px">
          ${Object.keys(PITCH_PROFILES).map(k => `<option value="${k}" ${p.type === k ? 'selected' : ''}>Pitch: ${PITCH_PROFILES[k].icon} ${k} (Par ${PITCH_PROFILES[k].par})</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="muted" style="text-align:center">${t1.name} calls Heads or Tails:</div>
    <div class="coin" id="tossCoin">IPL</div>
    <div class="grid-2" style="margin-top:12px">
      <button class="btn btn-primary" onclick="flipCoin('HEADS')">HEADS</button>
      <button class="btn btn-accent" onclick="flipCoin('TAILS')">TAILS</button>
    </div>
    <button class="btn btn-muted" style="width:100%;margin-top:8px" onclick="sfxClick();closeModal()">Cancel</button>
  `);
};

const _origStartLiveMatchV6 = startLiveMatch;
startLiveMatch = function() {
  const ts = tossState;
  const m = ts ? findMatch(ts.matchId) : null;
  if (m && ts) {
    m.venue = ts.venue || getVenueForMatch(m);
    m.pitch = ts.pitch || rollPitchForVenue(m.venue);
  }
  _origStartLiveMatchV6();
  if (m && m.innings && m.innings[0]) {
    const inn = m.innings[0];
    if (inn.partnerships && inn.partnerships[0]) {
      Object.assign(inn.partnerships[0], { b1R: 0, b1B: 0, b2R: 0, b2B: 0, ex: 0 });
    }
    if (m.venue && m.pitch && inn.commentary && inn.commentary.length) {
      inn.commentary[0] = `🏟️ Live from ${m.venue.stadium} (${m.pitch.icon} ${m.pitch.type})! ` + inn.commentary[0];
    }
    saveState();
    render();
  }
};

/* Scoreboard with "Yet to bat" (Live) & "In the lineup" (Finished) */
buildLiveScorecardHTML = function(m, compact = false) {
  return m.innings.map((inn, idx) => {
    const ex = inn.extrasDetail || { b: 0, lb: 0, wd: inn.extras || 0, nb: 0 };
    const fow = getFoWList(inn);
    const activeBowlers = Object.entries(inn.bowlStats || {}).filter(([pid, bw]) => bw.balls > 0 || bw.r > 0 || bw.w > 0 || pid === inn.bowler);
    const activePship = inn.partnerships && inn.partnerships.length ? inn.partnerships[inn.partnerships.length - 1] : null;

    const xiPool = (m.playingXI && m.playingXI[inn.batId] && m.playingXI[inn.batId].length)
      ? m.playingXI[inn.batId]
      : state.players.filter(p => p.teamId === inn.batId && !p.archived).sort((a, b) => a.order - b.order).slice(0, 11).map(p => p.id);
    const replaced = Array.isArray(m.impactReplaced) ? m.impactReplaced : [];
    const dnbIds = xiPool.filter(pid => !(inn.batStats && inn.batStats[pid]) && !replaced.includes(pid));
    const isLiveInn = (m.status === 'live') && (idx === m.innings.length - 1) && !(m.superOver && m.superOver.active) && inn.legalBalls < 120 && inn.wkts < 10;
    const dnbLabel = isLiveInn ? 'Yet to bat' : 'In the lineup';
    const dnbHtml = dnbIds.length
      ? `<div class="fow-strip" style="margin-top:6px"><strong>${dnbLabel}:</strong> ${dnbIds.map(pid => `<span style="cursor:pointer;text-decoration:underline;text-decoration-style:dotted" onclick="sfxClick();closeModal();navigate('playerProfile',{playerId:'${pid}'})">${getPlayer(pid).name}</span>${impBadge(m, pid)}`).join(', ')}</div>`
      : '';

    return `
      <div class="card" style="margin-bottom:${compact ? '8px' : '12px'};padding:${compact ? '10px' : '14px'}">
        <div class="card-title"><span>${idx === 0 ? '1st' : '2nd'} Inns · ${getTeam(inn.batId).name}</span><span>${inn.runs}/${inn.wkts} (${fmtOv(inn.legalBalls)})</span></div>
        <div class="muted" style="margin-bottom:6px">Extras: <strong>${inn.extras}</strong> (${ex.b} B, ${ex.lb} LB, ${ex.wd} WD, ${ex.nb} NB)${activePship && idx === m.innings.length - 1 ? ` · 🤝 Stand: <strong>${activePship.r} (${activePship.b})</strong>` : ''}</div>
        <div class="table-scroll">
          <table><thead><tr><th>Batsman</th><th class="num">R</th><th class="num">B</th><th class="num">4s</th><th class="num">6s</th><th class="num">SR</th></tr></thead>
          <tbody>${Object.entries(inn.batStats || {}).map(([pid, b]) => `<tr><td style="cursor:pointer" onclick="sfxClick();closeModal();navigate('playerProfile',{playerId:'${pid}'})"><strong>${getPlayer(pid).name}${!b.out && (pid === inn.striker || pid === inn.nonStriker) ? '*' : ''}</strong>${impBadge(m, pid)}<div class="muted" style="font-size:10px">${b.how || 'not out'}</div></td><td class="num"><strong>${b.r}</strong></td><td class="num">${b.b}</td><td class="num">${b.f4}</td><td class="num">${b.f6}</td><td class="num">${b.b ? (b.r * 100 / b.b).toFixed(1) : '0.0'}</td></tr>`).join('')}</tbody></table>
        </div>
        ${dnbHtml}
        ${activeBowlers.length ? `<div class="table-scroll" style="margin-top:8px">
          <table><thead><tr><th>Bowler</th><th class="num">O</th><th class="num">R</th><th class="num">W</th><th class="num">ER</th></tr></thead>
          <tbody>${activeBowlers.map(([pid, bw]) => `<tr><td style="cursor:pointer" onclick="sfxClick();closeModal();navigate('playerProfile',{playerId:'${pid}'})">${getPlayer(pid).name}${impBadge(m, pid)}</td><td class="num">${fmtOv(bw.balls)}</td><td class="num">${bw.r}</td><td class="num"><strong>${bw.w}</strong></td><td class="num">${bw.balls ? (bw.r / (bw.balls / 6)).toFixed(2) : '0.00'}</td></tr>`).join('')}</tbody></table>
        </div>` : ''}
        ${fow.length ? `<div class="fow-strip"><strong>Fall of Wickets:</strong> ${fow.join(', ')}</div>` : ''}
      </div>`;
  }).join('');
};

/* 30-Second Wicket Walk-In Break Modal (TV-Style Outgoing vs Incoming Stats Card) */
function openWicketWalkInModal(matchId, outId, newBatId, outBatStat, afterFn) {
  const m = findMatch(matchId);
  const outP = getPlayer(outId), inP = getPlayer(newBatId);
  const inProf = computeDetailedPlayerProfile(newBatId, 'season');
  const inAvg = inProf.outs > 0 ? (inProf.runs / inProf.outs).toFixed(1) : (inProf.runs > 0 ? inProf.runs.toFixed(1) : '0.0');
  const inSR = inProf.balls > 0 ? (inProf.runs * 100 / inProf.balls).toFixed(1) : '0.0';
  const outSR = outBatStat.b > 0 ? (outBatStat.r * 100 / outBatStat.b).toFixed(1) : '0.0';
  let rem = 30;
  walkInContinueFn = afterFn || (() => {});

  const fmtS = s => `00:${String(Math.max(0, s)).padStart(2, '0')}`;
  openModal(`
    <div style="text-align:center;margin-bottom:4px"><span class="sponsor-pill" style="background:linear-gradient(90deg,#c62828,#ef6c00)">🚶 NEW BATTER WALK-IN</span></div>
    <div class="timer-big" id="walkInTimer">${fmtS(rem)}</div>
    <div class="card" style="padding:10px;margin-bottom:8px;border-left:4px solid var(--red)">
      <div style="font-size:10.5px;font-weight:800;color:var(--red);text-transform:uppercase">OUTGOING BATTER</div>
      <div class="row-between" style="margin-top:2px">
        <strong>${outP.name}${impBadge(m, outId)}</strong>
        <strong>${outBatStat.r} (${outBatStat.b})</strong>
      </div>
      <div class="muted">${outBatStat.how || 'out'} · ${outBatStat.f4} fours, ${outBatStat.f6} sixes · SR ${outSR}</div>
    </div>
    <div class="card" style="padding:10px;margin-bottom:10px;border-left:4px solid var(--green)">
      <div style="font-size:10.5px;font-weight:800;color:var(--green);text-transform:uppercase">WALKING TO THE CREASE</div>
      <div class="row-between" style="margin-top:2px">
        <strong>${inP.name}${impBadge(m, newBatId)}</strong>
        <span class="badge b-blue">${getPersonality(inP.name)}</span>
      </div>
      <div class="grid-3" style="margin-top:8px">
        <div class="stat-box" style="padding:6px"><div class="val" style="font-size:15px">${inProf.runs}</div><div class="lbl">Szn Runs</div></div>
        <div class="stat-box" style="padding:6px"><div class="val" style="font-size:15px">${inAvg}</div><div class="lbl">Avg</div></div>
        <div class="stat-box" style="padding:6px"><div class="val" style="font-size:15px">${inSR}</div><div class="lbl">SR</div></div>
      </div>
      ${inProf.recentForm.length ? `<div class="muted" style="margin-top:6px;text-align:center">Recent Form: <strong>${inProf.recentForm.map(f => `${f.r}${f.out ? '' : '*'}`).join(' · ')}</strong></div>` : '<div class="muted" style="margin-top:6px;text-align:center">First innings this season</div>'}
    </div>
    <button class="btn btn-primary" id="walkInBtn" style="width:100%" onclick="finishWalkInBreak()">🏏 Batter Ready (Skip) →</button>
  `);

  timerInterval = setInterval(() => {
    rem--;
    const el = document.getElementById('walkInTimer');
    if (el) el.textContent = fmtS(rem);
    if (rem <= 0) {
      clearInterval(timerInterval); timerInterval = null;
      sfxTimeout();
      const btn = document.getElementById('walkInBtn');
      if (btn) btn.textContent = '🏏 Batter at the Crease! Resume Play →';
    }
  }, 1000);
}

function finishWalkInBreak() {
  sfxClick();
  const fn = walkInContinueFn;
  walkInContinueFn = null;
  closeModal();
  if (typeof fn === 'function') fn();
}

/* Enhanced Ball Scoring Engine: Tracks Individual Partnership Contributions + 30s Wicket Break + Singular Wording */
applyBall = function(matchId, runVal, wide, nb, byes, lb, wicket, how, fielder, newBatId) {
  const m = findMatch(matchId), inn = m.innings[m.innings.length - 1];
  const legal = !wide && !nb, extraRun = (wide || nb) ? 1 : 0, totalRun = runVal + extraRun;
  const ovBefore = Math.floor(inn.legalBalls / 6);
  const wasFreeHit = !!inn.freeHit;
  if (!inn.extrasDetail) inn.extrasDetail = { b: 0, lb: 0, wd: 0, nb: 0 };
  if (!inn.commentary) inn.commentary = [];
  if (!inn.fow) inn.fow = [];
  if (!inn.bowlStats[inn.bowler]) inn.bowlStats[inn.bowler] = { balls: 0, r: 0, w: 0, m: 0 };

  inn.runs += totalRun;
  if (wide) { inn.extras += totalRun; inn.extrasDetail.wd += totalRun; }
  else if (nb) { inn.extras += 1; inn.extrasDetail.nb += 1; }
  else if (byes) { inn.extras += runVal; inn.extrasDetail.b += runVal; }
  else if (lb) { inn.extras += runVal; inn.extrasDetail.lb += runVal; }

  if (legal) inn.legalBalls++;
  const wasPP = ovBefore < 6, wasDeath = ovBefore >= 15;
  if (wasPP) inn.ppRuns += totalRun;
  if (wasDeath) inn.deathRuns += totalRun;

  const outId = inn.striker;
  const bs = inn.batStats[inn.striker];
  const prevBatRuns = bs.r;
  if (!wide) bs.b++;
  if (!wide && !byes && !lb) { bs.r += runVal; if (runVal === 4) bs.f4++; if (runVal === 6) bs.f6++; }
  const bw = inn.bowlStats[inn.bowler];
  if (legal) bw.balls++;
  if (!byes && !lb) bw.r += totalRun;

  const pship = inn.partnerships[inn.partnerships.length - 1];
  if (pship) {
    pship.r += totalRun;
    if (legal) pship.b++;
    const exPart = wide ? totalRun : nb ? 1 : (byes || lb) ? runVal : 0;
    if (exPart) pship.ex = (pship.ex || 0) + exPart;
    if (!wide && !byes && !lb) {
      if (inn.striker === pship.b1) pship.b1R = (pship.b1R || 0) + runVal;
      else pship.b2R = (pship.b2R || 0) + runVal;
    }
    if (!wide) {
      if (inn.striker === pship.b1) pship.b1B = (pship.b1B || 0) + 1;
      else pship.b2B = (pship.b2B || 0) + 1;
    }
  }

  const bObj = {
    ov: ovBefore + 1, runs: runVal, totalRun, wide, nb, byes, lb, wicket, how, fielder,
    striker: inn.striker, nonStriker: inn.nonStriker, bowler: inn.bowler,
    outPlayer: wicket ? inn.striker : null, newBat: wicket ? newBatId : null,
    wasFreeHit, wasPP, wasDeath
  };
  inn.balls.push(bObj);

  if (nb) inn.freeHit = true;
  else if (legal) inn.freeHit = false;

  const isHatTrick = wicket && how !== 'Run out' && getBowlerHatTrickStreak(inn, inn.bowler) === 3;
  if (isHatTrick) { sfxWicket(); triggerFlash(`🎩 HAT-TRICK!!<div style="font-size:14px;margin-top:4px">${speakName(getPlayer(inn.bowler).name, 'full')}</div>`, 'f-hat'); }
  else if (wicket) { sfxWicket(); triggerFlash(`🔴 OUT!<div style="font-size:14px;margin-top:4px">${speakName(getPlayer(bObj.striker).name, 'full')}</div>`, 'f-wicket'); }
  else if (!wide && !byes && !lb && bs.r >= 100 && prevBatRuns < 100) { sfxBoundary(true); triggerFlash(`💯 CENTURY!<div style="font-size:14px;margin-top:4px">${speakName(getPlayer(bObj.striker).name, 'full')}</div>`, 'f-mile'); }
  else if (!wide && !byes && !lb && bs.r >= 50 && prevBatRuns < 50) { sfxBoundary(true); triggerFlash(`🔥 FIFTY!<div style="font-size:14px;margin-top:4px">${speakName(getPlayer(bObj.striker).name, 'full')}</div>`, 'f-mile'); }
  else if (runVal === 6 && !byes && !lb) { sfxBoundary(true); triggerFlash('🚀 MAXIMUM SIX!', 'f-six'); }
  else if (runVal === 4 && !byes && !lb) { sfxBoundary(false); triggerFlash('💥 FOUR!', 'f-four'); }
  else sfxClick();

  const commLine = generateCommentary(m, inn, bObj, bs, bw, isHatTrick);
  inn.commentary.unshift(commLine);
  speakText(commLine);

  if (wicket) {
    inn.wkts++; if (how !== 'Run out') bw.w++;
    bs.out = true;
    bs.how = how === 'Catch out' ? `c ${fielder || 'Sub'} b ${getPlayer(inn.bowler).name}` : how === 'Stumping' ? `st ${fielder || 'wk'} b ${getPlayer(inn.bowler).name}` : how === 'Run out' ? `Run out (${fielder || 'Sub'})` : `${how} b ${getPlayer(inn.bowler).name}`;
    inn.fow.push({ w: inn.wkts, r: inn.runs, ov: fmtOv(inn.legalBalls), name: cleanName(getPlayer(bObj.striker).name) });
    if (newBatId) {
      inn.striker = newBatId;
      if (!inn.batStats[newBatId]) inn.batStats[newBatId] = { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' };
      inn.partnerships.push({ b1: inn.striker, b2: inn.nonStriker, r: 0, b: 0, b1R: 0, b1B: 0, b2R: 0, b2B: 0, ex: 0 });
    }
  } else if (runVal % 2 === 1) { [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker]; }

  scorerUI = { wide: false, nb: false, byes: false, lb: false, wicket: false };
  const target = m.innings.length === 2 ? m.innings[0].runs + 1 : null;
  const innOver = inn.legalBalls >= 120 || inn.wkts >= 10 || (target !== null && inn.runs >= target);

  if (innOver) {
    if (m.innings.length === 1) {
      const bat2 = inn.bowlId, bowl2 = inn.batId;
      const bXI = (m.playingXI && m.playingXI[bat2]) || state.players.filter(p => p.teamId === bat2 && !p.archived).sort((a, b) => a.order - b.order).map(p => p.id);
      const bwXI = (m.playingXI && m.playingXI[bowl2]) || state.players.filter(p => p.teamId === bowl2 && !p.archived).map(p => p.id);
      const defBowl = bwXI.find(id => isBowlerOrAR(getPlayer(id).name)) || bwXI[bwXI.length - 1];
      m.innings.push({
        batId: bat2, bowlId: bowl2, runs: 0, wkts: 0, legalBalls: 0, extras: 0, extrasDetail: { b: 0, lb: 0, wd: 0, nb: 0 }, ppRuns: 0, deathRuns: 0,
        striker: bXI[0], nonStriker: bXI[1], bowler: defBowl, freeHit: false,
        batStats: { [bXI[0]]: { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' }, [bXI[1]]: { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' } },
        bowlStats: {}, balls: [], fow: [],
        commentary: [`🏏 2nd Innings underway! ${getTeam(bat2).short} need ${inn.runs + 1} to win.`],
        partnerships: [{ b1: bXI[0], b2: bXI[1], r: 0, b: 0, b1R: 0, b1B: 0, b2R: 0, b2B: 0, ex: 0 }], to1Done: false, to2Done: false
      });
      saveState(); render(); startTimerModal(matchId, 'innings', 480); return;
    } else {
      const i1 = m.innings[0], i2 = m.innings[1];
      if (i2.runs === i1.runs) { saveState(); render(); openSuperOverPrompt(matchId); return; }
      m.status = 'completed';
      if (i2.runs > i1.runs) { m.winner = i2.batId; m.resultText = fmtWinMargin(getTeam(i2.batId).short, 'wickets', 10 - i2.wkts); }
      else { m.winner = i1.batId; m.resultText = fmtWinMargin(getTeam(i1.batId).short, 'runs', i1.runs - i2.runs); }
      if (m.winner) sfxCrowdCheer(m.winner);
      advancePlayoffsIfNeeded(m);
      saveState(); navigate('scorecard', { matchId }, false); return;
    }
  }

  const overEnded = legal && inn.legalBalls % 6 === 0;
  let afterWalkIn = null;
  if (overEnded) {
    [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
    const ovDone = inn.legalBalls / 6;
    if (!inn.to1Done && ovDone >= 6 && ovDone <= 9) afterWalkIn = () => openTimeoutPrompt(matchId, 1, ovDone === 9);
    else if (!inn.to2Done && ovDone >= 14 && ovDone <= 16) afterWalkIn = () => openTimeoutPrompt(matchId, 2, ovDone === 16);
    else afterWalkIn = () => openBowlerModal(matchId, false);
  }

  saveState(); render();
  if (wicket && newBatId) {
    openWicketWalkInModal(matchId, outId, newBatId, { ...bs }, afterWalkIn);
  } else if (afterWalkIn) {
    afterWalkIn();
  }
};

/* Keep Partnership Individual Splits Accurate on Undo */
const _origUndoLastBallV6 = undoLastBall;
undoLastBall = function(matchId) {
  const m = findMatch(matchId);
  if (m && !(m.superOver && m.superOver.active)) {
    const inn = m.innings[m.innings.length - 1];
    if (inn && inn.balls && inn.balls.length) {
      const last = inn.balls[inn.balls.length - 1];
      const pIdx = last.wicket ? inn.partnerships.length - 2 : inn.partnerships.length - 1;
      const ps = inn.partnerships[pIdx];
      if (ps && ps.b1R !== undefined) {
        const exPart = last.wide ? last.totalRun : last.nb ? 1 : (last.byes || last.lb) ? last.runs : 0;
        if (exPart) ps.ex = Math.max(0, (ps.ex || 0) - exPart);
        if (!last.wide && !last.byes && !last.lb) {
          if (last.striker === ps.b1) ps.b1R = Math.max(0, (ps.b1R || 0) - last.runs);
          else ps.b2R = Math.max(0, (ps.b2R || 0) - last.runs);
        }
        if (!last.wide) {
          if (last.striker === ps.b1) ps.b1B = Math.max(0, (ps.b1B || 0) - 1);
          else ps.b2B = Math.max(0, (ps.b2B || 0) - 1);
        }
      }
    }
  }
  _origUndoLastBallV6(matchId);
};

/* Live Scorer Upgrade: Venue Pill, Last 5 Ov Momentum Strip & Both-End Milestone Alerts */
const _origRenderScorerV6 = renderScorer;
renderScorer = function(el, matchId) {
  _origRenderScorerV6(el, matchId);
  const m = findMatch(matchId);
  if (!m || (m.superOver && m.superOver.active)) return;
  const inn = m.innings[m.innings.length - 1];
  if (!inn) return;

  // 1. Add Stadium + Pitch & Last 5 Overs strip to top hero card
  const firstCard = el.querySelector('.card');
  if (firstCard) {
    if (m.venue && m.pitch) {
      const vp = document.createElement('div');
      vp.className = 'muted';
      vp.style.cssText = 'font-size:11px;margin-bottom:5px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px';
      vp.innerHTML = `<span>🏟️ ${m.venue.stadium}</span><span>${m.pitch.icon} ${m.pitch.type}</span>`;
      firstCard.insertBefore(vp, firstCard.firstChild);
    }
    let l5r = 0, l5w = 0, l5b = 0;
    for (let i = inn.balls.length - 1; i >= 0 && l5b < 30; i--) {
      const b = inn.balls[i];
      l5r += b.totalRun;
      if (b.wicket) l5w++;
      if (!b.wide && !b.nb) l5b++;
    }
    if (l5b > 0) {
      const strip = document.createElement('div');
      strip.className = 'proj-strip';
      strip.innerHTML = `<span>⚡ <strong>Last ${l5b >= 30 ? '5 Ov' : fmtOv(l5b) + ' Ov'}:</strong> ${l5r}/${l5w}</span><span>RR: <strong>${(l5r / (l5b / 6)).toFixed(2)}</strong></span>`;
      firstCard.appendChild(strip);
    }
  }

  // 2. Non-Striker Milestone Proximity Alert (fixes v5 striker-only gap)
  const nsB = inn.batStats[inn.nonStriker];
  if (nsB && ((nsB.r >= 44 && nsB.r < 50) || (nsB.r >= 92 && nsB.r < 100))) {
    const isHund = nsB.r >= 92;
    const msg = isHund
      ? `💯 ${speakName(getPlayer(inn.nonStriker).name, 'short')} (non-striker) is ${100 - nsB.r} away from a Century!`
      : `🔥 ${speakName(getPlayer(inn.nonStriker).name, 'short')} (non-striker) is ${50 - nsB.r} away from a Fifty!`;
    const alertDiv = document.createElement('div');
    alertDiv.className = 'mile-alert';
    alertDiv.textContent = msg;
    const commBox = el.querySelector('.comm-box');
    if (commBox) el.insertBefore(alertDiv, commBox);
  }
};

/* Dynamic Post-Toss Team Ordering on Matches Screen + Venue Tag + Tappable H2H Pill */
renderMatches = function(el) {
  const s = getSeason();
  document.getElementById('headerTitle').textContent = `${s.formatName || 'Schedule'} (${s.matches.length})`;
  const maxR = Math.max(1, ...s.matches.map(m => m.round || 1));
  if (uiFilter.matchRound !== 'ALL' && Number(uiFilter.matchRound) > maxR) uiFilter.matchRound = 'ALL';
  const list = [...(s.playoffs || []), ...s.matches].filter(m =>
    (uiFilter.matchRound === 'ALL' || String(m.round) === uiFilter.matchRound) &&
    (uiFilter.matchStatus === 'ALL' || m.status === uiFilter.matchStatus)
  );

  el.innerHTML = `
    <div class="card row-between" style="flex-wrap:wrap">
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <select onchange="uiFilter.matchRound=this.value;render()" style="padding:6px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text)"><option value="ALL">All Rounds (${maxR})</option>${Array.from({ length: maxR }, (_, i) => `<option value="${i + 1}" ${uiFilter.matchRound == String(i + 1) ? 'selected' : ''}>Round ${i + 1}</option>`).join('')}</select>
        <select onchange="uiFilter.matchStatus=this.value;render()" style="padding:6px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text)"><option value="ALL">All</option><option value="upcoming" ${uiFilter.matchStatus === 'upcoming' ? 'selected' : ''}>Upcoming</option><option value="completed" ${uiFilter.matchStatus === 'completed' ? 'selected' : ''}>Completed</option></select>
        <button class="btn btn-sm btn-muted" onclick="openManageSeasonModal()">⚙️ Season</button>
      </div>
      <label style="font-size:12px;font-weight:700;display:flex;align-items:center;gap:5px"><input type="checkbox" ${state.autoplayEnabled ? 'checked' : ''} onchange="state.autoplayEnabled=this.checked;saveState();render()"> Enable Autoplay</label>
    </div>
    ${list.map(m => {
      const [topId, botId] = getOrderedTeams(m);
      const i1 = m.innings[0], i2 = m.innings[1];
      const h2h = getTeamH2H(topId, botId);
      const topScore = i1 && i1.batId === topId ? `${i1.runs}/${i1.wkts} (${fmtOv(i1.legalBalls)})` : '';
      const botScore = i2 && i2.batId === botId ? `${i2.runs}/${i2.wkts} (${fmtOv(i2.legalBalls)})` : '';
      const venueTag = m.venue ? ` · 🏟️ ${m.venue.city}` : '';
      return `<div class="card">
        <div class="row-between" style="margin-bottom:6px">
          <span class="muted">${m.stage === 'League' ? `Match #${m.num} · R${m.round}` : `🏆 ${m.stage}`}${venueTag}</span>
          <div style="display:flex;gap:5px;align-items:center">
            <span class="h2h-pill" style="cursor:pointer" onclick="sfxClick();if(typeof openRivalryHub==='function'){openRivalryHub('${topId}','${botId}')}">H2H: ${topId} ${h2h.w1}-${h2h.w2} ${botId}</span>
            <span class="badge ${m.status === 'completed' ? 'b-green' : m.status === 'live' ? 'b-red' : 'b-gray'}">${m.status.toUpperCase()}</span>
          </div>
        </div>
        <div class="row-between" style="margin-bottom:4px"><span class="pill-team"><span class="dot" style="background:${getTeam(topId).color}"></span>${topId}</span><strong>${topScore}</strong></div>
        <div class="row-between" style="margin-bottom:8px"><span class="pill-team"><span class="dot" style="background:${getTeam(botId).color}"></span>${botId}</span><strong>${botScore}</strong></div>
        ${m.resultText ? `<div class="muted" style="color:#43a047;font-weight:700;margin-bottom:8px">${m.resultText}</div>` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${m.status === 'upcoming' ? `<button class="btn btn-primary btn-sm" onclick="openTossModal('${m.id}')">🪙 Score Live</button>` : ''}
          ${m.status === 'live' ? `<button class="btn btn-primary btn-sm" onclick="navigate('scorer',{matchId:'${m.id}'})">🔴 Resume Live</button>` : ''}
          ${m.status === 'completed' ? `<button class="btn btn-outline btn-sm" onclick="uiFilter.scTab='summary';navigate('scorecard',{matchId:'${m.id}'})">📋 Match Center</button>` : ''}
          ${m.status === 'upcoming' && state.autoplayEnabled ? `<button class="btn btn-accent btn-sm" onclick="autoplayMatch('${m.id}')">🎬 Autoplay</button>` : ''}
          ${m.status !== 'upcoming' ? `<button class="btn btn-muted btn-sm" onclick="deleteRestartMatch('${m.id}')">🗑️ Delete & Restart</button>` : ''}
        </div>
      </div>`;
    }).join('')}
  `;
};

/* Home Screen Dynamic Live Ordering & v6 Title */
const _origRenderHomeV6 = renderHome;
renderHome = function(el) {
  _origRenderHomeV6(el);
  document.getElementById('headerTitle').textContent = 'IPL Lite Pro v6';
  const s = getSeason();
  const liveM = [...s.matches, ...(s.playoffs || [])].find(m => m.status === 'live');
  if (liveM && liveM.innings && liveM.innings.length) {
    const [topId, botId] = getOrderedTeams(liveM);
    const liveCard = Array.from(el.querySelectorAll('.card')).find(c => c.textContent.includes('🔴 LIVE'));
    if (liveCard) {
      const strongs = liveCard.querySelectorAll('.row-between strong');
      if (strongs.length >= 2) { strongs[0].textContent = topId; strongs[1].textContent = botId; }
    }
  }
};

/* ============================================================
   AUTOPLAY OVERHAUL ("DIRECTOR MODE")
   Realistic Dismissals (Caught > Bowled > LBW > RO > Stumping)
   + Pre-Sim Setup Modal + Phase-Aware Pacing + Fielding Credits
   ============================================================ */
autoplayMatch = function(matchId) {
  if (!state.autoplayEnabled) return;
  sfxClick();
  const m = findMatch(matchId);
  if (!m) return;
  const venue = getVenueForMatch(m);
  const pitch = rollPitchForVenue(venue);
  const t1P = state.players.filter(p => p.teamId === m.t1 && !p.archived).sort((a, b) => a.order - b.order).slice(0, 11);
  const t2P = state.players.filter(p => p.teamId === m.t2 && !p.archived).sort((a, b) => a.order - b.order).slice(0, 11);
  const t1Bw = t1P.filter(p => isBowlerOrAR(p.name));
  const t2Bw = t2P.filter(p => isBowlerOrAR(p.name));

  autoDraft = {
    matchId, venue, pitch,
    batFirst: 'random',
    scoreBand: 'random',
    customTotal: 185,
    drama: 'random',
    starBat1: '', starBat2: '',
    starBowl1: '', starBowl2: ''
  };

  openModal(`
    <div class="row-between" style="margin-bottom:8px">
      <h3 style="margin:0">🎬 Autoplay Director Mode</h3>
      <button class="btn btn-accent btn-sm" onclick="runDirectorSim(true)">🎲 Instant Random</button>
    </div>
    <div class="intel-box" style="margin-bottom:10px">
      <div class="row"><strong>${m.t1} vs ${m.t2}</strong> · 🏟️ ${venue.stadium} (${pitch.icon} ${pitch.type})</div>
      <div class="muted">Customize anything below or leave on Random for an authentic IPL simulation.</div>
    </div>
    <div class="grid-2">
      <div class="form-group">
        <label>Who Bats First?</label>
        <select onchange="autoDraft.batFirst=this.value">
          <option value="random">🪙 Random Toss</option>
          <option value="${m.t1}">${m.t1} (${getTeam(m.t1).short})</option>
          <option value="${m.t2}">${m.t2} (${getTeam(m.t2).short})</option>
        </select>
      </div>
      <div class="form-group">
        <label>Match Drama</label>
        <select onchange="autoDraft.drama=this.value">
          <option value="random">🎲 Natural</option>
          <option value="thriller">🔥 Last-Over Thriller</option>
          <option value="blowout">💥 One-Sided</option>
          <option value="superover">⚡ Tied / Super Over</option>
        </select>
      </div>
    </div>
    <div class="grid-2">
      <div class="form-group">
        <label>1st Innings Score</label>
        <select onchange="autoDraft.scoreBand=this.value;document.getElementById('custTotWrap').style.display=this.value==='custom'?'block':'none'">
          <option value="random">🎲 Pitch-Based (~${pitch.par})</option>
          <option value="low">🌀 Low Scoring (135–155)</option>
          <option value="par">⚖️ Par Total (165–185)</option>
          <option value="high">🔥 Run Fest (195–225)</option>
          <option value="custom">✏️ Custom Total</option>
        </select>
      </div>
      <div class="form-group" id="custTotWrap" style="display:none">
        <label>Target 1st Inns Total</label>
        <input type="number" min="90" max="280" value="185" oninput="autoDraft.customTotal=Number(this.value)||185">
      </div>
    </div>
    <div class="grid-2">
      <div class="form-group">
        <label>⭐ ${m.t1} Top Batter</label>
        <select onchange="autoDraft.starBat1=this.value"><option value="">Random</option>${t1P.slice(0, 7).map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
      </div>
      <div class="form-group">
        <label>⭐ ${m.t2} Top Batter</label>
        <select onchange="autoDraft.starBat2=this.value"><option value="">Random</option>${t2P.slice(0, 7).map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
      </div>
    </div>
    <div class="grid-2">
      <div class="form-group">
        <label>🎯 ${m.t1} Top Bowler</label>
        <select onchange="autoDraft.starBowl1=this.value"><option value="">Random</option>${(t1Bw.length ? t1Bw : t1P).map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
      </div>
      <div class="form-group">
        <label>🎯 ${m.t2} Top Bowler</label>
        <select onchange="autoDraft.starBowl2=this.value"><option value="">Random</option>${(t2Bw.length ? t2Bw : t2P).map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
      </div>
    </div>
    <div class="row-between" style="margin-top:6px">
      <button class="btn btn-muted" onclick="sfxClick();closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="runDirectorSim(false)">🏏 Simulate Match</button>
    </div>
  `);
};

function pickSimDismissal(bowlXI) {
  const wk = bowlXI.find(p => p.name.includes('(wk)')) || bowlXI[0];
  const r = Math.random();
  if (r < 0.60) {
    // Caught (~60%): keeper gets 3x catching weight
    const pool = [...bowlXI, wk, wk];
    const f = pool[Math.floor(Math.random() * pool.length)];
    return { how: 'Catch out', fielder: f.name };
  }
  if (r < 0.78) return { how: 'Bowled', fielder: '' };
  if (r < 0.88) return { how: 'LBW', fielder: '' };
  if (r < 0.94) {
    const f = bowlXI[Math.floor(Math.random() * bowlXI.length)];
    return { how: 'Run out', fielder: f.name };
  }
  if (r < 0.98) return { how: 'Stumping', fielder: wk.name };
  return { how: 'Hit wicket', fielder: '' };
}

function buildSmartBowlerPlan(bowlXI, starBowlId) {
  const genuine = bowlXI.filter(p => isBowlerOrAR(p.name));
  let pool = genuine.length >= 5 ? genuine.slice(0, 6) : [...genuine, ...bowlXI.filter(p => !genuine.includes(p))].slice(0, 5);
  if (starBowlId && !pool.some(p => p.id === starBowlId)) {
    const sp = bowlXI.find(p => p.id === starBowlId);
    if (sp) pool[0] = sp;
  }
  // Assign 20 overs with max 4 overs each and no consecutive overs
  const plan = [];
  const used = {};
  pool.forEach(p => { used[p.id] = 0; });
  for (let ov = 0; ov < 20; ov++) {
    const prevId = ov > 0 ? plan[ov - 1].id : null;
    const cands = pool.filter(p => p.id !== prevId && used[p.id] < 4);
    let chosen;
    if (starBowlId && (ov === 1 || ov === 3 || ov === 17 || ov === 19) && cands.some(p => p.id === starBowlId)) {
      chosen = cands.find(p => p.id === starBowlId);
    } else {
      cands.sort((a, b) => used[a.id] - used[b.id] + (Math.random() - 0.5) * 1.2);
      chosen = cands[0] || pool[ov % pool.length];
    }
    used[chosen.id] = (used[chosen.id] || 0) + 1;
    plan.push(chosen);
  }
  return plan;
}

function runDirectorSim(instantRandom) {
  sfxClick();
  const d = autoDraft;
  const m = findMatch(d.matchId);
  if (!m) { closeModal(); return; }

  const bat1 = (!instantRandom && d.batFirst !== 'random') ? d.batFirst : (Math.random() < 0.5 ? m.t1 : m.t2);
  const bat2 = bat1 === m.t1 ? m.t2 : m.t1;
  const drama = instantRandom ? 'random' : d.drama;
  const band = instantRandom ? 'random' : d.scoreBand;

  const xi1 = state.players.filter(p => p.teamId === bat1 && !p.archived).sort((a, b) => a.order - b.order).slice(0, 11);
  const xi2 = state.players.filter(p => p.teamId === bat2 && !p.archived).sort((a, b) => a.order - b.order).slice(0, 11);
  m.playingXI = { [bat1]: xi1.map(p => p.id), [bat2]: xi2.map(p => p.id) };
  m.bench = {
    [bat1]: state.players.filter(p => p.teamId === bat1 && !p.archived).sort((a, b) => a.order - b.order).slice(11).map(p => p.id),
    [bat2]: state.players.filter(p => p.teamId === bat2 && !p.archived).sort((a, b) => a.order - b.order).slice(11).map(p => p.id)
  };
  m.venue = d.venue;
  m.pitch = d.pitch;
  m.impactUsed = { [m.t1]: false, [m.t2]: false };
  m.impactPlayers = [];
  m.impactReplaced = [];

  const desired1 = band === 'low' ? (135 + Math.floor(Math.random() * 21))
                 : band === 'par' ? (165 + Math.floor(Math.random() * 21))
                 : band === 'high' ? (195 + Math.floor(Math.random() * 31))
                 : band === 'custom' ? Math.max(95, Math.min(275, d.customTotal || 185))
                 : (d.pitch.par - 16 + Math.floor(Math.random() * 33));

  const starBatFor = tid => instantRandom ? '' : (tid === m.t1 ? d.starBat1 : d.starBat2);
  const starBowlFor = tid => instantRandom ? '' : (tid === m.t1 ? d.starBowl1 : d.starBowl2);

  const simInnings = (batId, bowlId, batXI, bowlXI, target, desiredRuns, forceTie) => {
    const bowlPlan = buildSmartBowlerPlan(bowlXI, starBowlFor(bowlId));
    const starBatId = starBatFor(batId);
    const starBowlId = starBowlFor(bowlId);

    let runs = 0, wkts = 0, legalBalls = 0, extras = 0, ppRuns = 0, deathRuns = 0;
    const extrasDetail = { b: 0, lb: 0, wd: 0, nb: 0 };
    const batStats = {}, bowlStats = {}, balls = [], fow = [];
    let sIdx = 0, nsIdx = 1, nextIdx = 2, freeHit = false;
    batStats[batXI[0].id] = { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' };
    batStats[batXI[1].id] = { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' };
    const partnerships = [{ b1: batXI[0].id, b2: batXI[1].id, r: 0, b: 0, b1R: 0, b1B: 0, b2R: 0, b2B: 0, ex: 0 }];

    while (legalBalls < 120 && wkts < 10 && (target === null || runs < target)) {
      const ov = Math.floor(legalBalls / 6);
      const bw = bowlPlan[ov];
      if (!bowlStats[bw.id]) bowlStats[bw.id] = { balls: 0, r: 0, w: 0, m: 0 };

      const strikerP = batXI[sIdx];
      const stB = batStats[strikerP.id];
      const pers = getPersonality(strikerP.name);
      const tail = isTailender(strikerP.name);
      const isStarBat = starBatId && strikerP.id === starBatId;
      const isStarBowl = starBowlId && bw.id === starBowlId;

      // Exact final-ball tie steering if Super Over drama requested
      if (forceTie && target !== null) {
        const diff = (target - 1) - runs;
        const remB = 120 - legalBalls;
        if (diff <= 0) {
          // Force remaining balls to be dots or wickets so total locks at target - 1
          const isW = Math.random() < 0.25 && wkts < 9;
          legalBalls++; bowlStats[bw.id].balls++; stB.b++;
          const ps = partnerships[partnerships.length - 1];
          ps.b++; if (strikerP.id === ps.b1) ps.b1B++; else ps.b2B++;
          const dm = isW ? pickSimDismissal(bowlXI) : { how: null, fielder: null };
          balls.push({ ov: ov + 1, runs: 0, totalRun: 0, wide: false, nb: false, byes: false, lb: false, wicket: isW, how: dm.how, fielder: dm.fielder, striker: strikerP.id, nonStriker: batXI[nsIdx].id, bowler: bw.id, outPlayer: isW ? strikerP.id : null });
          if (isW) {
            wkts++; if (dm.how !== 'Run out') bowlStats[bw.id].w++;
            stB.out = true; stB.how = dm.how === 'Catch out' ? `c ${dm.fielder} b ${bw.name}` : dm.how === 'Stumping' ? `st ${dm.fielder} b ${bw.name}` : dm.how === 'Run out' ? `Run out (${dm.fielder})` : `${dm.how} b ${bw.name}`;
            fow.push({ w: wkts, r: runs, ov: fmtOv(legalBalls), name: cleanName(strikerP.name) });
            if (nextIdx < batXI.length) { sIdx = nextIdx++; batStats[batXI[sIdx].id] = { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' }; partnerships.push({ b1: batXI[sIdx].id, b2: batXI[nsIdx].id, r: 0, b: 0, b1R: 0, b1B: 0, b2R: 0, b2B: 0, ex: 0 }); }
          }
          if (legalBalls % 6 === 0) [sIdx, nsIdx] = [nsIdx, sIdx];
          continue;
        }
        if (remB === 1 && diff <= 6) {
          const exactR = diff === 5 ? 4 : diff;
          legalBalls++; bowlStats[bw.id].balls++; bowlStats[bw.id].r += exactR;
          stB.b++; stB.r += exactR; if (exactR === 4) stB.f4++; if (exactR === 6) stB.f6++;
          runs += exactR; if (ov >= 15) deathRuns += exactR;
          const ps = partnerships[partnerships.length - 1];
          ps.r += exactR; ps.b++;
          if (strikerP.id === ps.b1) { ps.b1R += exactR; ps.b1B++; } else { ps.b2R += exactR; ps.b2B++; }
          balls.push({ ov: ov + 1, runs: exactR, totalRun: exactR, wide: false, nb: false, byes: false, lb: false, wicket: false, striker: strikerP.id, nonStriker: batXI[nsIdx].id, bowler: bw.id });
          if (diff === 5) { // add 1 wide right before to hit exact 5
            runs++; extras++; extrasDetail.wd++; bowlStats[bw.id].r++; ps.r++; ps.ex++;
            if (ov >= 15) deathRuns++;
            balls.splice(balls.length - 1, 0, { ov: ov + 1, runs: 0, totalRun: 1, wide: true, nb: false, byes: false, lb: false, wicket: false, striker: strikerP.id, nonStriker: batXI[nsIdx].id, bowler: bw.id });
          }
          break;
        }
      }

      // Check Wide / No-Ball (~4.8% wide, ~0.7% nb)
      const exRoll = Math.random();
      if (exRoll < 0.048) {
        runs++; extras++; extrasDetail.wd++; bowlStats[bw.id].r++;
        if (ov < 6) ppRuns++; if (ov >= 15) deathRuns++;
        const ps = partnerships[partnerships.length - 1]; ps.r++; ps.ex++;
        balls.push({ ov: ov + 1, runs: 0, totalRun: 1, wide: true, nb: false, byes: false, lb: false, wicket: false, striker: strikerP.id, nonStriker: batXI[nsIdx].id, bowler: bw.id });
        continue;
      }
      const isNB = exRoll < 0.055;
      const isLB = !isNB && exRoll < 0.070;

      // Phase & Target Steering
      const phaseMult = ov < 6 ? 1.08 : ov >= 15 ? 1.24 : 0.90;
      const expectedByNow = (desiredRuns / 120) * (legalBalls + 1);
      const paceGap = (expectedByNow - runs) / 28;
      let aggBoost = Math.max(-0.28, Math.min(0.35, paceGap * 0.22));
      if (pers === 'Aggressive') aggBoost += 0.06;
      else if (pers === 'Calm') aggBoost -= 0.02;
      if (tail) aggBoost -= 0.14;
      if (isStarBat) aggBoost += 0.07;

      let wktProb = (ov >= 16 ? 0.072 : ov < 6 ? 0.046 : 0.048) + (tail ? 0.05 : 0);
      if (isStarBat && stB.r < 58) wktProb *= 0.22;
      if (isStarBowl && bowlStats[bw.id].w < 4) wktProb *= 2.05;
      if (freeHit || isNB) wktProb *= 0.08;
      if (wkts >= 7) wktProb *= 1.15;

      let r = 0, isW = false;
      if (isLB) {
        r = Math.random() < 0.8 ? 1 : 2;
      } else {
        const roll = Math.random();
        if (roll < wktProb) {
          isW = true;
        } else {
          const b6 = Math.max(0.02, Math.min(0.18, (0.068 * phaseMult) + aggBoost * 0.12));
          const b4 = Math.max(0.05, Math.min(0.24, (0.125 * phaseMult) + aggBoost * 0.15));
          const b2 = 0.085;
          const b1 = 0.35;
          const p = (roll - wktProb) / Math.max(0.01, 1 - wktProb);
          if (p < b6) r = 6;
          else if (p < b6 + b4) r = 4;
          else if (p < b6 + b4 + b2) r = 2;
          else if (p < b6 + b4 + b2 + b1) r = 1;
          else r = 0;
        }
      }
      if (forceTie && target !== null && runs + r + (isNB ? 1 : 0) >= target) {
        r = Math.max(0, (target - 1) - runs - (isNB ? 1 : 0));
        if (r === 5) r = 4;
      }

      const totalRun = r + (isNB ? 1 : 0);
      const legal = !isNB;
      if (legal) { legalBalls++; bowlStats[bw.id].balls++; }
      if (isNB) { extras++; extrasDetail.nb++; freeHit = true; } else { freeHit = false; }
      if (isLB) { extras += r; extrasDetail.lb += r; }
      if (!isLB) bowlStats[bw.id].r += totalRun;

      stB.b++;
      if (!isLB) { stB.r += r; if (r === 4) stB.f4++; if (r === 6) stB.f6++; }
      runs += totalRun;
      if (ov < 6) ppRuns += totalRun;
      if (ov >= 15) deathRuns += totalRun;

      const ps = partnerships[partnerships.length - 1];
      ps.r += totalRun;
      if (legal) ps.b++;
      if (isNB) ps.ex++;
      if (isLB) ps.ex += r;
      if (!isLB) { if (strikerP.id === ps.b1) ps.b1R += r; else ps.b2R += r; }
      if (strikerP.id === ps.b1) ps.b1B++; else ps.b2B++;

      let dm = { how: null, fielder: null };
      if (isW) {
        dm = freeHit ? { how: 'Run out', fielder: bowlXI[Math.floor(Math.random() * bowlXI.length)].name } : pickSimDismissal(bowlXI);
      }

      balls.push({
        ov: ov + 1, runs: r, totalRun, wide: false, nb: isNB, byes: false, lb: isLB,
        wicket: isW, how: dm.how, fielder: dm.fielder,
        striker: strikerP.id, nonStriker: batXI[nsIdx].id, bowler: bw.id,
        outPlayer: isW ? strikerP.id : null
      });

      if (isW) {
        wkts++;
        if (dm.how !== 'Run out') bowlStats[bw.id].w++;
        stB.out = true;
        stB.how = dm.how === 'Catch out' ? `c ${dm.fielder} b ${bw.name}`
                : dm.how === 'Stumping' ? `st ${dm.fielder} b ${bw.name}`
                : dm.how === 'Run out' ? `Run out (${dm.fielder})`
                : `${dm.how} b ${bw.name}`;
        fow.push({ w: wkts, r: runs, ov: fmtOv(legalBalls), name: cleanName(strikerP.name) });
        if (nextIdx < batXI.length) {
          sIdx = nextIdx++;
          batStats[batXI[sIdx].id] = { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' };
          partnerships.push({ b1: batXI[sIdx].id, b2: batXI[nsIdx].id, r: 0, b: 0, b1R: 0, b1B: 0, b2R: 0, b2B: 0, ex: 0 });
        }
      } else if (r % 2 === 1) {
        [sIdx, nsIdx] = [nsIdx, sIdx];
      }
      if (legal && legalBalls % 6 === 0) [sIdx, nsIdx] = [nsIdx, sIdx];
    }

    return { batId, bowlId, runs, wkts, legalBalls, extras, extrasDetail, ppRuns, deathRuns, batStats, bowlStats, balls, fow, partnerships };
  };

  const i1 = simInnings(bat1, bat2, xi1, xi2, null, desired1, false);
  let desired2 = i1.runs + (Math.random() < 0.52 ? 8 : -8);
  if (drama === 'thriller') desired2 = i1.runs + (Math.random() < 0.5 ? 2 : -2);
  else if (drama === 'blowout') desired2 = Math.random() < 0.5 ? i1.runs + 28 : Math.max(105, i1.runs - 42);
  else if (drama === 'superover') desired2 = i1.runs;

  const i2 = simInnings(bat2, bat1, xi2, xi1, i1.runs + 1, desired2, drama === 'superover');
  m.innings = [i1, i2];
  m.status = 'completed';
  m.superOver = null;

  if (i2.runs > i1.runs) {
    m.winner = i2.batId;
    m.resultText = fmtWinMargin(getTeam(i2.batId).short, 'wickets', 10 - i2.wkts);
  } else if (i1.runs > i2.runs) {
    m.winner = i1.batId;
    m.resultText = fmtWinMargin(getTeam(i1.batId).short, 'runs', i1.runs - i2.runs);
  } else {
    // Auto-resolve Super Over on tie
    const so1 = 8 + Math.floor(Math.random() * 11);
    let so2 = 8 + Math.floor(Math.random() * 11);
    if (so2 === so1) so2 += (Math.random() < 0.5 ? 1 : -1);
    const winId = so2 > so1 ? i1.batId : i2.batId;
    m.winner = winId;
    m.resultText = `${winId} won via Super Over (${i2.batId} ${so1}/1, ${i1.batId} ${so2}/1)`;
  }

  advancePlayoffsIfNeeded(m);
  closeModal();
  saveState();
  uiFilter.scTab = 'summary';
  navigate('scorecard', { matchId: m.id });
}

fixSingularResults();
saveState();
render();
