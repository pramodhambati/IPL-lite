/* IPL Lite Pro v5.3 — 8-Expert Predictions, AI Forecaster & Points Leaderboard */
const DEFAULT_EXPERTS = [
  { id: 'exp_rcb',  name: 'Arjun Verma',      role: 'RCB Fan',            badge: 'b-red',    isAI: false },
  { id: 'exp_csk',  name: 'Karthik Sundaram', role: 'CSK Fan',            badge: 'b-orange', isAI: false },
  { id: 'exp_srh',  name: 'Ravi Teja',        role: 'SRH Fan',            badge: 'b-orange', isAI: false },
  { id: 'exp_mi',   name: 'Siddharth Nair',   role: 'MI Fan',             badge: 'b-blue',   isAI: false },
  { id: 'exp_bat',  name: 'Vikram Rathore',   role: 'Batting Specialist', badge: 'b-green',  isAI: false },
  { id: 'exp_bowl', name: 'Harsha Menon',     role: 'Bowling Specialist', badge: 'b-purple', isAI: false },
  { id: 'exp_all',  name: 'Sanjay Deshmukh',  role: 'Overall Analyst',    badge: 'b-gray',   isAI: false },
  { id: 'exp_ai',   name: 'Gemini AI',        role: 'AI Data Engine',     badge: 'b-blue',   isAI: true  }
];

let expertUI = { tab: 'predictions', lbScope: 'season' };
let expDraft = null;

function ensureExpertsState(s) {
  if (!state.expertNames) state.expertNames = {};
  if (s && !s.expertPredictions) s.expertPredictions = {};
}

function getExpertList() {
  ensureExpertsState(null);
  return DEFAULT_EXPERTS.map(e => ({
    ...e,
    name: (!e.isAI && state.expertNames[e.id]) ? state.expertNames[e.id] : e.name
  }));
}

function sameTeamPair(a, b, c, d) {
  return (a === c && b === d) || (a === d && b === c);
}

/* AI Prediction Engine: blends current Points/NRR + Squad Strength + Remaining Schedule */
function generateAIExpertPrediction(s) {
  ensureExpertsState(s);
  const pt = computePointsTable(s);
  const ptMap = {};
  pt.forEach(r => { ptMap[r.id] = r; });

  const allStats = aggregatePlayerStats('all');
  const strength = {};
  state.teams.forEach(t => {
    const squad = state.players.filter(p => p.teamId === t.id && !p.archived);
    const aggCnt = squad.filter(p => AGGRESSIVE_LIST.includes(cleanName(p.name))).length;
    const calmCnt = squad.filter(p => CALM_LIST.includes(cleanName(p.name))).length;
    const bowlCnt = squad.filter(p => isBowlerOrAR(p.name)).length;
    const mvpSum = allStats.filter(p => p.teamId === t.id).reduce((a, b) => a + (b.mvp || 0), 0);
    const cur = ptMap[t.id] || { m: 0, pts: 0, nrr: 0 };
    const winRate = cur.m > 0 ? (cur.pts / (cur.m * 2)) : 0.5;
    strength[t.id] = 50 + aggCnt * 1.4 + calmCnt * 1.2 + Math.min(8, bowlCnt) * 1.6 + Math.min(18, mvpSum * 0.03) + (winRate - 0.5) * 18 + Math.max(-2.5, Math.min(2.5, cur.nrr)) * 4;
  });

  // Monte Carlo simulation of remaining league games (30 runs averaged)
  const projPts = {}, projTie = {};
  state.teams.forEach(t => { projPts[t.id] = (ptMap[t.id]?.pts || 0); projTie[t.id] = (ptMap[t.id]?.nrr || 0); });
  const remMatches = s.matches.filter(m => m.status !== 'completed');
  const RUNS = 30;
  remMatches.forEach(m => {
    let w1 = 0;
    const p1 = 1 / (1 + Math.exp(-(strength[m.t1] - strength[m.t2]) / 9));
    for (let i = 0; i < RUNS; i++) { if (Math.random() < p1) w1++; }
    const e1 = (w1 / RUNS) * 2;
    projPts[m.t1] += e1;
    projPts[m.t2] += (2 - e1);
    projTie[m.t1] += (p1 - 0.5) * 0.35;
    projTie[m.t2] += (0.5 - p1) * 0.35;
  });

  const table = state.teams.map(t => t.id).sort((a, b) =>
    (projPts[b] - projPts[a]) || (projTie[b] - projTie[a]) || (strength[b] - strength[a])
  );

  const pickWinner = (a, b) => {
    const pA = 1 / (1 + Math.exp(-(strength[a] - strength[b]) / 8));
    return Math.random() < (0.25 + pA * 0.5) ? a : b;
  };
  const q1Winner = pickWinner(table[0], table[1]);
  const q1Loser = q1Winner === table[0] ? table[1] : table[0];
  const elimWinner = pickWinner(table[2], table[3]);
  const q2Winner = pickWinner(q1Loser, elimWinner);
  const champion = pickWinner(q1Winner, q2Winner);
  const doneCount = s.matches.filter(m => m.status === 'completed').length;

  s.expertPredictions['exp_ai'] = {
    table, q1Winner, elimWinner, q2Winner, champion,
    predictedAtMatch: doneCount,
    note: `Projected Top 2: ${table[0]} & ${table[1]} on form + squad depth; backing ${champion} to lift the ${s.name} trophy.`
  };
  saveState();
}

