/* IPL Lite Pro v6 (Part 3/3) — 3-Tier ₹120 Cr Auction, Pre-Auction Player Creator, AI Bidding, RTM & Persistent Franchise History */

const AUCTION_TIERS = {
  normal:    { name: 'Normal Auction',    maxRetain: 10, rtm: 1, desc: 'Retain up to 10 players per team + 1 RTM card. Released & new players enter the pool.' },
  mega:      { name: 'Mega Auction',      maxRetain: 5,  rtm: 2, desc: 'Retain up to 5 players per team + 2 RTM cards. Major squad rebuild.' },
  mega_plus: { name: 'Mega Plus Auction', maxRetain: 0,  rtm: 0, desc: '0 Retentions, 0 RTM — every single player enters the ₹120 Cr auction pool!' }
};

const PURSE_START_L = 12000; // ₹120.00 Cr in Lakhs
const MIN_SQUAD = 11;
const MAX_SQUAD = 15;
const MIN_RESERVE_L = 20;    // ₹20 L reserved per remaining mandatory slot

let aucAiTimer = null;
let aucTab = 'block';        // 'block' | 'squads' | 'pool'
let retTeamId = 'MI';

(function injectAuctionCSS() {
  if (document.getElementById('v6AucStyle')) return;
  const st = document.createElement('style');
  st.id = 'v6AucStyle';
  st.textContent = `
    .auc-hero { background: linear-gradient(135deg, #1b5e20, #0d3b66); color: #fff; border-radius: 14px; padding: 14px; margin-bottom: 12px; }
    .auc-bid-big { font-size: 30px; font-weight: 900; color: #ffca28; line-height: 1.1; }
    .paddle-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; }
    .paddle { border: 1.5px solid var(--border); background: var(--card); color: var(--text); border-radius: 10px; padding: 8px; display: flex; justify-content: space-between; align-items: center; gap: 4px; cursor: pointer; text-align: left; }
    .paddle.leading { border-color: #ffca28; background: var(--green-light); box-shadow: 0 0 0 2px rgba(255,202,40,0.45); }
    .paddle.out { opacity: 0.42; }
    .paddle-x { border: none; background: var(--muted-btn); color: var(--text); border-radius: 6px; width: 24px; height: 24px; font-size: 12px; font-weight: 800; cursor: pointer; flex-shrink: 0; }
    .slab-row { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
    .hist-strip { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; margin-top: 7px; }
    .hist-chip { background: rgba(255,255,255,0.16); color: #fff; padding: 2px 8px; border-radius: 10px; font-size: 10.5px; font-weight: 700; }
  `;
  document.head.appendChild(st);
})();

/* Integer-Lakh Currency Helpers (zero floating-point drift) */
function fmtPrice(lakhs) {
  const v = Math.max(0, Math.round(lakhs || 0));
  if (v >= 100) {
    const cr = v / 100;
    return `₹${v % 100 === 0 ? cr : cr.toFixed(2)} Cr`;
  }
  return `₹${v} L`;
}
function getBidStep(curBidL) {
  return curBidL < 100 ? 10 : 25; // ₹10L below ₹1 Cr, ₹25L (0.25 Cr) at ₹1 Cr+
}
function getDefaultAuctionTier(seasonNum) {
  if (seasonNum % 20 === 0) return 'mega_plus';
  if (seasonNum === 2 || seasonNum % 5 === 0) return 'mega';
  return 'normal';
}

/* Custom Player Role & Style Integration (respects pre-auction added players everywhere) */
function findPlayerByName(name) {
  if (!state || !state.players || !name) return null;
  const c = cleanName(name);
  return state.players.find(p => p.name === name || cleanName(p.name) === c) || null;
}
function inferPlayerRole(p) {
  if (p.customRole) return p.customRole;
  const c = cleanName(p.name);
  if (p.name.includes('(wk)')) return 'WK';
  if (AR_LIST.includes(c)) return 'AR';
  if (BOWLER_LIST.includes(c)) return 'BOWL';
  return 'BAT';
}
function roleLabel(r) {
  return r === 'WK' ? 'Wicketkeeper' : r === 'AR' ? 'All-Rounder' : r === 'BOWL' ? 'Bowler' : 'Batsman';
}

const _origGetPersonalityAuc = getPersonality;
getPersonality = function(name) {
  const p = findPlayerByName(name);
  if (p && p.customStyle) return p.customStyle;
  return _origGetPersonalityAuc(name);
};
const _origIsBowlerOrARAuc = isBowlerOrAR;
isBowlerOrAR = function(name) {
  const p = findPlayerByName(name);
  if (p && p.customRole) return p.customRole === 'BOWL' || p.customRole === 'AR';
  return _origIsBowlerOrARAuc(name);
};
const _origIsTailenderAuc = isTailender;
isTailender = function(name) {
  const p = findPlayerByName(name);
  if (p && p.customRole) return p.customRole === 'BOWL';
  return _origIsTailenderAuc(name);
};
const _origGetRoleInfoAuc = getRoleInfo;
getRoleInfo = function(name) {
  const base = _origGetRoleInfoAuc(name);
  const p = findPlayerByName(name);
  if (p && p.customRole) {
    base.isWk = base.isWk || p.customRole === 'WK';
    base.isAR = base.isAR || p.customRole === 'AR';
  }
  return base;
};

/* ============================================================
   1. PERSISTENT CAREER STATS ACROSS FRANCHISE TRANSFERS
   ============================================================ */
function ensureBaselineHistory() {
  if (!state || !state.players) return;
  const firstSeason = state.seasons && state.seasons[0] ? state.seasons[0].name : 'Season 1';
  state.players.forEach(p => {
    if (!Array.isArray(p.history) && p.teamId && p.teamId !== 'POOL') {
      p.history = [{ season: firstSeason, teamId: p.teamId, priceLakhs: null, via: 'Original' }];
    }
  });
}

