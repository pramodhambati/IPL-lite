/* IPL Lite Pro v5.1 — Core Engine */
let state = null;
let route = { page: 'home', params: {} };
let historyStack = [];
let scorerUI = { wide: false, nb: false, byes: false, lb: false, wicket: false };
let uiFilter = {
  matchRound: 'ALL', matchStatus: 'ALL', statsView: 'players', statsScope: 'season',
  statsCat: 'runs', statsSearch: '', scTab: 'summary', progOpen1: true, progOpen2: true,
  profTab: 'batting', profScope: 'season', showAllBowlers: false
};
let tossState = null;
let timerInterval = null;
let flashTimeout = null;

/* Audio, Haptics, Flash Overlays & Offline Voice */
let audioCtx = null;
function initAudio() {
  if (!audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) audioCtx = new AC(); }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}
function playTone(freq, dur, type = 'sine', vol = 0.08) {
  try {
    initAudio(); if (!audioCtx) return;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) {}
}
function sfxClick() { playTone(520, 0.04, 'triangle', 0.06); if (navigator.vibrate) navigator.vibrate(12); }
function sfxCoin() { playTone(1200, 0.09, 'sine', 0.1); setTimeout(() => playTone(1650, 0.12, 'sine', 0.09), 90); if (navigator.vibrate) navigator.vibrate([20, 30, 20]); }
function sfxBoundary(isSix) {
  playTone(isSix ? 240 : 320, 0.09, 'square', 0.12);
  setTimeout(() => playTone(isSix ? 660 : 520, 0.18, 'triangle', 0.1), 70);
  if (navigator.vibrate) navigator.vibrate(isSix ? [30, 20, 50] : 30);
}
function sfxWicket() {
  playTone(160, 0.18, 'sawtooth', 0.14);
  setTimeout(() => playTone(110, 0.25, 'sawtooth', 0.12), 140);
  if (navigator.vibrate) navigator.vibrate([60, 30, 80]);
}
function sfxTimeout() { playTone(587, 0.15, 'sine', 0.1); setTimeout(() => playTone(880, 0.28, 'sine', 0.1), 150); }
function sfxCrowdCheer(teamId) {
  try {
    initAudio();
    if (audioCtx) {
      const bufSize = audioCtx.sampleRate * 1.4, buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
      const src = audioCtx.createBufferSource(); src.buffer = buf;
      const flt = audioCtx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 950;
      const g = audioCtx.createGain(); g.gain.value = 0.14;
      src.connect(flt); flt.connect(g); g.connect(audioCtx.destination); src.start();
    }
  } catch (e) {}
  const slogan = TEAM_SLOGANS[teamId] || `${teamId} Wins!`;
  speakText(`${getTeam(teamId).name} wins! ${slogan}`, true);
}
function speakText(txt, force = false) {
  if (!state || (!state.voiceEnabled && !force) || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt.replace(/[\u{1F300}-\u{1FAFF}]/gu, ''));
    u.rate = 1.05; u.pitch = 1.04;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
function toggleVoice() {
  sfxClick();
  state.voiceEnabled = !state.voiceEnabled;
  if (!state.voiceEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  saveState(); render();
}
function toggleDarkMode() {
  sfxClick();
  state.darkMode = !state.darkMode;
  document.body.classList.toggle('dark', !!state.darkMode);
  saveState(); render();
}
function triggerFlash(text, cls) {
  const el = document.getElementById('flashOverlay');
  if (!el) return;
  if (flashTimeout) clearTimeout(flashTimeout);
  el.innerHTML = `<div class="flash-card ${cls}">${text}</div>`;
  el.classList.add('show');
  flashTimeout = setTimeout(() => { el.classList.remove('show'); }, 1150);
}

/* Helpers, Impact Tracking & Natural Name Formatter */
function uid(p = 'id') { return p + '_' + Math.random().toString(36).slice(2, 9); }
function cleanName(n) { return (n || '').replace(/\s*\(C\)|\s*\(wk\)|\s*\(E\)/g, '').trim(); }
function speakName(rawName, mode = 'any') {
  const c = cleanName(rawName);
  const entry = PLAYER_NAMES[c];
  if (entry) {
    if (mode === 'full') return entry[0];
    if (mode === 'short') return entry[1] || entry[0];
    return entry[Math.floor(Math.random() * entry.length)];
  }
  const parts = c.split(/\s+/);
  if (parts.length > 1 && parts[0].length <= 2) return parts.slice(1).join(' ');
  return c;
}
function getPersonality(name) { const c = cleanName(name); return AGGRESSIVE_LIST.includes(c) ? 'Aggressive' : CALM_LIST.includes(c) ? 'Calm' : 'Balanced'; }
function isBowlerOrAR(name) { const c = cleanName(name); return BOWLER_LIST.includes(c) || AR_LIST.includes(c); }
function isTailender(name) { const c = cleanName(name); return BOWLER_LIST.includes(c) && !AR_LIST.includes(c); }
function getRoleInfo(name) {
  const c = cleanName(name), isCap = name.includes('(C)'), isWk = name.includes('(wk)'), isAR = AR_LIST.includes(c);
  const capType = !isCap ? null : BOWL_CAP.includes(name) ? 'Bowling Captain' : AR_CAP.includes(name) ? 'All-Rounder Captain' : 'Batting Captain';
  return { isCap, capType, isWk, isAR };
}
function ensureMatchImpact(m) {
  if (!m) return;
  if (!m.impactUsed || typeof m.impactUsed !== 'object') m.impactUsed = { [m.t1]: false, [m.t2]: false };
  if (!Array.isArray(m.impactPlayers)) m.impactPlayers = [];
  if (!Array.isArray(m.impactReplaced)) m.impactReplaced = [];
}
function isImpactPlayer(m, pid) {
  return !!(m && Array.isArray(m.impactPlayers) && m.impactPlayers.includes(pid));
}
function impBadge(m, pid) {
  if (!isImpactPlayer(m, pid)) return '';
  return ` <span class="badge b-orange" style="font-size:9px;padding:1px 5px;vertical-align:middle;letter-spacing:0.3px">IMP</span>`;
}

/* Bowler Hat-Trick Streak Checker (works across overs, ignores wides) */
function getBowlerHatTrickStreak(inn, bowlerId) {
  let streak = 0;
  for (let i = inn.balls.length - 1; i >= 0; i--) {
    const b = inn.balls[i];
    if (b.bowler !== bowlerId) continue;
    if (b.wide) continue;
    if (b.wicket && b.how !== 'Run out') streak++;
    else break;
  }
  return streak;
}

/* Smart Role-Aware Commentary Engine */
function generateCommentary(m, inn, bObj, bsAfter, bwAfter, isHatTrick = false) {
  const stRaw = getPlayer(bObj.striker).name, nsRaw = getPlayer(bObj.nonStriker).name, bwRaw = getPlayer(bObj.bowler).name;
  const st = speakName(stRaw), ns = speakName(nsRaw), bw = speakName(bwRaw), bwFull = speakName(bwRaw, 'full');
  const stPers = getPersonality(stRaw), stTail = isTailender(stRaw), nsMain = !isTailender(nsRaw);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const roleKey = stTail ? 'tail' : stPers === 'Aggressive' ? 'agg' : stPers === 'Calm' ? 'calm' : 'gen';

  let base = '';
  if (isHatTrick) {
    base = pick(COMM.hattrick);
  } else if (bObj.wicket) {
    base = pick(COMM.wicket);
  } else if (bObj.wide) {
    base = pick(COMM.wide);
  } else if (bObj.nb) {
    base = pick(COMM.nb);
  } else if (bObj.runs === 6) {
    base = pick(COMM.six[roleKey] || COMM.six.gen);
  } else if (bObj.runs === 4) {
    base = pick(COMM.four[roleKey] || COMM.four.gen);
  } else if (bObj.runs === 3) {
    base = pick(COMM.three);
  } else if (bObj.runs === 2) {
    base = pick(COMM.two);
  } else if (bObj.runs === 1) {
    if ((stTail && nsMain) || (Math.random() < 0.35 && inn.batStats && inn.batStats[bObj.nonStriker]?.r >= 25 && (bsAfter?.r || 0) < 15)) {
      base = pick(COMM.one.tailToMain);
    } else {
      base = pick(COMM.one[roleKey] || COMM.one.gen);
    }
  } else {
    base = pick(COMM.dot[roleKey] || COMM.dot.gen);
  }
  base = base.replace(/\{st\}/g, st).replace(/\{ns\}/g, ns).replace(/\{bw\}/g, bw).replace(/\{bwFull\}/g, bwFull);

  let extra = '';
  if (!bObj.wicket && bsAfter) {
    if (bsAfter.r >= 100 && bsAfter.r - bObj.runs < 100) extra = ` 💯 CENTURY for ${speakName(stRaw, 'full')}! Unforgettable knock!`;
    else if (bsAfter.r >= 50 && bsAfter.r - bObj.runs < 50) extra = ` 🔥 FIFTY up for ${speakName(stRaw, 'full')}! Raises the bat to a roaring crowd!`;
  }
  if (!extra && !isHatTrick) {
    if (bObj.wicket && getBowlerHatTrickStreak(inn, bObj.bowler) === 2) {
      extra = ` 🎯 ${bwFull} is on a HAT-TRICK! Next ball is going to be electric!`;
    } else if (!inn.isSuperOver) {
      const ov = Math.floor(inn.legalBalls / 6);
      const target = m.innings.length === 2 ? m.innings[0].runs + 1 : null;
      const remBalls = 120 - inn.legalBalls;
      const rrr = target && remBalls > 0 ? ((target - inn.runs) / (remBalls / 6)) : 0;
      if (target && target - inn.runs <= 20 && remBalls <= 12) extra = ' ' + pick(COMM.hypeChaseClose);
      else if (rrr >= 12) extra = ' ' + pick(COMM.hypeRRR);
      else if (ov >= 16) extra = ' ' + pick(COMM.hypeDeath);
      else if (ov < 6 && (bObj.runs === 4 || bObj.runs === 6)) extra = ' ' + pick(COMM.hypePP);
    }
  }
  const ballIdx = Math.max(0, inn.legalBalls - (bObj.wide || bObj.nb ? 0 : 1));
  const ovLabel = `${Math.floor(ballIdx / 6)}.${(ballIdx % 6) + 1}`;
  return `${ovLabel} — ${bw} to ${st}: ${base}${extra}`;
}

/* State Initialization & Persistence */
function makePlayer(name, teamId, idx) { return { id: teamId + '_p' + idx, name: name.replace(/\s*\(E\)/g, '').trim(), teamId, archived: false, order: idx }; }
function generateSchedule(seasonId) {
  const matches = []; let num = 1;
  for (let half = 0; half < 2; half++) {
    ROUNDS_1_9.forEach((pair, idx) => {
      const round = Math.floor(idx / 5) + 1 + (half * 9);
      matches.push({ id: `${seasonId}_m${num}`, num, round, stage: 'League', t1: half === 0 ? pair[0] : pair[1], t2: half === 0 ? pair[1] : pair[0], status: 'upcoming', resultText: '', winner: null, innings: [] });
      num++;
    });
  }
  return matches;
}
function findPlayerId(st, teamId, partial) {
  const clean = cleanName(partial).toLowerCase();
  const p = st.players.find(x => x.teamId === teamId && x.name.toLowerCase().includes(clean));
  return p ? p.id : st.players.find(x => x.teamId === teamId)?.id;
}
function buildPreloadedInnings(st, batId, bowlId, total, wkts, oversFloat, extras, ppRuns, deathRuns, batters, bowlers, overLogs) {
  const fullOv = Math.floor(oversFloat), remBalls = Math.round((oversFloat - fullOv) * 10);
  const batStats = {}, bowlStats = {};
  batters.forEach(b => { batStats[findPlayerId(st, batId, b[0])] = { r: b[1], b: b[2], f4: b[3], f6: b[4], out: b[5], how: b[6] || '' }; });
  bowlers.forEach(bw => { const ov = Math.floor(bw[1]), bl = Math.round((bw[1] - ov) * 10); bowlStats[findPlayerId(st, bowlId, bw[0])] = { balls: ov * 6 + bl, r: bw[2], w: bw[3], m: 0 }; });
  return { batId, bowlId, runs: total, wkts, legalBalls: fullOv * 6 + remBalls, extras, extrasDetail: { b: 0, lb: 0, wd: extras, nb: 0 }, ppRuns, deathRuns, batStats, bowlStats, balls: [], overLogs: overLogs || [], partnerships: [], fow: [], preloaded: true };
}
function seedMatches1To7(st) {
  const s = st.seasons[0];
  const setM = (idx, winner, resultText, i1, i2) => { const m = s.matches[idx]; m.status = 'completed'; m.winner = winner; m.resultText = resultText; m.innings = [i1, i2]; };
  setM(0, 'PBKS', 'PBKS won by 3 runs',
    buildPreloadedInnings(st, 'PBKS', 'RR', 183, 7, 20.0, 3, 40, 63, [['P Arya',67,45,6,4,true,'c D Ferraria b J Archer'],['P Singh',12,12,2,0,true,'b Sandeep S'],['S Iyer',20,13,2,1,true,'c R Parag b Sandeep S'],['H Pandya',23,19,2,0,true,'c D Jurel b R Jadeja'],['Shashank S',52,21,5,5,true,'c J Archer b R Jadeja'],['M Stoinis',5,5,1,0,true,'c R Parag b J Archer'],['A Omarzai',1,2,0,0,false,'not out'],['T Boult',0,2,0,0,true,'c Y Jaiswal b J Archer'],['A Deep',0,1,0,0,false,'not out']], [['M Shami',3.0,35,0],['J Archer',4.0,26,3],['Sandeep S',3.0,27,2],['R Bishnoi',3.0,33,0],['Nahid Rana',3.0,32,0],['R Jadeja',4.0,30,2]], PRELOAD_OVERS[0][0]),
    buildPreloadedInnings(st, 'RR', 'PBKS', 180, 6, 20.0, 1, 53, 50, [['Y Jaiswal',67,42,5,4,true,'c P Arya b V Vijaykumar'],['V Suryavanshi',33,16,5,2,true,'c H Pandya b V Vijaykumar'],['D Jurel',21,18,2,1,true,'b H Pandya'],['R Parag',20,20,2,0,false,'not out'],['Shubham Dubey',12,8,1,1,true,'b T Boult'],['R Jadeja',0,2,0,0,true,'lbw b T Boult'],['D Ferraria',26,13,4,1,true,'c S Iyer b T Boult'],['J Archer',0,1,0,0,false,'not out']], [['V Vijaykumar',4.0,40,2],['Y Chahal',4.0,42,0],['T Boult',4.0,20,3],['A Deep',3.0,39,0],['H Pandya',4.0,29,1],['A Omarzai',1.0,10,0]], PRELOAD_OVERS[0][1])
  );
  setM(1, 'MI', 'MI won by 4 wickets',
    buildPreloadedInnings(st, 'SRH', 'MI', 186, 6, 20.0, 5, 47, 60, [['A Sharma',2,3,0,0,true,'c SK Yadav b J Bumrah'],['S Hope',13,11,2,0,true,'b J Bumrah'],['I Kishan',72,43,10,2,true,'c W Jacks b M Pathirana'],['NK Reddy',46,36,5,2,true,'c R Rickleton b M Santner'],['S Hetmyer',2,3,0,0,true,'b J Bumrah'],['Klaasen',31,13,3,3,true,'c N Dhir b S Thakur'],['P Cummins',14,9,2,0,false,'not out'],['S Hussain',1,2,0,0,false,'not out']], [['J Bumrah',4.0,25,3],['S Thakur',4.0,36,1],['A Singh',3.0,29,0],['M Pathirana',4.0,39,1],['M Santner',4.0,41,1],['W Jacks',1.0,16,0]], PRELOAD_OVERS[1][0]),
    buildPreloadedInnings(st, 'MI', 'SRH', 187, 6, 19.4, 2, 39, 60, [['R Sharma',3,5,0,0,true,'b T Natarajan'],['R Rickleton',28,21,3,1,true,'b P Cummins'],['Q De Kock',24,21,2,1,true,'c I Kishan b T Natarajan'],['SK Yadav',28,24,4,0,true,'c A Sharma b P Cummins'],['T Varma',10,10,1,0,true,'c A Sharma b P Hinge'],['N Dhir',91,33,12,6,false,'not out'],['W Jacks',1,3,0,0,true,'c NK Reddy b E Malinga'],['M Santner',0,1,0,0,false,'not out']], [['P Cummins',4.0,23,2],['T Natarajan',3.4,29,2],['P Hinge',4.0,44,1],['S Hussain',4.0,55,0],['E Malinga',4.0,36,1]], PRELOAD_OVERS[1][1])
  );
  setM(2, 'DC', 'DC won by 2 wickets',
    buildPreloadedInnings(st, 'LSG', 'DC', 167, 10, 18.5, 3, 46, 42, [['M Marsh',13,9,2,0,true,'b S Baker'],['J Inglis',12,11,1,0,true,'b K Jamieson'],['A Markram',4,6,0,0,true,'c Ashutosh S b A Patel'],['N Pooran',15,6,2,1,true,'c D Miller b V Nigam'],['A Badoni',85,50,9,4,true,'c D Miller b M Kumar'],['S Curran',0,1,0,0,true,'c S Baker b A Patel'],['A Samad',30,22,6,0,true,'c D Miller b S Baker'],['S Ahmed',4,3,1,0,true,'c R Pant b V Nigam'],['Mayank Y',0,1,0,0,true,'b V Nigam'],['Kuldeep Y',1,3,0,0,true,'b S Baker'],['Prince Y',0,2,0,0,false,'not out']], [['S Baker',4.0,30,3],['M Kumar',3.5,25,1],['K Jamieson',4.0,37,1],['V Nigam',3.0,36,3],['A Patel',4.0,39,2]], PRELOAD_OVERS[2][0]),
    buildPreloadedInnings(st, 'DC', 'LSG', 173, 8, 16.0, 4, 57, 15, [['KL Rahul',22,19,2,1,true,'b S Ahmed'],['P Shaw',10,3,1,1,true,'c M Marsh b Kuldeep Y'],['R Pant',10,8,2,0,true,'c A Badoni b D Chahar'],['T Stubbs',11,4,1,1,true,'c A Samad b Kuldeep Y'],['D Miller',50,33,5,3,true,'b Mayank Y'],['S Rizwi',4,7,0,0,true,'c N Pooran b D Chahar'],['Ashutosh S',60,18,7,5,false,'not out'],['A Patel',0,1,0,0,true,'b Mayank Y'],['V Nigam',0,1,0,0,true,'c S Curran b Mayank Y'],['M Kumar',2,2,0,0,false,'not out']], [['Kuldeep Y',4.0,41,2],['Prince Y',3.0,41,0],['Mayank Y',3.0,21,3],['D Chahar',3.0,28,2],['S Ahmed',3.0,42,1]], PRELOAD_OVERS[2][1])
  );
  setM(3, 'KKR', 'KKR won by 15 runs',
    buildPreloadedInnings(st, 'KKR', 'RCB', 203, 7, 20.0, 4, 43, 48, [['Finn Allen',119,57,12,8,true,'Run out (J Sharma)'],['A Raghuvanshi',6,7,0,0,true,'c R Patidar b B Kumar'],['S Narine',8,8,0,0,true,'c J Sharma b J Hazlewood'],['N Wadhera',14,13,2,0,true,'lbw b Suyash S'],['Rinku S',14,11,2,0,true,'c K Pandya b B Kumar'],['Ramandeep S',9,9,1,0,true,'b K Pandya'],['B Stokes',28,10,3,2,false,'not out'],['H Rana',0,2,0,0,true,'c V Kohli b K Pandya'],['Varun C',1,3,0,0,false,'not out']], [['J Hazlewood',4.0,28,1],['B Kumar',4.0,35,2],['R Shepherd',4.0,66,0],['Suyash S',4.0,40,1],['K Pandya',4.0,34,2]], PRELOAD_OVERS[3][0]),
    buildPreloadedInnings(st, 'RCB', 'KKR', 188, 10, 19.1, 3, 50, 51, [['V Kohli',5,4,1,0,true,'c Rinku S b V Arora'],['D Padikkal',72,42,7,4,true,'b V Arora'],['P Salt',0,1,0,0,true,'c S Narine b V Arora'],['R Patidar',0,1,0,0,true,'b V Arora'],['J Sharma',4,7,1,0,true,'c Rinku S b H Rana'],['K Pandya',19,13,1,1,true,'c A Raghuvanshi b Varun C'],['V Iyer',33,28,4,1,true,'c V Arora b B Stokes'],['T David',51,16,4,5,true,'lbw b Varun C'],['R Shepherd',0,2,0,0,true,'c Finn Allen b Varun C'],['B Kumar',1,2,0,0,true,'b V Arora'],['J Hazlewood',0,0,0,0,false,'not out']], [['H Rana',4.0,62,1],['V Arora',3.1,24,5],['K Tyagi',3.0,32,0],['B Stokes',3.0,21,1],['Varun C',4.0,31,3],['S Narine',2.0,18,0]], PRELOAD_OVERS[3][1])
  );
  setM(4, 'GT', 'GT won by 12 runs',
    buildPreloadedInnings(st, 'GT', 'CSK', 204, 5, 20.0, 5, 62, 40, [['S Gill',86,46,10,4,true,'b Avesh Khan'],['J Buttler',41,21,4,3,true,'c N Rana b N Ahmed'],['S Sudharshan',26,14,4,1,true,'c R Gaikwad b T Deshpande'],['G Philips',26,20,4,0,true,'c A Mhatre b S Dube'],['W Sundar',13,13,1,0,true,'c D Brevis b Avesh Khan'],['J Holder',7,4,1,0,false,'not out'],['R Khan',0,2,0,0,false,'not out']], [['Avesh Khan',4.0,32,2],['N Ahmed',4.0,39,1],['T Deshpande',4.0,38,1],['A Hosein',2.0,33,0],['J Overtone',2.0,28,0],['S Dube',4.0,34,1]], PRELOAD_OVERS[4][0]),
    buildPreloadedInnings(st, 'CSK', 'GT', 192, 10, 20.0, 1, 47, 43, [['R Gaikwad',21,21,2,0,true,'c G Philips b R Khan'],['Urvil Patel',66,33,8,3,true,'c S Gill b R Khan'],['S Samson',24,13,4,0,true,'b P Krishna'],['A Mhatre',21,9,3,1,true,'c R Tewatia b R Khan'],['N Rana',6,7,1,0,true,'c J Buttler b K Rabada'],['D Brevis',17,13,3,0,true,'c W Sundar b M Siraj'],['S Dube',19,8,1,2,true,'c S Gill b K Rabada'],['J Overtone',5,7,0,0,true,'lbw b M Siraj'],['A Hosein',1,2,0,0,true,'b K Rabada'],['N Ahmed',2,3,0,0,true,'b M Siraj'],['Avesh Khan',9,4,1,0,false,'not out']], [['M Siraj',4.0,24,3],['K Rabada',4.0,25,3],['P Krishna',4.0,54,1],['H Patel',2.0,31,0],['R Tewatia',2.0,33,0],['R Khan',4.0,25,3]], PRELOAD_OVERS[4][1])
  );
  setM(5, 'SRH', 'SRH won by 66 runs',
    buildPreloadedInnings(st, 'SRH', 'RR', 260, 7, 20.0, 3, 130, 37, [['A Sharma',75,20,7,7,true,'c R Parag b J Archer'],['S Hope',39,13,5,3,true,'c Y Jaiswal b Sandeep S'],['I Kishan',57,31,5,3,true,'c J Archer b Nahid Rana'],['S Hetmyer',45,22,4,3,true,'lbw b M Shami'],['Klaasen',7,3,0,1,true,'c D Jurel b R Jadeja'],['NK Reddy',20,14,3,0,true,'c R Jadeja b M Shami'],['P Cummins',11,11,1,0,false,'not out'],['S Hussain',2,5,0,0,true,'c R Parag b M Shami'],['E Malinga',1,1,0,0,false,'not out']], [['M Shami',4.0,43,3],['J Archer',3.0,60,1],['R Bishnoi',3.0,43,0],['Sandeep S',3.0,42,1],['Nahid Rana',3.0,33,1],['R Jadeja',4.0,39,1]], PRELOAD_OVERS[5][0]),
    buildPreloadedInnings(st, 'RR', 'SRH', 194, 9, 20.0, 1, 67, 23, [['Y Jaiswal',48,32,4,2,true,'b T Natarajan'],['V Suryavanshi',7,3,0,1,true,'c A Sharma b P Hinge'],['D Jurel',14,6,1,1,true,'c NK Reddy b S Hussain'],['R Parag',43,21,5,2,true,'c A Sharma b E Malinga'],['Shubham Dubey',10,8,1,0,true,'c I Kishan b P Cummins'],['R Jadeja',53,27,9,1,true,'c A Sharma b E Malinga'],['D Ferraria',9,8,1,0,false,'not out'],['J Archer',5,8,0,0,true,'b T Natarajan'],['R Bishnoi',3,3,0,0,true,'b E Malinga'],['M Shami',0,1,0,0,true,'lbw b E Malinga'],['Sandeep S',1,2,0,0,false,'not out']], [['P Cummins',4.0,31,1],['P Hinge',3.0,40,1],['S Hussain',3.0,42,1],['T Natarajan',4.0,29,2],['NK Reddy',1.0,16,0],['E Malinga',4.0,22,4],['A Sharma',1.0,14,0]], PRELOAD_OVERS[5][1])
  );
  setM(6, 'PBKS', 'PBKS won by 4 wickets',
    buildPreloadedInnings(st, 'LSG', 'PBKS', 170, 8, 20.0, 1, 46, 36, [['M Marsh',0,1,0,0,true,'b V Vijaykumar'],['J Inglis',60,37,8,1,true,'c S Iyer b A Omarzai'],['A Markram',8,6,1,0,true,'c H Pandya b T Boult'],['N Pooran',3,6,0,0,true,'c M Stoinis b Y Chahal'],['A Badoni',2,5,0,0,true,'c S Iyer b H Pandya'],['S Curran',20,15,3,0,true,'b V Vijaykumar'],['A Samad',36,16,3,3,true,'c P Arya b T Boult'],['S Ahmed',32,22,3,1,true,'c H Pandya b V Vijaykumar'],['Kuldeep Y',6,8,0,0,false,'not out'],['Mayank Y',2,4,0,0,false,'not out']], [['V Vijaykumar',4.0,29,3],['T Boult',4.0,33,2],['Y Chahal',4.0,28,1],['H Pandya',3.0,24,1],['A Deep',3.0,38,0],['A Omarzai',2.0,18,1]], PRELOAD_OVERS[6][0]),
    buildPreloadedInnings(st, 'PBKS', 'LSG', 171, 6, 15.5, 1, 74, 15, [['P Arya',81,40,9,4,false,'not out'],['P Singh',51,21,5,4,true,'c A Badoni b Mayank Y'],['S Iyer',6,5,1,0,true,'c N Pooran b D Chahar'],['H Pandya',4,7,0,0,true,'b Mayank Y'],['C Connoly',26,15,3,1,true,'c M Marsh b Mayank Y'],['Shashank S',1,3,0,0,true,'b Mayank Y'],['M Stoinis',1,2,0,0,true,'c S Ahmed b Kuldeep Y'],['A Omarzai',0,2,0,0,false,'not out']], [['Kuldeep Y',4.0,38,1],['Mayank Y',4.0,25,4],['Prince Y',2.0,31,0],['D Chahar',3.0,31,1],['S Ahmed',2.5,46,0]], PRELOAD_OVERS[6][1])
  );
}

function patchStateV5(st) {
  if (st.voiceEnabled === undefined) st.voiceEnabled = true;
  if (st.darkMode === undefined) st.darkMode = false;
  (st.players || []).forEach(p => { p.name = p.name.replace(/\s*\(E\)/g, '').trim(); delete p.bench; });
  (st.seasons || []).forEach(s => { if (!s.playoffs) s.playoffs = []; });
  const s1 = st.seasons && st.seasons[0];
  if (s1) {
    Object.keys(PRELOAD_OVERS).forEach(idxStr => {
      const idx = Number(idxStr), m = s1.matches[idx];
      if (m && m.innings && m.innings.length === 2 && m.innings[0].preloaded && (!m.innings[0].overLogs || !m.innings[0].overLogs.length)) {
        m.innings[0].overLogs = PRELOAD_OVERS[idx][0];
        m.innings[1].overLogs = PRELOAD_OVERS[idx][1];
        m.innings.forEach(inn => { if (!inn.extrasDetail) inn.extrasDetail = { b: 0, lb: 0, wd: inn.extras || 0, nb: 0 }; });
      }
    });
  }
}

function createInitialState() {
  const teams = TEAMS_SEED.map(t => ({ id: t.id, name: t.name, short: t.short, color: t.color }));
  const players = [];
  TEAMS_SEED.forEach(t => t.players.forEach((name, idx) => players.push(makePlayer(name, t.id, idx))));
  const st = { version: 5, voiceEnabled: true, darkMode: false, autoplayEnabled: false, activeSeasonId: 's1', teams, players, seasons: [{ id: 's1', name: 'Season 1', champion: null, matches: generateSchedule('s1'), playoffs: [] }] };
  seedMatches1To7(st);
  return st;
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) { const st = createInitialState(); saveState(st); return st; }
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.teams || !parsed.seasons) throw new Error('Invalid');
    patchStateV5(parsed); saveState(parsed); return parsed;
  } catch (e) { const st = createInitialState(); saveState(st); return st; }
}
function saveState(st = state) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch (e) {} }
function getSeason() { return state.seasons.find(s => s.id === state.activeSeasonId) || state.seasons[0]; }
function getTeam(id) { return state.teams.find(t => t.id === id) || { id, name: id, short: id, color: '#333' }; }
function getPlayer(id) { return state.players.find(p => p.id === id) || { id, name: 'Unknown', teamId: '' }; }
function fmtOv(balls) { return `${Math.floor(balls / 6)}.${balls % 6}`; }
function getAllMatches(scope = 'season') {
  if (scope === 'season') { const s = getSeason(); return [...s.matches, ...(s.playoffs || [])]; }
  return state.seasons.flatMap(s => [...s.matches, ...(s.playoffs || [])]);
}
function getTeamH2H(t1, t2) {
  let w1 = 0, w2 = 0;
  getAllMatches('all').filter(m => m.status === 'completed' && ((m.t1 === t1 && m.t2 === t2) || (m.t1 === t2 && m.t2 === t1))).forEach(m => {
    if (m.winner === t1) w1++; else if (m.winner === t2) w2++;
  });
  return { w1, w2 };
}