function runAIPredictionBtn() {
  sfxClick();
  const s = getSeason();
  generateAIExpertPrediction(s);
  render();
}

/* End-of-Season Scoring Engine */
function scoreExpertForSeason(pred, s) {
  if (!pred || !pred.table || pred.table.length < 10) return null;
  const pt = computePointsTable(s);
  const actualTable = pt.map(r => r.id);
  const actualTop4 = actualTable.slice(0, 4);
  const predTop4 = pred.table.slice(0, 4);
  const top4Hits = predTop4.filter(t => actualTop4.includes(t)).length;

  const playoffs = s.playoffs || [];
  const fin = playoffs.find(m => m.stage === 'Final');
  const isFinalized = !!(s.champion || (fin && fin.status === 'completed' && fin.winner));
  if (!isFinalized) {
    return { finalized: false, total: 0, top4Hits, exactRanks: pred.table.filter((t, i) => actualTable[i] === t).length, breakdown: [] };
  }

  let total = 0;
  const breakdown = [];

  // 1. Table Ranks (1-10)
  let exactRanks = 0, nearRanks = 0;
  pred.table.forEach((tid, idx) => {
    const actIdx = actualTable.indexOf(tid);
    if (actIdx === idx) exactRanks++;
    else if (Math.abs(actIdx - idx) === 1) nearRanks++;
  });
  const rankPts = exactRanks * 10 + nearRanks * 4;
  total += rankPts;
  breakdown.push({ label: `Points Table (${exactRanks} exact, ${nearRanks} off-by-1)`, pts: rankPts });

  // 2. Top 4 Qualifiers
  const top4Pts = top4Hits * 15 + (top4Hits === 4 ? 25 : 0);
  total += top4Pts;
  breakdown.push({ label: `Top 4 Qualifiers (${top4Hits}/4${top4Hits === 4 ? ' + Sweep Bonus' : ''})`, pts: top4Pts });

  // 3. Playoff Matchups & Winners
  const q1 = playoffs.find(m => m.stage === 'Qualifier 1');
  const el = playoffs.find(m => m.stage === 'Eliminator');
  const q2 = playoffs.find(m => m.stage === 'Qualifier 2');
  const pQ1Loser = pred.q1Winner === pred.table[0] ? pred.table[1] : pred.table[0];

  let q1Pts = 0;
  if (q1 && q1.status === 'completed') {
    if (q1.winner === pred.q1Winner) q1Pts += 20;
    if (sameTeamPair(pred.table[0], pred.table[1], q1.t1, q1.t2)) q1Pts += 10;
  }
  total += q1Pts;
  breakdown.push({ label: `Qualifier 1 (${pred.q1Winner})`, pts: q1Pts });

  let elPts = 0;
  if (el && el.status === 'completed') {
    if (el.winner === pred.elimWinner) elPts += 20;
    if (sameTeamPair(pred.table[2], pred.table[3], el.t1, el.t2)) elPts += 10;
  }
  total += elPts;
  breakdown.push({ label: `Eliminator (${pred.elimWinner})`, pts: elPts });

  let q2Pts = 0;
  if (q2 && q2.status === 'completed') {
    if (q2.winner === pred.q2Winner) q2Pts += 25;
    if (sameTeamPair(pQ1Loser, pred.elimWinner, q2.t1, q2.t2)) q2Pts += 10;
  }
  total += q2Pts;
  breakdown.push({ label: `Qualifier 2 (${pred.q2Winner})`, pts: q2Pts });

  // 4. Finalists & Champion
  let finTeamPts = 0, champPts = 0, champHit = false;
  if (fin && fin.status === 'completed') {
    const actFin = [fin.t1, fin.t2];
    const predFin = [pred.q1Winner, pred.q2Winner];
    const finHits = predFin.filter(t => actFin.includes(t)).length;
    finTeamPts = finHits * 20;
    const actChamp = s.champion || fin.winner;
    if (actChamp && pred.champion === actChamp) { champPts = 50; champHit = true; }
  }
  total += finTeamPts + champPts;
  breakdown.push({ label: `Finalists (${pred.q1Winner} vs ${pred.q2Winner})`, pts: finTeamPts });
  breakdown.push({ label: `Champion (${pred.champion}${champHit ? ' 🏆' : ''})`, pts: champPts });

  return { finalized: true, total, top4Hits, exactRanks, champHit, breakdown };
}

