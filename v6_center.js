/* IPL Lite Pro v6 (Part 2/3) — Partnerships Tab, Highest Partnerships, Deep H2H Rivalry Hub, Form Dots & Exact Q/E Badges */

let rivalryUI = { t1: 'MI', t2: 'CSK', scope: 'all' };

/* Inject lightweight CSS for Partnership split bars, Form dots & Q/E badges */
(function injectV6CenterCSS() {
  if (document.getElementById('v6CenterStyle')) return;
  const st = document.createElement('style');
  st.id = 'v6CenterStyle';
  st.textContent = `
    .pship-card { padding: 10px 0; border-bottom: 1px solid var(--border); }
    .pship-card:last-child { border-bottom: none; }
    .pship-grid { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; }
    .pship-mid { text-align: center; background: var(--soft); border: 1px solid var(--border); border-radius: 10px; padding: 4px 9px; min-width: 72px; }
    .pship-bar { height: 7px; border-radius: 6px; overflow: hidden; display: flex; background: var(--muted-btn); margin-top: 6px; }
    .form-row { display: flex; gap: 3px; margin-top: 3px; }
    .f-dot { width: 14px; height: 14px; border-radius: 50%; font-size: 8.5px; font-weight: 900; display: inline-flex; align-items: center; justify-content: center; color: #fff; }
    .f-w { background: #2e7d32; }
    .f-l { background: #c62828; }
    .f-t { background: #607080; }
    .qe-pill { display: inline-flex; align-items: center; justify-content: center; width: 17px; height: 17px; border-radius: 4px; font-size: 10px; font-weight: 900; margin-left: 5px; }
    .qe-q { background: #2e7d32; color: #fff; }
    .qe-e { background: #c62828; color: #fff; }
    .riv-hero { border-radius: 12px; padding: 14px; background: var(--card); border: 1px solid var(--border); margin-bottom: 12px; }
  `;
  document.head.appendChild(st);
})();

/* ============================================================
   1. EXACT PARTNERSHIP EXTRACTOR (Live, Autoplayed & Preloaded)
   ============================================================ */
function extractInningsPartnerships(inn) {
  if (!inn) return [];
  // A. Full ball-by-ball reconstruction (exact for live & autoplayed matches)
  if (inn.balls && inn.balls.length > 0) {
    const stands = [];
    let cur = null, wktNum = 1;
    inn.balls.forEach(b => {
      if (!cur) {
        cur = { b1: b.striker, b2: b.nonStriker, r: 0, b: 0, b1R: 0, b1B: 0, b2R: 0, b2B: 0, ex: 0, wktNum, unbroken: true, outId: null };
      } else if ((b.striker !== cur.b1 && b.striker !== cur.b2) || (b.nonStriker !== cur.b1 && b.nonStriker !== cur.b2)) {
        // Handle retired hurt / mid-innings batter swap
        if (cur.b > 0 || cur.r > 0) stands.push(cur);
        cur = { b1: b.striker, b2: b.nonStriker, r: 0, b: 0, b1R: 0, b1B: 0, b2R: 0, b2B: 0, ex: 0, wktNum, unbroken: true, outId: null };
      }
      const legal = !b.wide && !b.nb;
      const exPart = b.wide ? b.totalRun : b.nb ? 1 : (b.byes || b.lb) ? b.runs : 0;
      cur.r += b.totalRun;
      if (legal) cur.b++;
      cur.ex += exPart;
      if (!b.wide && !b.byes && !b.lb) {
        if (b.striker === cur.b1) cur.b1R += b.runs;
        else cur.b2R += b.runs;
      }
      if (!b.wide) {
        if (b.striker === cur.b1) cur.b1B++;
        else cur.b2B++;
      }
      if (b.wicket) {
        cur.unbroken = false;
        cur.outId = b.outPlayer || b.striker;
        stands.push(cur);
        wktNum++;
        cur = null;
      }
    });
    if (cur && (cur.b > 0 || cur.r > 0)) stands.push(cur);
    return stands;
  }

  // B. Stored partnerships fallback
  if (inn.partnerships && inn.partnerships.length > 0) {
    return inn.partnerships.filter(p => p.r > 0 || p.b > 0).map((p, i, arr) => ({
      b1: p.b1, b2: p.b2, r: p.r, b: p.b,
      b1R: p.b1R ?? Math.round(p.r / 2), b1B: p.b1B ?? Math.round(p.b / 2),
      b2R: p.b2R ?? (p.r - Math.round(p.r / 2)), b2B: p.b2B ?? (p.b - Math.round(p.b / 2)),
      ex: p.ex || 0, wktNum: i + 1, unbroken: i === arr.length - 1 && inn.wkts < 10
    }));
  }

  // C. Preloaded Matches 1–7 (Exact stand totals & exact individual splits via elimination)
  if (inn.overLogs && inn.overLogs.length > 0 && inn.batStats) {
    const batOrder = Object.keys(inn.batStats);
    if (batOrder.length < 2) return [];
    let a = batOrder[0], b = batOrder[1], nextIdx = 2, wktNum = 1;
    const raw = [];
    let cur = { b1: a, b2: b, r: 0, b: 0, ex: 0, wktNum: 1, unbroken: true, outId: null };

    inn.overLogs.forEach(o => {
      const bwClean = cleanName(o[1]).toLowerCase();
      const overBatStr = (o[2] || '').toLowerCase();
      o[4].forEach(tok => {
        const isW = tok === 'W';
        const isWd = tok.includes('wd'), isNb = tok.includes('nb');
        const isBye = !isWd && !isNb && (tok.includes('b') || tok.includes('lb'));
        const val = isW ? 0 : (parseInt(tok, 10) || 0);
        const tot = val + (isWd || isNb ? 1 : 0);
        const exVal = isWd ? tot : isNb ? 1 : isBye ? val : 0;
        cur.r += tot;
        if (!isWd && !isNb) cur.b++;
        cur.ex += exVal;
        if (isW) {
          const sa = inn.batStats[a] || {}, sb = inn.batStats[b] || {};
          const aMatch = sa.out && (sa.how || '').toLowerCase().includes(bwClean);
          const bMatch = sb.out && (sb.how || '').toLowerCase().includes(bwClean);
          let outPid = a;
          if (sa.out && !sb.out) outPid = a;
          else if (sb.out && !sa.out) outPid = b;
          else if (aMatch && !bMatch) outPid = a;
          else if (bMatch && !aMatch) outPid = b;
          else if (overBatStr.includes(cleanName(getPlayer(b).name).toLowerCase()) && !overBatStr.includes(cleanName(getPlayer(a).name).toLowerCase())) outPid = b;
          else outPid = (sa.b || 0) <= (sb.b || 0) ? a : b;

          cur.unbroken = false;
          cur.outId = outPid;
          raw.push(cur);
          wktNum++;
          const incoming = nextIdx < batOrder.length ? batOrder[nextIdx++] : null;
          if (outPid === a) a = incoming; else b = incoming;
          cur = (a && b) ? { b1: a, b2: b, r: 0, b: 0, ex: 0, wktNum, unbroken: true, outId: null } : null;
        }
      });
    });
    if (cur && (cur.r > 0 || cur.b > 0)) raw.push(cur);

    // Solve exact individual contributions across stands
    const remR = {}, remB = {}, app = {};
    batOrder.forEach(pid => { remR[pid] = inn.batStats[pid].r; remB[pid] = inn.batStats[pid].b; app[pid] = 0; });
    raw.forEach(st => { app[st.b1] = (app[st.b1] || 0) + 1; app[st.b2] = (app[st.b2] || 0) + 1; });

    return raw.map(st => {
      app[st.b1]--; app[st.b2]--;
      const batR = Math.max(0, st.r - st.ex);
      let r1 = 0, r2 = 0, b1 = 0, b2 = 0;
      if (app[st.b1] === 0 && app[st.b2] > 0) {
        r1 = Math.max(0, Math.min(batR, remR[st.b1])); r2 = Math.max(0, batR - r1);
        b1 = Math.max(0, Math.min(st.b, remB[st.b1])); b2 = Math.max(0, st.b - b1);
      } else if (app[st.b2] === 0 && app[st.b1] > 0) {
        r2 = Math.max(0, Math.min(batR, remR[st.b2])); r1 = Math.max(0, batR - r2);
        b2 = Math.max(0, Math.min(st.b, remB[st.b2])); b1 = Math.max(0, st.b - b2);
      } else {
        r1 = Math.max(0, remR[st.b1]); r2 = Math.max(0, remR[st.b2]);
        b1 = Math.max(0, remB[st.b1]); b2 = Math.max(0, remB[st.b2]);
      }
      remR[st.b1] = Math.max(0, remR[st.b1] - r1); remR[st.b2] = Math.max(0, remR[st.b2] - r2);
      remB[st.b1] = Math.max(0, remB[st.b1] - b1); remB[st.b2] = Math.max(0, remB[st.b2] - b2);
      return { ...st, b1R: r1, b1B: b1, b2R: r2, b2B: b2 };
    });
  }
  return [];
}