/* Fall of Wickets Builder */
function getFoWList(inn) {
  if (inn.fow && inn.fow.length) return inn.fow.map(f => `${f.w}-${f.r} (${f.name}, ${f.ov})`);
  if (inn.balls && inn.balls.length) {
    let r = 0, lb = 0, w = 0, list = [];
    inn.balls.forEach(b => {
      r += b.totalRun;
      if (!b.wide && !b.nb) lb++;
      if (b.wicket) { w++; list.push(`${w}-${r} (${cleanName(getPlayer(b.outPlayer || b.striker).name)}, ${fmtOv(lb)})`); }
    });
    return list;
  }
  if (inn.overLogs && inn.overLogs.length) {
    let r = 0, lb = 0, w = 0, list = [];
    inn.overLogs.forEach(o => {
      o[4].forEach(tok => {
        const isW = tok === 'W', isEx = tok.includes('wd') || tok.includes('nb');
        const val = isW ? 0 : (parseInt(tok, 10) || 0) + (isEx ? 1 : 0);
        r += val; if (!isEx) lb++;
        if (isW) { w++; list.push(`${w}-${r} (${fmtOv(lb)})`); }
      });
    });
    return list;
  }
  return [];
}

/* Batter vs Bowler All-Time Head-to-Head Matchup */
function getBatterVsBowlerH2H(strikerId, bowlerId, liveInn = null) {
  let runs = 0, balls = 0, outs = 0;
  const bwClean = cleanName(getPlayer(bowlerId).name).toLowerCase();
  const scanBalls = arr => {
    (arr || []).forEach(b => {
      if (b.striker === strikerId && b.bowler === bowlerId) {
        if (!b.wide) balls++;
        if (!b.wide && !b.byes && !b.lb) runs += b.runs;
        if (b.wicket && b.how !== 'Run out') outs++;
      }
    });
  };
  getAllMatches('all').filter(m => m.status === 'completed').forEach(m => {
    m.innings.forEach(inn => {
      if (inn.balls && inn.balls.length) {
        scanBalls(inn.balls);
      } else if (inn.batStats && inn.batStats[strikerId]) {
        const how = (inn.batStats[strikerId].how || '').toLowerCase();
        if (how.includes('b ' + bwClean)) outs++;
      }
    });
  });
  if (liveInn) scanBalls(liveInn.balls);
  return { runs, balls, outs };
}

/* Reusable Live Scoreboard HTML (with IMP badges) */
function buildLiveScorecardHTML(m, compact = false) {
  return m.innings.map((inn, idx) => {
    const ex = inn.extrasDetail || { b: 0, lb: 0, wd: inn.extras || 0, nb: 0 };
    const fow = getFoWList(inn);
    const activeBowlers = Object.entries(inn.bowlStats || {}).filter(([pid, bw]) => bw.balls > 0 || bw.r > 0 || bw.w > 0 || pid === inn.bowler);
    const activePship = inn.partnerships && inn.partnerships.length ? inn.partnerships[inn.partnerships.length - 1] : null;
    return `
      <div class="card" style="margin-bottom:${compact ? '8px' : '12px'};padding:${compact ? '10px' : '14px'}">
        <div class="card-title"><span>${idx === 0 ? '1st' : '2nd'} Inns · ${getTeam(inn.batId).name}</span><span>${inn.runs}/${inn.wkts} (${fmtOv(inn.legalBalls)})</span></div>
        <div class="muted" style="margin-bottom:6px">Extras: <strong>${inn.extras}</strong> (${ex.b} B, ${ex.lb} LB, ${ex.wd} WD, ${ex.nb} NB)${activePship && idx === m.innings.length - 1 ? ` · 🤝 Stand: <strong>${activePship.r} (${activePship.b})</strong>` : ''}</div>
        <div class="table-scroll">
          <table><thead><tr><th>Batsman</th><th class="num">R</th><th class="num">B</th><th class="num">4s</th><th class="num">6s</th><th class="num">SR</th></tr></thead>
          <tbody>${Object.entries(inn.batStats || {}).map(([pid, b]) => `<tr><td style="cursor:pointer" onclick="sfxClick();closeModal();navigate('playerProfile',{playerId:'${pid}'})"><strong>${getPlayer(pid).name}${!b.out && (pid === inn.striker || pid === inn.nonStriker) ? '*' : ''}</strong>${impBadge(m, pid)}<div class="muted" style="font-size:10px">${b.how || 'not out'}</div></td><td class="num"><strong>${b.r}</strong></td><td class="num">${b.b}</td><td class="num">${b.f4}</td><td class="num">${b.f6}</td><td class="num">${b.b ? (b.r * 100 / b.b).toFixed(1) : '0.0'}</td></tr>`).join('')}</tbody></table>
        </div>
        ${activeBowlers.length ? `<div class="table-scroll" style="margin-top:8px">
          <table><thead><tr><th>Bowler</th><th class="num">O</th><th class="num">R</th><th class="num">W</th><th class="num">ER</th></tr></thead>
          <tbody>${activeBowlers.map(([pid, bw]) => `<tr><td style="cursor:pointer" onclick="sfxClick();closeModal();navigate('playerProfile',{playerId:'${pid}'})">${getPlayer(pid).name}${impBadge(m, pid)}</td><td class="num">${fmtOv(bw.balls)}</td><td class="num">${bw.r}</td><td class="num"><strong>${bw.w}</strong></td><td class="num">${bw.balls ? (bw.r / (bw.balls / 6)).toFixed(2) : '0.00'}</td></tr>`).join('')}</tbody></table>
        </div>` : ''}
        ${fow.length ? `<div class="fow-strip"><strong>Fall of Wickets:</strong> ${fow.join(', ')}</div>` : ''}
      </div>`;
  }).join('');
}

function openLiveScoreboardModal(matchId) {
  sfxClick();
  const m = findMatch(matchId);
  if (!m) return;
  openModal(`
    <div class="row-between" style="margin-bottom:8px">
      <h3 style="margin:0">📋 Live Scoreboard</h3>
      <button class="btn btn-sm btn-muted" onclick="sfxClick();closeModal()">✕ Close</button>
    </div>
    ${buildLiveScorecardHTML(m, true)}
    <button class="btn btn-primary" style="width:100%" onclick="sfxClick();closeModal()">Back to Scorer</button>
  `);
}

/* Best Partnership & Match Impact */
function getBestPartnership(m) {
  let best = null;
  m.innings.forEach(inn => {
    if (inn.partnerships && inn.partnerships.length) {
      inn.partnerships.forEach(p => {
        if (!best || p.r > best.r) best = { r: p.r, b: p.b, label: `${cleanName(getPlayer(p.b1).name)} & ${cleanName(getPlayer(p.b2).name)}` };
      });
    } else if (inn.overLogs && inn.overLogs.length) {
      let curR = 0, curB = 0, curPair = '';
      inn.overLogs.forEach(o => {
        const pair = o[2].split('&').slice(0, 2).map(s => s.trim()).join(' & ');
        if (!curPair) curPair = pair;
        o[4].forEach(tok => {
          const isW = tok === 'W', isEx = tok.includes('wd') || tok.includes('nb');
          const rVal = isW ? 0 : (parseInt(tok, 10) || 0) + (isEx ? 1 : 0);
          curR += rVal; if (!isEx) curB++;
          if (isW) { if (!best || curR > best.r) best = { r: curR, b: curB, label: curPair }; curR = 0; curB = 0; curPair = pair; }
        });
      });
      if (curR > 0 && (!best || curR > best.r)) best = { r: curR, b: curB, label: curPair };
    }
  });
  return best;
}

function computeMatchImpact(m) {
  if (!m || !m.innings || !m.innings.length) return [];
  const totalRuns = m.innings.reduce((a, i) => a + i.runs, 0), totalBalls = m.innings.reduce((a, i) => a + Math.max(1, i.legalBalls), 0);
  const matchRPO = (totalRuns / totalBalls) * 6, matchSR = (totalRuns / totalBalls) * 100;
  const map = {};
  const ensure = (pid, tid) => { if (!map[pid]) map[pid] = { id: pid, name: getPlayer(pid).name, teamId: tid, pts: 0, bat: null, bowl: null, catches: 0, runouts: 0 }; return map[pid]; };
  m.innings.forEach((inn, idx) => {
    Object.entries(inn.batStats || {}).forEach(([pid, b]) => {
      const rec = ensure(pid, inn.batId); rec.bat = b;
      let p = b.r * 1.15 + b.f4 * 1.5 + b.f6 * 2.5 + (b.r >= 100 ? 28 : b.r >= 50 ? 14 : b.r >= 30 ? 6 : 0);
      if (b.b >= 10) p += ((b.r * 100 / b.b) - matchSR) * 0.14;
      if (idx === 1 && !b.out && m.winner === inn.batId && b.r >= 20) p += 12;
      rec.pts += Math.max(0, p);
      const how = b.how || '', cM = how.match(/^c\s+(.+?)\s+b\s+/i), rM = how.match(/Run out\s*\((.+?)\)/i);
      if (cM) { const fid = findPlayerId(state, inn.bowlId, cM[1]); if (fid) { const f = ensure(fid, inn.bowlId); f.catches++; f.pts += 10; } }
      else if (rM) { const fid = findPlayerId(state, inn.bowlId, rM[1]); if (fid) { const f = ensure(fid, inn.bowlId); f.runouts++; f.pts += 14; } }
    });
    Object.entries(inn.bowlStats || {}).forEach(([pid, bw]) => {
      if (bw.balls <= 0 && bw.w <= 0) return;
      const rec = ensure(pid, inn.bowlId); rec.bowl = bw;
      let p = bw.w * 26 + (bw.w >= 5 ? 24 : bw.w >= 4 ? 16 : bw.w >= 3 ? 9 : 0);
      if (bw.balls >= 12) p += (matchRPO - (bw.r / (bw.balls / 6))) * 4.2;
      rec.pts += Math.max(0, p);
    });
  });
  Object.values(map).forEach(r => {
    if (r.bat && r.bowl && r.bat.r >= 20 && r.bowl.w >= 1) r.pts += 15;
    if (m.winner && r.teamId === m.winner) r.pts *= 1.15;
    r.pts = +r.pts.toFixed(1);
  });
  return Object.values(map).sort((a, b) => b.pts - a.pts);
}