/* Manual Prediction Editor Modal */
function syncDraftBracket(d) {
  const [t1, t2, t3, t4] = d.table;
  if (d.q1Winner !== t1 && d.q1Winner !== t2) d.q1Winner = t1;
  const q1Loser = d.q1Winner === t1 ? t2 : t1;
  if (d.elimWinner !== t3 && d.elimWinner !== t4) d.elimWinner = t3;
  if (d.q2Winner !== q1Loser && d.q2Winner !== d.elimWinner) d.q2Winner = q1Loser;
  if (d.champion !== d.q1Winner && d.champion !== d.q2Winner) d.champion = d.q1Winner;
}

function openExpertEditor(expId) {
  sfxClick();
  const s = getSeason();
  ensureExpertsState(s);
  const exp = getExpertList().find(e => e.id === expId);
  if (!exp || exp.isAI) return;
  const existing = s.expertPredictions[expId];
  const curTable = computePointsTable(s).map(r => r.id);
  const baseTable = (existing && existing.table && existing.table.length === 10) ? [...existing.table] : [...curTable];
  expDraft = {
    expId,
    name: exp.name,
    role: exp.role,
    table: baseTable,
    q1Winner: existing ? existing.q1Winner : baseTable[0],
    elimWinner: existing ? existing.elimWinner : baseTable[2],
    q2Winner: existing ? existing.q2Winner : baseTable[1],
    champion: existing ? existing.champion : baseTable[0],
    note: existing ? (existing.note || '') : ''
  };
  syncDraftBracket(expDraft);
  renderExpertEditorModal();
}