getBestPartnership = function(m) {
  let best = null;
  (m.innings || []).forEach(inn => {
    extractInningsPartnerships(inn).forEach(p => {
      if (!best || p.r > best.r || (p.r === best.r && p.b < best.b)) {
        best = {
          r: p.r, b: p.b,
          label: `${cleanName(getPlayer(p.b1).name)} (${p.b1R}) & ${cleanName(getPlayer(p.b2).name)} (${p.b2R})`
        };
      }
    });
  });
  return best;
};

/* ============================================================
   2. MATCH CENTER: 4th TAB "PARTNERSHIPS"
   ============================================================ */
function buildPartnershipsTabHTML(m) {
  const ord = n => n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
  return (m.innings || []).map((inn, idx) => {
    const stands = extractInningsPartnerships(inn);
    const maxR = Math.max(0, ...stands.map(s => s.r));
    const cTeam = getTeam(inn.batId).color;
    return `
      <div class="card">
        <div class="card-title">
          <span>${idx === 0 ? '1st' : '2nd'} Inns · ${getTeam(inn.batId).name}</span>
          <span>${inn.runs}/${inn.wkts} (${fmtOv(inn.legalBalls)})</span>
        </div>
        ${stands.length ? stands.map(p => {
          const sumBat = Math.max(1, p.b1R + p.b2R);
          const pct1 = Math.round((p.b1R / sumBat) * 100);
          const pct2 = 100 - pct1;
          const isBest = p.r === maxR && maxR >= 25;
          return `
            <div class="pship-card">
              <div class="row-between" style="margin-bottom:5px;font-size:11px">
                <span class="muted"><strong>${ord(p.wktNum)} Wicket${p.unbroken ? ' (Unbroken)' : ''}</strong></span>
                <div style="display:flex;gap:5px;align-items:center">
                  ${p.ex > 0 ? `<span class="muted">Extras: ${p.ex}</span>` : ''}
                  ${isBest ? `<span class="badge b-orange">🔥 Best Stand</span>` : ''}
                </div>
              </div>
              <div class="pship-grid">
                <div style="cursor:pointer" onclick="sfxClick();navigate('playerProfile',{playerId:'${p.b1}'})">
                  <div style="font-weight:700;font-size:12.5px">${getPlayer(p.b1).name}${impBadge(m, p.b1)}</div>
                  <div class="muted">${p.b1R} (${p.b1B})</div>
                </div>
                <div class="pship-mid">
                  <div style="font-weight:900;font-size:14px;color:var(--green)">${p.r}</div>
                  <div class="muted" style="font-size:10px">${p.b} balls</div>
                </div>
                <div style="text-align:right;cursor:pointer" onclick="sfxClick();navigate('playerProfile',{playerId:'${p.b2}'})">
                  <div style="font-weight:700;font-size:12.5px">${getPlayer(p.b2).name}${impBadge(m, p.b2)}</div>
                  <div class="muted">${p.b2R} (${p.b2B})</div>
                </div>
              </div>
              <div class="pship-bar">
                <div style="width:${pct1}%;background:${cTeam}"></div>
                <div style="width:${pct2}%;background:#ffca28"></div>
              </div>
            </div>`;
        }).join('') : '<div class="muted">No partnership data recorded.</div>'}
      </div>`;
  }).join('');
}