/* Detailed Player Profile Stats + Last 5 Innings Recent Form */
function computeDetailedPlayerProfile(pid, scope = 'season') {
  const p = getPlayer(pid), pClean = cleanName(p.name).toLowerCase();
  const s = {
    matches: 0, mom: 0, mvp: 0, recentForm: [],
    batInns: 0, runs: 0, balls: 0, notOuts: 0, outs: 0, hs: 0, hsNotOut: false, f4: 0, f6: 0, f30: 0, f50: 0, f100: 0, ducks: 0,
    bowlInns: 0, bBalls: 0, bRuns: 0, wkts: 0, maidens: 0, bestW: 0, bestR: 999, wides: 0, nbs: 0, dots: 0, w4: 0, w5: 0,
    catches: 0, stumpings: 0, runouts: 0
  };
  getAllMatches(scope).filter(m => m.status === 'completed').forEach(m => {
    let inMatch = false;
    if (m.playingXI && ((m.playingXI[m.t1] || []).includes(pid) || (m.playingXI[m.t2] || []).includes(pid))) inMatch = true;
    if (Array.isArray(m.impactPlayers) && m.impactPlayers.includes(pid)) inMatch = true;
    if (Array.isArray(m.impactReplaced) && m.impactReplaced.includes(pid)) inMatch = true;
    const impacts = computeMatchImpact(m);
    if (impacts[0] && impacts[0].id === pid) s.mom++;
    const myImp = impacts.find(x => x.id === pid);
    if (myImp) s.mvp = +(s.mvp + myImp.pts).toFixed(1);

    m.innings.forEach(inn => {
      if (inn.batStats && inn.batStats[pid]) {
        inMatch = true; s.batInns++;
        const b = inn.batStats[pid];
        s.recentForm.push({ r: b.r, out: b.out });
        s.runs += b.r; s.balls += b.b; s.f4 += b.f4; s.f6 += b.f6;
        if (b.out) { s.outs++; if (b.r === 0) s.ducks++; } else { s.notOuts++; }
        if (b.r > s.hs || (b.r === s.hs && !b.out && !s.hsNotOut)) { s.hs = b.r; s.hsNotOut = !b.out; }
        if (b.r >= 100) s.f100++; else if (b.r >= 50) s.f50++; else if (b.r >= 30) s.f30++;
      }
      if (inn.bowlStats && inn.bowlStats[pid] && (inn.bowlStats[pid].balls > 0 || inn.bowlStats[pid].w > 0)) {
        inMatch = true; s.bowlInns++;
        const bw = inn.bowlStats[pid];
        s.bBalls += bw.balls; s.bRuns += bw.r; s.wkts += bw.w;
        if (bw.w >= 5) s.w5++; else if (bw.w >= 4) s.w4++;
        if (bw.w > s.bestW || (bw.w === s.bestW && bw.w > 0 && bw.r < s.bestR)) { s.bestW = bw.w; s.bestR = bw.r; }
      }
      getOverLogs(inn).forEach(o => {
        if (cleanName(o[1]).toLowerCase() === pClean) {
          inMatch = true;
          if (o[3] === 0 && o[4].filter(t => !t.includes('wd') && !t.includes('nb')).length >= 6) s.maidens++;
          o[4].forEach(t => { if (t === '0') s.dots++; if (t.includes('wd')) s.wides++; if (t.includes('nb')) s.nbs++; });
        }
      });
      if (inn.bowlId === p.teamId) {
        Object.values(inn.batStats || {}).forEach(b => {
          const how = b.how || '';
          const cM = how.match(/^c\s+(.+?)\s+b\s+/i), stM = how.match(/^st\s+(.+?)\s+b\s+/i), roM = how.match(/Run out\s*\((.+?)\)/i);
          if (cM && cleanName(cM[1]).toLowerCase() === pClean) { s.catches++; inMatch = true; }
          if (stM && cleanName(stM[1]).toLowerCase() === pClean) { s.stumpings++; inMatch = true; }
          if (roM && cleanName(roM[1]).toLowerCase() === pClean) { s.runouts++; inMatch = true; }
        });
      }
    });
    if (inMatch) s.matches++;
  });
  s.recentForm = s.recentForm.slice(-5);
  return s;
}

function getOverLogs(inn) {
  if (inn.overLogs && inn.overLogs.length) return inn.overLogs;
  if (!inn.balls || !inn.balls.length) return [];
  const byOv = {};
  inn.balls.forEach(b => {
    if (!byOv[b.ov]) byOv[b.ov] = { ov: b.ov, bowler: getPlayer(b.bowler).name, batters: new Set(), runs: 0, tokens: [] };
    const o = byOv[b.ov]; o.batters.add(getPlayer(b.striker).name); o.runs += b.totalRun;
    o.tokens.push(b.wicket ? 'W' : b.wide ? `${b.runs}wd` : b.nb ? `${b.runs}nb` : b.byes ? `${b.runs}b` : b.lb ? `${b.runs}lb` : String(b.runs));
  });
  return Object.values(byOv).sort((a, b) => a.ov - b.ov).map(o => [o.ov, o.bowler, [...o.batters].join(' & '), o.runs, o.tokens]);
}

function computePointsTable(season = getSeason(), upToMatchNum = null) {
  const map = {};
  state.teams.forEach(t => map[t.id] = { id: t.id, m: 0, w: 0, l: 0, d: 0, pts: 0, rf: 0, of: 0, ra: 0, oa: 0, nrr: 0 });
  season.matches.filter(m => m.status === 'completed' && m.innings.length >= 2 && (upToMatchNum === null || m.num <= upToMatchNum)).forEach(m => {
    const i1 = m.innings[0], i2 = m.innings[1], t1 = map[i1.batId], t2 = map[i2.batId];
    if (!t1 || !t2) return;
    t1.m++; t2.m++;
    if (m.winner === i1.batId) { t1.w++; t1.pts += 2; t2.l++; }
    else if (m.winner === i2.batId) { t2.w++; t2.pts += 2; t1.l++; }
    else { t1.d++; t2.d++; t1.pts += 1; t2.pts += 1; }
    const ov1 = i1.wkts >= 10 ? 20 : i1.legalBalls / 6, ov2 = i2.wkts >= 10 ? 20 : i2.legalBalls / 6;
    t1.rf += i1.runs; t1.of += ov1; t1.ra += i2.runs; t1.oa += ov2;
    t2.rf += i2.runs; t2.of += ov2; t2.ra += i1.runs; t2.oa += ov1;
  });
  return Object.values(map).map(r => { r.nrr = +(((r.of > 0 ? r.rf / r.of : 0) - (r.oa > 0 ? r.ra / r.oa : 0))).toFixed(3); return r; })
    .sort((a, b) => b.pts - a.pts || b.nrr - a.nrr || b.w - a.w);
}

function aggregatePlayerStats(scope = 'season') {
  const stats = {};
  state.players.forEach(p => stats[p.id] = { id: p.id, name: p.name, teamId: p.teamId, archived: p.archived, m: 0, runs: 0, balls: 0, f4: 0, f6: 0, hs: 0, f50: 0, f100: 0, outs: 0, bBalls: 0, bRuns: 0, wkts: 0, w4: 0, mvp: 0 });
  getAllMatches(scope).filter(m => m.status === 'completed').forEach(m => {
    const played = new Set();
    computeMatchImpact(m).forEach(im => { if (stats[im.id]) stats[im.id].mvp = +(stats[im.id].mvp + im.pts).toFixed(1); });
    m.innings.forEach(inn => {
      Object.entries(inn.batStats || {}).forEach(([pid, b]) => {
        if (!stats[pid]) return; played.add(pid); const s = stats[pid];
        s.runs += b.r; s.balls += b.b; s.f4 += b.f4; s.f6 += b.f6;
        if (b.out) s.outs++; if (b.r > s.hs) s.hs = b.r;
        if (b.r >= 100) s.f100++; else if (b.r >= 50) s.f50++;
      });
      Object.entries(inn.bowlStats || {}).forEach(([pid, bw]) => {
        if (!stats[pid] || (bw.balls <= 0 && bw.w <= 0)) return; played.add(pid); const s = stats[pid];
        s.bBalls += bw.balls; s.bRuns += bw.r; s.wkts += bw.w; if (bw.w >= 4) s.w4++;
      });
    });
    played.forEach(pid => { if (stats[pid]) stats[pid].m++; });
  });
  return Object.values(stats).map(s => ({ ...s, sr: s.balls > 0 ? +(s.runs * 100 / s.balls).toFixed(1) : 0, econ: s.bBalls > 0 ? +(s.bRuns / (s.bBalls / 6)).toFixed(2) : 0 }));
}

/* Live Mindset Pulse & Win Probability */
function getLastMatchPerf(pid, currentMatchId) {
  const completed = getAllMatches('all').filter(m => m.status === 'completed' && m.id !== currentMatchId);
  for (let i = completed.length - 1; i >= 0; i--) {
    const m = completed[i]; let bat = null, bowl = null, teamId = null, lostClose = false;
    m.innings.forEach((inn, idx) => {
      if (inn.batStats && inn.batStats[pid]) { bat = inn.batStats[pid]; teamId = inn.batId; if (idx === 1 && m.winner !== inn.batId && !bat.out) lostClose = true; }
      if (inn.bowlStats && inn.bowlStats[pid] && inn.bowlStats[pid].balls > 0) { bowl = inn.bowlStats[pid]; teamId = inn.bowlId; }
    });
    if (bat || bowl) return { bat, bowl, won: m.winner === teamId, lostClose };
  }
  return null;
}

function getSmartBatterMood(pid, bStat, matchId) {
  const p = getPlayer(pid), pers = getPersonality(p.name), role = getRoleInfo(p.name), last = getLastMatchPerf(pid, matchId);
  if (!bStat || bStat.b <= 2) {
    if (last && last.lostClose) return { tag: 'Redemption 🔥', cls: 'b-red', txt: pers === 'Aggressive' ? "That last loss is on me. Finishing it with overs to spare!" : "Last match, we lost because of me. Not this time!" };
    if (last && last.bat && last.bat.r >= 110) return { tag: '110+ Momentum 🚀', cls: 'b-orange', txt: pers === 'Aggressive' ? "I blasted them last match. Going even bigger today!" : "I have done a great job. Continuing the momentum." };
    if (last && last.bat && last.bat.r >= 90 && last.bat.r <= 99) return { tag: 'Missed 100 😤', cls: 'b-orange', txt: "Left a century out there last game. Finishing the job today." };
    if (last && last.bat && last.bat.r >= 45 && last.bat.r <= 49) return { tag: 'Missed 50', cls: 'b-orange', txt: "Missed a fifty last game. Converting it big this time." };
    if (role.capType === 'Batting Captain') return { tag: 'Skipper Guard', cls: 'b-blue', txt: "As captain, I need to set the tone right from ball one." };
    if (role.capType === 'All-Rounder Captain') return { tag: 'Leader Mode', cls: 'b-purple', txt: "Bat, ball, or field—finding a way to flip this game." };
    if (role.isWk) return { tag: 'Keeper Focus', cls: 'b-blue', txt: "Read the pitch well behind the stumps—time to cash in." };
    return { tag: 'Calm Arrival', cls: 'b-blue', txt: 'Fresh at the crease — watching the ball closely first.' };
  }
  const sr = (bStat.r * 100) / Math.max(1, bStat.b);
  if (bStat.r >= 30 || sr >= 165) return { tag: pers === 'Aggressive' ? 'Blasting 🔥' : 'In The Zone', cls: 'b-orange', txt: pers === 'Aggressive' ? "Seeing it like a football! Every ball is going to the fence." : "Pure timing — keeping this tempo rolling." };
  if (sr < 95 && bStat.b >= 8) return { tag: 'Under Pressure', cls: 'b-red', txt: "Dots building up — need a boundary to break the shackles." };
  return { tag: 'Locked In', cls: 'b-green', txt: "Rotating strike smartly and waiting for the loose ball." };
}

function getSmartBowlerMood(pid, bwStat, matchId) {
  const p = getPlayer(pid), role = getRoleInfo(p.name), last = getLastMatchPerf(pid, matchId);
  if (!bwStat || bwStat.balls < 3) {
    if (role.capType === 'Bowling Captain') return { tag: 'Skipper Spell', cls: 'b-blue', txt: "Taking the tough overs myself — leading with the ball." };
    if (last && last.bowl && last.bowl.w >= 4) return { tag: 'Hot Spell 🎯', cls: 'b-green', txt: "They couldn't pick me last game. Hunting another haul!" };
    if (last && last.bowl && last.bowl.r >= 45) return { tag: 'Bounce Back', cls: 'b-orange', txt: "Took a beating last match. Hitting hard lengths today." };
    if (role.isAR) return { tag: 'All-Rounder', cls: 'b-purple', txt: "Looking to make a crucial breakthrough with the ball." };
    return { tag: 'Fresh Spell', cls: 'b-blue', txt: 'Finding rhythm and testing the batters early.' };
  }
  const er = bwStat.r / (bwStat.balls / 6);
  if (bwStat.w >= 2 || er <= 7.0) return { tag: 'Lethal 🎯', cls: 'b-green', txt: "Smelling another wicket — choking the scoring rate!" };
  if (er >= 10.5) return { tag: 'Under Attack', cls: 'b-red', txt: "Going for runs — switching to variations and yorkers." };
  return { tag: 'Disciplined', cls: 'b-blue', txt: "Sticking to the plan and building dot-ball pressure." };
}

function calcWinProb(m, inn) {
  if (m.innings.length === 1) {
    const proj = inn.legalBalls > 0 ? (inn.runs / inn.legalBalls) * 120 - inn.wkts * 4 : 170;
    const batP = Math.max(15, Math.min(85, Math.round(50 + (proj - 172) * 0.65)));
    return { batId: inn.batId, bowlId: inn.bowlId, batP, bowlP: 100 - batP };
  } else {
    const target = m.innings[0].runs + 1, need = Math.max(0, target - inn.runs), remB = Math.max(1, 120 - inn.legalBalls);
    if (need === 0) return { batId: inn.batId, bowlId: inn.bowlId, batP: 100, bowlP: 0 };
    if (inn.wkts >= 10) return { batId: inn.batId, bowlId: inn.bowlId, batP: 0, bowlP: 100 };
    const rrr = (need / remB) * 6, wktsLeft = 10 - inn.wkts;
    let score = 55 + (9.2 - rrr) * 6.5 + (wktsLeft - 5) * 4.5;
    const batP = Math.max(4, Math.min(96, Math.round(score)));
    return { batId: inn.batId, bowlId: inn.bowlId, batP, bowlP: 100 - batP };
  }
}

/* Navigation & Modals */
function navigate(page, params = {}, push = true) {
  if (push && (route.page !== page || JSON.stringify(route.params) !== JSON.stringify(params))) historyStack.push({ ...route });
  route = { page, params }; render(); window.scrollTo(0, 0);
}
function goBack() { if (historyStack.length) { route = historyStack.pop(); render(); } else navigate('home', {}, false); }
function switchSeason(id) { state.activeSeasonId = id; saveState(); render(); }
function createNewSeason() {
  const num = state.seasons.length + 1, id = 's' + num;
  state.seasons.push({ id, name: 'Season ' + num, champion: null, matches: generateSchedule(id), playoffs: [] });
  state.activeSeasonId = id; saveState(); render();
}
function closeModal() { if (timerInterval) { clearInterval(timerInterval); timerInterval = null; } document.getElementById('modalRoot').innerHTML = ''; }
function openModal(html) { document.getElementById('modalRoot').innerHTML = `<div class="modal-bg"><div class="modal">${html}</div></div>`; }
function findMatch(matchId) {
  for (const s of state.seasons) { const m = s.matches.find(x => x.id === matchId) || (s.playoffs || []).find(x => x.id === matchId); if (m) return m; }
  return null;
}

/* Pre-Match Flow: Coin Toss -> Captain's Talk -> Playing XI -> Opening Bowler */
function openTossModal(matchId) {
  sfxClick(); const m = findMatch(matchId); if (!m) return;
  const t1P = state.players.filter(p => p.teamId === m.t1 && !p.archived).sort((a, b) => a.order - b.order).map(p => p.id);
  const t2P = state.players.filter(p => p.teamId === m.t2 && !p.archived).sort((a, b) => a.order - b.order).map(p => p.id);
  tossState = { step: 'toss', matchId, t1: m.t1, t2: m.t2, result: null, winner: null, batFirst: null, xi: { [m.t1]: t1P.slice(0, 11), [m.t2]: t2P.slice(0, 11) }, bench: { [m.t1]: t1P.slice(11), [m.t2]: t2P.slice(11) }, showAll: false };
  renderTossFlow();
}
function getCaptainQuote(teamId, wonToss, batFirst) {
  const cap = state.players.find(p => p.teamId === teamId && p.name.includes('(C)')) || state.players.find(p => p.teamId === teamId);
  const pt = computePointsTable(), rank = pt.findIndex(r => r.id === teamId) + 1;
  const action = batFirst === teamId ? 'batting first' : 'chasing';
  const lines = wonToss
    ? [`We're happy with ${action} today. The boys are fired up—time to execute our plans and grab 2 crucial points!`, `Good toss to win! Sitting at #${rank}, we want to keep the momentum rolling with a fearless show today.`]
    : [`We actually didn't mind ${action} anyway. Every match matters right now—our squad is ready to fight till the last ball!`, `Big clash for us at #${rank}. Back our strengths, stay calm under pressure, and let the cricket do the talking.`];
  return { capName: cap ? cap.name : `${teamId} Skipper`, txt: lines[Math.floor(Math.random() * lines.length)] };
}
function renderTossFlow() {
  const ts = tossState, t1 = getTeam(ts.t1), t2 = getTeam(ts.t2);
  if (ts.step === 'toss') {
    openModal(`
      <h3>🪙 Coin Toss: ${t1.short} vs ${t2.short}</h3>
      <div class="muted" style="text-align:center">${t1.name} calls Heads or Tails:</div>
      <div class="coin" id="tossCoin">IPL</div>
      <div class="grid-2" style="margin-top:12px">
        <button class="btn btn-primary" onclick="flipCoin('HEADS')">HEADS</button>
        <button class="btn btn-accent" onclick="flipCoin('TAILS')">TAILS</button>
      </div>
      <button class="btn btn-muted" style="width:100%;margin-top:8px" onclick="sfxClick();closeModal()">Cancel</button>
    `);
  } else if (ts.step === 'decide') {
    const winT = getTeam(ts.winner);
    openModal(`
      <h3>🪙 It's ${ts.result}!</h3>
      <div class="coin">${ts.result[0]}</div>
      <p style="text-align:center;font-weight:700;margin-bottom:12px">${winT.name} (${winT.short}) won the toss!</p>
      <div class="grid-2">
        <button class="btn btn-primary" onclick="chooseTossDecision('BAT')">🏏 Elect to BAT</button>
        <button class="btn btn-outline" onclick="chooseTossDecision('BOWL')">⚾ Elect to BOWL</button>
      </div>
    `);
  } else if (ts.step === 'cap1' || ts.step === 'cap2') {
    const tid = ts.step === 'cap1' ? ts.t1 : ts.t2, t = getTeam(tid);
    const q = getCaptainQuote(tid, ts.winner === tid, ts.batFirst);
    openModal(`
      <h3>🎤 Captain's Talk · ${t.short}</h3>
      <div class="pill-team" style="margin-bottom:6px"><span class="dot" style="background:${t.color};width:12px;height:12px"></span>${q.capName}</div>
      <div class="cap-quote">"${q.txt}"</div>
      <button class="btn btn-primary" style="width:100%" onclick="sfxClick();tossState.step='${ts.step === 'cap1' ? 'cap2' : 'xi1'}';renderTossFlow()">${ts.step === 'cap1' ? 'Next Captain →' : 'Set Playing XI →'}</button>
    `);
  } else if (ts.step === 'xi1' || ts.step === 'xi2') {
    const tid = ts.step === 'xi1' ? ts.batFirst : (ts.batFirst === ts.t1 ? ts.t2 : ts.t1);
    const xi = ts.xi[tid], bench = ts.bench[tid];
    openModal(`
      <h3>👕 ${getTeam(tid).short} Playing XI (${xi.length}/11)</h3>
      <div class="muted" style="margin-bottom:8px">Tap ↑↓ for batting order, or swap with Bench below.</div>
      ${xi.map((pid, i) => `<div class="drag-item"><span><strong>${i + 1}.</strong> ${getPlayer(pid).name}</span><div style="display:flex;gap:3px"><button class="btn btn-sm btn-muted" onclick="xiMove('${tid}',${i},-1)">↑</button><button class="btn btn-sm btn-muted" onclick="xiMove('${tid}',${i},1)">↓</button><button class="btn btn-sm btn-muted" onclick="xiToggle('${tid}','${pid}',true)">Bench</button></div></div>`).join('')}
      <div class="card-title" style="margin-top:10px">🪑 Bench / Impact Options (${bench.length})</div>
      ${bench.map(pid => `<div class="drag-item" style="background:var(--soft)"><span>${getPlayer(pid).name}</span><button class="btn btn-sm btn-outline" onclick="xiToggle('${tid}','${pid}',false)">+ Add XI</button></div>`).join('') || '<div class="muted">No bench players</div>'}
      <button class="btn btn-primary" style="width:100%;margin-top:10px" onclick="sfxClick();tossState.step='${ts.step === 'xi1' ? 'xi2' : 'bowler'}';renderTossFlow()">${ts.step === 'xi1' ? 'Next Team XI →' : 'Choose Opening Bowler →'}</button>
    `);
  } else if (ts.step === 'bowler') {
    const bowlId = ts.batFirst === ts.t1 ? ts.t2 : ts.t1;
    const allXI = ts.xi[bowlId].map(id => getPlayer(id));
    const filtered = ts.showAll ? allXI : allXI.filter(b => isBowlerOrAR(b.name));
    const list = filtered.length ? filtered : allXI;
    openModal(`
      <h3>⚾ Opening Bowler (${getTeam(bowlId).short})</h3>
      <p class="muted" style="margin-bottom:10px"><strong>${getTeam(ts.batFirst).short}</strong> bats first. Select opening bowler:</p>
      <div class="form-group"><select id="openBowlerSel">${list.map(b => `<option value="${b.id}">${b.name}</option>`).join('')}</select></div>
      <label style="font-size:12px;display:flex;align-items:center;gap:6px;margin-bottom:12px;cursor:pointer"><input type="checkbox" ${ts.showAll ? 'checked' : ''} onchange="tossState.showAll=this.checked;renderTossFlow()"> Show part-timers / all XI</label>
      <button class="btn btn-primary" style="width:100%" onclick="startLiveMatch()">🏏 Start Match</button>
    `);
  }
}
function xiMove(tid, idx, dir) { sfxClick(); const arr = tossState.xi[tid]; if (idx + dir < 0 || idx + dir >= arr.length) return; [arr[idx], arr[idx + dir]] = [arr[idx + dir], arr[idx]]; renderTossFlow(); }
function xiToggle(tid, pid, toBench) {
  sfxClick();
  if (toBench) { tossState.xi[tid] = tossState.xi[tid].filter(x => x !== pid); tossState.bench[tid].push(pid); }
  else { tossState.bench[tid] = tossState.bench[tid].filter(x => x !== pid); tossState.xi[tid].push(pid); }
  renderTossFlow();
}
function flipCoin(call) {
  sfxCoin(); const coin = document.getElementById('tossCoin'); if (coin) coin.classList.add('spin');
  setTimeout(() => {
    const res = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
    tossState.result = res; tossState.winner = (call === res) ? tossState.t1 : tossState.t2;
    tossState.step = 'decide'; renderTossFlow();
  }, 450);
}
function chooseTossDecision(dec) {
  sfxClick();
  tossState.batFirst = dec === 'BAT' ? tossState.winner : (tossState.winner === tossState.t1 ? tossState.t2 : tossState.t1);
  tossState.step = 'cap1'; renderTossFlow();
}
function startLiveMatch() {
  sfxClick(); const ts = tossState, m = findMatch(ts.matchId);
  const batId = ts.batFirst, bowlId = batId === m.t1 ? m.t2 : m.t1;
  const openBowler = document.getElementById('openBowlerSel').value;
  m.playingXI = ts.xi; m.bench = ts.bench; m.status = 'live'; m.superOver = null;
  m.impactUsed = { [m.t1]: false, [m.t2]: false };
  m.impactPlayers = [];
  m.impactReplaced = [];
  const batXI = m.playingXI[batId];
  m.innings = [{
    batId, bowlId, runs: 0, wkts: 0, legalBalls: 0, extras: 0, extrasDetail: { b: 0, lb: 0, wd: 0, nb: 0 }, ppRuns: 0, deathRuns: 0,
    striker: batXI[0], nonStriker: batXI[1], bowler: openBowler, freeHit: false,
    batStats: { [batXI[0]]: { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' }, [batXI[1]]: { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' } },
    bowlStats: {}, balls: [], fow: [],
    commentary: [`🏏 Match #${m.num} is underway! ${getTeam(batId).name} open with ${speakName(getPlayer(batXI[0]).name, 'full')} & ${speakName(getPlayer(batXI[1]).name, 'full')}.`],
    partnerships: [{ b1: batXI[0], b2: batXI[1], r: 0, b: 0 }], to1Done: false, to2Done: false
  }];
  closeModal(); saveState(); navigate('scorer', { matchId: m.id });
}

