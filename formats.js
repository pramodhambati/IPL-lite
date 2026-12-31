/* IPL Lite Pro v5.2 — Multi-Format Schedule Engine, Season 1 (70-Match) Migration, Season Manager & Stats Columns */
const S1_GROUP_A = ['MI', 'PBKS', 'LSG', 'RR', 'CSK'];
const S1_GROUP_B = ['GT', 'DC', 'SRH', 'RCB', 'KKR'];

const SEASON_FORMATS = {
  basic_ipl: {
    name: 'Basic IPL Format',
    matches: 70, perTeam: 14, needsGroups: true,
    desc: '2 groups of 5 · Play own group once (4) + opposite group twice (10) = 14 matches/team.'
  },
  mini_sprint: {
    name: 'Mini IPL Sprint',
    matches: 45, perTeam: 9, needsGroups: false,
    desc: 'Single round-robin · Every franchise plays every other team once = 9 matches/team.'
  },
  rivalry_series: {
    name: 'Rivalry Series',
    matches: 60, perTeam: 12, needsGroups: false,
    desc: 'Single round-robin (9) + 3 extra blockbuster cross-matchups = 12 matches/team.'
  },
  turbo_blitz: {
    name: 'Turbo T20 Blitz',
    matches: 30, perTeam: 6, needsGroups: true,
    desc: 'Ultra-fast season · Play own group once (4) + 2 cross-group clashes = 6 matches/team.'
  },
  mega_drr: {
    name: 'Mega League',
    matches: 90, perTeam: 18, needsGroups: false,
    desc: 'Full home & away double round-robin · Every team plays everyone twice = 18 matches/team.'
  }
};

let newSeasonDraft = null;

function makeSingleRRRounds(teamIds) {
  const arr = [...teamIds];
  const rounds = [];
  for (let r = 0; r < arr.length - 1; r++) {
    const pairs = [];
    for (let i = 0; i < arr.length / 2; i++) {
      const a = arr[i], b = arr[arr.length - 1 - i];
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    arr.splice(1, 0, arr.pop());
  }
  return rounds;
}

function makeCrossGroupRounds(gA, gB, existingPairs = []) {
  const rounds = [];
  for (let r = 0; r < 5; r++) {
    const pairs = [];
    for (let i = 0; i < 5; i++) {
      const a = gA[i], b = gB[(i + r) % 5];
      const prev = existingPairs.find(p => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));
      pairs.push(prev && prev[0] === a ? [b, a] : [a, b]);
    }
    rounds.push(pairs);
  }
  return rounds;
}

function makeTurboBlitzRounds(gAIn, gBIn, openT1, openT2) {
  const gA = [...gAIn], gB = [...gBIn];
  if (openT1 && openT2) {
    if (gA.includes(openT1) && gB.includes(openT2)) {
      gA.splice(gA.indexOf(openT1), 1); gA.unshift(openT1);
      gB.splice(gB.indexOf(openT2), 1); gB.unshift(openT2);
    } else if (gB.includes(openT1) && gA.includes(openT2)) {
      gA.splice(gA.indexOf(openT2), 1); gA.unshift(openT2);
      gB.splice(gB.indexOf(openT1), 1); gB.unshift(openT1);
    }
  }
  const rounds = [];
  for (let r = 0; r < 5; r++) {
    rounds.push([
      [gA[(r + 1) % 5], gA[(r + 4) % 5]],
      [gA[(r + 2) % 5], gA[(r + 3) % 5]],
      [gB[(r + 1) % 5], gB[(r + 4) % 5]],
      [gB[(r + 2) % 5], gB[(r + 3) % 5]],
      [gA[r], gB[r]]
    ]);
  }
  const r6 = [];
  for (let i = 0; i < 5; i++) r6.push([gB[(i + 1) % 5], gA[i]]);
  rounds.push(r6);
  return rounds;
}

function placeOpeningMatchFirst(rounds, openT1, openT2) {
  if (!openT1 || !openT2 || openT1 === openT2) return rounds;
  const rIdx = rounds.findIndex(rd => rd.some(p => (p[0] === openT1 && p[1] === openT2) || (p[0] === openT2 && p[1] === openT1)));
  if (rIdx === -1) return rounds;
  if (rIdx > 0) [rounds[0], rounds[rIdx]] = [rounds[rIdx], rounds[0]];
  const pIdx = rounds[0].findIndex(p => (p[0] === openT1 && p[1] === openT2) || (p[0] === openT2 && p[1] === openT1));
  if (pIdx >= 0) {
    rounds[0].splice(pIdx, 1);
    rounds[0].unshift([openT1, openT2]);
  }
  return rounds;
}