const _origRenderScorecardV6 = renderScorecard;
renderScorecard = function(el, matchId) {
  const m = findMatch(matchId);
  if (!m) return;
  if (uiFilter.scTab === 'partnerships') {
    document.getElementById('headerTitle').textContent = `Match #${m.num} Center`;
    el.innerHTML = `
      <div class="tabs">
        <button class="tab" onclick="sfxClick();uiFilter.scTab='summary';render()">Summary</button>
        <button class="tab active" onclick="sfxClick();uiFilter.scTab='partnerships';render()">Partnerships</button>
        <button class="tab" onclick="sfxClick();uiFilter.scTab='graph';render()">Graph</button>
        <button class="tab" onclick="sfxClick();uiFilter.scTab='overs';render()">Overs</button>
      </div>
      ${buildPartnershipsTabHTML(m)}
    `;
    return;
  }
  _origRenderScorecardV6(el, matchId);
  // Inject Partnerships tab right after Summary
  const tabBar = el.querySelector('.tabs');
  if (tabBar && tabBar.children.length === 3) {
    const pBtn = document.createElement('button');
    pBtn.className = 'tab';
    pBtn.textContent = 'Partnerships';
    pBtn.onclick = () => { sfxClick(); uiFilter.scTab = 'partnerships'; render(); };
    tabBar.insertBefore(pBtn, tabBar.children[1]);
  }
  // Show Stadium & Pitch banner in Summary tab if recorded
  if (uiFilter.scTab === 'summary' && m.venue && m.pitch) {
    const resCard = el.querySelector('.card');
    if (resCard) {
      const vp = document.createElement('div');
      vp.className = 'muted';
      vp.style.marginTop = '4px';
      vp.textContent = `🏟️ ${m.venue.stadium}, ${m.venue.city} · ${m.pitch.icon} ${m.pitch.type}`;
      resCard.appendChild(vp);
    }
  }
};

/* ============================================================
   3. HIGHEST PARTNERSHIPS + DEEP HEAD-TO-HEAD RIVALRY HUB
   ============================================================ */
function collectAllPartnerships(scope = 'season') {
  const list = [];
  getAllMatches(scope).filter(m => m.status === 'completed').forEach(m => {
    (m.innings || []).forEach(inn => {
      extractInningsPartnerships(inn).forEach(p => {
        list.push({
          ...p,
          b1Name: getPlayer(p.b1).name,
          b2Name: getPlayer(p.b2).name,
          batId: inn.batId,
          oppId: inn.bowlId,
          matchId: m.id,
          mNum: m.num
        });
      });
    });
  });
  return list.sort((a, b) => b.r - a.r || a.b - b.b);
}

function openRivalryHub(t1, t2) {
  rivalryUI.t1 = t1;
  rivalryUI.t2 = t2 === t1 ? (state.teams.find(x => x.id !== t1)?.id || t2) : t2;
  navigate('rivalry');
}