/* v5.1 Impact Player Sub (1 per team per match + IMP badge) */
function openImpactSubModal(matchId) {
  sfxClick(); const m = findMatch(matchId), inn = m.innings[m.innings.length - 1];
  ensureMatchImpact(m);
  const batUsed = !!m.impactUsed[inn.batId];
  const bowlUsed = !!m.impactUsed[inn.bowlId];
  if (batUsed && bowlUsed) { alert('Both teams have already used their Impact Player in this match!'); return; }
  const defaultTeam = !batUsed ? inn.batId : inn.bowlId;
  openModal(`
    <h3>⚡ Impact Player Substitution</h3>
    <div class="muted" style="margin-bottom:8px">1 Impact Sub per team per match · ${inn.batId}: <strong>${batUsed ? 'Used ✓' : 'Available'}</strong> · ${inn.bowlId}: <strong>${bowlUsed ? 'Used ✓' : 'Available'}</strong></div>
    <div class="form-group"><label>Select Team</label>
      <select id="impTeam" onchange="refreshImpactLists('${matchId}')">
        <option value="${inn.batId}" ${batUsed ? 'disabled' : ''} ${defaultTeam === inn.batId ? 'selected' : ''}>${inn.batId} (Batting)${batUsed ? ' — Used' : ''}</option>
        <option value="${inn.bowlId}" ${bowlUsed ? 'disabled' : ''} ${defaultTeam === inn.bowlId ? 'selected' : ''}>${inn.bowlId} (Bowling)${bowlUsed ? ' — Used' : ''}</option>
      </select>
    </div>
    <div class="form-group"><label>Player Coming IN (from Bench)</label><select id="impIn"></select></div>
    <div class="form-group"><label>Player Going OUT (from XI)</label><select id="impOut"></select></div>
    <div class="row-between"><button class="btn btn-muted" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="confirmImpactSub('${matchId}')">Confirm Sub</button></div>
  `);
  refreshImpactLists(matchId);
}
function refreshImpactLists(matchId) {
  const m = findMatch(matchId), inn = m.innings[m.innings.length - 1], tid = document.getElementById('impTeam').value;
  ensureMatchImpact(m);
  const xi = (m.playingXI && m.playingXI[tid]) || state.players.filter(p => p.teamId === tid && !p.archived).slice(0, 11).map(p => p.id);
  const benchRaw = (m.bench && m.bench[tid]) || state.players.filter(p => p.teamId === tid && !p.archived).slice(11).map(p => p.id);
  const bench = benchRaw.filter(id => !m.impactReplaced.includes(id));
  const midOver = inn.legalBalls % 6 !== 0;

  document.getElementById('impIn').innerHTML = bench.map(id => `<option value="${id}">${getPlayer(id).name}</option>`).join('') || '<option value="">No bench players</option>';
  let firstOut = null;
  document.getElementById('impOut').innerHTML = xi.map(id => {
    const isAtCrease = tid === inn.batId && (id === inn.striker || id === inn.nonStriker);
    const isMidOverBowler = tid === inn.bowlId && midOver && id === inn.bowler;
    const locked = isAtCrease || isMidOverBowler;
    if (!locked && !firstOut) firstOut = id;
    const tag = isAtCrease ? ' (Batting now)' : isMidOverBowler ? ' (Mid-over)' : '';
    return `<option value="${id}" ${locked ? 'disabled' : ''} ${id === firstOut ? 'selected' : ''}>${getPlayer(id).name}${tag}</option>`;
  }).join('');
}
function confirmImpactSub(matchId) {
  const m = findMatch(matchId), inn = m.innings[m.innings.length - 1];
  ensureMatchImpact(m);
  const tid = document.getElementById('impTeam').value, inId = document.getElementById('impIn').value, outId = document.getElementById('impOut').value;
  if (!inId || !outId) { closeModal(); return; }
  if (m.impactUsed[tid]) { alert(`${tid} has already used its Impact Player in this match!`); closeModal(); return; }
  if (!m.playingXI) m.playingXI = {}; if (!m.bench) m.bench = {};
  if (!m.playingXI[tid]) m.playingXI[tid] = state.players.filter(p => p.teamId === tid && !p.archived).slice(0, 11).map(p => p.id);
  if (!m.bench[tid]) m.bench[tid] = state.players.filter(p => p.teamId === tid && !p.archived).slice(11).map(p => p.id);

  m.playingXI[tid] = m.playingXI[tid].filter(x => x !== outId);
  m.playingXI[tid].push(inId);
  m.bench[tid] = m.bench[tid].filter(x => x !== inId);
  m.impactUsed[tid] = true;
  if (!m.impactPlayers.includes(inId)) m.impactPlayers.push(inId);
  if (!m.impactReplaced.includes(outId)) m.impactReplaced.push(outId);

  const line = `⚡ IMPACT SUB (${tid}): ${speakName(getPlayer(inId).name, 'full')} comes IN for ${speakName(getPlayer(outId).name, 'full')}!`;
  if (!inn.commentary) inn.commentary = [];
  inn.commentary.unshift(line);
  triggerFlash(`⚡ IMPACT SUB<div style="font-size:14px;margin-top:4px">${speakName(getPlayer(inId).name, 'full')} (${tid})</div>`, 'f-mile');
  speakText(line); sfxClick(); closeModal(); saveState(); render();
}

/* Retired Hurt / Swap Batter Mid-Innings */
function openSwapBatterModal(matchId) {
  sfxClick(); const m = findMatch(matchId), inn = m.innings[m.innings.length - 1];
  const batPool = (m.playingXI && m.playingXI[inn.batId]) ? m.playingXI[inn.batId].map(id => getPlayer(id)) : state.players.filter(p => p.teamId === inn.batId && !p.archived);
  const avail = batPool.filter(p => p.id !== inn.striker && p.id !== inn.nonStriker && (!inn.batStats[p.id] || !inn.batStats[p.id].out));
  if (!avail.length) { alert('No available batters left on the bench/XI!'); return; }
  openModal(`
    <h3>🔄 Retire Hurt / Swap Batter</h3>
    <div class="form-group"><label>Batter Leaving Crease</label>
      <select id="retWho"><option value="striker">${getPlayer(inn.striker).name} (Striker)</option><option value="nonStriker">${getPlayer(inn.nonStriker).name} (Non-Striker)</option></select>
    </div>
    <div class="form-group"><label>Incoming Batter</label>
      <select id="retIn">${avail.map(p => `<option value="${p.id}">${p.name}${isImpactPlayer(m, p.id) ? ' [IMP]' : ''}${inn.batStats[p.id] ? ' (Ret. Hurt)' : ''}</option>`).join('')}</select>
    </div>
    <div class="row-between"><button class="btn btn-muted" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="confirmSwapBatter('${matchId}')">Swap Batter</button></div>
  `);
}
function confirmSwapBatter(matchId) {
  sfxClick(); const m = findMatch(matchId), inn = m.innings[m.innings.length - 1];
  const slot = document.getElementById('retWho').value, inId = document.getElementById('retIn').value;
  const outId = slot === 'striker' ? inn.striker : inn.nonStriker;
  if (inn.batStats[outId] && inn.batStats[outId].b === 0 && inn.batStats[outId].r === 0) {
    delete inn.batStats[outId];
  } else if (inn.batStats[outId]) {
    inn.batStats[outId].how = 'retired hurt';
  }
  if (!inn.batStats[inId]) inn.batStats[inId] = { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' };
  else inn.batStats[inId].how = '';
  if (slot === 'striker') inn.striker = inId; else inn.nonStriker = inId;
  inn.partnerships.push({ b1: inn.striker, b2: inn.nonStriker, r: 0, b: 0 });
  inn.commentary.unshift(`🔄 ${speakName(getPlayer(outId).name, 'full')} heads off; ${speakName(getPlayer(inId).name, 'full')} walks in.`);
  closeModal(); saveState(); render();
}

/* Gemini Strategic Timeout & Innings Break Timer (with Full Live Scoreboard!) */
function openTimeoutPrompt(matchId, which, autoForced) {
  const m = findMatch(matchId), inn = m.innings[m.innings.length - 1];
  if (autoForced) { startTimerModal(matchId, 'timeout', 240, which); return; }
  openModal(`
    <div style="text-align:center;margin-bottom:8px"><span class="sponsor-pill">✨ GEMINI STRATEGIC TIMEOUT</span></div>
    <h3 style="text-align:center">Strategic Timeout now?</h3>
    <p class="muted" style="text-align:center;margin-bottom:14px">Over ${Math.floor(inn.legalBalls / 6)} completed. Take the 4-minute tactical break now or continue?</p>
    <div class="grid-2">
      <button class="btn btn-primary" onclick="sfxClick();startTimerModal('${matchId}','timeout',240,${which})">⏱️ Take Timeout</button>
      <button class="btn btn-muted" onclick="sfxClick();closeModal();openBowlerModal('${matchId}',false)">Continue</button>
    </div>
  `);
}

function startTimerModal(matchId, mode, seconds, which = 1) {
  sfxTimeout();
  const m = findMatch(matchId), isBreak = mode === 'innings';
  const inn = isBreak ? m.innings[0] : m.innings[m.innings.length - 1];
  if (mode === 'timeout') { if (which === 1) inn.to1Done = true; else inn.to2Done = true; saveState(); }
  const topBat = Object.entries(inn.batStats || {}).sort((a, b) => b[1].r - a[1].r)[0];
  const topBowl = Object.entries(inn.bowlStats || {}).filter(([, bw]) => bw.balls > 0).sort((a, b) => b[1].w - a[1].w || a[1].r - b[1].r)[0];
  let rem = seconds;
  const fmtT = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  openModal(`
    <div style="text-align:center;margin-bottom:4px"><span class="sponsor-pill">${isBreak ? '🏏 INNINGS BREAK' : '✨ GEMINI STRATEGIC TIMEOUT'}</span></div>
    <div class="timer-big" id="liveTimer">${fmtT(rem)}</div>
    <div class="intel-box">
      <div class="row"><strong>Match Story So Far:</strong> ${getTeam(inn.batId).short} ${inn.runs}/${inn.wkts} (${fmtOv(inn.legalBalls)})</div>
      ${topBat ? `<div class="row"><strong>Top Batter:</strong> ${getPlayer(topBat[0]).name}${impBadge(m, topBat[0])} — ${topBat[1].r} (${topBat[1].b})</div>` : ''}
      ${topBowl ? `<div class="row"><strong>Top Bowler:</strong> ${getPlayer(topBowl[0]).name}${impBadge(m, topBowl[0])} — ${topBowl[1].w}/${topBowl[1].r}</div>` : ''}
      ${isBreak ? `<div class="row" style="color:var(--green)"><strong>Target:</strong> ${inn.runs + 1} runs needed in 20 overs (RRR ${((inn.runs + 1) / 20).toFixed(2)})</div>` : ''}
    </div>
    <div style="font-size:11.5px;font-weight:800;color:var(--muted);margin-top:6px">📋 LIVE SCOREBOARD</div>
    <div class="live-sc-scroll">${buildLiveScorecardHTML(m, true)}</div>
    <button class="btn btn-primary" style="width:100%" onclick="sfxClick();closeModal();${isBreak ? `openBowlerModal('${matchId}',true)` : `openBowlerModal('${matchId}',false)`}">${isBreak ? 'Start 2nd Innings →' : 'Resume Early →'}</button>
  `);
  timerInterval = setInterval(() => {
    rem--; const el = document.getElementById('liveTimer');
    if (el) el.textContent = fmtT(Math.max(0, rem));
    if (rem <= 0) { clearInterval(timerInterval); timerInterval = null; sfxTimeout(); }
  }, 1000);
}

/* Ball Scoring Engine (Main Match + Super Over) */
function recordBall(matchId, runVal) {
  const m = findMatch(matchId);
  if (m.superOver && m.superOver.active) {
    if (scorerUI.wicket) { sfxClick(); openSuperOverWicketModal(matchId, runVal); return; }
    applySuperOverBall(matchId, runVal, scorerUI.wide, scorerUI.nb, scorerUI.byes, scorerUI.lb, false, null);
    return;
  }
  if (scorerUI.wicket) { sfxClick(); openWicketModal(matchId, runVal); return; }
  applyBall(matchId, runVal, scorerUI.wide, scorerUI.nb, scorerUI.byes, scorerUI.lb, false, null, null, null);
}

function applyBall(matchId, runVal, wide, nb, byes, lb, wicket, how, fielder, newBatId) {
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

  const bs = inn.batStats[inn.striker];
  const prevBatRuns = bs.r;
  if (!wide) bs.b++;
  if (!wide && !byes && !lb) { bs.r += runVal; if (runVal === 4) bs.f4++; if (runVal === 6) bs.f6++; }
  const bw = inn.bowlStats[inn.bowler];
  if (legal) bw.balls++;
  if (!byes && !lb) bw.r += totalRun;

  const pship = inn.partnerships[inn.partnerships.length - 1];
  if (pship) { pship.r += totalRun; if (legal) pship.b++; }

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
      inn.partnerships.push({ b1: inn.striker, b2: inn.nonStriker, r: 0, b: 0 });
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
        partnerships: [{ b1: bXI[0], b2: bXI[1], r: 0, b: 0 }], to1Done: false, to2Done: false
      });
      saveState(); render(); startTimerModal(matchId, 'innings', 480); return;
    } else {
      const i1 = m.innings[0], i2 = m.innings[1];
      if (i2.runs === i1.runs) {
        saveState(); render(); openSuperOverPrompt(matchId); return;
      }
      m.status = 'completed';
      if (i2.runs > i1.runs) { m.winner = i2.batId; m.resultText = `${getTeam(i2.batId).short} won by ${10 - i2.wkts} wickets`; }
      else { m.winner = i1.batId; m.resultText = `${getTeam(i1.batId).short} won by ${i1.runs - i2.runs} runs`; }
      if (m.winner) sfxCrowdCheer(m.winner);
      advancePlayoffsIfNeeded(m);
      saveState(); navigate('scorecard', { matchId }, false); return;
    }
  } else if (legal && inn.legalBalls % 6 === 0) {
    [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
    const ovDone = inn.legalBalls / 6;
    saveState(); render();
    if (!inn.to1Done && ovDone >= 6 && ovDone <= 9) { openTimeoutPrompt(matchId, 1, ovDone === 9); return; }
    if (!inn.to2Done && ovDone >= 14 && ovDone <= 16) { openTimeoutPrompt(matchId, 2, ovDone === 16); return; }
    openBowlerModal(matchId, false); return;
  }
  saveState(); render();
}

function undoLastBall(matchId) {
  sfxClick(); const m = findMatch(matchId);
  if (m.superOver && m.superOver.active) { undoSuperOverBall(matchId); return; }
  const inn = m.innings[m.innings.length - 1];
  if (!inn || !inn.balls.length) return;
  const last = inn.balls.pop(), legal = !last.wide && !last.nb;
  if (inn.commentary && inn.commentary.length) inn.commentary.shift();
  inn.runs -= last.totalRun;
  if (last.wasPP) inn.ppRuns -= last.totalRun;
  if (last.wasDeath) inn.deathRuns -= last.totalRun;
  inn.freeHit = !!last.wasFreeHit;
  if (last.wide) { inn.extras -= last.totalRun; if (inn.extrasDetail) inn.extrasDetail.wd -= last.totalRun; }
  else if (last.nb) { inn.extras -= 1; if (inn.extrasDetail) inn.extrasDetail.nb -= 1; }
  else if (last.byes) { inn.extras -= last.runs; if (inn.extrasDetail) inn.extrasDetail.b -= last.runs; }
  else if (last.lb) { inn.extras -= last.runs; if (inn.extrasDetail) inn.extrasDetail.lb -= last.runs; }
  if (legal) inn.legalBalls--;
  const bs = inn.batStats[last.striker]; if (!last.wide) bs.b--;
  if (!last.wide && !last.byes && !last.lb) { bs.r -= last.runs; if (last.runs === 4) bs.f4--; if (last.runs === 6) bs.f6--; }
  const bw = inn.bowlStats[last.bowler];
  if (bw) { if (legal) bw.balls--; if (!last.byes && !last.lb) bw.r -= last.totalRun; }
  if (last.wicket) {
    const addedBat = last.newBat || (inn.striker !== last.striker && inn.striker !== last.nonStriker ? inn.striker : null);
    if (addedBat && inn.batStats[addedBat] && inn.batStats[addedBat].b === 0 && inn.batStats[addedBat].r === 0) delete inn.batStats[addedBat];
    inn.wkts--; if (last.how !== 'Run out' && bw) bw.w--; bs.out = false; bs.how = '';
    inn.partnerships.pop();
    if (inn.fow && inn.fow.length) inn.fow.pop();
  }
  const pship = inn.partnerships[inn.partnerships.length - 1];
  if (pship) { pship.r = Math.max(0, pship.r - last.totalRun); if (legal) pship.b = Math.max(0, pship.b - 1); }
  inn.striker = last.striker; inn.nonStriker = last.nonStriker; inn.bowler = last.bowler;
  saveState(); render();
}