function buildMatchesFromRounds(seasonId, rounds) {
  const matches = [];
  let num = 1;
  rounds.forEach((pairs, rIdx) => {
    pairs.forEach(([t1, t2]) => {
      matches.push({
        id: `${seasonId}_m${num}`, num, round: rIdx + 1, stage: 'League',
        t1, t2, status: 'upcoming', resultText: '', winner: null, innings: []
      });
      num++;
    });
  });
  return matches;
}

generateSchedule = function(seasonId, opts = null) {
  if (!opts && seasonId === 's1') {
    const r1_9 = [];
    for (let r = 0; r < 9; r++) r1_9.push(ROUNDS_1_9.slice(r * 5, r * 5 + 5).map(p => [...p]));
    const r10_14 = makeCrossGroupRounds(S1_GROUP_A, S1_GROUP_B, ROUNDS_1_9);
    return buildMatchesFromRounds(seasonId, [...r1_9, ...r10_14]);
  }
  const cfg = opts || { format: 'basic_ipl', groupA: S1_GROUP_A, groupB: S1_GROUP_B, openT1: null, openT2: null };
  const allIds = state.teams.map(t => t.id);
  const gA = cfg.groupA && cfg.groupA.length === 5 ? cfg.groupA : S1_GROUP_A;
  const gB = cfg.groupB && cfg.groupB.length === 5 ? cfg.groupB : allIds.filter(id => !gA.includes(id));

  let rounds = [];
  if (cfg.format === 'basic_ipl') {
    const rr = makeSingleRRRounds(allIds);
    rounds = [...rr, ...makeCrossGroupRounds(gA, gB, rr.flat())];
  } else if (cfg.format === 'mini_sprint') {
    rounds = makeSingleRRRounds(allIds);
  } else if (cfg.format === 'rivalry_series') {
    const rr = makeSingleRRRounds(allIds);
    const extra = makeCrossGroupRounds(allIds.slice(0, 5), allIds.slice(5), rr.flat()).slice(0, 3);
    rounds = [...rr, ...extra];
  } else if (cfg.format === 'turbo_blitz') {
    rounds = makeTurboBlitzRounds(gA, gB, cfg.openT1, cfg.openT2);
  } else {
    const rr1 = makeSingleRRRounds(allIds);
    const rr2 = rr1.map(rd => rd.map(([a, b]) => [b, a]));
    rounds = [...rr1, ...rr2];
  }
  rounds = placeOpeningMatchFirst(rounds, cfg.openT1, cfg.openT2);
  return buildMatchesFromRounds(seasonId, rounds);
};

/* Migrate existing Season 1 (90 -> 70 matches) while preserving Matches 1-45 (incl. Matches 1-8) */
const _origPatchStateV5 = patchStateV5;
patchStateV5 = function(st) {
  _origPatchStateV5(st);
  const s1 = st.seasons && st.seasons[0];
  if (s1 && !s1.migrated70) {
    if (s1.matches && s1.matches.length === 90) {
      const hasLateActivity = s1.matches.slice(45).some(m => m.status !== 'upcoming');
      if (!hasLateActivity) {
        const kept = s1.matches.slice(0, 45);
        const crossRounds = makeCrossGroupRounds(S1_GROUP_A, S1_GROUP_B, ROUNDS_1_9);
        let num = 46;
        crossRounds.forEach((pairs, rIdx) => {
          pairs.forEach(([t1, t2]) => {
            kept.push({
              id: `${s1.id}_m${num}`, num, round: 10 + rIdx, stage: 'League',
              t1, t2, status: 'upcoming', resultText: '', winner: null, innings: []
            });
            num++;
          });
        });
        s1.matches = kept;
      }
    }
    s1.format = s1.format || 'basic_ipl';
    s1.formatName = s1.formatName || 'Basic IPL Format';
    s1.groups = s1.groups || { A: [...S1_GROUP_A], B: [...S1_GROUP_B] };
    s1.migrated70 = true;
  }
  (st.seasons || []).forEach(s => {
    if (!s.format) { s.format = s.matches.length === 70 ? 'basic_ipl' : 'mega_drr'; }
    if (!s.formatName) { s.formatName = (SEASON_FORMATS[s.format] && SEASON_FORMATS[s.format].name) || 'IPL League'; }
  });
};