function buildRivalryHTML(t1Id, t2Id, scope = 'all') {
  const t1 = getTeam(t1Id), t2 = getTeam(t2Id);
  const teamOpts = sel => state.teams.map(t => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${t.short} — ${t.name}</option>`).join('');

  const clashes = [];
  const seasonsToScan = scope === 'season' ? [getSeason()] : state.seasons;
  seasonsToScan.forEach(sn => {
    [...sn.matches, ...(sn.playoffs || [])].filter(m =>
      m.status === 'completed' && m.innings && m.innings.length >= 2 &&
      ((m.t1 === t1Id && m.t2 === t2Id) || (m.t1 === t2Id && m.t2 === t1Id))
    ).forEach(m => clashes.push({ m, seasonName: sn.name }));
  });

  let w1 = 0, w2 = 0, ties = 0, bat1stWins = 0, chaseWins = 0;
  let inn1Sum = 0, inn2Sum = 0;
  const ppSum = { [t1Id]: 0, [t2Id]: 0 }, ppCnt = { [t1Id]: 0, [t2Id]: 0 };
  const dthSum = { [t1Id]: 0, [t2Id]: 0 }, dthCnt = { [t1Id]: 0, [t2Id]: 0 };
  let hiTot = null, loTot = null, bigRun = null, bigWkt = null, hiInd = null, bestBowl = null, bestStand = null;
  let f50s = 0, f100s = 0, w4s = 0, tot4 = 0, tot6 = 0;
  const batMap = {}, bowlMap = {};

  // Streak tracking
  let curTeam = null, curLen = 0, maxStreak = { team: null, len: 0 };

  clashes.forEach(({ m, seasonName }) => {
    const i1 = m.innings[0], i2 = m.innings[1];
    if (m.winner === t1Id) w1++; else if (m.winner === t2Id) w2++; else ties++;
    if (m.winner === i1.batId) bat1stWins++; else if (m.winner === i2.batId) chaseWins++;
    if (m.winner) {
      if (m.winner === curTeam) curLen++; else { curTeam = m.winner; curLen = 1; }
      if (curLen > maxStreak.len) maxStreak = { team: curTeam, len: curLen };
    } else { curTeam = null; curLen = 0; }

    inn1Sum += i1.runs; inn2Sum += i2.runs;
    if (m.winner === i1.batId && i1.runs > i2.runs) {
      const mg = i1.runs - i2.runs;
      if (!bigRun || mg > bigRun.mg) bigRun = { team: i1.batId, mg, mNum: m.num, seasonName };
    }
    if (m.winner === i2.batId && i2.runs > i1.runs) {
      const mg = 10 - i2.wkts;
      if (!bigWkt || mg > bigWkt.mg) bigWkt = { team: i2.batId, mg, mNum: m.num, seasonName };
    }

    m.innings.forEach(inn => {
      if (ppCnt[inn.batId] !== undefined) { ppSum[inn.batId] += (inn.ppRuns || 0); ppCnt[inn.batId]++; }
      if (dthCnt[inn.batId] !== undefined) { dthSum[inn.batId] += (inn.deathRuns || 0); dthCnt[inn.batId]++; }
      if (!hiTot || inn.runs > hiTot.runs) hiTot = { team: inn.batId, runs: inn.runs, wkts: inn.wkts, mNum: m.num, seasonName };
      if (!loTot || inn.runs < loTot.runs) loTot = { team: inn.batId, runs: inn.runs, wkts: inn.wkts, mNum: m.num, seasonName };

      extractInningsPartnerships(inn).forEach(p => {
        if (!bestStand || p.r > bestStand.r) bestStand = { ...p, team: inn.batId, mNum: m.num, seasonName };
      });

      Object.entries(inn.batStats || {}).forEach(([pid, b]) => {
        tot4 += b.f4; tot6 += b.f6;
        if (b.r >= 100) f100s++; else if (b.r >= 50) f50s++;
        if (!hiInd || b.r > hiInd.r) hiInd = { pid, name: getPlayer(pid).name, team: inn.batId, r: b.r, b: b.b, out: b.out, mNum: m.num };
        if (!batMap[pid]) batMap[pid] = { id: pid, name: getPlayer(pid).name, team: inn.batId, inns: 0, runs: 0, balls: 0, outs: 0, hs: 0 };
        const rec = batMap[pid]; rec.inns++; rec.runs += b.r; rec.balls += b.b; if (b.out) rec.outs++; if (b.r > rec.hs) rec.hs = b.r;
      });

      Object.entries(inn.bowlStats || {}).forEach(([pid, bw]) => {
        if (bw.balls <= 0 && bw.w <= 0) return;
        if (bw.w >= 4) w4s++;
        if (!bestBowl || bw.w > bestBowl.w || (bw.w === bestBowl.w && bw.r < bestBowl.r)) {
          bestBowl = { pid, name: getPlayer(pid).name, team: inn.bowlId, w: bw.w, r: bw.r, balls: bw.balls, mNum: m.num };
        }
        if (!bowlMap[pid]) bowlMap[pid] = { id: pid, name: getPlayer(pid).name, team: inn.bowlId, inns: 0, balls: 0, runs: 0, wkts: 0, bestW: 0, bestR: 999 };
        const rec = bowlMap[pid]; rec.inns++; rec.balls += bw.balls; rec.runs += bw.r; rec.wkts += bw.w;
        if (bw.w > rec.bestW || (bw.w === rec.bestW && bw.r < rec.bestR)) { rec.bestW = bw.w; rec.bestR = bw.r; }
      });
    });
  });

  const totM = clashes.length;
  const pct1 = totM ? Math.round((w1 / totM) * 100) : 50;
  const pct2 = totM ? (100 - pct1) : 50;
  const topBats = Object.values(batMap).sort((a, b) => b.runs - a.runs).slice(0, 5);
  const topBowls = Object.values(bowlMap).sort((a, b) => b.wkts - a.wkts || (a.runs / Math.max(1, a.balls)) - (b.runs / Math.max(1, b.balls))).slice(0, 5);
  const recent5 = [...clashes].reverse().slice(0, 5);

  const selectorCard = `
    <div class="card">
      <div class="card-title"><span>⚔️ Head-to-Head Rivalry Hub</span><span class="muted">${scope === 'season' ? getSeason().name : 'All-Time'}</span></div>
      <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:6px;align-items:center">
        <select onchange="rivalryUI.t1=this.value;if(rivalryUI.t1===rivalryUI.t2){rivalryUI.t2=state.teams.find(x=>x.id!==rivalryUI.t1).id;}render()" style="padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text);font-weight:700">${teamOpts(t1Id)}</select>
        <button class="btn btn-sm btn-muted" onclick="sfxClick();[rivalryUI.t1,rivalryUI.t2]=[rivalryUI.t2,rivalryUI.t1];render()">⇄</button>
        <select onchange="rivalryUI.t2=this.value;if(rivalryUI.t2===rivalryUI.t1){rivalryUI.t1=state.teams.find(x=>x.id!==rivalryUI.t2).id;}render()" style="padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text);font-weight:700">${teamOpts(t2Id)}</select>
      </div>
    </div>
  `;

  if (!totM) {
    return selectorCard + `<div class="card" style="text-align:center;padding:24px"><div style="font-size:32px;margin-bottom:6px">⚔️</div><strong>${t1.short} vs ${t2.short}</strong><div class="muted" style="margin-top:4px">No completed clashes recorded yet${scope === 'season' ? ` in ${getSeason().name}` : ''}.</div></div>`;
  }

  const avg1 = (inn1Sum / totM).toFixed(1), avg2 = (inn2Sum / totM).toFixed(1);
  const batFirstPct = Math.round((bat1stWins / totM) * 100), chasePct = Math.round((chaseWins / totM) * 100);
  const pp1 = ppCnt[t1Id] ? (ppSum[t1Id] / ppCnt[t1Id]).toFixed(1) : '-', pp2 = ppCnt[t2Id] ? (ppSum[t2Id] / ppCnt[t2Id]).toFixed(1) : '-';
  const d1 = dthCnt[t1Id] ? (dthSum[t1Id] / dthCnt[t1Id]).toFixed(1) : '-', d2 = dthCnt[t2Id] ? (dthSum[t2Id] / dthCnt[t2Id]).toFixed(1) : '-';

  return selectorCard + `
    <div class="riv-hero">
      <div class="row-between" style="margin-bottom:6px">
        <div><span class="dot" style="background:${t1.color};width:12px;height:12px"></span> <strong style="font-size:16px">${t1.short}</strong><div style="font-size:26px;font-weight:900;color:${t1.color}">${w1}</div></div>
        <div style="text-align:center"><div class="muted" style="font-weight:700">${totM} ${totM === 1 ? 'MATCH' : 'MATCHES'}</div>${ties ? `<div class="badge b-gray">${ties} Tied</div>` : ''}${curTeam ? `<div class="muted" style="margin-top:4px">🔥 ${curTeam} won last ${curLen}</div>` : ''}</div>
        <div style="text-align:right"><strong style="font-size:16px">${t2.short}</strong> <span class="dot" style="background:${t2.color};width:12px;height:12px"></span><div style="font-size:26px;font-weight:900;color:${t2.color}">${w2}</div></div>
      </div>
      <div class="wp-bar" style="height:12px"><div style="width:${pct1}%;background:${t1.color}"></div><div style="width:${pct2}%;background:${t2.color}"></div></div>
      <div class="row-between muted" style="font-size:11px"><span>${pct1}% wins</span><span>Longest streak: <strong>${maxStreak.team || '-'} (${maxStreak.len})</strong></span><span>${pct2}% wins</span></div>
    </div>

    <div class="card">
      <div class="card-title">📊 Tactical & Phase Breakdown</div>
      <div class="grid-2" style="margin-bottom:8px">
        <div class="award-chip"><div class="a-lbl">🏏 Avg 1st Inns</div><div class="a-val">${avg1}</div><div class="a-sub">Bat 1st Wins: ${bat1stWins} (${batFirstPct}%)</div></div>
        <div class="award-chip"><div class="a-lbl">🎯 Avg Chasing</div><div class="a-val">${avg2}</div><div class="a-sub">Chase Wins: ${chaseWins} (${chasePct}%)</div></div>
        <div class="award-chip"><div class="a-lbl">⚡ Avg Powerplay (1–6)</div><div class="a-val">${t1Id} ${pp1} · ${t2Id} ${pp2}</div><div class="a-sub">Head-to-head PP rate</div></div>
        <div class="award-chip"><div class="a-lbl">🔥 Avg Death (16–20)</div><div class="a-val">${t1Id} ${d1} · ${t2Id} ${d2}</div><div class="a-sub">Finishing firepower</div></div>
      </div>
      <div class="muted" style="text-align:center">Milestones in rivalry: <strong>${f100s}</strong> 100s · <strong>${f50s}</strong> 50s · <strong>${w4s}</strong> 4W+ hauls · <strong>${tot4}</strong> fours · <strong>${tot6}</strong> sixes</div>
    </div>

    <div class="card">
      <div class="card-title">🏆 Rivalry Records</div>
      <div class="grid-2">
        <div class="award-chip"><div class="a-lbl">Highest Total</div><div class="a-val">${hiTot ? `${hiTot.team} ${hiTot.runs}/${hiTot.wkts}` : '-'}</div><div class="a-sub">${hiTot ? `M#${hiTot.mNum} (${hiTot.seasonName})` : ''}</div></div>
        <div class="award-chip"><div class="a-lbl">Lowest Total</div><div class="a-val">${loTot ? `${loTot.team} ${loTot.runs}/${loTot.wkts}` : '-'}</div><div class="a-sub">${loTot ? `M#${loTot.mNum} (${loTot.seasonName})` : ''}</div></div>
        <div class="award-chip"><div class="a-lbl">Biggest Win (Runs)</div><div class="a-val">${bigRun ? `${bigRun.team} by ${bigRun.mg}` : '-'}</div><div class="a-sub">${bigRun ? `M#${bigRun.mNum}` : 'None yet'}</div></div>
        <div class="award-chip"><div class="a-lbl">Biggest Win (Wkts)</div><div class="a-val">${bigWkt ? `${bigWkt.team} by ${bigWkt.mg}` : '-'}</div><div class="a-sub">${bigWkt ? `M#${bigWkt.mNum}` : 'None yet'}</div></div>
        <div class="award-chip"><div class="a-lbl">Best Individual Knock</div><div class="a-val">${hiInd ? `${hiInd.r}${hiInd.out ? '' : '*'} (${hiInd.b})` : '-'}</div><div class="a-sub">${hiInd ? `${hiInd.name} (${hiInd.team})` : ''}</div></div>
        <div class="award-chip"><div class="a-lbl">Best Bowling Spell</div><div class="a-val">${bestBowl ? `${bestBowl.w}/${bestBowl.r} (${fmtOv(bestBowl.balls)})` : '-'}</div><div class="a-sub">${bestBowl ? `${bestBowl.name} (${bestBowl.team})` : ''}</div></div>
      </div>
      ${bestStand ? `<div class="intel-box" style="margin-top:8px;margin-bottom:0">🤝 <strong>Biggest Rivalry Partnership:</strong> ${bestStand.r} (${bestStand.b}) — ${cleanName(getPlayer(bestStand.b1).name)} (${bestStand.b1R}) & ${cleanName(getPlayer(bestStand.b2).name)} (${bestStand.b2R}) for ${bestStand.team} (M#${bestStand.mNum})</div>` : ''}
    </div>

    <div class="card">
      <div class="card-title">🏏 Top Run-Scorers in ${t1Id} vs ${t2Id}</div>
      <div class="table-scroll">
        <table><thead><tr><th>Player</th><th class="num">Inn</th><th class="num">Runs</th><th class="num">HS</th><th class="num">Avg</th><th class="num">SR</th></tr></thead>
        <tbody>${topBats.map(p => `<tr style="cursor:pointer" onclick="sfxClick();navigate('playerProfile',{playerId:'${p.id}'})"><td><strong>${p.name}</strong> <span class="muted">${p.team}</span></td><td class="num">${p.inns}</td><td class="num"><strong>${p.runs}</strong></td><td class="num">${p.hs}</td><td class="num">${p.outs ? (p.runs / p.outs).toFixed(1) : p.runs.toFixed(1)}</td><td class="num">${p.balls ? (p.runs * 100 / p.balls).toFixed(1) : '0.0'}</td></tr>`).join('')}</tbody></table>
      </div>
    </div>

    <div class="card">
      <div class="card-title">⚾ Top Wicket-Takers in ${t1Id} vs ${t2Id}</div>
      <div class="table-scroll">
        <table><thead><tr><th>Player</th><th class="num">Inn</th><th class="num">Wkts</th><th class="num">Best</th><th class="num">Econ</th></tr></thead>
        <tbody>${topBowls.map(p => `<tr style="cursor:pointer" onclick="sfxClick();navigate('playerProfile',{playerId:'${p.id}'})"><td><strong>${p.name}</strong> <span class="muted">${p.team}</span></td><td class="num">${p.inns}</td><td class="num"><strong>${p.wkts}</strong></td><td class="num">${p.bestW}/${p.bestR}</td><td class="num">${p.balls ? (p.runs / (p.balls / 6)).toFixed(2) : '0.00'}</td></tr>`).join('')}</tbody></table>
      </div>
    </div>

    <div class="card">
      <div class="card-title">🕒 Last ${recent5.length} Clashes</div>
      ${recent5.map(({ m, seasonName }) => `
        <div class="drag-item" style="cursor:pointer" onclick="sfxClick();uiFilter.scTab='summary';navigate('scorecard',{matchId:'${m.id}'})">
          <div>
            <strong>${m.innings[0].batId} ${m.innings[0].runs}/${m.innings[0].wkts}</strong> vs <strong>${m.innings[1].batId} ${m.innings[1].runs}/${m.innings[1].wkts}</strong>
            <div class="muted" style="color:#43a047;font-weight:700">${m.resultText} · ${seasonName} M#${m.num}</div>
          </div>
          <span class="muted">→</span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderRivalryPage(el) {
  document.getElementById('headerTitle').textContent = `${rivalryUI.t1} vs ${rivalryUI.t2} H2H`;
  el.innerHTML = `
    <div class="tabs">
      <button class="tab ${rivalryUI.scope === 'all' ? 'active' : ''}" onclick="sfxClick();rivalryUI.scope='all';render()">All-Time</button>
      <button class="tab ${rivalryUI.scope === 'season' ? 'active' : ''}" onclick="sfxClick();rivalryUI.scope='season';render()">${getSeason().name}</button>
    </div>
    ${buildRivalryHTML(rivalryUI.t1, rivalryUI.t2, rivalryUI.scope)}
  `;
}

/* Hook Highest Partnership & H2H Tab into Stats Page */
const _origRenderStatsV6Center = renderStats;
renderStats = function(el) {
  const scope = uiFilter.statsScope;
  if (uiFilter.statsView === 'h2h') {
    document.getElementById('headerTitle').textContent = 'Stats, Records & H2H';
    el.innerHTML = `
      <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap">
        <div class="tabs" style="margin:0">
          <button class="tab" onclick="sfxClick();uiFilter.statsView='players';render()">Player Stats</button>
          <button class="tab" onclick="sfxClick();uiFilter.statsView='teams';render()">Team Records</button>
          <button class="tab active" onclick="sfxClick();uiFilter.statsView='h2h';render()">⚔️ H2H</button>
          <button class="tab" onclick="sfxClick();uiFilter.statsView='trophy';render()">🏆 Trophy</button>
        </div>
        <div class="tabs" style="margin:0">
          <button class="tab ${scope === 'season' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsScope='season';render()">Season</button>
          <button class="tab ${scope === 'all' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsScope='all';render()">All-Time</button>
        </div>
      </div>
      ${buildRivalryHTML(rivalryUI.t1, rivalryUI.t2, scope)}
    `;
    return;
  }

  if (uiFilter.statsView === 'players' && uiFilter.statsCat === 'pship') {
    document.getElementById('headerTitle').textContent = 'Highest Partnerships';
    const q = (uiFilter.statsSearch || '').toLowerCase();
    const list = collectAllPartnerships(scope).filter(p =>
      !q || p.b1Name.toLowerCase().includes(q) || p.b2Name.toLowerCase().includes(q) || p.batId.toLowerCase().includes(q)
    ).slice(0, 50);
    const cats = [['runs', '🟠 Orange Cap'], ['wkts', '🟣 Purple Cap'], ['mvp', '⭐ MVP'], ['pship', '🤝 Partnerships'], ['f4', '4s'], ['f6', '6s'], ['f50', '50s'], ['f100', '100s'], ['w4', '4W+'], ['hs', 'High Score'], ['sr', 'Strike Rate'], ['econ', 'Best Econ']];

    el.innerHTML = `
      <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap">
        <div class="tabs" style="margin:0">
          <button class="tab active" onclick="sfxClick();uiFilter.statsView='players';render()">Player Stats</button>
          <button class="tab" onclick="sfxClick();uiFilter.statsView='teams';render()">Team Records</button>
          <button class="tab" onclick="sfxClick();uiFilter.statsView='h2h';render()">⚔️ H2H</button>
          <button class="tab" onclick="sfxClick();uiFilter.statsView='trophy';render()">🏆 Trophy</button>
        </div>
        <div class="tabs" style="margin:0">
          <button class="tab ${scope === 'season' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsScope='season';render()">Season</button>
          <button class="tab ${scope === 'all' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsScope='all';render()">All-Time</button>
        </div>
      </div>
      <div class="tabs">${cats.map(c => `<button class="tab ${c[0] === 'pship' ? 'active' : ''}" onclick="sfxClick();uiFilter.statsCat='${c[0]}';render()">${c[1]}</button>`).join('')}</div>
      <div class="form-group"><input placeholder="Search batter or team..." value="${uiFilter.statsSearch}" oninput="uiFilter.statsSearch=this.value;render()"></div>
      <div class="card">
        <div class="table-scroll">
          <table>
            <thead><tr><th>#</th><th>Partnership</th><th class="num">Runs</th><th class="num">Balls</th><th class="num">RR</th></tr></thead>
            <tbody>
              ${list.length ? list.map((p, i) => `
                <tr style="cursor:pointer" onclick="sfxClick();uiFilter.scTab='partnerships';navigate('scorecard',{matchId:'${p.matchId}'})">
                  <td>${i + 1}</td>
                  <td>
                    <strong>${cleanName(p.b1Name)} & ${cleanName(p.b2Name)}</strong> <span class="muted">${p.batId}</span>
                    <div class="muted" style="font-size:10px">${p.b1R}(${p.b1B}) + ${p.b2R}(${p.b2B}) · vs ${p.oppId} (M#${p.mNum})${p.unbroken ? '*' : ''}</div>
                  </td>
                  <td class="num"><strong>${p.r}${p.unbroken ? '*' : ''}</strong></td>
                  <td class="num">${p.b}</td>
                  <td class="num">${p.b ? (p.r / (p.b / 6)).toFixed(2) : '0.00'}</td>
                </tr>
              `).join('') : '<tr><td colspan="5" class="muted" style="text-align:center">No partnerships found.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
    return;
  }

  _origRenderStatsV6Center(el);

  // Inject ⚔️ H2H tab into top view switcher
  const allTabs = el.querySelectorAll('.tabs');
  if (allTabs[0]) {
    const hBtn = document.createElement('button');
    hBtn.className = 'tab';
    hBtn.textContent = '⚔️ H2H';
    hBtn.onclick = () => { sfxClick(); uiFilter.statsView = 'h2h'; render(); };
    allTabs[0].insertBefore(hBtn, allTabs[0].lastElementChild);
  }
  // Inject 🤝 Partnerships pill into Player Stats categories
  if (uiFilter.statsView === 'players') {
    const catBar = el.querySelector(':scope > .tabs');
    if (catBar && catBar.children.length >= 3) {
      const psBtn = document.createElement('button');
      psBtn.className = 'tab';
      psBtn.textContent = '🤝 Partnerships';
      psBtn.onclick = () => { sfxClick(); uiFilter.statsCat = 'pship'; render(); };
      catBar.insertBefore(psBtn, catBar.children[3]);
    }
  }
};

/* ============================================================
   4. POINTS TABLE: FORM DOTS (W/L) + EXACT MATHEMATICAL Q & E
   ============================================================ */
function edmondsKarp(n, edges, src, sink) {
  const cap = Array.from({ length: n }, () => new Int32Array(n));
  const adj = Array.from({ length: n }, () => []);
  edges.forEach(([u, v, c]) => {
    if (c <= 0) return;
    if (cap[u][v] === 0 && cap[v][u] === 0) { adj[u].push(v); adj[v].push(u); }
    cap[u][v] += c;
  });
  let flow = 0;
  while (true) {
    const parent = new Int32Array(n).fill(-1);
    parent[src] = src;
    const q = [src];
    let head = 0;
    while (head < q.length && parent[sink] === -1) {
      const u = q[head++];
      for (let i = 0; i < adj[u].length; i++) {
        const v = adj[u][i];
        if (parent[v] === -1 && cap[u][v] > 0) { parent[v] = u; q.push(v); }
      }
    }
    if (parent[sink] === -1) break;
    let push = 1e9;
    for (let v = sink; v !== src; v = parent[v]) push = Math.min(push, cap[parent[v]][v]);
    for (let v = sink; v !== src; v = parent[v]) { cap[parent[v]][v] -= push; cap[v][parent[v]] += push; }
    flow += push;
  }
  return flow;
}

function computeExactQEStatus(season) {
  const pt = computePointsTable(season);
  const rem = season.matches.filter(m => m.status !== 'completed');
  const status = {};
  const pts = {};
  pt.forEach(r => { pts[r.id] = r.pts; status[r.id] = ''; });

  if (rem.length === 0) {
    pt.forEach((r, i) => { status[r.id] = i < 4 ? 'Q' : 'E'; });
    return status;
  }

  const teams = pt.map(r => r.id);

  // Check Q (100% guaranteed Top 4 even if X loses all remaining & loses all NRR ties)
  const isGuaranteedQ = x => {
    const minX = pts[x];
    const ptsLose = { ...pts };
    const otherRem = [];
    rem.forEach(m => {
      if (m.t1 === x) ptsLose[m.t2] += 2;
      else if (m.t2 === x) ptsLose[m.t1] += 2;
      else otherRem.push(m);
    });
    const remCnt = {};
    teams.forEach(t => { remCnt[t] = 0; });
    otherRem.forEach(m => { remCnt[m.t1]++; remCnt[m.t2]++; });
    const eligible = teams.filter(t => t !== x && (ptsLose[t] + 2 * remCnt[t]) >= minX);
    if (eligible.length < 4) return true;

    const k = eligible.length;
    for (let a = 0; a < k - 3; a++) {
      for (let b = a + 1; b < k - 2; b++) {
        for (let c = b + 1; c < k - 1; c++) {
          for (let d = c + 1; d < k; d++) {
            const B = [eligible[a], eligible[b], eligible[c], eligible[d]];
            const inB = new Set(B);
            const base = {}; B.forEach(t => { base[t] = ptsLose[t]; });
            const inMatches = [];
            otherRem.forEach(m => {
              const m1 = inB.has(m.t1), m2 = inB.has(m.t2);
              if (m1 && m2) inMatches.push(m);
              else if (m1) base[m.t1] += 2;
              else if (m2) base[m.t2] += 2;
            });
            const need = {}; let totNeed = 0;
            B.forEach(t => { need[t] = Math.max(0, Math.ceil((minX - base[t]) / 2)); totNeed += need[t]; });
            if (totNeed === 0) return false;
            if (totNeed > inMatches.length) continue;

            const nNodes = 2 + inMatches.length + 4;
            const edges = [];
            const idxMap = { [B[0]]: 0, [B[1]]: 1, [B[2]]: 2, [B[3]]: 3 };
            inMatches.forEach((m, mi) => {
              const mNode = 2 + mi;
              edges.push([0, mNode, 1]);
              edges.push([mNode, 2 + inMatches.length + idxMap[m.t1], 1]);
              edges.push([mNode, 2 + inMatches.length + idxMap[m.t2], 1]);
            });
            B.forEach((t, ti) => { if (need[t] > 0) edges.push([2 + inMatches.length + ti, 1, need[t]]); });
            if (edmondsKarp(nNodes, edges, 0, 1) === totNeed) return false;
          }
        }
      }
    }
    return true;
  };

  // Check E (100% eliminated — cannot reach Top 4 even if X wins all remaining & wins all NRR ties)
  const isGuaranteedE = x => {
    let remX = 0;
    const otherRem = [];
    rem.forEach(m => {
      if (m.t1 === x || m.t2 === x) remX++;
      else otherRem.push(m);
    });
    const maxX = pts[x] + 2 * remX;
    const others = teams.filter(t => t !== x);
    const alreadyAbove = others.filter(t => pts[t] > maxX);
    if (alreadyAbove.length >= 4) return true;

    const rest = others.filter(t => pts[t] <= maxX);
    const slots = 3 - alreadyAbove.length;

    const testCanAvoidElim = SSet => {
      const U = others.filter(t => !SSet.has(t));
      const inU = new Set(U);
      const uMatches = otherRem.filter(m => inU.has(m.t1) && inU.has(m.t2));
      if (uMatches.length === 0) return true;
      const capW = {}; let sumCap = 0;
      U.forEach(u => { capW[u] = Math.floor((maxX - pts[u]) / 2); sumCap += capW[u]; });
      if (uMatches.length > sumCap) return false;

      const nNodes = 2 + uMatches.length + U.length;
      const edges = [];
      const uIdx = {}; U.forEach((u, i) => { uIdx[u] = i; });
      uMatches.forEach((m, mi) => {
        const mNode = 2 + mi;
        edges.push([0, mNode, 1]);
        edges.push([mNode, 2 + uMatches.length + uIdx[m.t1], 1]);
        edges.push([mNode, 2 + uMatches.length + uIdx[m.t2], 1]);
      });
      U.forEach((u, ui) => { if (capW[u] > 0) edges.push([2 + uMatches.length + ui, 1, capW[u]]); });
      return edmondsKarp(nNodes, edges, 0, 1) === uMatches.length;
    };

    // Enumerate combinations of size `slots` from `rest`
    const chosen = [...alreadyAbove];
    const dfs = (start, left) => {
      if (left === 0) return testCanAvoidElim(new Set(chosen));
      for (let i = start; i <= rest.length - left; i++) {
        chosen.push(rest[i]);
        if (dfs(i + 1, left - 1)) { chosen.pop(); return true; }
        chosen.pop();
      }
      return false;
    };
    return !dfs(0, slots);
  };

  teams.forEach(t => {
    if (isGuaranteedQ(t)) status[t] = 'Q';
    else if (isGuaranteedE(t)) status[t] = 'E';
  });
  return status;
}

function getTeamRecentForm(season, teamId) {
  const done = season.matches.filter(m => m.status === 'completed' && (m.t1 === teamId || m.t2 === teamId));
  return done.slice(-5).map(m => m.winner === teamId ? 'W' : m.winner ? 'L' : 'T');
}

function openTeamScenarioModal(teamId) {
  sfxClick();
  const s = getSeason(), t = getTeam(teamId);
  const pt = computePointsTable(s);
  const rank = pt.findIndex(r => r.id === teamId) + 1;
  const row = pt[rank - 1];
  const qe = computeExactQEStatus(s)[teamId];
  const rem = s.matches.filter(m => m.status !== 'completed' && (m.t1 === teamId || m.t2 === teamId));
  const maxPts = row.pts + rem.length * 2;
  const form = getTeamRecentForm(s, teamId);

  openModal(`
    <div class="row-between" style="margin-bottom:8px">
      <h3 style="margin:0"><span class="dot" style="background:${t.color};width:12px;height:12px"></span> ${t.name}</h3>
      ${qe === 'Q' ? '<span class="badge b-green">QUALIFIED (Q)</span>' : qe === 'E' ? '<span class="badge b-red">ELIMINATED (E)</span>' : `<span class="badge b-blue">Rank #${rank}</span>`}
    </div>
    <div class="grid-3" style="margin-bottom:10px">
      <div class="stat-box"><div class="val">${row.pts}</div><div class="lbl">Current Pts</div></div>
      <div class="stat-box"><div class="val">${rem.length}</div><div class="lbl">Games Left</div></div>
      <div class="stat-box"><div class="val">${maxPts}</div><div class="lbl">Max Possible</div></div>
    </div>
    <div class="intel-box">
      <div class="row"><strong>Playoff Status:</strong> ${qe === 'Q' ? '100% mathematically locked into the Top 4!' : qe === 'E' ? 'Mathematically eliminated from Top 4 contention.' : `Still in contention — NRR ${row.nrr > 0 ? '+' : ''}${row.nrr}.`}</div>
      ${form.length ? `<div class="row"><strong>Last ${form.length}:</strong> ${form.join(' · ')}</div>` : ''}
    </div>
    ${rem.length ? `<div class="muted" style="margin-bottom:10px"><strong>Upcoming:</strong> ${rem.slice(0, 5).map(m => `vs ${m.t1 === teamId ? m.t2 : m.t1} (M#${m.num})`).join(', ')}${rem.length > 5 ? ` +${rem.length - 5} more` : ''}</div>` : ''}
    <div class="row-between">
      <button class="btn btn-outline btn-sm" onclick="closeModal();navigate('teamDetail',{teamId:'${teamId}'})">👕 View Squad</button>
      <button class="btn btn-primary btn-sm" onclick="sfxClick();closeModal()">Close</button>
    </div>
  `);
}

renderPoints = function(el) {
  document.getElementById('headerTitle').textContent = 'Points Table & Playoffs';
  const s = getSeason(), pt = computePointsTable(s);
  const qeMap = computeExactQEStatus(s);

  el.innerHTML = `
    <div class="card">
      <div class="card-title"><span>${s.name} Standings</span><span class="muted">Tap team for scenario</span></div>
      <div class="table-scroll">
        <table>
          <thead><tr><th>#</th><th>Team</th><th class="num">M</th><th class="num">W</th><th class="num">L</th><th class="num">Pts</th><th class="num">NRR</th></tr></thead>
          <tbody>
            ${pt.map((r, i) => {
              const qe = qeMap[r.id];
              const form = getTeamRecentForm(s, r.id);
              const qeHtml = qe === 'Q' ? '<span class="qe-pill qe-q" title="Qualified">Q</span>' : qe === 'E' ? '<span class="qe-pill qe-e" title="Eliminated">E</span>' : '';
              return `<tr style="${i < 4 ? 'background:var(--green-light);' : ''}cursor:pointer" onclick="openTeamScenarioModal('${r.id}')">
                <td>${i + 1}</td>
                <td>
                  <div class="pill-team"><span class="dot" style="background:${getTeam(r.id).color}"></span>${r.id}${qeHtml}</div>
                  ${form.length ? `<div class="form-row">${form.map(f => `<span class="f-dot ${f === 'W' ? 'f-w' : f === 'L' ? 'f-l' : 'f-t'}">${f}</span>`).join('')}</div>` : ''}
                </td>
                <td class="num">${r.m}</td>
                <td class="num">${r.w}</td>
                <td class="num">${r.l}</td>
                <td class="num"><strong>${r.pts}</strong></td>
                <td class="num">${r.nrr > 0 ? '+' : ''}${r.nrr}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div class="muted" style="margin-top:8px;font-size:11px"><span class="qe-pill qe-q" style="margin-left:0">Q</span> Guaranteed Top 4 &nbsp;·&nbsp; <span class="qe-pill qe-e" style="margin-left:0">E</span> Eliminated &nbsp;·&nbsp; Dots: Last 5 matches</div>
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
};

/* Hook Rivalry Page into Main Router */
const _origRenderV6Center = render;
render = function() {
  _origRenderV6Center();
  if (route.page === 'rivalry') {
    renderRivalryPage(document.getElementById('app'));
  }
};

render();