/* Super Over Engine */
function openSuperOverPrompt(matchId) {
  const m = findMatch(matchId);
  openModal(`
    <div style="text-align:center">
      <div style="font-size:40px">⚡</div>
      <h3>MATCH TIED! (${m.innings[0].runs} each)</h3>
      <p class="muted" style="margin-bottom:14px">Time for a 6-ball Super Over tiebreaker! (3 batters, 1 bowler, max 2 wickets)</p>
    </div>
    <div class="grid-2">
      <button class="btn btn-primary" onclick="sfxClick();openSuperOverSetup('${matchId}',0)">⚡ Play Super Over</button>
      <button class="btn btn-muted" onclick="sfxClick();finishAsTie('${matchId}')">Keep Tied</button>
    </div>
  `);
}
function finishAsTie(matchId) {
  const m = findMatch(matchId);
  m.status = 'completed'; m.winner = null; m.resultText = 'Match Tied'; m.superOver = null;
  closeModal(); saveState(); navigate('scorecard', { matchId }, false);
}
function openSuperOverSetup(matchId, innIdx) {
  const m = findMatch(matchId);
  const batId = innIdx === 0 ? m.innings[1].batId : m.innings[0].batId;
  const bowlId = innIdx === 0 ? m.innings[0].batId : m.innings[1].batId;
  const batPool = (m.playingXI && m.playingXI[batId]) ? m.playingXI[batId].map(id => getPlayer(id)) : state.players.filter(p => p.teamId === batId && !p.archived).slice(0, 11);
  const bowlPoolAll = (m.playingXI && m.playingXI[bowlId]) ? m.playingXI[bowlId].map(id => getPlayer(id)) : state.players.filter(p => p.teamId === bowlId && !p.archived).slice(0, 11);
  const bowlPool = bowlPoolAll.filter(p => isBowlerOrAR(p.name)).length ? bowlPoolAll.filter(p => isBowlerOrAR(p.name)) : bowlPoolAll;
  const opts = batPool.map(p => `<option value="${p.id}">${p.name}${isImpactPlayer(m, p.id) ? ' [IMP]' : ''}</option>`).join('');
  openModal(`
    <h3>⚡ Super Over — ${innIdx === 0 ? '1st' : '2nd'} Innings</h3>
    <p class="muted" style="margin-bottom:10px"><strong>${batId}</strong> batting${innIdx === 1 ? ` · Target: <strong>${m.superOver.innings[0].runs + 1}</strong> in 6 balls` : ''}</p>
    <div class="form-group"><label>Batter 1 (Striker)</label><select id="soB1">${opts}</select></div>
    <div class="form-group"><label>Batter 2 (Non-Striker)</label><select id="soB2">${batPool.map((p, i) => `<option value="${p.id}" ${i === 1 ? 'selected' : ''}>${p.name}${isImpactPlayer(m, p.id) ? ' [IMP]' : ''}</option>`).join('')}</select></div>
    <div class="form-group"><label>Batter 3 (Backup)</label><select id="soB3">${batPool.map((p, i) => `<option value="${p.id}" ${i === 2 ? 'selected' : ''}>${p.name}${isImpactPlayer(m, p.id) ? ' [IMP]' : ''}</option>`).join('')}</select></div>
    <div class="form-group"><label>Bowler (${bowlId})</label><select id="soBw">${bowlPool.map(p => `<option value="${p.id}">${p.name}${isImpactPlayer(m, p.id) ? ' [IMP]' : ''}</option>`).join('')}</select></div>
    <button class="btn btn-primary" style="width:100%" onclick="startSuperOverInnings('${matchId}',${innIdx},'${batId}','${bowlId}')">🏏 Start Super Over</button>
  `);
}
function startSuperOverInnings(matchId, innIdx, batId, bowlId) {
  sfxClick(); const m = findMatch(matchId);
  const b1 = document.getElementById('soB1').value, b2 = document.getElementById('soB2').value, b3 = document.getElementById('soB3').value, bw = document.getElementById('soBw').value;
  if (b1 === b2 || b1 === b3 || b2 === b3) { alert('Please choose 3 different batters!'); return; }
  const soInn = {
    isSuperOver: true, batId, bowlId, batters: [b1, b2, b3], striker: b1, nonStriker: b2, bowler: bw,
    runs: 0, wkts: 0, legalBalls: 0, extras: 0, freeHit: false, balls: [],
    batStats: { [b1]: { r: 0, b: 0, f4: 0, f6: 0, out: false }, [b2]: { r: 0, b: 0, f4: 0, f6: 0, out: false } },
    bowlStats: { [bw]: { balls: 0, r: 0, w: 0 } },
    commentary: [`⚡ SUPER OVER (${innIdx === 0 ? '1st' : '2nd'} Inns): ${batId} vs ${bowlId}!`]
  };
  if (innIdx === 0) m.superOver = { active: true, innings: [soInn] };
  else m.superOver.innings.push(soInn);
  closeModal(); saveState(); render();
}
function openSuperOverWicketModal(matchId, runVal) {
  const m = findMatch(matchId), so = m.superOver.innings[m.superOver.innings.length - 1];
  const howOpts = so.freeHit ? '<option>Run out</option>' : '<option>Bowled</option><option>Catch out</option><option>LBW</option><option>Run out</option><option>Stumping</option>';
  openModal(`
    <h3>⚡ Super Over Wicket (${getPlayer(so.striker).name})</h3>
    ${so.freeHit ? '<div class="free-hit-banner">⚡ FREE HIT — Only Run Out Allowed</div>' : ''}
    <div class="form-group"><label>Dismissal</label><select id="soWkHow">${howOpts}</select></div>
    <div class="row-between"><button class="btn btn-muted" onclick="closeModal()">Cancel</button><button class="btn btn-danger" onclick="const h=document.getElementById('soWkHow').value;closeModal();applySuperOverBall('${matchId}',${runVal},scorerUI.wide,scorerUI.nb,scorerUI.byes,scorerUI.lb,true,h)">Confirm Out</button></div>
  `);
}
function applySuperOverBall(matchId, runVal, wide, nb, byes, lb, wicket, how) {
  const m = findMatch(matchId), so = m.superOver.innings[m.superOver.innings.length - 1];
  const legal = !wide && !nb, extraRun = (wide || nb) ? 1 : 0, totalRun = runVal + extraRun, wasFreeHit = !!so.freeHit;
  so.runs += totalRun; if (wide || nb || byes || lb) so.extras += (wide ? totalRun : nb ? 1 : runVal);
  if (legal) so.legalBalls++;
  const bs = so.batStats[so.striker]; if (!wide) bs.b++; if (!wide && !byes && !lb) { bs.r += runVal; if (runVal === 4) bs.f4++; if (runVal === 6) bs.f6++; }
  const bw = so.bowlStats[so.bowler]; if (legal) bw.balls++; if (!byes && !lb) bw.r += totalRun;
  const bObj = { ov: 1, runs: runVal, totalRun, wide, nb, byes, lb, wicket, how, striker: so.striker, nonStriker: so.nonStriker, bowler: so.bowler, wasFreeHit };
  so.balls.push(bObj);
  if (nb) so.freeHit = true; else if (legal) so.freeHit = false;
  if (wicket) { sfxWicket(); triggerFlash('🔴 SUPER OVER OUT!', 'f-wicket'); so.wkts++; if (how !== 'Run out') bw.w++; bs.out = true; const nextBat = so.batters.find(id => !so.batStats[id]); if (nextBat) { so.striker = nextBat; so.batStats[nextBat] = { r: 0, b: 0, f4: 0, f6: 0, out: false }; } }
  else if (runVal === 6) { sfxBoundary(true); triggerFlash('🚀 SUPER OVER SIX!', 'f-six'); }
  else if (runVal === 4) { sfxBoundary(false); triggerFlash('💥 SUPER OVER FOUR!', 'f-four'); }
  else sfxClick();
  if (!wicket && runVal % 2 === 1) [so.striker, so.nonStriker] = [so.nonStriker, so.striker];
  const line = generateCommentary(m, so, bObj, bs, bw, false);
  so.commentary.unshift(line); speakText(line);
  scorerUI = { wide: false, nb: false, byes: false, lb: false, wicket: false };

  const target = m.superOver.innings.length === 2 ? m.superOver.innings[0].runs + 1 : null;
  const overDone = so.legalBalls >= 6 || so.wkts >= 2 || (target !== null && so.runs >= target);
  if (overDone) {
    if (m.superOver.innings.length === 1) { saveState(); render(); openSuperOverSetup(matchId, 1); return; }
    const s1 = m.superOver.innings[0], s2 = m.superOver.innings[1];
    if (s2.runs === s1.runs) {
      saveState(); render();
      openModal(`<h3>⚡ Super Over Tied Too! (${s1.runs} each)</h3><p class="muted" style="margin-bottom:12px">Play another Super Over to decide the winner?</p><div class="grid-2"><button class="btn btn-primary" onclick="openSuperOverSetup('${matchId}',0)">⚡ Next Super Over</button><button class="btn btn-muted" onclick="finishAsTie('${matchId}')">End Tied</button></div>`);
      return;
    }
    const winId = s2.runs > s1.runs ? s2.batId : s1.batId;
    m.superOver.active = false; m.status = 'completed'; m.winner = winId;
    m.resultText = `${winId} won via Super Over (${s1.batId} ${s1.runs}/${s1.wkts}, ${s2.batId} ${s2.runs}/${s2.wkts})`;
    sfxCrowdCheer(winId); advancePlayoffsIfNeeded(m); saveState(); navigate('scorecard', { matchId }, false); return;
  }
  saveState(); render();
}
function undoSuperOverBall(matchId) {
  const m = findMatch(matchId), so = m.superOver.innings[m.superOver.innings.length - 1];
  if (!so || !so.balls.length) return;
  const last = so.balls.pop(), legal = !last.wide && !last.nb;
  if (so.commentary.length) so.commentary.shift();
  so.runs -= last.totalRun; so.freeHit = !!last.wasFreeHit;
  if (legal) so.legalBalls--;
  const bs = so.batStats[last.striker]; if (!last.wide) bs.b--;
  if (!last.wide && !last.byes && !last.lb) { bs.r -= last.runs; if (last.runs === 4) bs.f4--; if (last.runs === 6) bs.f6--; }
  const bw = so.bowlStats[last.bowler]; if (legal) bw.balls--; if (!last.byes && !last.lb) bw.r -= last.totalRun;
  if (last.wicket) {
    if (so.striker !== last.striker && so.batStats[so.striker]?.b === 0) delete so.batStats[so.striker];
    so.wkts--; if (last.how !== 'Run out') bw.w--; bs.out = false;
  }
  so.striker = last.striker; so.nonStriker = last.nonStriker;
  saveState(); render();
}

/* Wicket & Clean Bowler Modals (4-Over Lock + Part-Timers Filter + Free Hit Guard) */
function openWicketModal(matchId, runVal) {
  const m = findMatch(matchId), inn = m.innings[m.innings.length - 1];
  const batPool = (m.playingXI && m.playingXI[inn.batId]) ? m.playingXI[inn.batId].map(id => getPlayer(id)) : state.players.filter(p => p.teamId === inn.batId && !p.archived);
  const avail = batPool.filter(p => !inn.batStats[p.id]);
  const fielders = (m.playingXI && m.playingXI[inn.bowlId]) ? m.playingXI[inn.bowlId].map(id => getPlayer(id)) : state.players.filter(p => p.teamId === inn.bowlId && !p.archived);
  const howOpts = inn.freeHit
    ? '<option>Run out</option>'
    : '<option>Bowled</option><option>Catch out</option><option>LBW</option><option>Run out</option><option>Stumping</option><option>Hit wicket</option>';
  openModal(`
    <h3>Fall of Wicket (${getPlayer(inn.striker).name})</h3>
    ${inn.freeHit ? '<div class="free-hit-banner">⚡ FREE HIT — Only Run Out Allowed</div>' : ''}
    <div class="form-group"><label>How wicket fell?</label><select id="wkHow">${howOpts}</select></div>
    <div class="form-group"><label>Fielder (if Catch / Stumping / Run out)</label><select id="wkFielder"><option value="">-- None --</option>${fielders.map(f => `<option value="${f.name}">${f.name}${isImpactPlayer(m, f.id) ? ' [IMP]' : ''}</option>`).join('')}</select></div>
    <div class="form-group"><label>New Batsman</label><select id="wkNewBat">${avail.map(p => `<option value="${p.id}">${p.name}${isImpactPlayer(m, p.id) ? ' [IMP]' : ''}</option>`).join('')}</select></div>
    <div class="row-between"><button class="btn btn-muted" onclick="closeModal()">Cancel</button><button class="btn btn-danger" onclick="confirmWicket('${matchId}',${runVal})">Confirm Wicket</button></div>
  `);
}
function confirmWicket(matchId, runVal) {
  const how = document.getElementById('wkHow').value, fielder = document.getElementById('wkFielder').value, nb = document.getElementById('wkNewBat')?.value || null;
  const { wide, nb: noBall, byes, lb } = scorerUI; closeModal();
  applyBall(matchId, runVal, wide, noBall, byes, lb, true, how, fielder, nb);
}
function openBowlerModal(matchId, isSecondInnStart = false) {
  const m = findMatch(matchId), inn = m.innings[m.innings.length - 1];
  const allXI = (m.playingXI && m.playingXI[inn.bowlId]) ? m.playingXI[inn.bowlId].map(id => getPlayer(id)) : state.players.filter(p => p.teamId === inn.bowlId && !p.archived);
  const baseList = uiFilter.showAllBowlers ? allXI : allXI.filter(b => isBowlerOrAR(b.name) || (inn.bowlStats[b.id] && inn.bowlStats[b.id].balls > 0));
  const bowlers = baseList.length ? baseList : allXI;
  const overJustEnded = !isSecondInnStart && inn.legalBalls > 0 && inn.legalBalls % 6 === 0;

  let firstEnabledId = null;
  const optionsHtml = bowlers.map(b => {
    const st = inn.bowlStats[b.id];
    const hasBowled = st && st.balls > 0;
    const quotaDone = st && st.balls >= 24;
    const sameLastOver = overJustEnded && b.id === inn.bowler;
    const isDisabled = quotaDone || sameLastOver;
    if (!isDisabled && !firstEnabledId) firstEnabledId = b.id;
    const impTag = isImpactPlayer(m, b.id) ? ' [IMP]' : '';
    const statTag = hasBowled ? ` (${fmtOv(st.balls)}-${st.r}-${st.w}${quotaDone ? ' · MAX' : ''})` : '';
    const lastTag = sameLastOver && !quotaDone ? ' (Last Over)' : '';
    return `<option value="${b.id}" ${isDisabled ? 'disabled' : ''} ${b.id === firstEnabledId ? 'selected' : ''}>${b.name}${impTag}${statTag}${lastTag}</option>`;
  }).join('');

  openModal(`
    <h3>${isSecondInnStart ? '⚾ 2nd Innings Opening Bowler' : '⚾ Choose Next Bowler'}</h3>
    ${isSecondInnStart ? `<p class="muted" style="margin-bottom:8px">${getTeam(inn.batId).short} need ${m.innings[0].runs + 1} runs to win.</p>` : ''}
    <div class="form-group"><select id="nextBowlerSel">${optionsHtml}</select></div>
    <label style="font-size:12px;display:flex;align-items:center;gap:6px;margin-bottom:12px;cursor:pointer"><input type="checkbox" ${uiFilter.showAllBowlers ? 'checked' : ''} onchange="uiFilter.showAllBowlers=this.checked;openBowlerModal('${matchId}',${isSecondInnStart})"> Show part-timers / all XI</label>
    <button class="btn btn-primary" style="width:100%" onclick="setNextBowler('${matchId}')">Done</button>
  `);
}
function setNextBowler(matchId) {
  sfxClick(); const m = findMatch(matchId), inn = m.innings[m.innings.length - 1];
  const sel = document.getElementById('nextBowlerSel');
  if (!sel || !sel.value) return;
  const id = sel.value;
  if (inn.bowlStats[id] && inn.bowlStats[id].balls >= 24) { alert('This bowler has finished their 4-over quota!'); return; }
  Object.keys(inn.bowlStats).forEach(k => { const b = inn.bowlStats[k]; if (b.balls === 0 && b.r === 0 && b.w === 0) delete inn.bowlStats[k]; });
  inn.bowler = id;
  uiFilter.showAllBowlers = false;
  closeModal(); saveState(); render();
}
function swapStrike(matchId) {
  sfxClick(); const m = findMatch(matchId);
  const inn = (m.superOver && m.superOver.active) ? m.superOver.innings[m.superOver.innings.length - 1] : m.innings[m.innings.length - 1];
  [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker]; saveState(); render();
}

