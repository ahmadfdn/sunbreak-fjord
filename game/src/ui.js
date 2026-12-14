// DOM synchronization for top HUD, dock rail, specimen card, recent catch ticker, ledger & shop dialogs.

import { SPOTS, getSpotById, getTideForCast, getTimeForCast, getWeatherById } from './config.js';
import { SPECIES, getSpeciesById } from './species.js';
import { computeLedgerTotals, formatWeightKg } from './state.js';
import { LURES, REELS, RODS, getReelById, getRodById } from './tackle.js';
import { renderSpeciesPortrait } from './render-fish.js';

export function createUiController(handlers) {
  const els = {
    hudSpot: document.getElementById('hud-spot'),
    hudTime: document.getElementById('hud-time'),
    hudCasts: document.getElementById('hud-casts'),
    hudCaught: document.getElementById('hud-caught'),
    hudWeight: document.getElementById('hud-weight'),
    hudPurse: document.getElementById('hud-purse'),
    hudWorth: document.getElementById('hud-worth'),
    hudGear: document.getElementById('hud-gear'),
    btnLedger: document.getElementById('btn-ledger'),
    btnMute: document.getElementById('btn-mute'),
    lurePills: document.getElementById('lure-pills'),
    recentTicker: document.getElementById('recent-ticker'),
    tickerTotal: document.getElementById('ticker-total'),
    tickerList: document.getElementById('ticker-list'),
    catchCard: document.getElementById('catch-card'),
    specimenPortrait: document.getElementById('specimen-portrait'),
    specimenRarity: document.getElementById('specimen-rarity'),
    specimenName: document.getElementById('specimen-name'),
    specimenPlace: document.getElementById('specimen-place'),
    specimenWeight: document.getElementById('specimen-weight'),
    specimenLength: document.getElementById('specimen-length'),
    specimenValue: document.getElementById('specimen-value'),
    specimenNote: document.getElementById('specimen-note'),
    btnDismissCatch: document.getElementById('btn-dismiss-catch'),
    ledgerDialog: document.getElementById('ledger-dialog'),
    ledgerSubtitle: document.getElementById('ledger-subtitle'),
    ledgerAlmanac: document.getElementById('ledger-almanac-count'),
    lgCount: document.getElementById('lg-count'),
    lgWeight: document.getElementById('lg-weight'),
    lgGross: document.getElementById('lg-gross'),
    lgSpent: document.getElementById('lg-spent'),
    lgNet: document.getElementById('lg-net'),
    harborOrders: document.getElementById('harbor-orders'),
    ledgerTbody: document.getElementById('ledger-tbody'),
    btnSellHaul: document.getElementById('btn-sell-haul'),
    btnEndDay: document.getElementById('btn-end-day'),
    btnCloseLedger: document.getElementById('btn-close-ledger'),
    shopPurse: document.getElementById('shop-purse'),
    shopList: document.getElementById('shop-list'),
    shopTabs: Array.from(document.querySelectorAll('.shop-tab')),
    summaryDialog: document.getElementById('summary-dialog'),
    summaryTitle: document.getElementById('summary-title'),
    sumCount: document.getElementById('sum-count'),
    sumWeight: document.getElementById('sum-weight'),
    sumGross: document.getElementById('sum-gross'),
    sumSpent: document.getElementById('sum-spent'),
    sumNet: document.getElementById('sum-net'),
    sumPurse: document.getElementById('sum-purse'),
    summaryTrophyBox: document.getElementById('summary-trophy-box'),
    summaryPortrait: document.getElementById('summary-portrait'),
    sumBestName: document.getElementById('sum-best-name'),
    sumBestStats: document.getElementById('sum-best-stats'),
    sumAlmanac: document.getElementById('sum-almanac'),
    btnNextDay: document.getElementById('btn-next-day'),
    srStatus: document.getElementById('sr-status'),
  };

  let activeShopTab = 'spots';

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function makeThumb(sp, muted) {
    const thumb = el('canvas', 'ledger-mini-canvas');
    thumb.width = 88;
    thumb.height = 48;
    renderSpeciesPortrait(thumb, sp);
    if (muted) thumb.style.filter = 'grayscale(1) contrast(0.75) opacity(0.5)';
    return thumb;
  }

  // Fallback for browsers lacking <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype) && els.ledgerDialog) {
    let outside = false;
    const isOut = (e) => {
      const r = els.ledgerDialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    els.ledgerDialog.addEventListener('pointerdown', (e) => {
      outside = isOut(e);
    });
    els.ledgerDialog.addEventListener('pointerup', (e) => {
      if (outside && isOut(e)) handlers.onCloseLedger();
    });
  }

  els.btnLedger?.addEventListener('click', () => handlers.onOpenLedger());
  els.btnMute?.addEventListener('click', () => handlers.onToggleMute());
  els.btnDismissCatch?.addEventListener('click', () => handlers.onDismissCatch());
  els.btnCloseLedger?.addEventListener('click', () => handlers.onCloseLedger());
  els.btnSellHaul?.addEventListener('click', () => handlers.onSellHaul());
  els.btnEndDay?.addEventListener('click', () => handlers.onEndDay());
  els.btnNextDay?.addEventListener('click', () => handlers.onNextDay());

  els.ledgerDialog?.addEventListener('close', () => {
    handlers.onLedgerClosedNative();
  });

  for (const tabBtn of els.shopTabs) {
    tabBtn.addEventListener('click', () => {
      activeShopTab = tabBtn.dataset.tab || 'spots';
      for (const b of els.shopTabs) {
        const active = b === tabBtn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      }
      handlers.onRequestRender();
    });
  }

  function renderHud(state) {
    const totals = computeLedgerTotals(state);
    const spot = getSpotById(state.spotId);
    const timeObj = getTimeForCast(state.castIndex);
    const tideObj = getTideForCast(state.castIndex);
    const weather = getWeatherById(state.weatherId);
    const rod = getRodById(state.equippedRodId);
    const reel = getReelById(state.equippedReelId);

    els.hudSpot.textContent = spot.name;
    els.hudTime.textContent = `Day ${state.day} · ${timeObj.name} · ${tideObj.name} · ${weather.name}`;
    els.hudCasts.textContent = `${state.castIndex} / ${state.maxCasts}`;
    els.hudCaught.textContent = `${totals.catchCount}`;
    els.hudWeight.textContent = formatWeightKg(totals.totalWeightDeciKg);
    els.hudPurse.textContent = `${totals.purseGold.toLocaleString('en-US')}g`;
    els.hudWorth.textContent = `+${totals.dayGrossGold.toLocaleString('en-US')}g`;
    els.hudGear.textContent = `${rod.name} · ${reel.name}`;

    els.btnMute.textContent = state.muted ? 'Muted' : 'Sound';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));

    renderLurePills(state);
    renderRecentTicker(state, totals);
    renderCatchCard(state);
    syncDialogs(state, totals);
  }

  function renderLurePills(state) {
    els.lurePills.replaceChildren();
    LURES.forEach((lure, idx) => {
      const owned = state.ownedLures.includes(lure.id);
      const active = state.equippedLureId === lure.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lure-pill${active ? ' is-active' : ''}${owned ? '' : ' is-locked'}`;
      btn.textContent = owned ? `${idx + 1} ${lure.name}` : `${idx + 1} ${lure.name} (${lure.cost}g)`;
      btn.addEventListener('click', () => handlers.onSelectLure(lure.id));
      els.lurePills.appendChild(btn);
    });
  }

  function renderRecentTicker(state, totals) {
    if (totals.catchCount === 0 || state.activePanel === 'ledger' || state.activePanel === 'summary') {
      els.recentTicker.hidden = true;
      return;
    }
    els.recentTicker.hidden = false;
    els.tickerTotal.textContent = `${totals.catchCount} fish · +${totals.dayGrossGold.toLocaleString('en-US')}g`;
    els.tickerList.replaceChildren();
    const recent = state.dayLog.slice(-2).reverse();
    for (const item of recent) {
      const li = document.createElement('li');
      li.className = 'ticker-item';
      const name = document.createElement('span');
      name.textContent = `${item.name} (${formatWeightKg(item.weightDeciKg)})`;
      const val = document.createElement('span');
      val.textContent = `+${item.valueGold}g`;
      li.append(name, val);
      els.tickerList.appendChild(li);
    }
  }

  function renderCatchCard(state) {
    if (state.phase !== 'caught' || !state.lastCatch || state.activePanel) {
      els.catchCard.hidden = true;
      return;
    }
    const c = state.lastCatch;
    const sp = getSpeciesById(c.speciesId);
    els.catchCard.hidden = false;
    els.specimenRarity.textContent = c.trophy ? 'Trophy Catch' : c.rarity;
    els.specimenName.textContent = c.name;
    els.specimenPlace.textContent = `${c.spotName} · ${c.timeName}`;
    els.specimenWeight.textContent = formatWeightKg(c.weightDeciKg);
    els.specimenLength.textContent = `${c.lengthCm} cm`;
    els.specimenValue.textContent = `+${c.valueGold}g`;
    els.specimenNote.textContent = c.perfectStrike ? 'Perfect Hookset (+12%)' : 'Logged in day creel';
    renderSpeciesPortrait(els.specimenPortrait, sp);
  }

  function syncDialogs(state, totals) {
    if (state.activePanel === 'ledger') {
      renderLedgerContents(state, totals);
      if (!els.ledgerDialog.open) els.ledgerDialog.showModal();
      if (els.summaryDialog.open) els.summaryDialog.close();
    } else if (state.activePanel === 'summary') {
      renderSummaryContents(state, totals);
      if (els.ledgerDialog.open) els.ledgerDialog.close();
      if (!els.summaryDialog.open) els.summaryDialog.showModal();
    } else {
      if (els.ledgerDialog.open) els.ledgerDialog.close();
      if (els.summaryDialog.open) els.summaryDialog.close();
    }
  }

  function renderLedgerContents(state, totals) {
    els.ledgerSubtitle.textContent = `Day ${state.day} Tally · ${totals.catchCount} catches (${formatWeightKg(totals.totalWeightDeciKg)}) + ${totals.completedOrdersCount} orders worth +${totals.dayGrossGold}g.`;
    els.ledgerAlmanac.textContent = `${totals.almanacCount} / ${SPECIES.length} Species`;
    els.lgCount.textContent = `${totals.catchCount}`;
    els.lgWeight.textContent = formatWeightKg(totals.totalWeightDeciKg);
    els.lgGross.textContent = `+${totals.dayGrossGold.toLocaleString('en-US')}g`;
    els.lgSpent.textContent = `${totals.daySpentGold.toLocaleString('en-US')}g`;
    els.lgNet.textContent = `${totals.dayNetGold >= 0 ? '+' : ''}${totals.dayNetGold.toLocaleString('en-US')}g`;
    els.shopPurse.textContent = `Purse: ${totals.purseGold.toLocaleString('en-US')}g`;

    els.btnSellHaul.disabled = totals.pendingClaimGold === 0;
    els.btnSellHaul.textContent =
      totals.pendingClaimGold > 0
        ? `Sell Haul & Claim (+${totals.pendingClaimGold.toLocaleString('en-US')}g)`
        : 'All Catches & Orders Settled';

    if (els.harborOrders) {
      els.harborOrders.replaceChildren();
      for (const ord of state.dayOrders || []) {
        const chip = el('div', `order-chip${ord.completed ? ' is-done' : ''}`);
        const top = el('div', 'order-chip-top');
        const rewardTxt = ord.paid ? 'Paid' : ord.completed ? `✓ +${ord.bonusGold}g` : `+${ord.bonusGold}g`;
        top.append(el('span', '', ord.title), el('span', '', rewardTxt));
        const progText = ord.kind === 'weight'
          ? `${formatWeightKg(Math.min(ord.progress, ord.target))} / ${formatWeightKg(ord.target)}`
          : `${Math.min(ord.progress, ord.target)} / ${ord.target}`;
        chip.append(top, el('div', 'order-chip-sub', `${ord.desc} (${progText})`));
        els.harborOrders.appendChild(chip);
      }
    }

    els.ledgerTbody.replaceChildren();
    if (state.dayLog.length === 0) {
      const tr = el('tr');
      const td = el('td', '', 'No fish landed today yet. Cast out from the pier!');
      td.colSpan = 6;
      tr.appendChild(td);
      els.ledgerTbody.appendChild(tr);
    } else {
      for (const entry of [...state.dayLog].reverse()) {
        const tr = el('tr');
        const tdName = el('td');
        const spCell = el('div', 'ledger-species-cell');
        spCell.append(makeThumb(getSpeciesById(entry.speciesId)), el('span', '', entry.trophy ? `${entry.name} ★` : entry.name));
        tdName.appendChild(spCell);
        tr.append(
          tdName,
          el('td', '', entry.spotName),
          el('td', 'num', formatWeightKg(entry.weightDeciKg)),
          el('td', 'num', `${entry.lengthCm} cm`),
          el('td', 'num', `+${entry.valueGold}g`),
          el('td', '', entry.sold ? 'Sold' : 'Creel'),
        );
        els.ledgerTbody.appendChild(tr);
      }
    }

    renderShopList(state);
  }

  function renderShopList(state) {
    els.shopList.replaceChildren();
    if (activeShopTab === 'almanac') {
      for (const sp of SPECIES) {
        const rec = state.almanac[sp.id];
        const wrap = el('div', `shop-item${rec ? ' is-active' : ''}`);
        const cell = el('div', 'ledger-species-cell');
        const info = el('div');
        info.append(
          el('p', 'shop-item-name', rec ? sp.name : `${sp.rarity} Species`),
          el('p', 'shop-item-desc', rec ? `${sp.rarity} · Best ${formatWeightKg(rec.bestDeciKg)} · ${rec.bestLengthCm} cm (${rec.count} caught)` : `Found at ${getSpotById(sp.spotId).name}`),
        );
        cell.append(makeThumb(sp, !rec), info);
        wrap.appendChild(cell);
        els.shopList.appendChild(wrap);
      }
      return;
    }
    if (activeShopTab === 'spots') {
      for (const spot of SPOTS) {
        const unlocked = state.unlockedSpots.includes(spot.id);
        const active = state.spotId === spot.id;
        const row = buildShopRow({
          title: `${spot.name} (to ${spot.maxDepthM}m)`,
          desc: spot.description,
          active,
          btnLabel: active ? 'Docked' : unlocked ? 'Sail Here' : `Charter ${spot.unlockCost}g`,
          disabled: active || (!unlocked && state.purseGold < spot.unlockCost),
          onClick: () => handlers.onTravelSpot(spot.id),
        });
        els.shopList.appendChild(row);
      }
    } else {
      const cat = activeShopTab === 'rods' ? 'rod' : activeShopTab === 'reels' ? 'reel' : 'lure';
      const list = cat === 'rod' ? RODS : cat === 'reel' ? REELS : LURES;
      const ownedArr = cat === 'rod' ? state.ownedRods : cat === 'reel' ? state.ownedReels : state.ownedLures;
      const eqId = cat === 'rod' ? state.equippedRodId : cat === 'reel' ? state.equippedReelId : state.equippedLureId;

      for (const item of list) {
        const owned = ownedArr.includes(item.id);
        const active = eqId === item.id;
        const bars =
          cat === 'rod'
            ? [
                { label: 'Cast', pct: Math.round(((item.castRangeMult - 0.8) / 0.7) * 100) },
                { label: 'Tension', pct: Math.round(((100 + item.tensionCapBonus) / 145) * 100) },
              ]
            : cat === 'reel'
              ? [
                  { label: 'Reel', pct: Math.round((item.reelPower / 1.6) * 100) },
                  { label: 'Cool', pct: Math.round((item.coolRateMult / 1.55) * 100) },
                ]
              : [
                  { label: 'Depth', pct: Math.round((item.sinkRate / 0.6) * 100) },
                  { label: 'Rarity', pct: Math.round((item.rarityMult / 1.65) * 100) },
                ];
        const row = buildShopRow({
          title: item.name,
          desc: item.description,
          bars,
          active,
          btnLabel: active ? 'Equipped' : owned ? 'Equip' : `Buy ${item.cost}g`,
          disabled: active || (!owned && state.purseGold < item.cost),
          onClick: () => handlers.onBuyItem(cat, item.id),
        });
        els.shopList.appendChild(row);
      }
    }
  }

  function buildShopRow({ title, desc, bars, active, btnLabel, disabled, onClick }) {
    const wrap = document.createElement('div');
    wrap.className = `shop-item${active ? ' is-active' : ''}`;
    const info = document.createElement('div');
    const h = document.createElement('p');
    h.className = 'shop-item-name';
    h.textContent = title;
    const p = document.createElement('p');
    p.className = 'shop-item-desc';
    p.textContent = desc;
    info.append(h, p);

    if (bars && bars.length > 0) {
      const barsRow = document.createElement('div');
      barsRow.className = 'shop-bars';
      for (const b of bars) {
        const item = document.createElement('span');
        item.className = 'shop-bar';
        const lbl = document.createElement('span');
        lbl.textContent = b.label;
        const track = document.createElement('span');
        track.className = 'shop-bar-track';
        const fill = document.createElement('span');
        fill.className = 'shop-bar-fill';
        fill.style.width = `${Math.max(12, Math.min(100, b.pct))}%`;
        track.appendChild(fill);
        item.append(lbl, track);
        barsRow.appendChild(item);
      }
      info.appendChild(barsRow);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hud-btn${active ? '' : ' hud-btn-primary'}`;
    btn.textContent = btnLabel;
    btn.disabled = disabled;
    btn.addEventListener('click', onClick);
    wrap.append(info, btn);
    return wrap;
  }

  function renderSummaryContents(state, totals) {
    els.summaryTitle.textContent = `Day ${state.day} Wharf Tally`;
    els.sumCount.textContent = `${totals.catchCount}`;
    els.sumWeight.textContent = formatWeightKg(totals.totalWeightDeciKg);
    els.sumGross.textContent = `+${totals.dayGrossGold.toLocaleString('en-US')}g`;
    els.sumSpent.textContent = `${totals.daySpentGold.toLocaleString('en-US')}g`;
    els.sumNet.textContent = `${totals.dayNetGold >= 0 ? '+' : ''}${totals.dayNetGold.toLocaleString('en-US')}g`;
    els.sumPurse.textContent = `${totals.purseGold.toLocaleString('en-US')}g`;
    els.sumAlmanac.textContent = `${totals.almanacCount} / ${SPECIES.length} Species`;

    if (totals.biggestCatch) {
      const bc = totals.biggestCatch;
      els.summaryTrophyBox.hidden = false;
      els.sumBestName.textContent = bc.name;
      els.sumBestStats.textContent = `${formatWeightKg(bc.weightDeciKg)} · ${bc.lengthCm} cm · +${bc.valueGold}g`;
      renderSpeciesPortrait(els.summaryPortrait, getSpeciesById(bc.speciesId));
    } else {
      els.summaryTrophyBox.hidden = true;
    }
  }

  function announce(text) {
    if (els.srStatus) els.srStatus.textContent = text;
  }

  return {
    renderHud,
    announce,
    setShopTab(tab) {
      activeShopTab = tab;
      for (const b of els.shopTabs) {
        const active = b.dataset.tab === tab;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      }
    },
  };
}