/* New Season Creator & Season Restart Modal */
createNewSeason = function() {
  const maxNum = Math.max(0, ...state.seasons.map(x => parseInt((x.name.match(/\d+/) || [0])[0], 10) || 0));
  const num = maxNum + 1;
  const prev = state.seasons[state.seasons.length - 1];
  const fin = prev && (prev.playoffs || []).find(x => x.stage === 'Final');
  newSeasonDraft = {
    num, replaceSeasonId: null, format: 'basic_ipl',
    openT1: (fin && fin.t1) || 'MI',
    openT2: (fin && fin.t2) || 'CSK',
    groupA: [...S1_GROUP_A]
  };
  renderNewSeasonModal();
};

function renderNewSeasonModal() {
  const d = newSeasonDraft;
  const fmt = SEASON_FORMATS[d.format];
  const teamOpts = sel => state.teams.map(t => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${t.short} — ${t.name}</option>`).join('');
  const gB = state.teams.map(t => t.id).filter(id => !d.groupA.includes(id));
  const isRestart = !!d.replaceSeasonId;

  openModal(`
    <h3>${isRestart ? `🔄 Restart Season ${d.num}` : `🏆 Create Season ${d.num}`}</h3>
    <div class="form-group">
      <label>Tournament Format</label>
      <select onchange="newSeasonDraft.format=this.value;renderNewSeasonModal()">
        ${Object.entries(SEASON_FORMATS).map(([k, v]) => `<option value="${k}" ${d.format === k ? 'selected' : ''}>${v.name} (${v.matches} Matches · ${v.perTeam}/team)</option>`).join('')}
      </select>
      <div class="intel-box" style="margin-top:6px;margin-bottom:0">${fmt.desc}</div>
    </div>
    <div class="form-group">
      <label>Opening Match (Match #1)</label>
      <div class="grid-2">
        <select onchange="newSeasonDraft.openT1=this.value">${teamOpts(d.openT1)}</select>
        <select onchange="newSeasonDraft.openT2=this.value">${teamOpts(d.openT2)}</select>
      </div>
    </div>
    ${fmt.needsGroups ? `
      <div class="form-group">
        <label>Pick 5 Teams for Group A (${d.groupA.length}/5 selected)</label>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">
          ${state.teams.map(t => {
            const on = d.groupA.includes(t.id);
            return `<button type="button" class="tab ${on ? 'active' : ''}" onclick="sfxClick();toggleDraftGroupA('${t.id}')">${t.short}</button>`;
          }).join('')}
        </div>
        <div class="muted" style="margin-top:6px">Group B (${gB.length}): <strong>${gB.join(', ') || '-'}</strong> · <em>Points Table stays combined</em></div>
      </div>
    ` : ''}
    <div class="row-between" style="margin-top:12px">
      <button class="btn btn-muted" onclick="sfxClick();closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="confirmCreateNewSeason()">${isRestart ? `🔄 Relaunch Season ${d.num}` : `🏏 Launch Season ${d.num}`}</button>
    </div>
  `);
}

function toggleDraftGroupA(tid) {
  const arr = newSeasonDraft.groupA;
  if (arr.includes(tid)) newSeasonDraft.groupA = arr.filter(x => x !== tid);
  else if (arr.length < 5) arr.push(tid);
  renderNewSeasonModal();
}

function confirmCreateNewSeason() {
  const d = newSeasonDraft, fmt = SEASON_FORMATS[d.format];
  if (d.openT1 === d.openT2) { alert('Please select two different teams for Match #1!'); return; }
  if (fmt.needsGroups && d.groupA.length !== 5) { alert('Please pick exactly 5 teams for Group A!'); return; }
  const gB = state.teams.map(t => t.id).filter(x => !d.groupA.includes(x));

  if (d.replaceSeasonId) {
    const target = state.seasons.find(s => s.id === d.replaceSeasonId);
    if (target) {
      target.champion = null;
      target.format = d.format;
      target.formatName = fmt.name;
      target.groups = fmt.needsGroups ? { A: [...d.groupA], B: gB } : null;
      target.matches = generateSchedule(target.id, { format: d.format, groupA: d.groupA, groupB: gB, openT1: d.openT1, openT2: d.openT2 });
      target.playoffs = [];
      target.migrated70 = true;
    }
  } else {
    let id = 's' + d.num;
    if (state.seasons.some(s => s.id === id)) id = 's' + d.num + '_' + Date.now().toString(36).slice(-3);
    const matches = generateSchedule(id, { format: d.format, groupA: d.groupA, groupB: gB, openT1: d.openT1, openT2: d.openT2 });
    state.seasons.push({
      id, name: 'Season ' + d.num, champion: null,
      format: d.format, formatName: fmt.name,
      groups: fmt.needsGroups ? { A: [...d.groupA], B: gB } : null,
      matches, playoffs: [], migrated70: true
    });
    state.activeSeasonId = id;
  }
  uiFilter.matchRound = 'ALL';
  sfxClick(); closeModal(); saveState(); navigate('matches', {}, false);
}

/* Manage Current Season Modal: Restart or Delete Season */
function openManageSeasonModal() {
  sfxClick();
  const s = getSeason();
  const done = s.matches.filter(m => m.status === 'completed').length;
  const canDelete = state.seasons.length > 1;
  openModal(`
    <h3>⚙️ Manage ${s.name}</h3>
    <div class="intel-box">
      <div class="row"><strong>Format:</strong> ${s.formatName || 'IPL League'} (${s.matches.length} matches)</div>
      <div class="row"><strong>Progress:</strong> ${done}/${s.matches.length} league matches completed${s.champion ? ` · 🏆 ${s.champion}` : ''}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
      <button class="btn btn-outline" onclick="restartCurrentSeason()">🔄 Restart ${s.name}${s.id !== 's1' ? ' (Re-pick Format & Match #1)' : ' (Reset All Matches)'}</button>
      <button class="btn btn-danger" ${canDelete ? '' : 'disabled style="opacity:0.45"'} onclick="deleteCurrentSeason()">🗑️ Delete ${s.name}</button>
      ${!canDelete ? `<div class="muted" style="text-align:center">You need at least 1 season. Use Restart to clear it instead.</div>` : ''}
      <button class="btn btn-muted" onclick="sfxClick();closeModal()">Close</button>
    </div>
  `);
}

function restartCurrentSeason() {
  sfxClick();
  const s = getSeason();
  if (!confirm(`Restart ${s.name}? All played matches, scores, and playoffs in ${s.name} will be wiped!`)) return;
  if (s.id === 's1') {
    s.matches = generateSchedule('s1');
    s.playoffs = [];
    s.champion = null;
    uiFilter.matchRound = 'ALL';
    closeModal(); saveState(); navigate('matches', {}, false);
    return;
  }
  const num = parseInt((s.name.match(/\d+/) || [2])[0], 10) || 2;
  newSeasonDraft = {
    num, replaceSeasonId: s.id,
    format: SEASON_FORMATS[s.format] ? s.format : 'basic_ipl',
    openT1: (s.matches[0] && s.matches[0].t1) || 'MI',
    openT2: (s.matches[0] && s.matches[0].t2) || 'CSK',
    groupA: (s.groups && s.groups.A && s.groups.A.length === 5) ? [...s.groups.A] : [...S1_GROUP_A]
  };
  renderNewSeasonModal();
}

function deleteCurrentSeason() {
  sfxClick();
  if (state.seasons.length <= 1) { alert('You cannot delete your only season. Use Restart instead.'); return; }
  const s = getSeason();
  if (!confirm(`Delete "${s.name}" permanently? All matches and stats from ${s.name} will be removed!`)) return;
  state.seasons = state.seasons.filter(x => x.id !== s.id);
  state.activeSeasonId = state.seasons[state.seasons.length - 1].id;
  uiFilter.matchRound = 'ALL';
  closeModal(); saveState(); navigate('home', {}, false);
}

/* Dynamic Match Count & Rounds in Playoffs, Home, Schedule & Backup */
generatePlayoffs = function() {
  sfxClick(); const s = getSeason(), pt = computePointsTable(s);
  const totalLeague = s.matches.length;
  const done = s.matches.filter(m => m.status === 'completed').length;
  if (done < totalLeague && !confirm(`Only ${done}/${totalLeague} league matches are completed. Start Playoffs early anyway?`)) return;
  if (pt.length < 4) return;
  const maxR = Math.max(1, ...s.matches.map(m => m.round || 1));
  s.playoffs = [
    { id: `${s.id}_q1`, num: totalLeague + 1, round: maxR + 1, stage: 'Qualifier 1', t1: pt[0].id, t2: pt[1].id, status: 'upcoming', resultText: '', winner: null, innings: [] },
    { id: `${s.id}_el`, num: totalLeague + 2, round: maxR + 1, stage: 'Eliminator', t1: pt[2].id, t2: pt[3].id, status: 'upcoming', resultText: '', winner: null, innings: [] }
  ];
  saveState(); render();
};

advancePlayoffsIfNeeded = function(m) {
  const s = getSeason(); if (!s.playoffs || !s.playoffs.length) return;
  const totalLeague = s.matches.length;
  const maxR = Math.max(1, ...s.matches.map(x => x.round || 1));
  const q1 = s.playoffs.find(x => x.stage === 'Qualifier 1'), el = s.playoffs.find(x => x.stage === 'Eliminator');
  const q2 = s.playoffs.find(x => x.stage === 'Qualifier 2'), fin = s.playoffs.find(x => x.stage === 'Final');
  if (q1 && el && q1.status === 'completed' && el.status === 'completed' && !q2) {
    const q1Loser = q1.winner === q1.t1 ? q1.t2 : q1.t1;
    s.playoffs.push({ id: `${s.id}_q2`, num: totalLeague + 3, round: maxR + 2, stage: 'Qualifier 2', t1: q1Loser, t2: el.winner, status: 'upcoming', resultText: '', winner: null, innings: [] });
  }
  const q2Now = s.playoffs.find(x => x.stage === 'Qualifier 2');
  if (q1 && q2Now && q1.status === 'completed' && q2Now.status === 'completed' && !fin) {
    s.playoffs.push({ id: `${s.id}_fin`, num: totalLeague + 4, round: maxR + 2, stage: 'Final', t1: q1.winner, t2: q2Now.winner, status: 'upcoming', resultText: '', winner: null, innings: [] });
  }
  if (m.stage === 'Final' && m.winner) { s.champion = m.winner; setTimeout(() => showTrophyCeremony(s), 600); }
};

renderHome = function(el) {
  document.getElementById('headerTitle').textContent = 'IPL Lite Pro v5.2';
  const s = getSeason(), totalM = s.matches.length, done = s.matches.filter(m => m.status === 'completed').length;
  const allM = [...s.matches, ...(s.playoffs || [])];
  const nextM = allM.find(m => m.status === 'live') || allM.find(m => m.status === 'upcoming');
  const pStats = aggregatePlayerStats('season');
  const orange = [...pStats].sort((a, b) => b.runs - a.runs)[0], purple = [...pStats].sort((a, b) => b.wkts - a.wkts)[0];
  const pt = computePointsTable().slice(0, 4);
  el.innerHTML = `
    <div class="grid-3" style="margin-bottom:12px">
      <div class="stat-box"><div class="val">${done}/${totalM}</div><div class="lbl">${s.formatName || 'League'}</div></div>
      <div class="stat-box"><div class="val" style="color:var(--orange)">${orange?.runs || 0}</div><div class="lbl">🟠 ${orange?.name.split(' ')[0] || '-'}</div></div>
      <div class="stat-box"><div class="val" style="color:#ab47bc">${purple?.wkts || 0}</div><div class="lbl">🟣 ${purple?.name.split(' ')[0] || '-'}</div></div>
    </div>
    ${s.champion ? `<div class="mom-banner" style="text-align:center">🏆 <strong>${getTeam(s.champion).name}</strong> — ${s.name} Champions!</div>` : ''}
    ${nextM ? `<div class="card"><div class="card-title"><span>${nextM.status === 'live' ? '🔴 LIVE' : '⏭️ Next'} (${nextM.stage === 'League' ? `#${nextM.num} · R${nextM.round}` : nextM.stage})</span></div><div class="row-between"><div><strong>${nextM.t1}</strong> vs <strong>${nextM.t2}</strong></div><button class="btn btn-primary btn-sm" onclick="${nextM.status === 'live' ? `navigate('scorer',{matchId:'${nextM.id}'})` : `openTossModal('${nextM.id}')`}">${nextM.status === 'live' ? 'Resume' : '🪙 Score Live'}</button></div></div>` : ''}
    <div class="card"><div class="card-title"><span>Top 4 Playoff Zone</span><button class="btn btn-sm btn-muted" onclick="navigate('points')">Full Table</button></div>
      <table><thead><tr><th>#</th><th>Team</th><th class="num">M</th><th class="num">W</th><th class="num">Pts</th><th class="num">NRR</th></tr></thead>
      <tbody>${pt.map((r, i) => `<tr><td>${i + 1}</td><td><span class="pill-team"><span class="dot" style="background:${getTeam(r.id).color}"></span>${r.id}</span></td><td class="num">${r.m}</td><td class="num">${r.w}</td><td class="num"><strong>${r.pts}</strong></td><td class="num">${r.nrr > 0 ? '+' : ''}${r.nrr}</td></tr>`).join('')}</tbody></table>
    </div>
    <div class="card row-between">
      <div><strong>${s.name} & Backup</strong><div class="muted">Restart/Delete season, Export JSON</div></div>
      <div style="display:flex;gap:6px">
        <button class="btn btn-muted btn-sm" onclick="openManageSeasonModal()">⚙️ Manage</button>
        <button class="btn btn-outline btn-sm" onclick="navigate('backup')">Backup</button>
      </div>
    </div>
  `;
};

renderMatches = function(el) {
  const s = getSeason();
  document.getElementById('headerTitle').textContent = `${s.formatName || 'Schedule'} (${s.matches.length})`;
  const maxR = Math.max(1, ...s.matches.map(m => m.round || 1));
  if (uiFilter.matchRound !== 'ALL' && Number(uiFilter.matchRound) > maxR) uiFilter.matchRound = 'ALL';
  const list = [...(s.playoffs || []), ...s.matches].filter(m => (uiFilter.matchRound === 'ALL' || String(m.round) === uiFilter.matchRound) && (uiFilter.matchStatus === 'ALL' || m.status === uiFilter.matchStatus));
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
};

renderBackup = function(el) {
  const s = getSeason();
  document.getElementById('headerTitle').textContent = 'Backup & Settings';
  el.innerHTML = `
    <div class="card">
      <div class="card-title">⚙️ Manage ${s.name}</div>
      <div class="muted" style="margin-bottom:10px">${s.formatName || 'IPL League'} · ${s.matches.length} league matches</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-outline" onclick="restartCurrentSeason()">🔄 Restart ${s.name}</button>
        <button class="btn btn-danger" ${state.seasons.length > 1 ? '' : 'disabled style="opacity:0.45"'} onclick="deleteCurrentSeason()">🗑️ Delete ${s.name}</button>
      </div>
    </div>
    <div class="card">
      <div class="card-title">Backup & Restore Data</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="exportBackup()">⬇ Export Backup (JSON)</button>
        <label class="btn btn-outline">⬆ Import JSON<input type="file" accept=".json" style="display:none" onchange="importBackup(event)"></label>
        <button class="btn btn-danger" onclick="if(confirm('Reset entire app to default 7 matches?')){localStorage.removeItem(STORAGE_KEY);state=loadState();render();}">Reset All Data</button>
      </div>
    </div>
  `;
};

/* Smart Context-Aware Stats Table (Conceded Runs on Bowling, Best Score on Batting) */
const _origRenderStats = renderStats;
renderStats = function(el) {
  if (uiFilter.statsView !== 'players') { _origRenderStats(el); return; }
  document.getElementById('headerTitle').textContent = 'Stats, Records & Trophies';
  const scope = uiFilter.statsScope, cat = uiFilter.statsCat;
  const isBowl = ['wkts', 'w4', 'econ'].includes(cat), isMvp = cat === 'mvp';

  const hsMap = {};
  getAllMatches(scope).filter(m => m.status === 'completed').forEach(m => {
    m.innings.forEach(inn => {
      Object.entries(inn.batStats || {}).forEach(([pid, b]) => {
        const cur = hsMap[pid];
        if (!cur || b.r > cur.r || (b.r === cur.r && !b.out && cur.out)) hsMap[pid] = { r: b.r, out: !!b.out };
      });
    });
  });

  const all = aggregatePlayerStats(scope).filter(p =>
    !uiFilter.statsSearch ||
    p.name.toLowerCase().includes(uiFilter.statsSearch.toLowerCase()) ||
    p.teamId.toLowerCase().includes(uiFilter.statsSearch.toLowerCase())
  );
  const sorters = {
    runs: (a, b) => b.runs - a.runs || b.sr - a.sr,
    wkts: (a, b) => b.wkts - a.wkts || (a.bBalls ? a.econ : 99) - (b.bBalls ? b.econ : 99),
    mvp: (a, b) => b.mvp - a.mvp, f4: (a, b) => b.f4 - a.f4, f6: (a, b) => b.f6 - a.f6,
    f50: (a, b) => b.f50 - a.f50, f100: (a, b) => b.f100 - a.f100, w4: (a, b) => b.w4 - a.w4,
    hs: (a, b) => b.hs - a.hs, sr: (a, b) => b.sr - a.sr,
    econ: (a, b) => (a.bBalls ? a.econ : 99) - (b.bBalls ? b.econ : 99)
  };
  const sorted = [...all].sort(sorters[cat] || sorters.runs);
  const cats = [['runs', '🟠 Orange Cap'], ['wkts', '🟣 Purple Cap'], ['mvp', '⭐ MVP'], ['f4', '4s'], ['f6', '6s'], ['f50', '50s'], ['f100', '100s'], ['w4', '4W+'], ['hs', 'High Score'], ['sr', 'Strike Rate'], ['econ', 'Best Econ']];

  const col5Hdr = (isBowl || isMvp) ? 'WKTS' : 'BEST';
  const col6Hdr = cat === 'runs' ? 'SR' : cat === 'wkts' ? 'ECON' : cat === 'mvp' ? 'MVP' : 'VAL';
  const rows = sorted.map((p, i) => {
    const best = hsMap[p.id] ? `${hsMap[p.id].r}${hsMap[p.id].out ? '' : '*'}` : '-';
    const c4 = isBowl ? (p.bBalls > 0 ? p.bRuns : '-') : p.runs;
    const c5 = (isBowl || isMvp) ? p.wkts : best;
    const c6 = cat === 'runs' ? p.sr.toFixed(1)
             : (cat === 'wkts' || cat === 'econ') ? (p.bBalls > 0 ? p.econ.toFixed(2) : '-')
             : cat === 'hs' ? best : p[cat];
    return `<tr style="cursor:pointer" onclick="sfxClick();navigate('playerProfile',{playerId:'${p.id}'})"><td>${i + 1}</td><td><strong>${p.name}</strong> <span class="muted">${p.teamId}</span></td><td class="num">${p.m}</td><td class="num">${cat === 'runs' ? `<strong>${c4}</strong>` : c4}</td><td class="num">${cat === 'wkts' ? `<strong>${c5}</strong>` : c5}</td><td class="num">${(cat === 'runs' || cat === 'wkts') ? c6 : `<strong>${c6}</strong>`}</td></tr>`;
  }).join('');

  el.innerHTML = `
    <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap">
      <div class="tabs" style="margin:0">
        <button class="tab active" onclick="sfxClick();uiFilter.statsView='players';render()">Player Stats</button>
        <button class="tab" onclick="sfxClick();uiFilter.statsView='teams';render()">Team Records</button>
        <button class="tab" onclick="sfxClick();uiFilter.statsView='trophy';render()">🏆 Trophy</button>
      </div>
      <div class="tabs" style="margin:0">
        <button class="tab ${scope === 'season' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsScope='season';render()">Season</button>
        <button class="tab ${scope === 'all' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsScope='all';render()">All-Time</button>
      </div>
    </div>
    <div class="tabs">${cats.map(c => `<button class="tab ${cat === c[0] ? 'active' : ''}" onclick="sfxClick();uiFilter.statsCat='${c[0]}';render()">${c[1]}</button>`).join('')}</div>
    <div class="form-group"><input placeholder="Search player or team..." value="${uiFilter.statsSearch}" oninput="uiFilter.statsSearch=this.value;render()"></div>
    <div class="card"><table><thead><tr><th>#</th><th>Player</th><th class="num">M</th><th class="num">RUNS</th><th class="num">${col5Hdr}</th><th class="num">${col6Hdr}</th></tr></thead><tbody>${rows}</tbody></table></div>
  `;
};

// Run migration immediately on load and refresh UI
patchStateV5(state);
saveState();
render();