/* Playoffs, Reset & Trophy Ceremony */
function generatePlayoffs() {
  sfxClick(); const s = getSeason(), pt = computePointsTable(s);
  const done = s.matches.filter(m => m.status === 'completed').length;
  if (done < 90 && !confirm(`Only ${done}/90 league matches are completed. Start Playoffs early anyway?`)) return;
  if (pt.length < 4) return;
  s.playoffs = [
    { id: `${s.id}_q1`, num: 91, round: 19, stage: 'Qualifier 1', t1: pt[0].id, t2: pt[1].id, status: 'upcoming', resultText: '', winner: null, innings: [] },
    { id: `${s.id}_el`, num: 92, round: 19, stage: 'Eliminator', t1: pt[2].id, t2: pt[3].id, status: 'upcoming', resultText: '', winner: null, innings: [] }
  ];
  saveState(); render();
}
function resetPlayoffs() {
  sfxClick(); if (!confirm('Remove all playoff matches and reset the bracket?')) return;
  const s = getSeason(); s.playoffs = []; s.champion = null; saveState(); render();
}
function advancePlayoffsIfNeeded(m) {
  const s = getSeason(); if (!s.playoffs || !s.playoffs.length) return;
  const q1 = s.playoffs.find(x => x.stage === 'Qualifier 1'), el = s.playoffs.find(x => x.stage === 'Eliminator');
  const q2 = s.playoffs.find(x => x.stage === 'Qualifier 2'), fin = s.playoffs.find(x => x.stage === 'Final');
  if (q1 && el && q1.status === 'completed' && el.status === 'completed' && !q2) {
    const q1Loser = q1.winner === q1.t1 ? q1.t2 : q1.t1;
    s.playoffs.push({ id: `${s.id}_q2`, num: 93, round: 20, stage: 'Qualifier 2', t1: q1Loser, t2: el.winner, status: 'upcoming', resultText: '', winner: null, innings: [] });
  }
  const q2Now = s.playoffs.find(x => x.stage === 'Qualifier 2');
  if (q1 && q2Now && q1.status === 'completed' && q2Now.status === 'completed' && !fin) {
    s.playoffs.push({ id: `${s.id}_fin`, num: 94, round: 20, stage: 'Final', t1: q1.winner, t2: q2Now.winner, status: 'upcoming', resultText: '', winner: null, innings: [] });
  }
  if (m.stage === 'Final' && m.winner) { s.champion = m.winner; setTimeout(() => showTrophyCeremony(s), 600); }
}
function showTrophyCeremony(s) {
  const champ = getTeam(s.champion), pStats = aggregatePlayerStats('season');
  const oc = [...pStats].sort((a, b) => b.runs - a.runs)[0], pc = [...pStats].sort((a, b) => b.wkts - a.wkts)[0], mvp = [...pStats].sort((a, b) => b.mvp - a.mvp)[0];
  openModal(`
    <div style="text-align:center"><div style="font-size:48px">🏆</div><h2 style="color:var(--green);margin:6px 0">${champ.name}</h2><div class="badge b-orange" style="margin-bottom:12px">${s.name} CHAMPIONS! · ${TEAM_SLOGANS[champ.id] || ''}</div></div>
    <div class="intel-box">
      <div class="row">🟠 <strong>Orange Cap:</strong> ${oc?.name} (${oc?.runs} runs)</div>
      <div class="row">🟣 <strong>Purple Cap:</strong> ${pc?.name} (${pc?.wkts} wkts)</div>
      <div class="row">⭐ <strong>Season MVP:</strong> ${mvp?.name} (${mvp?.mvp} pts)</div>
    </div>
    <button class="btn btn-primary" style="width:100%" onclick="closeModal()">Celebrate! 🥳</button>
  `);
}
function deleteRestartMatch(matchId) {
  if (!confirm('Delete this match result and reset it to Upcoming?')) return;
  const m = findMatch(matchId); if (!m) return;
  m.status = 'upcoming'; m.winner = null; m.resultText = ''; m.innings = []; m.superOver = null;
  m.impactUsed = null; m.impactPlayers = []; m.impactReplaced = [];
  saveState(); render();
}
function autoplayMatch(matchId) {
  if (!state.autoplayEnabled || !confirm('Run Autoplay for this match?')) return;
  const m = findMatch(matchId);
  const simInn = (batId, bowlId, target = null) => {
    const batP = state.players.filter(p => p.teamId === batId && !p.archived).sort((a, b) => a.order - b.order).slice(0, 11);
    const bowlP = state.players.filter(p => p.teamId === bowlId && !p.archived && isBowlerOrAR(p.name)).slice(0, 5);
    const bowlers = bowlP.length >= 5 ? bowlP : state.players.filter(p => p.teamId === bowlId && !p.archived).slice(-5);
    let runs = 0, wkts = 0, legalBalls = 0, ppRuns = 0, deathRuns = 0;
    const batStats = {}, bowlStats = {}, balls = [], fow = [];
    let sIdx = 0, nsIdx = 1, nextIdx = 2;
    batStats[batP[0].id] = { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' }; batStats[batP[1].id] = { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' };
    while (legalBalls < 120 && wkts < 10 && (target === null || runs < target)) {
      const ov = Math.floor(legalBalls / 6), bw = bowlers[ov % bowlers.length];
      if (!bowlStats[bw.id]) bowlStats[bw.id] = { balls: 0, r: 0, w: 0, m: 0 };
      const roll = Math.random(); let r = 0, isW = false;
      if (roll < 0.055) isW = true; else if (roll < 0.36) r = 0; else if (roll < 0.68) r = 1; else if (roll < 0.77) r = 2; else if (roll < 0.91) r = 4; else r = 6;
      legalBalls++; bowlStats[bw.id].balls++; bowlStats[bw.id].r += r;
      const stP = batStats[batP[sIdx].id]; stP.b++; stP.r += r; if (r === 4) stP.f4++; if (r === 6) stP.f6++;
      runs += r; if (ov < 6) ppRuns += r; if (ov >= 15) deathRuns += r;
      balls.push({ ov: ov + 1, runs: r, totalRun: r, wide: false, nb: false, byes: false, lb: false, wicket: isW, striker: batP[sIdx].id, nonStriker: batP[nsIdx].id, bowler: bw.id });
      if (isW) { wkts++; bowlStats[bw.id].w++; stP.out = true; stP.how = 'b ' + bw.name; fow.push({ w: wkts, r: runs, ov: fmtOv(legalBalls), name: cleanName(batP[sIdx].name) }); if (nextIdx < batP.length) { sIdx = nextIdx++; batStats[batP[sIdx].id] = { r: 0, b: 0, f4: 0, f6: 0, out: false, how: '' }; } }
      else if (r % 2 === 1) [sIdx, nsIdx] = [nsIdx, sIdx];
      if (legalBalls % 6 === 0) [sIdx, nsIdx] = [nsIdx, sIdx];
    }
    return { batId, bowlId, runs, wkts, legalBalls, extras: 0, extrasDetail: { b: 0, lb: 0, wd: 0, nb: 0 }, ppRuns, deathRuns, batStats, bowlStats, balls, fow, partnerships: [] };
  };
  const i1 = simInn(m.t1, m.t2, null), i2 = simInn(m.t2, m.t1, i1.runs + 1);
  m.innings = [i1, i2]; m.status = 'completed';
  if (i2.runs > i1.runs) { m.winner = i2.batId; m.resultText = `${getTeam(i2.batId).short} won by ${10 - i2.wkts} wickets`; }
  else if (i1.runs > i2.runs) { m.winner = i1.batId; m.resultText = `${getTeam(i1.batId).short} won by ${i1.runs - i2.runs} runs`; }
  else { m.winner = null; m.resultText = 'Match Tied'; }
  advancePlayoffsIfNeeded(m); saveState(); render();
}