function renderExpertEditorModal() {
  const d = expDraft;
  syncDraftBracket(d);
  const [t1, t2, t3, t4] = d.table;
  const q1Loser = d.q1Winner === t1 ? t2 : t1;

  openModal(`
    <div class="row-between" style="margin-bottom:8px">
      <h3 style="margin:0">🔮 ${d.name}</h3>
      <span class="badge b-blue">${d.role}</span>
    </div>
    <div class="form-group">
      <label>Expert Display Name</label>
      <input value="${d.name.replace(/"/g, '&quot;')}" oninput="expDraft.name=this.value">
    </div>
    <div class="row-between" style="margin-bottom:6px">
      <label style="font-size:12px;font-weight:700;color:var(--muted)">1. Predict Final Points Table (1–10)</label>
      <button type="button" class="btn btn-sm btn-muted" onclick="sfxClick();loadCurrentTableToDraft()">Load Live Table</button>
    </div>
    <div style="max-height:34vh;overflow-y:auto;margin-bottom:10px;padding-right:2px">
      ${d.table.map((tid, i) => `
        <div class="drag-item" style="${i < 4 ? 'background:var(--green-light);border-color:var(--green)' : ''}">
          <span><strong>#${i + 1}</strong> <span class="dot" style="background:${getTeam(tid).color};margin:0 4px"></span><strong>${tid}</strong> ${i < 4 ? '<span class="badge b-green" style="font-size:9px">TOP 4</span>' : ''}</span>
          <div style="display:flex;gap:4px">
            <button type="button" class="btn btn-sm btn-muted" ${i === 0 ? 'disabled' : ''} onclick="moveDraftTeam(${i},-1)">↑</button>
            <button type="button" class="btn btn-sm btn-muted" ${i === 9 ? 'disabled' : ''} onclick="moveDraftTeam(${i},1)">↓</button>
          </div>
        </div>
      `).join('')}
    </div>
    <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px">2. Predict Exact Playoffs & Champion</div>
    <div class="intel-box" style="margin-bottom:10px">
      <div class="form-group">
        <label>Qualifier 1: #1 ${t1} vs #2 ${t2} — Winner</label>
        <select onchange="expDraft.q1Winner=this.value;syncDraftBracket(expDraft);renderExpertEditorModal()">
          <option value="${t1}" ${d.q1Winner === t1 ? 'selected' : ''}>${t1} (${getTeam(t1).name})</option>
          <option value="${t2}" ${d.q1Winner === t2 ? 'selected' : ''}>${t2} (${getTeam(t2).name})</option>
        </select>
      </div>
      <div class="form-group">
        <label>Eliminator: #3 ${t3} vs #4 ${t4} — Winner</label>
        <select onchange="expDraft.elimWinner=this.value;syncDraftBracket(expDraft);renderExpertEditorModal()">
          <option value="${t3}" ${d.elimWinner === t3 ? 'selected' : ''}>${t3} (${getTeam(t3).name})</option>
          <option value="${t4}" ${d.elimWinner === t4 ? 'selected' : ''}>${t4} (${getTeam(t4).name})</option>
        </select>
      </div>
      <div class="form-group">
        <label>Qualifier 2: ${q1Loser} (Q1 Loser) vs ${d.elimWinner} (Elim Winner) — Winner</label>
        <select onchange="expDraft.q2Winner=this.value;syncDraftBracket(expDraft);renderExpertEditorModal()">
          <option value="${q1Loser}" ${d.q2Winner === q1Loser ? 'selected' : ''}>${q1Loser} (${getTeam(q1Loser).name})</option>
          <option value="${d.elimWinner}" ${d.q2Winner === d.elimWinner ? 'selected' : ''}>${d.elimWinner} (${getTeam(d.elimWinner).name})</option>
        </select>
      </div>
      <div class="form-group" style="margin-bottom:0">
        <label>🏆 Final: ${d.q1Winner} vs ${d.q2Winner} — Season Champion</label>
        <select onchange="expDraft.champion=this.value">
          <option value="${d.q1Winner}" ${d.champion === d.q1Winner ? 'selected' : ''}>🏆 ${d.q1Winner} (${getTeam(d.q1Winner).name})</option>
          <option value="${d.q2Winner}" ${d.champion === d.q2Winner ? 'selected' : ''}>🏆 ${d.q2Winner} (${getTeam(d.q2Winner).name})</option>
        </select>
      </div>
    </div>
    <div class="form-group">
      <label>Expert's Hot Take / Note (optional)</label>
      <input placeholder="e.g., Batting firepower carries them to the title!" value="${d.note.replace(/"/g, '&quot;')}" oninput="expDraft.note=this.value">
    </div>
    <div class="row-between">
      <button type="button" class="btn btn-muted" onclick="sfxClick();closeModal()">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="saveExpertPrediction()">💾 Save Prediction</button>
    </div>
  `);
}