/* Fix Fielding Stats Across Franchise Transfers (checks match-time team instead of only current teamId) */
computeDetailedPlayerProfile = function(pid, scope = 'season') {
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
      // Fielding check works across franchise transfers (player wasn't batting in this innings)
      if (!(inn.batStats && inn.batStats[pid])) {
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
};

/* Show Franchise Timeline & Latest Price on Player Profile */
const _origRenderPlayerProfileAuc = renderPlayerProfile;
renderPlayerProfile = function(el, playerId) {
  _origRenderPlayerProfileAuc(el, playerId);
  const p = getPlayer(playerId);
  const heroTop = el.querySelector('.prof-top');
  if (heroTop && p) {
    const roleTag = roleLabel(inferPlayerRole(p));
    const hist = Array.isArray(p.history) ? p.history : [];
    const strip = document.createElement('div');
    strip.className = 'hist-strip';
    let html = `<span class="hist-chip">${roleTag}</span>`;
    if (p.lastPriceLakhs) html += `<span class="hist-chip">💰 ${fmtPrice(p.lastPriceLakhs)}</span>`;
    if (hist.length) {
      html += hist.map(h => `<span class="hist-chip">${h.season.replace('Season ', 'S')}: ${h.teamId}${h.priceLakhs ? ` (${fmtPrice(h.priceLakhs)})` : ''}</span>`).join('');
    }
    strip.innerHTML = html;
    const sub = heroTop.querySelector('.prof-sub');
    if (sub) sub.insertAdjacentElement('afterend', strip);
  }
};

/* ============================================================
   2. START SEASON 2+ WITH AUCTION FLOW
   ============================================================ */
function stopAucAiTimer() {
  if (aucAiTimer) { clearInterval(aucAiTimer); aucAiTimer = null; }
}

const _origCreateNewSeasonAuc = createNewSeason;
createNewSeason = function() {
  if (state.activeAuction) {
    navigate('auction');
    return;
  }
  const maxNum = Math.max(0, ...state.seasons.map(x => parseInt((x.name.match(/\d+/) || [0])[0], 10) || 0));
  const nextNum = maxNum + 1;
  if (nextNum < 2) { _origCreateNewSeasonAuc(); return; }

  ensureBaselineHistory();
  const tierKey = getDefaultAuctionTier(nextNum);
  const tier = AUCTION_TIERS[tierKey];
  const prevTeams = {};
  state.players.filter(p => !p.archived && p.teamId && p.teamId !== 'POOL').forEach(p => { prevTeams[p.id] = p.teamId; });

  const purseLakhs = {}, rtmLeft = {}, squads = {}, retentions = {};
  state.teams.forEach(t => {
    purseLakhs[t.id] = PURSE_START_L;
    rtmLeft[t.id] = tier.rtm;
    squads[t.id] = [];
    retentions[t.id] = [];
  });

  state.activeAuction = {
    seasonNum: nextNum,
    tierKey,
    maxRetain: tier.maxRetain,
    rtmPerTeam: tier.rtm,
    step: 'setup',
    aiEnabled: true,
    purseLakhs, rtmLeft, squads, retentions, prevTeams,
    addedPlayerIds: [],
    pool: [],
    curLotIdx: 0,
    lot: null,
    saleHistory: []
  };
  retTeamId = state.teams[0].id;
  aucTab = 'block';
  saveState();
  navigate('auction');
};

function setAuctionTier(tierKey) {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  const tier = AUCTION_TIERS[tierKey];
  a.tierKey = tierKey;
  a.maxRetain = tier.maxRetain;
  a.rtmPerTeam = tier.rtm;
  state.teams.forEach(t => { a.rtmLeft[t.id] = tier.rtm; });
  saveState(); render();
}

function cancelAuction() {
  sfxClick();
  if (!confirm('Cancel this auction draft? (No squads or seasons will be changed.)')) return;
  stopAucAiTimer();
  const a = state.activeAuction;
  if (a && a.addedPlayerIds && a.addedPlayerIds.length) {
    state.players = state.players.filter(p => !a.addedPlayerIds.includes(p.id));
  }
  state.activeAuction = null;
  saveState();
  navigate('home', {}, false);
}

function skipAuctionToSchedule() {
  sfxClick();
  if (!confirm('Skip the auction and create the new season with current squads?')) return;
  stopAucAiTimer();
  state.activeAuction = null;
  saveState();
  _origCreateNewSeasonAuc();
}

/* Pre-Auction Add Player Modal (Name + Role + Style + Base Price) */
function openAddAuctionPlayerModal() {
  sfxClick();
  openModal(`
    <h3>➕ Add Player to Auction Pool</h3>
    <div class="form-group">
      <label>Player Name</label>
      <input id="aucNewName" placeholder="e.g., Travis Head or Mitchell Starc">
    </div>
    <div class="grid-2">
      <div class="form-group">
        <label>Role</label>
        <select id="aucNewRole">
          <option value="BAT">🏏 Batsman</option>
          <option value="WK">🧤 Wicketkeeper</option>
          <option value="AR">⚡ All-Rounder</option>
          <option value="BOWL">⚾ Bowler</option>
        </select>
      </div>
      <div class="form-group">
        <label>Batting Style</label>
        <select id="aucNewStyle">
          <option value="Aggressive">🔥 Aggressive</option>
          <option value="Balanced" selected>⚖️ Balanced</option>
          <option value="Calm">🧊 Calm / Anchor</option>
        </select>
      </div>
    </div>
    <div class="form-group">
      <label>Base Price</label>
      <select id="aucNewBase" onchange="document.getElementById('aucCustBaseWrap').style.display=this.value==='custom'?'block':'none'">
        <option value="20">₹20 L</option>
        <option value="30">₹30 L</option>
        <option value="50" selected>₹50 L</option>
        <option value="75">₹75 L</option>
        <option value="100">₹1.00 Cr</option>
        <option value="150">₹1.50 Cr</option>
        <option value="200">₹2.00 Cr</option>
        <option value="custom">✏️ Custom (Lakhs)</option>
      </select>
    </div>
    <div class="form-group" id="aucCustBaseWrap" style="display:none">
      <label>Custom Base Price in Lakhs (e.g., 125 = ₹1.25 Cr)</label>
      <input id="aucNewBaseCust" type="number" min="20" max="500" value="100">
    </div>
    <div class="row-between">
      <button class="btn btn-muted" onclick="sfxClick();closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveNewAuctionPlayer()">➕ Add to Pool</button>
    </div>
  `);
}

function saveNewAuctionPlayer() {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  let name = (document.getElementById('aucNewName').value || '').trim();
  if (!name) { alert('Enter a player name!'); return; }
  const role = document.getElementById('aucNewRole').value;
  const style = document.getElementById('aucNewStyle').value;
  const baseSel = document.getElementById('aucNewBase').value;
  const baseLakhs = baseSel === 'custom'
    ? Math.max(20, Math.round(Number(document.getElementById('aucNewBaseCust').value) || 50))
    : Number(baseSel);
  if (role === 'WK' && !name.includes('(wk)')) name += ' (wk)';

  const id = uid('aucP');
  state.players.push({
    id, name, teamId: 'POOL', archived: false, order: 99,
    customRole: role, customStyle: style, baseLakhs, history: []
  });
  a.addedPlayerIds.push(id);
  closeModal();
  saveState();
  render();
}

function removeAddedAuctionPlayer(pid) {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  a.addedPlayerIds = a.addedPlayerIds.filter(x => x !== pid);
  state.players = state.players.filter(p => p.id !== pid);
  saveState(); render();
}

/* ============================================================
   3. PAID RETENTION PHASE (USER-PRICED)
   ============================================================ */
function proceedFromAuctionSetup() {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  if (a.maxRetain === 0) {
    buildAuctionPoolAndEnterRoom();
  } else {
    a.step = 'retentions';
    retTeamId = state.teams[0].id;
    saveState(); render();
  }
}

function maxAffordableLakhs(a, tid, extraSlotsUsed = 1) {
  const curCount = (a.step === 'retentions' ? a.retentions[tid].length : a.squads[tid].length);
  const slotsStillNeeded = Math.max(0, MIN_SQUAD - (curCount + extraSlotsUsed));
  return Math.max(0, a.purseLakhs[tid] - slotsStillNeeded * MIN_RESERVE_L);
}

function openRetainPriceModal(tid, pid) {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  if (a.retentions[tid].length >= a.maxRetain) { alert(`${tid} already retained the maximum ${a.maxRetain} players!`); return; }
  const p = getPlayer(pid);
  const maxAff = maxAffordableLakhs(a, tid, 1);
  const defaultCr = a.retentions[tid].length === 0 ? 18 : a.retentions[tid].length === 1 ? 14 : a.retentions[tid].length === 2 ? 11 : 8;
  const initCr = Math.min(defaultCr, Math.floor(maxAff / 100));

  openModal(`
    <h3>🔒 Retain ${p.name} (${tid})</h3>
    <div class="muted" style="margin-bottom:8px">Purse Left: <strong>${fmtPrice(a.purseLakhs[tid])}</strong> · Max safe spend: <strong>${fmtPrice(maxAff)}</strong></div>
    <div class="slab-row">
      ${[18, 14, 11, 8, 6, 4].map(cr => `<button type="button" class="btn btn-sm btn-outline" onclick="document.getElementById('retCrInput').value=${cr}">₹${cr} Cr</button>`).join('')}
    </div>
    <div class="form-group">
      <label>Retention Value (in Crores — e.g., 14.5 for ₹14.50 Cr, 0.5 for ₹50 L)</label>
      <input id="retCrInput" type="number" step="0.25" min="0.2" max="${(maxAff / 100).toFixed(2)}" value="${initCr}">
    </div>
    <div class="row-between">
      <button class="btn btn-muted" onclick="sfxClick();closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="confirmRetainPlayer('${tid}','${pid}')">🔒 Confirm Retention</button>
    </div>
  `);
}

function confirmRetainPlayer(tid, pid) {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  const cr = parseFloat(document.getElementById('retCrInput').value);
  const priceL = Math.round(cr * 100);
  if (isNaN(priceL) || priceL < 20) { alert('Minimum retention price is ₹0.20 Cr (₹20 L).'); return; }
  const maxAff = maxAffordableLakhs(a, tid, 1);
  if (priceL > maxAff) { alert(`Exceeds safe purse limit (${fmtPrice(maxAff)}) to still afford an 11-player squad!`); return; }

  a.retentions[tid].push({ pid, price: priceL });
  a.purseLakhs[tid] -= priceL;
  closeModal(); saveState(); render();
}

function releaseRetainedPlayer(tid, pid) {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  const rec = a.retentions[tid].find(x => x.pid === pid);
  if (!rec) return;
  a.retentions[tid] = a.retentions[tid].filter(x => x.pid !== pid);
  a.purseLakhs[tid] += rec.price;
  saveState(); render();
}

/* ============================================================
   4. BUILD AUCTION POOL & AI VALUATION ENGINE
   ============================================================ */
function estimatePlayerMetrics(pid, statsMap) {
  const p = getPlayer(pid);
  const st = statsMap[pid] || { mvp: 0, runs: 0, wkts: 0, m: 0 };
  const role = inferPlayerRole(p);
  const isCap = p.name.includes('(C)');
  const isStar = st.mvp >= 120 || isCap || AGGRESSIVE_LIST.includes(cleanName(p.name)) || CALM_LIST.includes(cleanName(p.name));

  let baseL = p.baseLakhs;
  if (!baseL) {
    if (isCap || st.mvp >= 160) baseL = 200;       // ₹2 Cr Marquee
    else if (st.mvp >= 80 || isStar) baseL = 100;  // ₹1 Cr
    else if (st.mvp >= 30 || st.m >= 2) baseL = 50;// ₹50 L
    else baseL = 30;                               // ₹30 L
  }

  let set = role === 'WK' ? 'Wicketkeepers' : role === 'AR' ? 'All-Rounders' : role === 'BOWL' ? 'Bowlers' : 'Batters';
  if (baseL >= 200 || isCap || st.mvp >= 170) set = 'Marquee';

  // Realistic market value in Lakhs (₹50 L to ₹18 Cr range)
  const rawVal = Math.round((baseL * 2.1 + st.mvp * 3.8 + (isCap ? 250 : 0) + (role === 'AR' ? 120 : 0)) / 25) * 25;
  const fairValueL = Math.max(baseL, Math.min(1850, rawVal));
  return { role, baseL, set, fairValueL };
}

function buildAuctionPoolAndEnterRoom() {
  const a = state.activeAuction; if (!a) return;
  const retainedSet = new Set();
  state.teams.forEach(t => {
    a.squads[t.id] = [];
    (a.retentions[t.id] || []).forEach(r => {
      retainedSet.add(r.pid);
      a.squads[t.id].push({ pid: r.pid, price: r.price, via: 'Retained' });
    });
  });

  const statsMap = {};
  aggregatePlayerStats('all').forEach(s => { statsMap[s.id] = s; });

  const setOrder = { Marquee: 0, Batters: 1, Wicketkeepers: 2, 'All-Rounders': 3, Bowlers: 4 };
  const pool = [];
  state.players.filter(p => !p.archived && !retainedSet.has(p.id)).forEach(p => {
    const meta = estimatePlayerMetrics(p.id, statsMap);
    pool.push({
      pid: p.id, role: meta.role, set: meta.set,
      baseLakhs: meta.baseL, fairValueL: meta.fairValueL,
      prevTeamId: a.prevTeams[p.id] || null,
      status: 'pending', soldTo: null, soldPrice: 0, via: null
    });
  });

  pool.sort((x, y) => (setOrder[x.set] - setOrder[y.set]) || (y.fairValueL - x.fairValueL));
  a.pool = pool;
  a.step = 'room';
  a.saleHistory = [];
  loadNextPendingLot(0);
  saveState();
  render();
}

function computeAICeilingsForLot(a, item) {
  const ceilings = {};
  state.teams.forEach(t => {
    const sq = a.squads[t.id] || [];
    if (sq.length >= MAX_SQUAD) { ceilings[t.id] = 0; return; }
    const maxAff = maxAffordableLakhs(a, t.id, 1);
    if (maxAff < item.baseLakhs) { ceilings[t.id] = 0; return; }

    // Count existing roles in squad
    const roleCnt = { BAT: 0, WK: 0, AR: 0, BOWL: 0 };
    sq.forEach(s => { const r = inferPlayerRole(getPlayer(s.pid)); roleCnt[r]++; });

    let needMult = 1.0;
    if (item.role === 'WK') needMult = roleCnt.WK === 0 ? 1.25 : roleCnt.WK === 1 ? 0.85 : 0.45;
    else if (item.role === 'BOWL') needMult = roleCnt.BOWL < 4 ? 1.2 : roleCnt.BOWL >= 6 ? 0.55 : 0.9;
    else if (item.role === 'AR') needMult = roleCnt.AR < 3 ? 1.22 : 0.8;
    else needMult = roleCnt.BAT < 4 ? 1.15 : roleCnt.BAT >= 6 ? 0.6 : 0.9;

    const purseFactor = Math.max(0.55, Math.min(1.25, a.purseLakhs[t.id] / 7500));
    const jitter = 0.72 + Math.random() * 0.56;
    const raw = item.fairValueL * needMult * purseFactor * jitter;
    // Only ~60% of teams actively want any single player
    const interested = Math.random() < (sq.length < 6 ? 0.75 : 0.55) || (sq.length < MIN_SQUAD && item.baseLakhs <= 50);
    const rounded = Math.round(raw / 25) * 25;
    ceilings[t.id] = interested ? Math.min(maxAff, Math.max(item.baseLakhs, rounded)) : 0;
  });
  return ceilings;
}

function loadLotByIndex(idx) {
  stopAucAiTimer();
  const a = state.activeAuction; if (!a) return;
  if (idx < 0 || idx >= a.pool.length) { a.curLotIdx = -1; a.lot = null; return; }
  a.curLotIdx = idx;
  const item = a.pool[idx];
  a.lot = {
    curBid: item.baseLakhs,
    curBidder: null,
    bidHistory: [],
    optedOut: [],
    aiCeilings: computeAICeilingsForLot(a, item),
    rtmPending: null
  };
}

function loadNextPendingLot(startIdx = 0) {
  const a = state.activeAuction; if (!a) return;
  let idx = a.pool.findIndex((x, i) => i >= startIdx && x.status === 'pending');
  if (idx === -1) idx = a.pool.findIndex(x => x.status === 'pending');
  if (idx === -1) { a.curLotIdx = -1; a.lot = null; return; }
  loadLotByIndex(idx);
}

/* ============================================================
   5. LIVE BIDDING, AI ENGINE, UNDO, PULL-OUT & RTM FLOW
   ============================================================ */
function getNextBidAmount(lot, item) {
  if (!lot.curBidder) return item.baseLakhs;
  return lot.curBid + getBidStep(lot.curBid);
}

function canTeamBid(a, tid, nextBidL) {
  if (!a || !a.lot) return false;
  if (a.lot.curBidder === tid) return false;
  if (a.lot.optedOut.includes(tid)) return false;
  if ((a.squads[tid] || []).length >= MAX_SQUAD) return false;
  return maxAffordableLakhs(a, tid, 1) >= nextBidL;
}

function placeAuctionBid(tid, isAI = false) {
  const a = state.activeAuction; if (!a || !a.lot || a.curLotIdx < 0) return false;
  const item = a.pool[a.curLotIdx];
  const nextBid = getNextBidAmount(a.lot, item);
  if (!canTeamBid(a, tid, nextBid)) return false;
  if (!isAI) stopAucAiTimer();

  a.lot.bidHistory.push({ teamId: tid, bid: nextBid, isAI });
  a.lot.curBid = nextBid;
  a.lot.curBidder = tid;
  if (isAI) playTone(680, 0.05, 'triangle', 0.06); else sfxClick();
  saveState(); render();
  return true;
}

function stepAIBid(silentIfNone = false) {
  const a = state.activeAuction;
  if (!a || !a.aiEnabled || !a.lot || a.curLotIdx < 0) { stopAucAiTimer(); return false; }
  const item = a.pool[a.curLotIdx];
  const nextBid = getNextBidAmount(a.lot, item);
  const cands = state.teams.map(t => t.id).filter(tid =>
    canTeamBid(a, tid, nextBid) && (a.lot.aiCeilings[tid] || 0) >= nextBid
  );
  if (!cands.length) {
    stopAucAiTimer();
    if (!silentIfNone) {
      sfxTimeout();
      triggerFlash(a.lot.curBidder ? `🔨 AI Settled!<div style="font-size:14px;margin-top:4px">${a.lot.curBidder} leads at ${fmtPrice(a.lot.curBid)}</div>` : '❌ No AI Takers', 'f-mile');
      render();
    }
    return false;
  }
  // Pick among eager AI bidders (slightly preferring highest ceiling)
  cands.sort((x, y) => (a.lot.aiCeilings[y] - a.lot.aiCeilings[x]) + (Math.random() - 0.5) * 150);
  return placeAuctionBid(cands[0], true);
}

function toggleAutoAIBidding() {
  sfxClick();
  const a = state.activeAuction;
  if (!a || !a.aiEnabled) return;
  if (aucAiTimer) { stopAucAiTimer(); render(); return; }
  if (!stepAIBid(false)) return;
  aucAiTimer = setInterval(() => {
    const ok = stepAIBid(false);
    if (!ok) { stopAucAiTimer(); render(); }
  }, 650);
  render();
}

function toggleAuctionAI() {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  a.aiEnabled = !a.aiEnabled;
  if (!a.aiEnabled) stopAucAiTimer();
  saveState(); render();
}

function toggleOptOutTeam(tid) {
  sfxClick();
  const a = state.activeAuction; if (!a || !a.lot) return;
  if (a.lot.optedOut.includes(tid)) a.lot.optedOut = a.lot.optedOut.filter(x => x !== tid);
  else a.lot.optedOut.push(tid);
  saveState(); render();
}

function undoAuctionBid() {
  sfxClick();
  stopAucAiTimer();
  const a = state.activeAuction; if (!a || !a.lot || !a.lot.bidHistory.length) return;
  const item = a.pool[a.curLotIdx];
  a.lot.bidHistory.pop();
  const prev = a.lot.bidHistory[a.lot.bidHistory.length - 1];
  if (prev) { a.lot.curBid = prev.bid; a.lot.curBidder = prev.teamId; }
  else { a.lot.curBid = item.baseLakhs; a.lot.curBidder = null; }
  saveState(); render();
}

function editLotBasePrice() {
  sfxClick();
  const a = state.activeAuction; if (!a || !a.lot || a.lot.curBidder) return;
  const item = a.pool[a.curLotIdx];
  const val = prompt('Enter new Base Price in Lakhs (e.g., 50 = ₹50 L, 200 = ₹2 Cr):', String(item.baseLakhs));
  if (val === null) return;
  const n = Math.max(20, Math.round(Number(val) || item.baseLakhs));
  item.baseLakhs = n;
  a.lot.curBid = n;
  a.lot.aiCeilings = computeAICeilingsForLot(a, item);
  saveState(); render();
}

/* Hammer SOLD -> Checks RTM Eligibility first! */
function hammerSold() {
  sfxClick();
  stopAucAiTimer();
  const a = state.activeAuction; if (!a || !a.lot || a.curLotIdx < 0) return;
  if (!a.lot.curBidder) { alert('No team has placed a bid yet! Tap a team paddle, run AI, or mark Unsold.'); return; }
  const item = a.pool[a.curLotIdx];
  const winTeam = a.lot.curBidder;
  const priceL = a.lot.curBid;

  // Check RTM eligibility for player's previous franchise
  const prevT = item.prevTeamId;
  const rtmEligible = prevT && prevT !== winTeam
    && (a.rtmLeft[prevT] || 0) > 0
    && (a.squads[prevT] || []).length < MAX_SQUAD
    && maxAffordableLakhs(a, prevT, 1) >= priceL;

  if (rtmEligible) {
    openRTMModal(a.curLotIdx, prevT, winTeam, priceL);
    return;
  }
  finalizePlayerSale(a.curLotIdx, winTeam, priceL, 'Bought', null);
}

function openRTMModal(poolIdx, rtmTeam, winTeam, bidL) {
  const a = state.activeAuction, item = a.pool[poolIdx], p = getPlayer(item.pid);
  const maxWinHike = maxAffordableLakhs(a, winTeam, 1);
  const maxRtmAff = maxAffordableLakhs(a, rtmTeam, 1);
  openModal(`
    <div style="text-align:center;margin-bottom:8px"><span class="sponsor-pill" style="background:linear-gradient(90deg,#ef6c00,#6a1b9a)">🃏 RIGHT TO MATCH (RTM)</span></div>
    <h3 style="text-align:center">${p.name}</h3>
    <div class="intel-box">
      <div class="row">Winning Bid: <strong>${winTeam}</strong> at <strong>${fmtPrice(bidL)}</strong></div>
      <div class="row">Former Team: <strong>${rtmTeam}</strong> (${a.rtmLeft[rtmTeam]} RTM left · Purse ${fmtPrice(a.purseLakhs[rtmTeam])})</div>
    </div>
    <div class="form-group">
      <label>Optional ${winTeam} Final Counter-Hike (in Cr, leave as ${(bidL / 100).toFixed(2)} for direct match)</label>
      <input id="rtmHikeCr" type="number" step="0.25" min="${(bidL / 100).toFixed(2)}" max="${(maxWinHike / 100).toFixed(2)}" value="${(bidL / 100).toFixed(2)}">
      <div class="muted" style="margin-top:3px">${rtmTeam} max safe spend: ${fmtPrice(maxRtmAff)}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <button class="btn btn-primary" onclick="resolveRTM(${poolIdx},'${rtmTeam}','${winTeam}',true)">🃏 Use RTM → Sold to ${rtmTeam}</button>
      <button class="btn btn-outline" onclick="resolveRTM(${poolIdx},'${rtmTeam}','${winTeam}',false)">❌ Decline RTM → Sold to ${winTeam}</button>
    </div>
  `);
}

function resolveRTM(poolIdx, rtmTeam, winTeam, useRtm) {
  sfxClick();
  const a = state.activeAuction;
  const hikeL = Math.max(a.lot.curBid, Math.round((parseFloat(document.getElementById('rtmHikeCr').value) || 0) * 100));
  if (useRtm) {
    if (hikeL > maxAffordableLakhs(a, rtmTeam, 1)) {
      alert(`${rtmTeam} cannot safely afford ${fmtPrice(hikeL)}! Decline RTM or lower the hike.`);
      return;
    }
    closeModal();
    finalizePlayerSale(poolIdx, rtmTeam, hikeL, 'RTM', rtmTeam);
  } else {
    const finalPrice = Math.min(hikeL, maxAffordableLakhs(a, winTeam, 1));
    closeModal();
    finalizePlayerSale(poolIdx, winTeam, finalPrice, 'Bought', null);
  }
}

function finalizePlayerSale(poolIdx, teamId, priceL, via, rtmUsedBy) {
  const a = state.activeAuction; if (!a) return;
  const item = a.pool[poolIdx];
  a.saleHistory.push({
    poolIdx, pid: item.pid, teamId, price: priceL, via, rtmUsedBy,
    prevLot: a.lot ? JSON.parse(JSON.stringify(a.lot)) : null
  });
  item.status = 'sold';
  item.soldTo = teamId;
  item.soldPrice = priceL;
  item.via = via;
  a.purseLakhs[teamId] -= priceL;
  a.squads[teamId].push({ pid: item.pid, price: priceL, via });
  if (rtmUsedBy) a.rtmLeft[rtmUsedBy] = Math.max(0, (a.rtmLeft[rtmUsedBy] || 0) - 1);

  sfxBoundary(priceL >= 1000);
  triggerFlash(`${via === 'RTM' ? '🃏 RTM SOLD!' : '🔨 SOLD!'}<div style="font-size:14px;margin-top:4px">${cleanName(getPlayer(item.pid).name)} → ${teamId} (${fmtPrice(priceL)})</div>`, via === 'RTM' ? 'f-mile' : 'f-six');
  loadNextPendingLot(poolIdx + 1);
  saveState(); render();
}

function markLotUnsold() {
  sfxClick();
  stopAucAiTimer();
  const a = state.activeAuction; if (!a || a.curLotIdx < 0) return;
  const item = a.pool[a.curLotIdx];
  item.status = 'unsold';
  triggerFlash(`❌ UNSOLD<div style="font-size:14px;margin-top:4px">${cleanName(getPlayer(item.pid).name)}</div>`, 'f-wicket');
  loadNextPendingLot(a.curLotIdx + 1);
  saveState(); render();
}

function undoLastAuctionSale() {
  sfxClick();
  stopAucAiTimer();
  const a = state.activeAuction;
  if (!a || !a.saleHistory || !a.saleHistory.length) { alert('No completed sales to undo yet.'); return; }
  const last = a.saleHistory.pop();
  const item = a.pool[last.poolIdx];
  item.status = 'pending';
  item.soldTo = null;
  item.soldPrice = 0;
  item.via = null;
  a.purseLakhs[last.teamId] += last.price;
  a.squads[last.teamId] = a.squads[last.teamId].filter(x => x.pid !== last.pid);
  if (last.rtmUsedBy) a.rtmLeft[last.rtmUsedBy] = (a.rtmLeft[last.rtmUsedBy] || 0) + 1;

  a.curLotIdx = last.poolIdx;
  a.lot = last.prevLot || { curBid: item.baseLakhs, curBidder: null, bidHistory: [], optedOut: [], aiCeilings: computeAICeilingsForLot(a, item), rtmPending: null };
  saveState(); render();
}

function openDirectAssignModal() {
  sfxClick();
  stopAucAiTimer();
  const a = state.activeAuction; if (!a || a.curLotIdx < 0) return;
  const item = a.pool[a.curLotIdx], p = getPlayer(item.pid);
  const availTeams = state.teams.filter(t => (a.squads[t.id] || []).length < MAX_SQUAD);
  openModal(`
    <h3>✏️ Direct Price & Team Assign</h3>
    <div class="muted" style="margin-bottom:10px">Assign <strong>${p.name}</strong> directly to any franchise:</div>
    <div class="form-group">
      <label>Select Team</label>
      <select id="daTeam">${availTeams.map(t => `<option value="${t.id}">${t.short} (Purse ${fmtPrice(a.purseLakhs[t.id])} · ${a.squads[t.id].length}/${MAX_SQUAD})</option>`).join('')}</select>
    </div>
    <div class="form-group">
      <label>Exact Price (in Crores — e.g. 2.5 for ₹2.50 Cr, 0.5 for ₹50 L)</label>
      <input id="daCr" type="number" step="0.1" min="0.2" value="${((a.lot.curBid || item.baseLakhs) / 100).toFixed(2)}">
    </div>
    <div class="row-between">
      <button class="btn btn-muted" onclick="sfxClick();closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="confirmDirectAssign()">🔨 Assign Now</button>
    </div>
  `);
}

function confirmDirectAssign() {
  sfxClick();
  const a = state.activeAuction;
  const tid = document.getElementById('daTeam').value;
  const priceL = Math.round((parseFloat(document.getElementById('daCr').value) || 0) * 100);
  if (priceL < 20) { alert('Minimum price is ₹0.20 Cr (₹20 L).'); return; }
  if (priceL > maxAffordableLakhs(a, tid, 1)) { alert(`${tid} cannot safely afford ${fmtPrice(priceL)}!`); return; }
  closeModal();
  finalizePlayerSale(a.curLotIdx, tid, priceL, 'Bought', null);
}

function bringUnsoldBack() {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  let cnt = 0;
  a.pool.forEach(x => { if (x.status === 'unsold') { x.status = 'pending'; x.baseLakhs = Math.min(x.baseLakhs, 50); cnt++; } });
  if (!cnt) { alert('No unsold players right now!'); return; }
  loadNextPendingLot(0);
  saveState(); render();
}

function autoCompleteRemainingAuction() {
  sfxClick();
  stopAucAiTimer();
  const a = state.activeAuction; if (!a) return;
  if (!confirm('Let AI auto-sim all remaining lots to fill squads up to 12–14 players? (You can still review before launching the season.)')) return;

  // Include unsold players if needed so every team reaches at least 12
  a.pool.forEach(x => { if (x.status === 'unsold') x.status = 'pending'; });
  a.pool.forEach((item, idx) => {
    if (item.status !== 'pending') return;
    const ceilings = computeAICeilingsForLot(a, item);
    const contenders = state.teams.map(t => t.id)
      .filter(tid => (a.squads[tid] || []).length < 13 && maxAffordableLakhs(a, tid, 1) >= item.baseLakhs && (ceilings[tid] || 0) >= item.baseLakhs)
      .sort((x, y) => ceilings[y] - ceilings[x]);

    if (contenders.length) {
      const winner = contenders[0];
      const secondC = contenders[1] ? ceilings[contenders[1]] : item.baseLakhs;
      const step = secondC < 100 ? 10 : 25;
      const finalP = Math.min(maxAffordableLakhs(a, winner, 1), Math.max(item.baseLakhs, Math.min(ceilings[winner], secondC + (contenders[1] ? step : 0))));
      item.status = 'sold'; item.soldTo = winner; item.soldPrice = finalP; item.via = 'Bought';
      a.purseLakhs[winner] -= finalP;
      a.squads[winner].push({ pid: item.pid, price: finalP, via: 'Bought' });
    } else {
      // Force-fill any team still under MIN_SQUAD at base price
      const needy = state.teams.map(t => t.id)
        .filter(tid => (a.squads[tid] || []).length < MIN_SQUAD && a.purseLakhs[tid] >= Math.min(item.baseLakhs, 20))
        .sort((x, y) => a.squads[x].length - a.squads[y].length);
      if (needy.length) {
        const w = needy[0];
        const pL = Math.min(item.baseLakhs, maxAffordableLakhs(a, w, 1) || 20);
        item.status = 'sold'; item.soldTo = w; item.soldPrice = pL; item.via = 'Bought';
        a.purseLakhs[w] -= pL;
        a.squads[w].push({ pid: item.pid, price: pL, via: 'Bought' });
      } else {
        item.status = 'unsold';
      }
    }
  });
  a.step = 'summary';
  a.curLotIdx = -1; a.lot = null;
  saveState(); render();
}

function goToAuctionSummary() {
  sfxClick();
  stopAucAiTimer();
  const a = state.activeAuction; if (!a) return;
  a.step = 'summary';
  saveState(); render();
}

function commitAuctionAndLaunchSchedule() {
  sfxClick();
  const a = state.activeAuction; if (!a) return;
  const shortTeams = state.teams.filter(t => (a.squads[t.id] || []).length < MIN_SQUAD);
  if (shortTeams.length) {
    alert(`These teams need at least ${MIN_SQUAD} players: ${shortTeams.map(t => `${t.short} (${a.squads[t.id].length})`).join(', ')}. Use "Auto-Complete Remaining" or go back to the Auction Room.`);
    return;
  }

  ensureBaselineHistory();
  const seasonName = 'Season ' + a.seasonNum;
  const assignedIds = new Set();

  state.teams.forEach(t => {
    const sq = a.squads[t.id] || [];
    // Order batters/WK first, then AR, then bowlers for smart default Playing XI
    const rOrd = { BAT: 0, WK: 1, AR: 2, BOWL: 3 };
    sq.sort((x, y) => (rOrd[inferPlayerRole(getPlayer(x.pid))] - rOrd[inferPlayerRole(getPlayer(y.pid))]) || (y.price - x.price));
    sq.forEach((entry, idx) => {
      const p = getPlayer(entry.pid);
      if (!p) return;
      assignedIds.add(p.id);
      p.teamId = t.id;
      p.archived = false;
      p.order = idx;
      p.lastPriceLakhs = entry.price;
      if (!Array.isArray(p.history)) p.history = [];
      p.history.push({ season: seasonName, teamId: t.id, priceLakhs: entry.price, via: entry.via });
    });
  });

  // Unsold players move to POOL (archived = false, teamId = 'POOL') so career stats stay searchable
  state.players.forEach(p => {
    if (!p.archived && !assignedIds.has(p.id)) {
      p.teamId = 'POOL';
    }
  });

  state.activeAuction = null;
  saveState();
  _origCreateNewSeasonAuc(); // Opens Format + Group A/B + Match #1 selector immediately!
}

/* ============================================================
   6. AUCTION UI RENDERER
   ============================================================ */
function renderAuctionPage(el) {
  const a = state.activeAuction;
  if (!a) { navigate('home', {}, false); return; }
  const tier = AUCTION_TIERS[a.tierKey];
  document.getElementById('headerTitle').textContent = `S${a.seasonNum} ${tier.name}`;

  if (a.step === 'setup') {
    const added = a.addedPlayerIds.map(id => getPlayer(id));
    el.innerHTML = `
      <div class="auc-hero">
        <div style="font-size:11px;opacity:0.85;font-weight:800;text-transform:uppercase">PRE-AUCTION CONTROL ROOM · SEASON ${a.seasonNum}</div>
        <div style="font-size:22px;font-weight:900;margin:4px 0">🔨 ${tier.name}</div>
        <div style="font-size:12px;opacity:0.92">Purse: <strong>₹120 Cr</strong> · Max Retentions: <strong>${a.maxRetain}</strong> · RTM Cards: <strong>${a.rtmPerTeam}/team</strong></div>
      </div>

      <div class="card">
        <div class="card-title">1. Auction Type (Auto-selected for Season ${a.seasonNum})</div>
        <div class="form-group" style="margin-bottom:6px">
          <select onchange="setAuctionTier(this.value)">
            ${Object.entries(AUCTION_TIERS).map(([k, v]) => `<option value="${k}" ${a.tierKey === k ? 'selected' : ''}>${v.name} (Retain ${v.maxRetain} · ${v.rtm} RTM)</option>`).join('')}
          </select>
        </div>
        <div class="intel-box" style="margin-bottom:0">${tier.desc}<div class="muted" style="margin-top:4px">Bid Steps: <strong>₹10 L</strong> under ₹1 Cr · <strong>₹25 L (0.25 Cr)</strong> at ₹1 Cr+</div></div>
      </div>

      <div class="card">
        <div class="card-title">
          <span>2. Add New Players Before Auction (${added.length} added)</span>
          <button class="btn btn-primary btn-sm" onclick="openAddAuctionPlayerModal()">+ Add Player</button>
        </div>
        ${added.length ? added.map(p => `
          <div class="drag-item">
            <div><strong>${p.name}</strong> <span class="badge b-blue">${roleLabel(p.customRole)}</span> <span class="muted">${p.customStyle} · Base ${fmtPrice(p.baseLakhs)}</span></div>
            <button class="btn btn-sm btn-muted" onclick="removeAddedAuctionPlayer('${p.id}')">🗑️</button>
          </div>
        `).join('') : '<div class="muted">Optional: Add fresh overseas or domestic stars with their role, batting style, and base price before retentions begin.</div>'}
      </div>

      <div style="display:flex;flex-direction:column;gap:8px">
        <button class="btn btn-primary" onclick="proceedFromAuctionSetup()">${a.maxRetain > 0 ? '🔒 Next: Paid Retentions →' : '🔨 Enter Mega Plus Auction Room →'}</button>
        <div class="grid-2">
          <button class="btn btn-outline btn-sm" onclick="skipAuctionToSchedule()">⏭️ Skip Auction</button>
          <button class="btn btn-muted btn-sm" onclick="cancelAuction()">✕ Cancel</button>
        </div>
      </div>
    `;
    return;
  }

  if (a.step === 'retentions') {
    const teamPlayers = state.players.filter(p => !p.archived && a.prevTeams[p.id] === retTeamId).sort((x, y) => x.order - y.order);
    const rets = a.retentions[retTeamId] || [];
    const retIds = new Set(rets.map(r => r.pid));
    const totalRetained = state.teams.reduce((sum, t) => sum + (a.retentions[t.id] || []).length, 0);

    el.innerHTML = `
      <div class="card" style="padding:10px">
        <div class="row-between" style="margin-bottom:6px">
          <strong>🔒 Paid Retentions (Max ${a.maxRetain}/team)</strong>
          <span class="badge b-green">${totalRetained} Retained Total</span>
        </div>
        <div class="tabs" style="margin-bottom:0">
          ${state.teams.map(t => `<button class="tab ${t.id === retTeamId ? 'active' : ''}" onclick="sfxClick();retTeamId='${t.id}';render()">${t.short} (${(a.retentions[t.id] || []).length}/${a.maxRetain})</button>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="row-between" style="margin-bottom:8px">
          <span class="pill-team"><span class="dot" style="background:${getTeam(retTeamId).color}"></span>${getTeam(retTeamId).name}</span>
          <strong style="color:var(--green)">Purse: ${fmtPrice(a.purseLakhs[retTeamId])}</strong>
        </div>
        ${teamPlayers.map(p => {
          const rObj = rets.find(x => x.pid === p.id);
          return `<div class="drag-item" style="${rObj ? 'background:var(--green-light);border-color:var(--green)' : ''}">
            <div>
              <strong>${p.name}</strong> <span class="badge b-gray">${inferPlayerRole(p)}</span>
              ${rObj ? `<div class="muted" style="color:var(--green);font-weight:700">Retained for ${fmtPrice(rObj.price)}</div>` : ''}
            </div>
            ${rObj
              ? `<button class="btn btn-sm btn-danger" onclick="releaseRetainedPlayer('${retTeamId}','${p.id}')">Release</button>`
              : `<button class="btn btn-sm btn-outline" ${rets.length >= a.maxRetain ? 'disabled style="opacity:0.45"' : ''} onclick="openRetainPriceModal('${retTeamId}','${p.id}')">🔒 Retain</button>`}
          </div>`;
        }).join('')}
      </div>

      <div style="display:flex;flex-direction:column;gap:8px">
        <button class="btn btn-primary" onclick="if(confirm('Lock all retentions and open the Live Auction Room?'))buildAuctionPoolAndEnterRoom()">🔨 Lock Retentions & Enter Auction Room →</button>
        <button class="btn btn-muted btn-sm" onclick="sfxClick();a=state.activeAuction;a.step='setup';saveState();render()">← Back to Setup / Add Players</button>
      </div>
    `;
    return;
  }

  if (a.step === 'room') {
    const pendingCnt = a.pool.filter(x => x.status === 'pending').length;
    const soldCnt = a.pool.filter(x => x.status === 'sold').length;
    const unsoldCnt = a.pool.filter(x => x.status === 'unsold').length;

    let body = '';
    if (aucTab === 'block') {
      if (a.curLotIdx < 0 || !a.lot) {
        body = `
          <div class="card" style="text-align:center;padding:22px">
            <div style="font-size:36px">🔨</div>
            <h3 style="margin:6px 0">Current Set Complete!</h3>
            <div class="muted" style="margin-bottom:14px">Sold: <strong>${soldCnt}</strong> · Unsold: <strong>${unsoldCnt}</strong></div>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${unsoldCnt > 0 ? `<button class="btn btn-outline" onclick="bringUnsoldBack()">⚡ Bring ${unsoldCnt} Unsold Back (Accelerated Round)</button>` : ''}
              <button class="btn btn-primary" onclick="goToAuctionSummary()">✅ Review Final Squads & Launch →</button>
            </div>
          </div>`;
      } else {
        const item = a.pool[a.curLotIdx];
        const p = getPlayer(item.pid);
        const prof = computeDetailedPlayerProfile(p.id, 'all');
        const nextBid = getNextBidAmount(a.lot, item);
        const prevRtmReady = item.prevTeamId && (a.rtmLeft[item.prevTeamId] || 0) > 0;

        body = `
          <div class="auc-hero">
            <div class="row-between" style="font-size:11px;opacity:0.9;margin-bottom:6px">
              <span>SET: <strong>${item.set.toUpperCase()}</strong> · ${pendingCnt} left</span>
              <span>Base: <strong>${fmtPrice(item.baseLakhs)}</strong> ${!a.lot.curBidder ? `<button class="btn btn-sm btn-accent" style="padding:1px 6px;font-size:10px;margin-left:4px" onclick="editLotBasePrice()">✏️</button>` : ''}</span>
            </div>
            <div style="font-size:21px;font-weight:900">${speakName(p.name, 'full')}</div>
            <div style="font-size:12px;opacity:0.92;margin:3px 0 8px">
              <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff">${roleLabel(item.role)}</span>
              <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;margin-left:4px">${getPersonality(p.name)}</span>
              ${item.prevTeamId ? `<span class="badge" style="background:${getTeam(item.prevTeamId).color};color:#fff;margin-left:4px">Prev: ${item.prevTeamId}${prevRtmReady ? ' 🃏RTM' : ''}</span>` : '<span class="badge b-orange" style="margin-left:4px">NEW</span>'}
            </div>
            <div style="font-size:11.5px;opacity:0.88;margin-bottom:10px">Career: ${prof.matches}M · ${prof.runs} runs · ${prof.wkts} wkts · ⭐ ${prof.mvp} MVP</div>
            <div class="row-between" style="background:rgba(0,0,0,0.25);padding:10px;border-radius:10px">
              <div>
                <div style="font-size:10px;opacity:0.8;text-transform:uppercase">${a.lot.curBidder ? 'CURRENT BID' : 'OPENING BID'}</div>
                <div class="auc-bid-big">${fmtPrice(a.lot.curBid)}</div>
              </div>
              <div style="text-align:right">
                <div style="font-size:10px;opacity:0.8;text-transform:uppercase">HIGHEST BIDDER</div>
                <div style="font-size:18px;font-weight:900">${a.lot.curBidder ? `${a.lot.curBidder}` : 'Waiting...'}</div>
                <div style="font-size:10.5px;opacity:0.85">Next step: +${fmtPrice(a.lot.curBidder ? getBidStep(a.lot.curBid) : 0)}</div>
              </div>
            </div>
          </div>

          <div class="card" style="padding:10px">
            <div class="row-between" style="margin-bottom:8px;flex-wrap:wrap">
              <div style="display:flex;gap:6px;align-items:center">
                <button class="btn btn-sm ${a.aiEnabled ? 'btn-primary' : 'btn-danger'}" onclick="toggleAuctionAI()">${a.aiEnabled ? '🤖 AI: ON' : '⏸️ AI: OFF'}</button>
                ${a.aiEnabled ? `<button class="btn btn-sm btn-outline" onclick="stepAIBid(false)">+1 AI Bid</button>` : ''}
                ${a.aiEnabled ? `<button class="btn btn-sm ${aucAiTimer ? 'btn-danger' : 'btn-accent'}" onclick="toggleAutoAIBidding()">${aucAiTimer ? '⏹ Stop AI' : '▶ Auto AI'}</button>` : ''}
              </div>
              <button class="btn btn-sm btn-muted" onclick="undoAuctionBid()" ${!a.lot.bidHistory.length ? 'disabled style="opacity:0.45"' : ''}>↩ Undo Bid</button>
            </div>

            <div class="muted" style="margin-bottom:6px">Tap a franchise to bid <strong>${fmtPrice(nextBid)}</strong> (tap <strong>×</strong> to pull team out of this lot):</div>
            <div class="paddle-grid">
              ${state.teams.map(t => {
                const sqLen = (a.squads[t.id] || []).length;
                const isLead = a.lot.curBidder === t.id;
                const isOut = a.lot.optedOut.includes(t.id);
                const ok = canTeamBid(a, t.id, nextBid);
                return `<div class="paddle ${isLead ? 'leading' : ''} ${isOut || (!ok && !isLead) ? 'out' : ''}" onclick="${ok ? `placeAuctionBid('${t.id}',false)` : ''}">
                  <div>
                    <div style="font-weight:800;font-size:13px"><span class="dot" style="background:${t.color}"></span> ${t.short} ${isLead ? '👑' : ''}</div>
                    <div class="muted" style="font-size:10.5px">${fmtPrice(a.purseLakhs[t.id])} · ${sqLen}/${MAX_SQUAD}${a.rtmLeft[t.id] ? ` · 🃏${a.rtmLeft[t.id]}` : ''}</div>
                  </div>
                  <button class="paddle-x" title="${isOut ? 'Re-enable team' : 'Pull out of lot'}" onclick="event.stopPropagation();toggleOptOutTeam('${t.id}')">${isOut ? '↺' : '×'}</button>
                </div>`;
              }).join('')}
            </div>

            <div class="grid-2" style="margin-top:10px">
              <button class="btn btn-primary" onclick="hammerSold()">🔨 SOLD${a.lot.curBidder ? ` (${a.lot.curBidder})` : ''}</button>
              <button class="btn btn-danger" onclick="markLotUnsold()">❌ UNSOLD</button>
            </div>
            <div class="grid-2" style="margin-top:6px">
              <button class="btn btn-outline btn-sm" onclick="openDirectAssignModal()">✏️ Direct Price Assign</button>
              <button class="btn btn-muted btn-sm" onclick="undoLastAuctionSale()" ${!a.saleHistory.length ? 'disabled style="opacity:0.45"' : ''}>↩ Undo Last Sale</button>
            </div>
          </div>
        `;
      }
    } else if (aucTab === 'squads') {
      body = state.teams.map(t => {
        const sq = a.squads[t.id] || [];
        return `<div class="card">
          <div class="row-between" style="margin-bottom:6px">
            <span class="pill-team"><span class="dot" style="background:${t.color}"></span>${t.short} (${sq.length}/${MAX_SQUAD})</span>
            <span><strong>${fmtPrice(a.purseLakhs[t.id])}</strong>${a.rtmLeft[t.id] ? ` · 🃏${a.rtmLeft[t.id]} RTM` : ''}</span>
          </div>
          ${sq.length ? sq.map(x => `<div class="row-between" style="font-size:12px;padding:3px 0;border-bottom:1px solid var(--border)"><span>${getPlayer(x.pid).name} <span class="badge b-gray" style="font-size:9px">${inferPlayerRole(getPlayer(x.pid))}</span></span><span><strong>${fmtPrice(x.price)}</strong> <span class="muted">(${x.via})</span></span></div>`).join('') : '<div class="muted">No players yet</div>'}
        </div>`;
      }).join('');
    } else {
      body = `
        <div class="card">
          <div class="card-title"><span>Auction Pool (${a.pool.length})</span><span class="muted">Tap Pending/Unsold to bring up next</span></div>
          ${a.pool.map((x, idx) => `
            <div class="drag-item" style="${idx === a.curLotIdx ? 'border-color:var(--green);background:var(--green-light)' : ''}">
              <div>
                <strong>${getPlayer(x.pid).name}</strong> <span class="badge b-gray">${x.role}</span>
                <div class="muted" style="font-size:10.5px">${x.set} · Base ${fmtPrice(x.baseLakhs)}${x.status === 'sold' ? ` · Sold to <strong>${x.soldTo}</strong> (${fmtPrice(x.soldPrice)})` : ''}</div>
              </div>
              ${x.status !== 'sold'
                ? `<button class="btn btn-sm btn-outline" onclick="sfxClick();x=state.activeAuction.pool[${idx}];x.status='pending';loadLotByIndex(${idx});aucTab='block';saveState();render()">Pick</button>`
                : `<span class="badge b-green">${x.soldTo}</span>`}
            </div>
          `).join('')}
        </div>`;
    }

    el.innerHTML = `
      <div class="tabs">
        <button class="tab ${aucTab === 'block' ? 'active' : ''}" onclick="sfxClick();aucTab='block';render()">🔨 Auction Block</button>
        <button class="tab ${aucTab === 'squads' ? 'active' : ''}" onclick="sfxClick();aucTab='squads';render()">👕 Squads & Purses</button>
        <button class="tab ${aucTab === 'pool' ? 'active' : ''}" onclick="sfxClick();aucTab='pool';render()">📋 Pool (${pendingCnt})</button>
      </div>
      ${body}
      <div class="card" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:space-between">
        <button class="btn btn-accent btn-sm" onclick="autoCompleteRemainingAuction()">🤖 Auto-Fill Remaining</button>
        <button class="btn btn-primary btn-sm" onclick="goToAuctionSummary()">✅ Finish Auction →</button>
      </div>
    `;
    return;
  }

  // Step 4: Summary & Confirm
  const topBuys = a.pool.filter(x => x.status === 'sold').sort((x, y) => y.soldPrice - x.soldPrice).slice(0, 5);
  const shortTeams = state.teams.filter(t => (a.squads[t.id] || []).length < MIN_SQUAD);
  el.innerHTML = `
    <div class="auc-hero">
      <div style="font-size:11px;opacity:0.85;font-weight:800">AUCTION COMPLETE · SEASON ${a.seasonNum}</div>
      <div style="font-size:21px;font-weight:900;margin:4px 0">🏆 Final Squads Review</div>
      <div style="font-size:12px;opacity:0.9">${shortTeams.length ? `⚠️ ${shortTeams.length} team(s) still need ${MIN_SQUAD} players.` : 'All 10 franchises are locked and ready for Season ' + a.seasonNum + '!'}</div>
    </div>
    ${topBuys.length ? `<div class="card"><div class="card-title">💰 Top 5 Most Expensive Buys</div>
      ${topBuys.map((x, i) => `<div class="row-between" style="padding:4px 0;border-bottom:1px solid var(--border)"><span><strong>#${i + 1} ${getPlayer(x.pid).name}</strong> → ${x.soldTo} (${x.via})</span><strong style="color:var(--green)">${fmtPrice(x.soldPrice)}</strong></div>`).join('')}
    </div>` : ''}
    <div class="card">
      <div class="card-title">Franchise Squad Counts & Remaining Purse</div>
      <table><thead><tr><th>Team</th><th class="num">Players</th><th class="num">Purse Left</th></tr></thead>
      <tbody>${state.teams.map(t => {
        const len = (a.squads[t.id] || []).length;
        return `<tr><td><span class="pill-team"><span class="dot" style="background:${t.color}"></span>${t.short}</span></td><td class="num"><strong style="color:${len < MIN_SQUAD ? 'var(--red)' : 'var(--green)'}">${len}/${MAX_SQUAD}</strong></td><td class="num">${fmtPrice(a.purseLakhs[t.id])}</td></tr>`;
      }).join('')}</tbody></table>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <button class="btn btn-primary" onclick="commitAuctionAndLaunchSchedule()">🏏 Confirm Squads & Pick Season ${a.seasonNum} Format →</button>
      <div class="grid-2">
        <button class="btn btn-outline btn-sm" onclick="sfxClick();state.activeAuction.step='room';aucTab='block';saveState();render()">← Back to Room</button>
        <button class="btn btn-accent btn-sm" onclick="autoCompleteRemainingAuction()">🤖 Auto-Fill Short Squads</button>
      </div>
    </div>
  `;
}

/* Hook Resume Auction Banner into Home & Auction Page into Router */
const _origRenderHomeAuc = renderHome;
renderHome = function(el) {
  _origRenderHomeAuc(el);
  if (state.activeAuction) {
    const a = state.activeAuction;
    const banner = document.createElement('div');
    banner.className = 'card row-between';
    banner.style.cssText = 'border:2px solid var(--orange);background:var(--green-light)';
    banner.innerHTML = `<div><strong>🔨 Season ${a.seasonNum} Auction In Progress</strong><div class="muted">${AUCTION_TIERS[a.tierKey].name} · Tap to resume</div></div><button class="btn btn-primary btn-sm" onclick="sfxClick();navigate('auction')">Resume</button>`;
    el.insertBefore(banner, el.firstChild);
  }
};

const _origRenderAuc = render;
render = function() {
  _origRenderAuc();
  if (route.page === 'auction') {
    renderAuctionPage(document.getElementById('app'));
  }
};

ensureBaselineHistory();
saveState();
render();