/* Main Render Router */
function render() {
  document.body.classList.toggle('dark', !!state.darkMode);
  const s = getSeason();
  document.getElementById('seasonSelect').innerHTML = state.seasons.map(x => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${x.name}</option>`).join('');
  document.getElementById('backBtn').style.display = historyStack.length ? 'inline-flex' : 'none';
  document.getElementById('voiceBtn').textContent = state.voiceEnabled ? '🔊' : '🔇';
  document.getElementById('themeBtn').textContent = state.darkMode ? '☀️' : '🌙';
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === route.page));
  const app = document.getElementById('app');
  if (route.page === 'home') renderHome(app);
  else if (route.page === 'matches') renderMatches(app);
  else if (route.page === 'points') renderPoints(app);
  else if (route.page === 'teams') renderTeams(app);
  else if (route.page === 'teamDetail') renderTeamDetail(app, route.params.teamId);
  else if (route.page === 'playerProfile') renderPlayerProfile(app, route.params.playerId);
  else if (route.page === 'stats') renderStats(app);
  else if (route.page === 'scorer') renderScorer(app, route.params.matchId);
  else if (route.page === 'scorecard') renderScorecard(app, route.params.matchId);
  else if (route.page === 'backup') renderBackup(app);
}

function renderHome(el) {
  document.getElementById('headerTitle').textContent = 'IPL Lite Pro v5.1';
  const s = getSeason(), done = s.matches.filter(m => m.status === 'completed').length;
  const allM = [...s.matches, ...(s.playoffs || [])];
  const nextM = allM.find(m => m.status === 'live') || allM.find(m => m.status === 'upcoming');
  const pStats = aggregatePlayerStats('season');
  const orange = [...pStats].sort((a, b) => b.runs - a.runs)[0], purple = [...pStats].sort((a, b) => b.wkts - a.wkts)[0];
  const pt = computePointsTable().slice(0, 4);
  el.innerHTML = `
    <div class="grid-3" style="margin-bottom:12px">
      <div class="stat-box"><div class="val">${done}/90</div><div class="lbl">League Matches</div></div>
      <div class="stat-box"><div class="val" style="color:var(--orange)">${orange?.runs || 0}</div><div class="lbl">🟠 ${orange?.name.split(' ')[0] || '-'}</div></div>
      <div class="stat-box"><div class="val" style="color:#ab47bc">${purple?.wkts || 0}</div><div class="lbl">🟣 ${purple?.name.split(' ')[0] || '-'}</div></div>
    </div>
    ${s.champion ? `<div class="mom-banner" style="text-align:center">🏆 <strong>${getTeam(s.champion).name}</strong> — ${s.name} Champions!</div>` : ''}
    ${nextM ? `<div class="card"><div class="card-title"><span>${nextM.status === 'live' ? '🔴 LIVE' : '⏭️ Next'} (${nextM.stage === 'League' ? `#${nextM.num} · R${nextM.round}` : nextM.stage})</span></div><div class="row-between"><div><strong>${nextM.t1}</strong> vs <strong>${nextM.t2}</strong></div><button class="btn btn-primary btn-sm" onclick="${nextM.status === 'live' ? `navigate('scorer',{matchId:'${nextM.id}'})` : `openTossModal('${nextM.id}')`}">${nextM.status === 'live' ? 'Resume' : '🪙 Score Live'}</button></div></div>` : ''}
    <div class="card"><div class="card-title"><span>Top 4 Playoff Zone</span><button class="btn btn-sm btn-muted" onclick="navigate('points')">Full Table</button></div>
      <table><thead><tr><th>#</th><th>Team</th><th class="num">M</th><th class="num">W</th><th class="num">Pts</th><th class="num">NRR</th></tr></thead>
      <tbody>${pt.map((r, i) => `<tr><td>${i + 1}</td><td><span class="pill-team"><span class="dot" style="background:${getTeam(r.id).color}"></span>${r.id}</span></td><td class="num">${r.m}</td><td class="num">${r.w}</td><td class="num"><strong>${r.pts}</strong></td><td class="num">${r.nrr > 0 ? '+' : ''}${r.nrr}</td></tr>`).join('')}</tbody></table>
    </div>
    <div class="card row-between"><div><strong>Backup & Settings</strong><div class="muted">Export JSON, Autoplay lock</div></div><button class="btn btn-outline btn-sm" onclick="navigate('backup')">Open</button></div>
  `;
}

function renderMatches(el) {
  document.getElementById('headerTitle').textContent = 'Schedule & Matches';
  const s = getSeason();
  const list = [...(s.playoffs || []), ...s.matches].filter(m => (uiFilter.matchRound === 'ALL' || String(m.round) === uiFilter.matchRound) && (uiFilter.matchStatus === 'ALL' || m.status === uiFilter.matchStatus));
  el.innerHTML = `
    <div class="card row-between" style="flex-wrap:wrap">
      <div style="display:flex;gap:6px">
        <select onchange="uiFilter.matchRound=this.value;render()" style="padding:6px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text)"><option value="ALL">All Rounds</option>${Array.from({ length: 18 }, (_, i) => `<option value="${i + 1}" ${uiFilter.matchRound == String(i + 1) ? 'selected' : ''}>Round ${i + 1}</option>`).join('')}</select>
        <select onchange="uiFilter.matchStatus=this.value;render()" style="padding:6px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text)"><option value="ALL">All</option><option value="upcoming" ${uiFilter.matchStatus === 'upcoming' ? 'selected' : ''}>Upcoming</option><option value="completed" ${uiFilter.matchStatus === 'completed' ? 'selected' : ''}>Completed</option></select>
      </div>
      <label style="font-size:12px;font-weight:700;display:flex;align-items:center;gap:5px"><input type="checkbox" ${state.autoplayEnabled ? 'checked' : ''} onchange="state.autoplayEnabled=this.checked;saveState();render()"> Enable Autoplay</label>
    </div>
    ${list.map(m => {
      const i1 = m.innings[0], i2 = m.innings[1], h2h = getTeamH2H(m.t1, m.t2);
      return `<div class="card">
        <div class="row-between" style="margin-bottom:6px">
          <span class="muted">${m.stage === 'League' ? `Match #${m.num} · R${m.round}` : `🏆 ${m.stage}`}</span>
          <div style="display:flex;gap:5px;align-items:center">
            <span class="h2h-pill">H2H: ${m.t1} ${h2h.w1}-${h2h.w2} ${m.t2}</span>
            <span class="badge ${m.status === 'completed' ? 'b-green' : m.status === 'live' ? 'b-red' : 'b-gray'}">${m.status.toUpperCase()}</span>
          </div>
        </div>
        <div class="row-between" style="margin-bottom:4px"><span class="pill-team"><span class="dot" style="background:${getTeam(m.t1).color}"></span>${m.t1}</span><strong>${i1 && i1.batId === m.t1 ? `${i1.runs}/${i1.wkts} (${fmtOv(i1.legalBalls)})` : i2 && i2.batId === m.t1 ? `${i2.runs}/${i2.wkts} (${fmtOv(i2.legalBalls)})` : ''}</strong></div>
        <div class="row-between" style="margin-bottom:8px"><span class="pill-team"><span class="dot" style="background:${getTeam(m.t2).color}"></span>${m.t2}</span><strong>${i1 && i1.batId === m.t2 ? `${i1.runs}/${i1.wkts} (${fmtOv(i1.legalBalls)})` : i2 && i2.batId === m.t2 ? `${i2.runs}/${i2.wkts} (${fmtOv(i2.legalBalls)})` : ''}</strong></div>
        ${m.resultText ? `<div class="muted" style="color:#43a047;font-weight:700;margin-bottom:8px">${m.resultText}</div>` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${m.status === 'upcoming' ? `<button class="btn btn-primary btn-sm" onclick="openTossModal('${m.id}')">🪙 Score Live</button>` : ''}
          ${m.status === 'live' ? `<button class="btn btn-primary btn-sm" onclick="navigate('scorer',{matchId:'${m.id}'})">🔴 Resume Live</button>` : ''}
          ${m.status === 'completed' ? `<button class="btn btn-outline btn-sm" onclick="uiFilter.scTab='summary';navigate('scorecard',{matchId:'${m.id}'})">📋 Match Center</button>` : ''}
          ${m.status === 'upcoming' && state.autoplayEnabled ? `<button class="btn btn-accent btn-sm" onclick="autoplayMatch('${m.id}')">⚡ Autoplay</button>` : ''}
          ${m.status !== 'upcoming' ? `<button class="btn btn-muted btn-sm" onclick="deleteRestartMatch('${m.id}')">🗑️ Delete & Restart</button>` : ''}
        </div>
      </div>`;
    }).join('')}
  `;
}

function renderPoints(el) {
  document.getElementById('headerTitle').textContent = 'Points Table & Playoffs';
  const s = getSeason(), pt = computePointsTable(s);
  el.innerHTML = `
    <div class="card"><div class="card-title"><span>${s.name} Standings</span><span class="muted">Top 4 → Playoffs</span></div>
      <table><thead><tr><th>#</th><th>Team</th><th class="num">M</th><th class="num">W</th><th class="num">L</th><th class="num">Pts</th><th class="num">NRR</th></tr></thead>
      <tbody>${pt.map((r, i) => `<tr style="${i < 4 ? 'background:var(--green-light)' : ''}"><td>${i + 1}</td><td><span class="pill-team"><span class="dot" style="background:${getTeam(r.id).color}"></span>${r.id}</span></td><td class="num">${r.m}</td><td class="num">${r.w}</td><td class="num">${r.l}</td><td class="num"><strong>${r.pts}</strong></td><td class="num">${r.nrr > 0 ? '+' : ''}${r.nrr}</td></tr>`).join('')}</tbody></table>
    </div>
    <div class="card">
      <div class="card-title"><span>🏆 Playoffs Bracket</span>${(!s.playoffs || !s.playoffs.length) ? `<button class="btn btn-primary btn-sm" onclick="generatePlayoffs()">Start Playoffs</button>` : `<button class="btn btn-danger btn-sm" onclick="resetPlayoffs()">🗑️ Reset Playoffs</button>`}</div>
      ${(s.playoffs && s.playoffs.length) ? s.playoffs.map(pm => `
        <div class="drag-item">
          <div><strong>${pm.stage}:</strong> ${pm.t1} vs ${pm.t2}<div class="muted">${pm.resultText || 'Upcoming'}</div></div>
          <button class="btn btn-sm ${pm.status === 'completed' ? 'btn-outline' : 'btn-primary'}" onclick="${pm.status === 'completed' ? `navigate('scorecard',{matchId:'${pm.id}'})` : pm.status === 'live' ? `navigate('scorer',{matchId:'${pm.id}'})` : `openTossModal('${pm.id}')`}">${pm.status === 'completed' ? 'View' : 'Play'}</button>
        </div>`).join('') : '<div class="muted">Complete the league stage (or tap Start Playoffs) to generate Qualifier 1, Eliminator, Qualifier 2 & Final.</div>'}
    </div>
  `;
}

function renderTeams(el) {
  document.getElementById('headerTitle').textContent = '10 IPL Franchises';
  el.innerHTML = state.teams.map(t => `<div class="card row-between" style="cursor:pointer" onclick="sfxClick();navigate('teamDetail',{teamId:'${t.id}'})"><div><span class="pill-team"><span class="dot" style="background:${t.color};width:14px;height:14px"></span>${t.name} (${t.short})</span><div class="muted">${state.players.filter(p => p.teamId === t.id && !p.archived).length} Active Players</div></div><span class="btn btn-sm btn-muted">Manage →</span></div>`).join('');
}

function renderTeamDetail(el, teamId) {
  const t = getTeam(teamId); document.getElementById('headerTitle').textContent = `${t.short} Squad`;
  const active = state.players.filter(p => p.teamId === teamId && !p.archived).sort((a, b) => a.order - b.order);
  const archived = state.players.filter(p => p.teamId === teamId && p.archived);
  el.innerHTML = `
    <div class="card row-between"><strong>${t.name}</strong><button class="btn btn-primary btn-sm" onclick="addPlayerModal('${teamId}')">+ Add Player</button></div>
    <div class="card"><div class="card-title"><span>Default Squad Order (Tap name for stats)</span></div>
      ${active.map((p, idx) => `<div class="drag-item"><div style="flex:1;cursor:pointer;padding:2px 0" onclick="sfxClick();navigate('playerProfile',{playerId:'${p.id}'})"><strong>${idx + 1}. ${p.name}</strong> <span class="muted" style="font-size:11px">→</span></div><div style="display:flex;gap:4px"><button class="btn btn-sm btn-muted" onclick="movePlayer('${teamId}',${idx},-1)">↑</button><button class="btn btn-sm btn-muted" onclick="movePlayer('${teamId}',${idx},1)">↓</button><button class="btn btn-sm btn-muted" onclick="archivePlayer('${p.id}')">🗑️</button></div></div>`).join('')}
    </div>
    ${archived.length ? `<div class="card"><div class="card-title">Archived Players</div>${archived.map(p => `<div class="muted" style="cursor:pointer;padding:4px 0" onclick="navigate('playerProfile',{playerId:'${p.id}'})">${p.name} →</div>`).join('')}</div>` : ''}
  `;
}

function renderPlayerProfile(el, playerId) {
  const p = getPlayer(playerId), t = getTeam(p.teamId);
  document.getElementById('headerTitle').textContent = speakName(p.name, 'full');
  const scope = uiFilter.profScope || 'season', tab = uiFilter.profTab || 'batting';
  const s = computeDetailedPlayerProfile(playerId, scope);
  const batSR = s.balls > 0 ? (s.runs * 100 / s.balls).toFixed(2) : '0.00';
  const batAvg = s.outs > 0 ? (s.runs / s.outs).toFixed(2) : (s.runs > 0 ? s.runs.toFixed(2) : '0.00');
  const bowlEco = s.bBalls > 0 ? (s.bRuns / (s.bBalls / 6)).toFixed(2) : '0.00';
  const bowlSR = s.wkts > 0 ? (s.bBalls / s.wkts).toFixed(2) : '0.00';
  const bowlAvg = s.wkts > 0 ? (s.bRuns / s.wkts).toFixed(2) : '0.00';
  const bestBowl = s.bestW > 0 ? `${s.bestW}/${s.bestR}` : '-';
  const card = (lbl, val) => `<div class="p-stat-card"><div class="p-stat-lbl">${lbl}</div><div class="p-stat-val">${val}</div></div>`;

  let grid = '';
  if (tab === 'batting') {
    grid = card('Matches', s.matches) + card('Innings', s.batInns) + card('Runs', s.runs)
         + card('Not Outs', s.notOuts) + card('Best Score', s.batInns ? `${s.hs}${s.hsNotOut ? '*' : ''}` : '0') + card('Strike Rate', batSR)
         + card('Average', batAvg) + card('Fours', s.f4) + card('Sixes', s.f6)
         + card('Thirties', s.f30) + card('Fifties', s.f50) + card('Hundreds', s.f100)
         + card('Ducks', s.ducks) + card('MoM Awards', s.mom) + card('MVP Points', s.mvp);
  } else if (tab === 'bowling') {
    grid = card('Matches', s.matches) + card('Innings', s.bowlInns) + card('Overs', fmtOv(s.bBalls))
         + card('Maidens', s.maidens) + card('Wickets', s.wkts) + card('Runs', s.bRuns)
         + card('B. Bowling', bestBowl) + card('Eco. Rate', bowlEco) + card('Strike Rate', bowlSR)
         + card('Average', bowlAvg) + card('Wides', s.wides) + card('No Balls', s.nbs)
         + card('Dot Balls', s.dots) + card('4 Wickets', s.w4) + card('5 Wickets', s.w5);
  } else {
    grid = card('Matches', s.matches) + card('Catches', s.catches) + card('Stumpings', s.stumpings)
         + card('Run Outs', s.runouts) + card('Total Dismissals', s.catches + s.stumpings + s.runouts);
  }

  el.innerHTML = `
    <div class="prof-hero">
      <div class="prof-top">
        <div class="prof-avatar">👤</div>
        <div class="prof-name">${speakName(p.name, 'full')}</div>
        <div class="prof-sub">
          <span class="badge" style="background:${t.color};color:#fff">${t.name}</span>
          <span>${getPersonality(p.name)}</span>
          <span>· ⭐ ${s.mvp} MVP</span>
        </div>
        ${s.recentForm.length ? `<div class="form-badges"><span style="font-size:11px;opacity:0.85;margin-right:2px">Last ${s.recentForm.length}:</span>${s.recentForm.map(f => `<span class="form-chip ${f.r >= 50 ? 'hi' : ''}">${f.r}${f.out ? '' : '*'}</span>`).join('')}</div>` : ''}
        <div style="margin-top:10px;display:inline-flex;gap:6px">
          <button class="tab ${scope === 'season' ? 'active' : ''}" style="${scope === 'season' ? 'background:#fff;color:#1b5e20' : 'background:rgba(255,255,255,0.2);color:#fff'}" onclick="sfxClick();uiFilter.profScope='season';render()">Season</button>
          <button class="tab ${scope === 'all' ? 'active' : ''}" style="${scope === 'all' ? 'background:#fff;color:#1b5e20' : 'background:rgba(255,255,255,0.2);color:#fff'}" onclick="sfxClick();uiFilter.profScope='all';render()">All-Time</button>
        </div>
      </div>
      <div class="prof-tabs">
        <button class="prof-tab ${tab === 'batting' ? 'active' : ''}" onclick="sfxClick();uiFilter.profTab='batting';render()">Batting</button>
        <button class="prof-tab ${tab === 'bowling' ? 'active' : ''}" onclick="sfxClick();uiFilter.profTab='bowling';render()">Bowling</button>
        <button class="prof-tab ${tab === 'fielding' ? 'active' : ''}" onclick="sfxClick();uiFilter.profTab='fielding';render()">Fielding</button>
      </div>
    </div>
    <div class="grid-3">${grid}</div>
  `;
}

function movePlayer(teamId, idx, dir) {
  sfxClick(); const active = state.players.filter(p => p.teamId === teamId && !p.archived).sort((a, b) => a.order - b.order);
  if (idx + dir < 0 || idx + dir >= active.length) return;
  [active[idx].order, active[idx + dir].order] = [active[idx + dir].order, active[idx].order]; saveState(); render();
}
function archivePlayer(pid) { if (!confirm('Remove from active squad? History remains safe.')) return; getPlayer(pid).archived = true; saveState(); render(); }
function addPlayerModal(teamId) { openModal(`<h3>Add Player to ${teamId}</h3><div class="form-group"><label>Player Name</label><input id="newPName" placeholder="e.g., Rohit Sharma (C)"></div><button class="btn btn-primary" style="width:100%" onclick="saveNewPlayer('${teamId}')">Add Player</button>`); }
function saveNewPlayer(teamId) {
  const name = document.getElementById('newPName').value.trim(); if (!name) return;
  const maxOrd = Math.max(0, ...state.players.filter(p => p.teamId === teamId).map(p => p.order));
  state.players.push({ id: uid(teamId), name, teamId, archived: false, order: maxOrd + 1 });
  closeModal(); saveState(); render();
}

/* Live Scorer Renderer (Main + Super Over + IMP badges) */
function renderScorer(el, matchId) {
  const m = findMatch(matchId);
  ensureMatchImpact(m);
  const isSO = !!(m.superOver && m.superOver.active);
  const inn = isSO ? m.superOver.innings[m.superOver.innings.length - 1] : m.innings[m.innings.length - 1];
  document.getElementById('headerTitle').textContent = isSO ? `⚡ SUPER OVER: ${inn.batId} vs ${inn.bowlId}` : `${inn.batId} vs ${inn.bowlId}`;

  const crr = inn.legalBalls > 0 ? (inn.runs / (inn.legalBalls / 6)).toFixed(2) : '0.00';
  const target = isSO ? (m.superOver.innings.length === 2 ? m.superOver.innings[0].runs + 1 : null) : (m.innings.length === 2 ? m.innings[0].runs + 1 : null);
  const maxBalls = isSO ? 6 : 120;
  const rrr = target && inn.legalBalls < maxBalls ? ((target - inn.runs) / ((maxBalls - inn.legalBalls) / 6)).toFixed(2) : null;
  const stB = inn.batStats[inn.striker] || { r: 0, b: 0, f4: 0, f6: 0 }, nsB = inn.batStats[inn.nonStriker] || { r: 0, b: 0, f4: 0, f6: 0 }, bwS = inn.bowlStats[inn.bowler] || { balls: 0, r: 0, w: 0 };

  const recentBalls = inn.balls.slice(-18);
  let recentHtml = '';
  recentBalls.forEach((b, idx) => {
    if (idx > 0 && b.ov !== recentBalls[idx - 1].ov) recentHtml += '<span class="ov-div">|</span>';
    const cls = b.wicket ? 'bw' : b.runs === 4 ? 'b4' : b.runs === 6 ? 'b6' : (b.wide || b.nb || b.byes || b.lb) ? 'bex' : '';
    const lbl = b.wicket ? 'W' : b.wide ? `${b.runs}wd` : b.nb ? `${b.runs}nb` : b.byes ? `${b.runs}b` : b.lb ? `${b.runs}lb` : b.runs;
    recentHtml += `<span class="ball ${cls}">${lbl}</span>`;
  });

  let projHtml = '';
  if (!isSO && m.innings.length === 1 && inn.legalBalls > 0 && inn.legalBalls < 120) {
    const remOv = (120 - inn.legalBalls) / 6;
    const pCrr = Math.round(inn.runs + (inn.runs / (inn.legalBalls / 6)) * remOv);
    const p10 = Math.round(inn.runs + 10 * remOv), p12 = Math.round(inn.runs + 12 * remOv);
    projHtml = `<div class="proj-strip"><span>📈 <strong>Projected:</strong> ${pCrr} (CRR)</span><span>${p10} (10/ov)</span><span>${p12} (12/ov)</span></div>`;
  }

  const alerts = [];
  if (!isSO) {
    if (stB.r >= 44 && stB.r < 50) alerts.push(`🔥 ${speakName(getPlayer(inn.striker).name, 'short')} is ${50 - stB.r} away from a Fifty!`);
    else if (stB.r >= 92 && stB.r < 100) alerts.push(`💯 ${speakName(getPlayer(inn.striker).name, 'short')} is ${100 - stB.r} away from a Century!`);
    const htStreak = getBowlerHatTrickStreak(inn, inn.bowler);
    if (htStreak === 2) alerts.push(`🎩 HAT-TRICK BALL for ${speakName(getPlayer(inn.bowler).name, 'full')}!`);
    else if (bwS.w === 4) alerts.push(`🔥 ${speakName(getPlayer(inn.bowler).name, 'short')} is 1 wicket away from a 5-fer!`);
  }

  const comm = inn.commentary || [];
  const pship = !isSO && inn.partnerships && inn.partnerships.length ? inn.partnerships[inn.partnerships.length - 1] : null;
  const h2h = getBatterVsBowlerH2H(inn.striker, inn.bowler, isSO ? null : inn);
  const wp = !isSO ? calcWinProb(m, inn) : null;
  const m1 = getSmartBatterMood(inn.striker, stB, matchId), m2 = getSmartBatterMood(inn.nonStriker, nsB, matchId), mb = getSmartBowlerMood(inn.bowler, bwS, matchId);
  const bothImpUsed = m.impactUsed[m.t1] && m.impactUsed[m.t2];

  el.innerHTML = `
    <div class="card">
      <div class="row-between">
        <div class="muted">${isSO ? '⚡ SUPER OVER · ' : ''}${getTeam(inn.batId).name}, ${isSO ? (m.superOver.innings.length === 1 ? '1st' : '2nd') : (m.innings.length === 1 ? '1st' : '2nd')} Inns ${target ? `· Target ${target}` : ''}</div>
        ${!isSO ? `<button class="btn btn-sm btn-outline" onclick="openLiveScoreboardModal('${matchId}')">📋 Scoreboard</button>` : ''}
      </div>
      <div class="score-hero" style="margin-top:4px"><div><span class="score-big">${inn.runs} - ${inn.wkts}</span><span class="score-ov">(${fmtOv(inn.legalBalls)})</span></div><div style="text-align:right"><div class="muted">CRR: <strong>${crr}</strong></div>${rrr ? `<div class="muted" style="color:var(--red)">RRR: <strong>${rrr}</strong></div>` : ''}</div></div>
      ${target ? `<div class="muted" style="margin-top:4px;font-weight:700;color:var(--orange)">Need ${Math.max(0, target - inn.runs)} runs from ${Math.max(0, maxBalls - inn.legalBalls)} balls</div>` : ''}
      ${projHtml}
      ${wp ? `<div style="margin-top:8px"><div class="row-between" style="font-size:11px;font-weight:700"><span>${wp.batId} ${wp.batP}%</span><span class="muted">Win Probability</span><span>${wp.bowlId} ${wp.bowlP}%</span></div><div class="wp-bar"><div style="width:${wp.batP}%;background:${getTeam(wp.batId).color}"></div><div style="width:${wp.bowlP}%;background:${getTeam(wp.bowlId).color}"></div></div></div>` : ''}
    </div>

    ${inn.freeHit ? `<div class="free-hit-banner">⚡ FREE HIT! Only Run Out is allowed on this delivery</div>` : ''}
    ${alerts.map(a => `<div class="mile-alert">${a}</div>`).join('')}

    <div class="comm-box">
      <div style="font-size:10.5px;color:#ffca28;font-weight:800;margin-bottom:4px">🎙️ LIVE COMMENTARY</div>
      <div class="comm-latest">${comm[0] || 'Ready for the next delivery...'}</div>
      ${comm[1] ? `<div class="comm-prev">${comm[1]}</div>` : ''}
    </div>

    <div class="card" style="padding:10px">
      <table><thead><tr><th>Batsman</th><th class="num">R</th><th class="num">B</th><th class="num">4s</th><th class="num">6s</th><th class="num">SR</th></tr></thead>
      <tbody>
        <tr><td><strong>${getPlayer(inn.striker).name}*</strong>${impBadge(m, inn.striker)}</td><td class="num"><strong>${stB.r}</strong></td><td class="num">${stB.b}</td><td class="num">${stB.f4}</td><td class="num">${stB.f6}</td><td class="num">${stB.b ? (stB.r * 100 / stB.b).toFixed(1) : '0.0'}</td></tr>
        <tr><td>${getPlayer(inn.nonStriker).name}${impBadge(m, inn.nonStriker)}</td><td class="num">${nsB.r}</td><td class="num">${nsB.b}</td><td class="num">${nsB.f4}</td><td class="num">${nsB.f6}</td><td class="num">${nsB.b ? (nsB.r * 100 / nsB.b).toFixed(1) : '0.0'}</td></tr>
      </tbody></table>
      ${pship ? `<div class="muted" style="padding:6px 4px 2px;font-weight:600">🤝 Partnership: <strong>${pship.r} (${pship.b})</strong></div>` : ''}
      <table style="margin-top:6px"><thead><tr><th>Bowler</th><th class="num">O</th><th class="num">R</th><th class="num">W</th><th class="num">ER</th></tr></thead>
      <tbody><tr><td><strong>${getPlayer(inn.bowler).name}</strong>${impBadge(m, inn.bowler)}</td><td class="num">${fmtOv(bwS.balls)}</td><td class="num">${bwS.r}</td><td class="num">${bwS.w}</td><td class="num">${bwS.balls ? (bwS.r / (bwS.balls / 6)).toFixed(2) : '0.00'}</td></tr></tbody></table>
      <div class="intel-box" style="margin:8px 0 0;padding:7px 9px">🎯 <strong>Matchup:</strong> ${speakName(getPlayer(inn.striker).name, 'short')} vs ${speakName(getPlayer(inn.bowler).name, 'short')} — ${h2h.balls > 0 || h2h.outs > 0 ? `<strong>${h2h.runs} runs (${h2h.balls}b)</strong> · <strong>${h2h.outs} ${h2h.outs === 1 ? 'out' : 'outs'}</strong>` : 'First recorded battle'}</div>
    </div>

    <div class="card" style="padding:10px"><div class="ball-row"><strong style="font-size:12px;margin-right:4px">Recent:</strong>${recentHtml || '<span class="muted">New innings</span>'}</div></div>

    <div class="card">
      <div class="chk-row">
        <label><input type="checkbox" ${scorerUI.wide ? 'checked' : ''} onchange="scorerUI.wide=this.checked"> Wide</label>
        <label><input type="checkbox" ${scorerUI.nb ? 'checked' : ''} onchange="scorerUI.nb=this.checked"> No Ball</label>
        <label><input type="checkbox" ${scorerUI.byes ? 'checked' : ''} onchange="scorerUI.byes=this.checked"> Byes</label>
        <label><input type="checkbox" ${scorerUI.lb ? 'checked' : ''} onchange="scorerUI.lb=this.checked"> Leg Byes</label>
        <label style="color:var(--red)"><input type="checkbox" ${scorerUI.wicket ? 'checked' : ''} onchange="scorerUI.wicket=this.checked"> Wicket</label>
      </div>
      <div class="scorer-controls">
        <div class="side-btns">
          <button class="btn btn-primary btn-sm" onclick="undoLastBall('${matchId}')">↩ Undo</button>
          <button class="btn btn-primary btn-sm" onclick="swapStrike('${matchId}')">⇄ Swap</button>
          ${!isSO ? `<button class="btn btn-outline btn-sm" onclick="openBowlerModal('${matchId}',false)">⚾ Bowler</button>` : ''}
          ${!isSO ? `<button class="btn btn-muted btn-sm" onclick="openSwapBatterModal('${matchId}')">🔄 Batter</button>` : ''}
          ${!isSO ? `<button class="btn ${bothImpUsed ? 'btn-muted' : 'btn-accent'} btn-sm" onclick="openImpactSubModal('${matchId}')">⚡ Impact${bothImpUsed ? ' ✓' : ''}</button>` : ''}
        </div>
        <div class="keypad">${[0, 1, 2, 3, 4, 5, 6].map(r => `<button class="key-btn" onclick="recordBall('${matchId}',${r})">${r}</button>`).join('')}<button class="key-btn" onclick="const v=prompt('Custom runs:');if(v!==null&&!isNaN(v))recordBall('${matchId}',Number(v))">…</button></div>
      </div>
    </div>

    ${!isSO ? `<div class="card">
      <div class="card-title">🧠 Live 3-Player Mindset Pulse</div>
      <div class="mood-card"><div class="top"><span>🏏 ${getPlayer(inn.striker).name}${impBadge(m, inn.striker)}</span><span class="badge ${m1.cls}">${m1.tag}</span></div><div class="msg">"${m1.txt}"</div></div>
      <div class="mood-card"><div class="top"><span>🏃 ${getPlayer(inn.nonStriker).name}${impBadge(m, inn.nonStriker)}</span><span class="badge ${m2.cls}">${m2.tag}</span></div><div class="msg">"${m2.txt}"</div></div>
      <div class="mood-card"><div class="top"><span>⚾ ${getPlayer(inn.bowler).name}${impBadge(m, inn.bowler)}</span><span class="badge ${mb.cls}">${mb.tag}</span></div><div class="msg">"${mb.txt}"</div></div>
    </div>` : ''}
  `;
}

/* 3-Tab Match Center: Summary | Graph | Overs */
function renderScorecard(el, matchId) {
  const m = findMatch(matchId); document.getElementById('headerTitle').textContent = `Match #${m.num} Center`;
  const tab = uiFilter.scTab || 'summary';
  let content = '';

  if (tab === 'summary') {
    const impacts = computeMatchImpact(m), mom = impacts[0];
    const t1Id = m.innings[0]?.batId || m.t1, t2Id = m.innings[1]?.batId || m.t2;
    const top1 = impacts.filter(x => x.teamId === t1Id).slice(0, 3), top2 = impacts.filter(x => x.teamId === t2Id).slice(0, 3);
    const allBats = m.innings.flatMap(i => Object.entries(i.batStats || {}).map(([pid, b]) => ({ pid, name: getPlayer(pid).name, ...b, sr: b.b ? (b.r * 100 / b.b) : 0 })));
    const allBowls = m.innings.flatMap(i => Object.entries(i.bowlStats || {}).filter(([, bw]) => bw.balls > 0).map(([pid, bw]) => ({ pid, name: getPlayer(pid).name, ...bw, econ: bw.balls ? (bw.r / (bw.balls / 6)) : 99 })));
    const elec = [...allBats].filter(b => b.b >= 10).sort((a, b) => b.sr - a.sr)[0];
    const bestEco = [...allBowls].filter(b => b.balls >= 12).sort((a, b) => a.econ - b.econ)[0];
    const bKing = [...allBats].sort((a, b) => (b.f4 + b.f6) - (a.f4 + a.f6))[0];
    let dotMap = {}, bestOv = null;
    m.innings.forEach(inn => getOverLogs(inn).forEach(o => {
      dotMap[o[1]] = (dotMap[o[1]] || 0) + o[4].filter(t => t === '0').length;
      const wkts = o[4].filter(t => t === 'W').length, score = o[3] + wkts * 12;
      if (!bestOv || score > bestOv.score) bestOv = { ov: o[0], bowler: o[1], runs: o[3], wkts, score };
    }));
    const dotTop = Object.entries(dotMap).sort((a, b) => b[1] - a[1])[0];
    const bestPship = getBestPartnership(m);
    const ptRows = computePointsTable(getSeason(), m.num).map((r, i) => ({ ...r, rank: i + 1 })).filter(r => r.id === m.t1 || r.id === m.t2);

    content = `
      <div class="card"><strong style="color:#43a047">${m.resultText || 'Match In Progress'}</strong></div>
      ${mom ? `<div class="mom-banner"><div style="font-size:11px;opacity:0.85;font-weight:700;text-transform:uppercase">🏆 Man of the Match · Impact ${mom.pts}</div><div style="font-size:18px;font-weight:900;margin:3px 0">${mom.name}${impBadge(m, mom.id)} (${mom.teamId})</div><div style="font-size:12px;opacity:0.95">${mom.bat ? `${mom.bat.r}(${mom.bat.b})` : ''} ${mom.bat && mom.bowl ? '· ' : ''}${mom.bowl ? `${mom.bowl.w}/${mom.bowl.r} (${fmtOv(mom.bowl.balls)})` : ''} ${mom.catches ? `· ${mom.catches} catch` : ''} ${mom.runouts ? `· ${mom.runouts} RO` : ''}</div></div>` : ''}
      <div class="grid-2" style="margin-bottom:12px">
        <div class="card" style="margin:0"><div class="card-title">Top 3 · ${t1Id}</div>${top1.map(p => `<div style="font-size:12px;margin-bottom:5px"><strong>${p.name}</strong>${impBadge(m, p.id)}<div class="muted">${p.bat ? `${p.bat.r}(${p.bat.b}) ` : ''}${p.bowl ? `${p.bowl.w}/${p.bowl.r}` : ''}</div></div>`).join('')}</div>
        <div class="card" style="margin:0"><div class="card-title">Top 3 · ${t2Id}</div>${top2.map(p => `<div style="font-size:12px;margin-bottom:5px"><strong>${p.name}</strong>${impBadge(m, p.id)}<div class="muted">${p.bat ? `${p.bat.r}(${p.bat.b}) ` : ''}${p.bowl ? `${p.bowl.w}/${p.bowl.r}` : ''}</div></div>`).join('')}</div>
      </div>
      <div class="card"><div class="card-title">⚡ Match Awards & Superlatives</div>
        <div class="grid-2">
          <div class="award-chip"><div class="a-lbl">⚡ Electric Striker</div><div class="a-val">${elec ? elec.name : '-'}</div><div class="a-sub">${elec ? `SR ${elec.sr.toFixed(1)} (${elec.r}/${elec.b})` : ''}</div></div>
          <div class="award-chip"><div class="a-lbl">🎯 Best Economy</div><div class="a-val">${bestEco ? bestEco.name : '-'}</div><div class="a-sub">${bestEco ? `ER ${bestEco.econ.toFixed(2)} (${bestEco.w}/${bestEco.r})` : ''}</div></div>
          <div class="award-chip"><div class="a-lbl">💥 Boundary King</div><div class="a-val">${bKing ? bKing.name : '-'}</div><div class="a-sub">${bKing ? `${bKing.f4} fours, ${bKing.f6} sixes` : ''}</div></div>
          <div class="award-chip"><div class="a-lbl">🧱 Dot Ball Machine</div><div class="a-val">${dotTop ? dotTop[0] : '-'}</div><div class="a-sub">${dotTop ? `${dotTop[1]} dot balls` : ''}</div></div>
          <div class="award-chip"><div class="a-lbl">🔥 Game-Changer Over</div><div class="a-val">${bestOv ? `Ov ${bestOv.ov} (${bestOv.bowler})` : '-'}</div><div class="a-sub">${bestOv ? `${bestOv.runs} runs, ${bestOv.wkts}W` : ''}</div></div>
          <div class="award-chip"><div class="a-lbl">🤝 Best Partnership</div><div class="a-val">${bestPship ? `${bestPship.r} (${bestPship.b})` : '-'}</div><div class="a-sub">${bestPship ? bestPship.label : ''}</div></div>
        </div>
      </div>
      <div class="card"><div class="card-title"><span>Updates in Points Table</span><button class="btn btn-sm btn-muted" onclick="navigate('points')">Full table</button></div>
        <table><thead><tr><th>Rank</th><th>Team</th><th class="num">P</th><th class="num">W</th><th class="num">L</th><th class="num">NRR</th><th class="num">Pts</th></tr></thead>
        <tbody>${ptRows.map(r => `<tr><td><strong>${r.rank}</strong></td><td><span class="pill-team"><span class="dot" style="background:${getTeam(r.id).color}"></span>${r.id}</span></td><td class="num">${r.m}</td><td class="num">${r.w}</td><td class="num">${r.l}</td><td class="num">${r.nrr > 0 ? '+' : ''}${r.nrr}</td><td class="num"><strong style="color:var(--orange)">${r.pts}</strong></td></tr>`).join('')}</tbody></table>
      </div>
      ${buildLiveScorecardHTML(m, false)}
    `;
  } else if (tab === 'graph') {
    const o1 = m.innings[0] ? getOverLogs(m.innings[0]) : [], o2 = m.innings[1] ? getOverLogs(m.innings[1]) : [];
    const c1 = m.innings[0] ? getTeam(m.innings[0].batId).color : '#1565c0', c2 = m.innings[1] ? getTeam(m.innings[1].batId).color : '#ef6c00';
    const maxOvRuns = Math.max(15, ...o1.map(x => x[3]), ...o2.map(x => x[3])), maxTot = Math.max(100, m.innings[0]?.runs || 0, m.innings[1]?.runs || 0);
    let manBars = '';
    for (let ov = 1; ov <= 20; ov++) {
      const r1 = o1.find(x => x[0] === ov)?.[3] || 0, r2 = o2.find(x => x[0] === ov)?.[3] || 0;
      const w1 = (o1.find(x => x[0] === ov)?.[4] || []).filter(t => t === 'W').length, w2 = (o2.find(x => x[0] === ov)?.[4] || []).filter(t => t === 'W').length;
      const x = 18 + (ov - 1) * 16, h1 = (r1 / maxOvRuns) * 110, h2 = (r2 / maxOvRuns) * 110;
      manBars += `<rect x="${x}" y="${125 - h1}" width="6" height="${h1}" fill="${c1}" rx="1"/><rect x="${x + 7}" y="${125 - h2}" width="6" height="${h2}" fill="${c2}" rx="1"/>`;
      if (w1) manBars += `<circle cx="${x + 3}" cy="${120 - h1}" r="2.5" fill="#c62828"/>`;
      if (w2) manBars += `<circle cx="${x + 10}" cy="${120 - h2}" r="2.5" fill="#c62828"/>`;
      if (ov % 2 === 0 || ov === 1) manBars += `<text x="${x + 6}" y="138" font-size="7" text-anchor="middle" fill="#8b9eb0">${ov}</text>`;
    }
    const buildWorm = (overs, color) => {
      let sum = 0, pts = ['18,125'], dots = '';
      overs.forEach(o => { sum += o[3]; const x = 18 + (o[0] / 20) * 315, y = 125 - (sum / maxTot) * 110; pts.push(`${x.toFixed(1)},${y.toFixed(1)}`); if (o[4].includes('W')) dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="#c62828" stroke="#fff" stroke-width="1"/>`; });
      return `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${pts.join(' ')}"/>${dots}`;
    };
    const buildProg = (overs, color) => {
      const phases = [['1-6', 1, 6], ['7-14', 7, 14], ['15-20', 15, 20]];
      const maxP = Math.max(60, ...phases.map(p => overs.filter(o => o[0] >= p[1] && o[0] <= p[2]).reduce((a, b) => a + b[3], 0)));
      return phases.map(([lbl, s, e]) => {
        const sub = overs.filter(o => o[0] >= s && o[0] <= e), runs = sub.reduce((a, b) => a + b[3], 0), wkts = [];
        sub.forEach((o, i) => o[4].forEach(t => { if (t === 'W') wkts.push(((i + 0.5) / Math.max(1, sub.length)) * 100); }));
        return `<div class="prog-row"><span>${lbl}</span><div class="prog-track"><div class="prog-fill" style="width:${Math.min(100, Math.max(10, (runs / maxP) * 100))}%;background:${color}">${wkts.map(pos => `<span class="w-dot" style="left:${pos}%">W</span>`).join('')}</div></div><span style="text-align:right">${runs} RUNS</span></div>`;
      }).join('');
    };
    content = `
      <div class="card"><div class="card-title">📊 Manhattan Graph</div><svg viewBox="0 0 345 145" style="width:100%;height:auto">${manBars}</svg><div class="muted" style="display:flex;gap:14px;margin-top:4px"><span><span class="dot" style="background:${c1}"></span> ${m.innings[0]?.batId || ''}</span><span><span class="dot" style="background:${c2}"></span> ${m.innings[1]?.batId || ''}</span><span><span class="dot" style="background:var(--red)"></span> Wicket</span></div></div>
      <div class="card"><div class="card-title">📈 Worm Graph</div><svg viewBox="0 0 345 145" style="width:100%;height:auto"><line x1="18" y1="125" x2="335" y2="125" stroke="var(--border)"/>${buildWorm(o1, c1)}${buildWorm(o2, c2)}</svg></div>
      <div class="card"><div class="card-title">Innings Progression</div>
        <div style="cursor:pointer;font-weight:700;color:var(--blue);margin-bottom:6px" onclick="uiFilter.progOpen1=!uiFilter.progOpen1;render()">1st Inns (${m.innings[0]?.batId || ''}) ${uiFilter.progOpen1 ? '▲' : '▼'}</div>${uiFilter.progOpen1 ? buildProg(o1, c1) : ''}
        <div style="cursor:pointer;font-weight:700;color:var(--blue);margin:12px 0 6px" onclick="uiFilter.progOpen2=!uiFilter.progOpen2;render()">2nd Inns (${m.innings[1]?.batId || ''}) ${uiFilter.progOpen2 ? '▲' : '▼'}</div>${uiFilter.progOpen2 ? buildProg(o2, c2) : ''}
      </div>`;
  } else {
    content = m.innings.map((inn, idx) => {
      const overs = getOverLogs(inn);
      return `<div class="card"><div class="card-title"><span>${idx === 0 ? '1st' : '2nd'} Inns: ${inn.batId} (${inn.runs}/${inn.wkts})</span></div>
        ${overs.length ? overs.map(o => `<div class="over-item"><div class="row-between" style="margin-bottom:5px"><strong>Ov ${o[0]} · ${o[1]}</strong><span class="badge b-green">${o[3]} Runs</span></div><div class="muted" style="margin-bottom:6px">to ${o[2]}</div><div class="ball-row">${o[4].map(t => `<span class="ball ${t === 'W' ? 'bw' : t === '4' ? 'b4' : t === '6' ? 'b6' : (t.includes('wd') || t.includes('nb') || t.includes('b')) ? 'bex' : ''}">${t}</span>`).join('')}</div></div>`).join('') : '<div class="muted">No over-by-over data recorded.</div>'}
      </div>`;
    }).join('');
  }
  el.innerHTML = `<div class="tabs"><button class="tab ${tab === 'summary' ? 'active' : ''}" onclick="sfxClick();uiFilter.scTab='summary';render()">Summary</button><button class="tab ${tab === 'graph' ? 'active' : ''}" onclick="sfxClick();uiFilter.scTab='graph';render()">Graph</button><button class="tab ${tab === 'overs' ? 'active' : ''}" onclick="sfxClick();uiFilter.scTab='overs';render()">Overs</button></div>${content}`;
}

/* Fastest Team Milestones & Stats Renderer */
function calcFastestTeamMilestones(inns) {
  const targets = [50, 100, 150, 200, 250, 300], best = {};
  inns.forEach(inn => {
    const overs = getOverLogs(inn); let r = 0, b = 0; const hit = {};
    overs.forEach(o => o[4].forEach(tok => {
      const isEx = tok.includes('wd') || tok.includes('nb');
      const val = tok === 'W' ? 0 : (parseInt(tok, 10) || 0) + (isEx ? 1 : 0);
      r += val; if (!isEx) b++;
      targets.forEach(t => { if (r >= t && !hit[t]) { hit[t] = true; if (!best[t] || b < best[t].balls) best[t] = { balls: b, batId: inn.batId, opp: inn.opp, mNum: inn.mNum }; } });
    }));
  });
  return best;
}

function renderStats(el) {
  document.getElementById('headerTitle').textContent = 'Stats, Records & Trophies';
  const scope = uiFilter.statsScope;
  let body = '';
  if (uiFilter.statsView === 'players') {
    const all = aggregatePlayerStats(scope).filter(p => !uiFilter.statsSearch || p.name.toLowerCase().includes(uiFilter.statsSearch.toLowerCase()) || p.teamId.toLowerCase().includes(uiFilter.statsSearch.toLowerCase()));
    const sorters = { runs: (a, b) => b.runs - a.runs, wkts: (a, b) => b.wkts - a.wkts, mvp: (a, b) => b.mvp - a.mvp, f4: (a, b) => b.f4 - a.f4, f6: (a, b) => b.f6 - a.f6, f50: (a, b) => b.f50 - a.f50, f100: (a, b) => b.f100 - a.f100, w4: (a, b) => b.w4 - a.w4, hs: (a, b) => b.hs - a.hs, sr: (a, b) => b.sr - a.sr, econ: (a, b) => (a.bBalls ? a.econ : 99) - (b.bBalls ? b.econ : 99) };
    const sorted = [...all].sort(sorters[uiFilter.statsCat] || sorters.runs);
    const cats = [['runs', '🟠 Orange Cap'], ['wkts', '🟣 Purple Cap'], ['mvp', '⭐ MVP'], ['f4', '4s'], ['f6', '6s'], ['f50', '50s'], ['f100', '100s'], ['w4', '4W+'], ['hs', 'High Score'], ['sr', 'Strike Rate'], ['econ', 'Best Econ']];
    body = `
      <div class="tabs">${cats.map(c => `<button class="tab ${uiFilter.statsCat === c[0] ? 'active' : ''}" onclick="sfxClick();uiFilter.statsCat='${c[0]}';render()">${c[1]}</button>`).join('')}</div>
      <div class="form-group"><input placeholder="Search player or team..." value="${uiFilter.statsSearch}" oninput="uiFilter.statsSearch=this.value;render()"></div>
      <div class="card"><table><thead><tr><th>#</th><th>Player</th><th class="num">M</th><th class="num">Runs</th><th class="num">Wkts</th><th class="num">Val</th></tr></thead>
      <tbody>${sorted.map((p, i) => `<tr style="cursor:pointer" onclick="sfxClick();navigate('playerProfile',{playerId:'${p.id}'})"><td>${i + 1}</td><td><strong>${p.name}</strong> <span class="muted">${p.teamId}</span></td><td class="num">${p.m}</td><td class="num">${p.runs}</td><td class="num">${p.wkts}</td><td class="num"><strong>${p[uiFilter.statsCat]}</strong></td></tr>`).join('')}</tbody></table></div>
    `;
  } else if (uiFilter.statsView === 'teams') {
    const doneM = getAllMatches(scope).filter(m => m.status === 'completed' && m.innings.length >= 2);
    const inns = doneM.flatMap(m => m.innings.map(i => ({ ...i, opp: i.bowlId, mNum: m.num })));
    const chases = doneM.filter(m => m.winner === m.innings[1].batId).map(m => ({ batId: m.innings[1].batId, opp: m.innings[0].batId, runs: m.innings[1].runs, wkts: m.innings[1].wkts, mNum: m.num }));
    const defends = doneM.filter(m => m.winner === m.innings[0].batId).map(m => ({ batId: m.innings[0].batId, opp: m.innings[1].batId, runs: m.innings[0].runs, wkts: m.innings[0].wkts, mNum: m.num }));
    const runWins = doneM.filter(m => m.winner === m.innings[0].batId && m.innings[0].runs > m.innings[1].runs).map(m => ({ batId: m.winner, opp: m.innings[1].batId, margin: m.innings[0].runs - m.innings[1].runs, mNum: m.num }));
    const wktWins = doneM.filter(m => m.winner === m.innings[1].batId && m.innings[1].runs > m.innings[0].runs).map(m => ({ batId: m.winner, opp: m.innings[0].batId, margin: 10 - m.innings[1].wkts, mNum: m.num }));
    const aggs = doneM.map(m => ({ batId: `${m.t1} vs ${m.t2}`, runs: m.innings[0].runs + m.innings[1].runs, mNum: m.num }));
    const fast = calcFastestTeamMilestones(inns);
    const rec = (t, sub, v) => `<div class="card row-between"><div><strong>${t}</strong><div class="muted">${sub || 'No data'}</div></div><strong style="color:#43a047;font-size:15px">${v}</strong></div>`;
    const hiTot = [...inns].sort((a, b) => b.runs - a.runs)[0], loTot = [...inns].sort((a, b) => a.runs - b.runs)[0];
    const hiChase = [...chases].sort((a, b) => b.runs - a.runs)[0], loDef = [...defends].sort((a, b) => a.runs - b.runs)[0];
    const hiPP = [...inns].sort((a, b) => b.ppRuns - a.ppRuns)[0], loPP = [...inns].sort((a, b) => a.ppRuns - b.ppRuns)[0];
    const hiD = [...inns].sort((a, b) => b.deathRuns - a.deathRuns)[0], loD = [...inns].sort((a, b) => a.deathRuns - b.deathRuns)[0];
    const bigRun = [...runWins].sort((a, b) => b.margin - a.margin)[0], narRun = [...runWins].sort((a, b) => a.margin - b.margin)[0];
    const bigWkt = [...wktWins].sort((a, b) => b.margin - a.margin)[0], narWkt = [...wktWins].sort((a, b) => a.margin - b.margin)[0];
    const hiAgg = [...aggs].sort((a, b) => b.runs - a.runs)[0];

    body = rec('Highest Team Total', hiTot && `${hiTot.batId} vs ${hiTot.opp} (M#${hiTot.mNum})`, hiTot ? `${hiTot.runs}/${hiTot.wkts}` : '-')
         + rec('Lowest Team Total', loTot && `${loTot.batId} vs ${loTot.opp} (M#${loTot.mNum})`, loTot ? `${loTot.runs}/${loTot.wkts}` : '-')
         + rec('Highest Successful Chase', hiChase && `${hiChase.batId} vs ${hiChase.opp} (M#${hiChase.mNum})`, hiChase ? `${hiChase.runs}/${hiChase.wkts}` : '-')
         + rec('Lowest Total Defended', loDef && `${loDef.batId} vs ${loDef.opp} (M#${loDef.mNum})`, loDef ? `${loDef.runs}/${loDef.wkts}` : '-')
         + [50, 100, 150, 200, 250, 300].map(t => rec(`Fastest Team ${t}`, fast[t] && `${fast[t].batId} vs ${fast[t].opp} (M#${fast[t].mNum})`, fast[t] ? `${fmtOv(fast[t].balls)} ov` : '-')).join('')
         + rec('Highest Powerplay (1–6)', hiPP && `${hiPP.batId} vs ${hiPP.opp} (M#${hiPP.mNum})`, hiPP ? hiPP.ppRuns : '-')
         + rec('Lowest Powerplay (1–6)', loPP && `${loPP.batId} vs ${loPP.opp} (M#${loPP.mNum})`, loPP ? loPP.ppRuns : '-')
         + rec('Highest Death Overs (16–20)', hiD && `${hiD.batId} vs ${hiD.opp} (M#${hiD.mNum})`, hiD ? hiD.deathRuns : '-')
         + rec('Lowest Death Overs (16–20)', loD && `${loD.batId} vs ${loD.opp} (M#${loD.mNum})`, loD ? loD.deathRuns : '-')
         + rec('Biggest Win (Runs)', bigRun && `${bigRun.batId} vs ${bigRun.opp} (M#${bigRun.mNum})`, bigRun ? `${bigRun.margin} runs` : '-')
         + rec('Narrowest Win (Runs)', narRun && `${narRun.batId} vs ${narRun.opp} (M#${narRun.mNum})`, narRun ? `${narRun.margin} runs` : '-')
         + rec('Biggest Win (Wickets)', bigWkt && `${bigWkt.batId} vs ${bigWkt.opp} (M#${bigWkt.mNum})`, bigWkt ? `${bigWkt.margin} wkts` : '-')
         + rec('Narrowest Win (Wickets)', narWkt && `${narWkt.batId} vs ${narWkt.opp} (M#${narWkt.mNum})`, narWkt ? `${narWkt.margin} wkts` : '-')
         + rec('Highest Match Aggregate', hiAgg && `${hiAgg.batId} (M#${hiAgg.mNum})`, hiAgg ? `${hiAgg.runs} runs` : '-');
  } else {
    const counts = {};
    state.teams.forEach(t => counts[t.id] = { id: t.id, name: t.name, color: t.color, trophies: 0, seasons: [] });
    state.seasons.forEach(s => { if (s.champion && counts[s.champion]) { counts[s.champion].trophies++; counts[s.champion].seasons.push(s.name); } });
    const rows = Object.values(counts).sort((a, b) => b.trophies - a.trophies);
    body = `<div class="card"><div class="card-title">🏆 All-Time Franchise Trophy Cabinet</div>
      <table><thead><tr><th>Team</th><th class="num">Trophies</th><th>Seasons Won</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td><span class="pill-team"><span class="dot" style="background:${r.color}"></span>${r.id}</span></td><td class="num"><strong>${r.trophies ? '🏆 '.repeat(Math.min(3, r.trophies)) + r.trophies : '0'}</strong></td><td class="muted">${r.seasons.join(', ') || '-'}</td></tr>`).join('')}</tbody></table>
    </div>`;
  }
  el.innerHTML = `
    <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap">
      <div class="tabs" style="margin:0">
        <button class="tab ${uiFilter.statsView === 'players' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsView='players';render()">Player Stats</button>
        <button class="tab ${uiFilter.statsView === 'teams' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsView='teams';render()">Team Records</button>
        <button class="tab ${uiFilter.statsView === 'trophy' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsView='trophy';render()">🏆 Trophy</button>
      </div>
      ${uiFilter.statsView !== 'trophy' ? `<div class="tabs" style="margin:0"><button class="tab ${scope === 'season' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsScope='season';render()">Season</button><button class="tab ${scope === 'all' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsScope='all';render()">All-Time</button></div>` : ''}
    </div>
    ${body}
  `;
}

function renderBackup(el) {
  document.getElementById('headerTitle').textContent = 'Backup & Settings';
  el.innerHTML = `<div class="card"><div class="card-title">Backup & Restore Data</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" onclick="exportBackup()">⬇ Export Backup (JSON)</button><label class="btn btn-outline">⬆ Import JSON<input type="file" accept=".json" style="display:none" onchange="importBackup(event)"></label><button class="btn btn-danger" onclick="if(confirm('Reset entire app to default 7 matches?')){localStorage.removeItem(STORAGE_KEY);state=loadState();render();}">Reset All Data</button></div></div>`;
}
function exportBackup() { const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ipl_lite_backup.json'; a.click(); }
function importBackup(e) { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { state = JSON.parse(r.result); patchStateV5(state); saveState(); render(); alert('Backup restored!'); } catch (err) { alert('Invalid file'); } }; r.readAsText(f); }

state = loadState();
render();