function moveDraftTeam(idx, dir) {
  sfxClick();
  const arr = expDraft.table;
  if (idx + dir < 0 || idx + dir >= arr.length) return;
  [arr[idx], arr[idx + dir]] = [arr[idx + dir], arr[idx]];
  syncDraftBracket(expDraft);
  renderExpertEditorModal();
}

function loadCurrentTableToDraft() {
  expDraft.table = computePointsTable(getSeason()).map(r => r.id);
  syncDraftBracket(expDraft);
  renderExpertEditorModal();
}

function saveExpertPrediction() {
  sfxClick();
  const s = getSeason();
  ensureExpertsState(s);
  syncDraftBracket(expDraft);
  const trimmed = (expDraft.name || '').trim();
  if (trimmed) state.expertNames[expDraft.expId] = trimmed;
  const doneCount = s.matches.filter(m => m.status === 'completed').length;
  s.expertPredictions[expDraft.expId] = {
    table: [...expDraft.table],
    q1Winner: expDraft.q1Winner,
    elimWinner: expDraft.elimWinner,
    q2Winner: expDraft.q2Winner,
    champion: expDraft.champion,
    predictedAtMatch: doneCount,
    note: (expDraft.note || '').trim()
  };
  closeModal();
  saveState();
  render();
}

function viewExpertFullTable(expId) {
  sfxClick();
  const s = getSeason(), exp = getExpertList().find(e => e.id === expId);
  const pred = s.expertPredictions && s.expertPredictions[expId];
  if (!pred) return;
  const [t1, t2, t3, t4] = pred.table;
  const q1Loser = pred.q1Winner === t1 ? t2 : t1;
  const sc = scoreExpertForSeason(pred, s);
  const actTable = computePointsTable(s).map(r => r.id);

  openModal(`
    <div class="row-between" style="margin-bottom:8px">
      <h3 style="margin:0">${exp.isAI ? '🤖' : '🎙️'} ${exp.name}</h3>
      <span class="badge ${exp.badge}">${exp.role}</span>
    </div>
    ${pred.note ? `<div class="cap-quote" style="margin:6px 0 10px">"${pred.note}"</div>` : ''}
    <div class="card" style="padding:10px;margin-bottom:10px">
      <div class="card-title" style="margin-bottom:6px">Predicted Table (${s.name})</div>
      <table><thead><tr><th>Pred</th><th>Team</th><th class="num">Actual</th></tr></thead>
      <tbody>${pred.table.map((tid, i) => {
        const actPos = actTable.indexOf(tid) + 1;
        return `<tr style="${i < 4 ? 'background:var(--green-light)' : ''}"><td><strong>#${i + 1}</strong></td><td><span class="pill-team"><span class="dot" style="background:${getTeam(tid).color}"></span>${tid}</span></td><td class="num">${actPos === i + 1 ? `<strong style="color:var(--green)">#${actPos} ✓</strong>` : `#${actPos}`}</td></tr>`;
      }).join('')}</tbody></table>
    </div>
    <div class="intel-box">
      <div class="row"><strong>Q1:</strong> ${t1} vs ${t2} → <strong>${pred.q1Winner}</strong></div>
      <div class="row"><strong>Eliminator:</strong> ${t3} vs ${t4} → <strong>${pred.elimWinner}</strong></div>
      <div class="row"><strong>Q2:</strong> ${q1Loser} vs ${pred.elimWinner} → <strong>${pred.q2Winner}</strong></div>
      <div class="row"><strong>Final:</strong> ${pred.q1Winner} vs ${pred.q2Winner} → <strong>🏆 ${pred.champion}</strong></div>
    </div>
    ${sc && sc.finalized ? `
      <div class="card" style="padding:10px;margin-bottom:10px">
        <div class="card-title" style="margin-bottom:6px"><span>Points Breakdown</span><strong style="color:var(--green)">${sc.total} pts</strong></div>
        ${sc.breakdown.map(b => `<div class="row-between" style="font-size:12px;padding:3px 0;border-bottom:1px solid var(--border)"><span>${b.label}</span><strong>+${b.pts}</strong></div>`).join('')}
      </div>
    ` : `<div class="muted" style="text-align:center;margin-bottom:10px">⏳ Official points unlock when the ${s.name} Final finishes.</div>`}
    <button class="btn btn-primary" style="width:100%" onclick="sfxClick();closeModal()">Close</button>
  `);
}

/* Main Experts Hub Page (Predictions + Points Leaderboard) */
function renderExperts(el) {
  const s = getSeason();
  ensureExpertsState(s);
  document.getElementById('headerTitle').textContent = 'Prediction of Experts';
  const experts = getExpertList();
  const preds = s.expertPredictions;
  const fin = (s.playoffs || []).find(m => m.stage === 'Final');
  const seasonDone = !!(s.champion || (fin && fin.status === 'completed' && fin.winner));

  let body = '';
  if (expertUI.tab === 'predictions') {
    body = `
      <div class="intel-box">
        <div class="row"><strong>${s.name} Expert Panel</strong> · ${Object.keys(preds).length}/8 predictions locked</div>
        <div class="row muted">Tap <strong>Predict / Edit</strong> anytime for the 7 human experts, or let <strong>Gemini AI</strong> forecast automatically. Official points are awarded once the Final ends.</div>
      </div>
      ${experts.map(exp => {
        const p = preds[exp.id];
        const sc = p ? scoreExpertForSeason(p, s) : null;
        const q1L = p ? (p.q1Winner === p.table[0] ? p.table[1] : p.table[0]) : '';
        return `
          <div class="card">
            <div class="row-between" style="margin-bottom:6px">
              <div>
                <strong>${exp.isAI ? '🤖' : '🎙️'} ${exp.name}</strong>
                <span class="badge ${exp.badge}" style="margin-left:5px">${exp.role}</span>
              </div>
              ${sc && sc.finalized ? `<span class="badge b-green">${sc.total} pts</span>` : p ? `<span class="muted" style="font-size:11px">After M#${p.predictedAtMatch}</span>` : `<span class="badge b-gray">Pending</span>`}
            </div>
            ${p ? `
              <div style="font-size:12px;margin-bottom:5px">
                <strong>Top 4:</strong> ${p.table.slice(0, 4).map((tid, i) => `<span class="badge b-green" style="margin-right:3px">#${i + 1} ${tid}</span>`).join('')}
              </div>
              <div class="muted" style="font-size:11.5px;line-height:1.5;margin-bottom:6px">
                Q1: <strong>${p.q1Winner}</strong> · Elim: <strong>${p.elimWinner}</strong> · Q2 (${q1L} vs ${p.elimWinner}): <strong>${p.q2Winner}</strong> · Final: <strong>🏆 ${p.champion}</strong>
              </div>
              ${p.note ? `<div class="muted" style="font-style:italic;margin-bottom:8px">"${p.note}"</div>` : ''}
            ` : `<div class="muted" style="margin-bottom:8px">No prediction locked yet for ${s.name}.</div>`}
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${exp.isAI
                ? `<button class="btn btn-primary btn-sm" onclick="runAIPredictionBtn()">${p ? '🔄 Re-run AI' : '🤖 Generate AI Prediction'}</button>`
                : `<button class="btn ${p ? 'btn-outline' : 'btn-primary'} btn-sm" onclick="openExpertEditor('${exp.id}')">${p ? '✏️ Edit Prediction' : '📝 Enter Prediction'}</button>`}
              ${p ? `<button class="btn btn-muted btn-sm" onclick="viewExpertFullTable('${exp.id}')">📋 Full 1–10 & Bracket</button>` : ''}
            </div>
          </div>`;
      }).join('')}
    `;
  } else {
    const scope = expertUI.lbScope;
    const rows = experts.map(exp => {
      if (scope === 'season') {
        const p = preds[exp.id];
        const sc = p ? scoreExpertForSeason(p, s) : null;
        return {
          exp, hasPred: !!p,
          pts: sc && sc.finalized ? sc.total : 0,
          liveTop4: sc ? sc.top4Hits : 0,
          exactRanks: sc ? sc.exactRanks : 0,
          champ: p ? p.champion : '-',
          champHit: !!(sc && sc.champHit),
          seasonsGraded: sc && sc.finalized ? 1 : 0
        };
      } else {
        let pts = 0, champHits = 0, seasonsGraded = 0, totalTop4 = 0;
        state.seasons.forEach(sn => {
          const p = sn.expertPredictions && sn.expertPredictions[exp.id];
          const sc = p ? scoreExpertForSeason(p, sn) : null;
          if (sc && sc.finalized) {
            pts += sc.total; seasonsGraded++; totalTop4 += sc.top4Hits;
            if (sc.champHit) champHits++;
          }
        });
        return { exp, hasPred: seasonsGraded > 0, pts, liveTop4: totalTop4, champHits, seasonsGraded };
      }
    }).sort((a, b) => b.pts - a.pts || b.liveTop4 - a.liveTop4 || (b.hasPred ? 1 : 0) - (a.hasPred ? 1 : 0));

    const leader = rows[0];
    body = `
      <div class="tabs">
        <button class="tab ${scope === 'season' ? 'active' : ''}" onclick="sfxClick();expertUI.lbScope='season';render()">${s.name} Board</button>
        <button class="tab ${scope === 'all' ? 'active' : ''}" onclick="sfxClick();expertUI.lbScope='all';render()">🏆 All-Time Board</button>
      </div>
      ${scope === 'season' && !seasonDone ? `<div class="mile-alert">⏳ ${s.name} is in progress — official Expert Points will be awarded automatically once the Final ends. Live Top-4 accuracy is shown below.</div>` : ''}
      ${((scope === 'season' && seasonDone) || (scope === 'all' && leader.seasonsGraded > 0)) && leader.pts > 0 ? `
        <div class="mom-banner">
          <div style="font-size:11px;opacity:0.85;font-weight:700;text-transform:uppercase">🏆 ${scope === 'season' ? `${s.name} Best Expert` : 'All-Time Pundit Leader'}</div>
          <div style="font-size:18px;font-weight:900;margin:3px 0">${leader.exp.isAI ? '🤖' : '🎙️'} ${leader.exp.name} · ${leader.pts} pts</div>
          <div style="font-size:12px;opacity:0.95">${leader.exp.role}${scope === 'all' ? ` · ${leader.seasonsGraded} szn · ${leader.champHits} champ calls` : ` · ${leader.liveTop4}/4 Top 4${leader.champHit ? ' · Nailed Champion!' : ''}`}</div>
        </div>
      ` : ''}
      <div class="card">
        <div class="card-title"><span>🏆 Experts Points Leaderboard</span><span class="muted">${scope === 'season' ? 'Tap row for breakdown' : 'Completed seasons'}</span></div>
        <div class="table-scroll">
          <table>
            <thead><tr><th>#</th><th>Expert</th><th class="num">${scope === 'season' ? 'Top 4' : 'Szn'}</th><th class="num">${scope === 'season' ? 'Champ' : '🏆'}</th><th class="num">Pts</th></tr></thead>
            <tbody>
              ${rows.map((r, i) => `
                <tr style="${scope === 'season' && r.hasPred ? 'cursor:pointer' : ''}${i === 0 && r.pts > 0 ? ';background:var(--green-light)' : ''}" ${scope === 'season' && r.hasPred ? `onclick="viewExpertFullTable('${r.exp.id}')"` : ''}>
                  <td><strong>${i + 1}</strong></td>
                  <td><strong>${r.exp.isAI ? '🤖 ' : ''}${r.exp.name}</strong><div class="muted" style="font-size:10px">${r.exp.role}</div></td>
                  <td class="num">${scope === 'season' ? (r.hasPred ? `${r.liveTop4}/4` : '-') : r.seasonsGraded}</td>
                  <td class="num">${scope === 'season' ? (r.hasPred ? `${r.champ}${r.champHit ? ' ✓' : ''}` : '-') : r.champHits}</td>
                  <td class="num"><strong>${scope === 'season' ? (seasonDone ? (r.hasPred ? r.pts : '-') : '—') : r.pts}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
      <div class="card">
        <div class="card-title">📐 Scoring Rules (Awarded at Season End)</div>
        <div class="muted" style="line-height:1.65">
          • <strong>Exact Table Rank (#1–#10):</strong> +10 pts each (+4 pts if off by 1 spot)<br>
          • <strong>Top 4 Qualifiers:</strong> +15 pts each (+25 pts Sweep Bonus for all 4)<br>
          • <strong>Qualifier 1 & Eliminator Winner:</strong> +20 pts each (+10 pts Exact Matchup Bonus)<br>
          • <strong>Qualifier 2 Winner:</strong> +25 pts (+10 pts Exact Matchup Bonus)<br>
          • <strong>Finalists:</strong> +20 pts per team · <strong>Season Champion:</strong> +50 pts
        </div>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="tabs">
      <button class="tab ${expertUI.tab === 'predictions' ? 'active' : ''}" onclick="sfxClick();expertUI.tab='predictions';render()">🔮 Predictions (8)</button>
      <button class="tab ${expertUI.tab === 'leaderboard' ? 'active' : ''}" onclick="sfxClick();expertUI.tab='leaderboard';render()">🏆 Leaderboard</button>
    </div>
    ${body}
  `;
}

/* Hook into Home Screen & Router cleanly (no hoisting collisions) */
const _origRenderHomeForExperts = renderHome;
renderHome = function(el) {
  _origRenderHomeForExperts(el);
  document.getElementById('headerTitle').textContent = 'IPL Lite Pro v5.3';
  const s = getSeason();
  ensureExpertsState(s);
  const count = Object.keys(s.expertPredictions).length;
  const aiDone = !!s.expertPredictions['exp_ai'];
  const fin = (s.playoffs || []).find(m => m.stage === 'Final');
  const graded = !!(s.champion || (fin && fin.status === 'completed' && fin.winner));
  const card = document.createElement('div');
  card.className = 'card row-between';
  card.innerHTML = `
    <div>
      <strong>🔮 Prediction of Experts</strong>
      <div class="muted">${count}/8 locked${aiDone ? ' · 🤖 AI Ready' : ''}${graded ? ' · 🏆 Graded' : ''}</div>
    </div>
    <div style="display:flex;gap:6px">
      <button class="btn btn-muted btn-sm" onclick="sfxClick();expertUI.tab='leaderboard';navigate('experts')">🏆 Board</button>
      <button class="btn btn-primary btn-sm" onclick="sfxClick();expertUI.tab='predictions';navigate('experts')">Predict</button>
    </div>
  `;
  if (el.lastElementChild) el.insertBefore(card, el.lastElementChild);
  else el.appendChild(card);
};

const _origRenderForExperts = render;
render = function() {
  _origRenderForExperts();
  if (route.page === 'experts') {
    renderExperts(document.getElementById('app'));
  }
};

// Refresh UI so v5.3 card appears immediately
render();
