// Articulated procedural fish painter, flexing fishing rod & tension line, lures, and diegetic fight HUD.

import { getWeatherById } from './config.js';
import { getRodHandlePos, getWaterlineBaseY, sampleWaveY } from './physics.js';
import { getEffectiveTackleStats } from './tackle.js';

export function drawArticulatedFish(ctx, species, opts) {
  const {
    x,
    y,
    scale = 1,
    angle = 0,
    flipY = false,
    spinePhase = 0,
    alpha = 1,
    highlight = false,
  } = opts;

  const p = species.palette;
  const len = (species.bodyShape === 'long' ? 88 : species.bodyShape === 'sturgeon' ? 84 : species.bodyShape === 'sleek' ? 62 : 68) * scale;
  const halfH = (species.bodyShape === 'deep' ? 21 : species.bodyShape === 'long' ? 10 : species.bodyShape === 'sail' ? 18 : 15) * scale;
  const sway = Math.sin(spinePhase) * 4.5 * scale;
  const tailSway = Math.sin(spinePhase - 1.1) * 8.5 * scale;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flipY) ctx.scale(1, -1);
  ctx.globalAlpha = alpha;

  if (highlight) {
    ctx.shadowColor = 'rgba(255, 232, 146, 0.55)';
    ctx.shadowBlur = 14;
  }

  // Caudal tail fin
  ctx.fillStyle = p.fin;
  ctx.beginPath();
  const tailBaseX = -len * 0.48;
  const tailTipX = -len * 0.72;
  if (species.tailShape === 'forked') {
    ctx.moveTo(tailBaseX, tailSway * 0.45);
    ctx.lineTo(tailTipX, -halfH * 0.95 + tailSway);
    ctx.lineTo(tailTipX + len * 0.1, tailSway * 0.75);
    ctx.lineTo(tailTipX, halfH * 0.95 + tailSway);
  } else if (species.tailShape === 'shark') {
    ctx.moveTo(tailBaseX, tailSway * 0.45);
    ctx.lineTo(tailTipX - len * 0.08, -halfH * 1.18 + tailSway);
    ctx.lineTo(tailTipX + len * 0.08, tailSway * 0.6);
    ctx.lineTo(tailTipX + len * 0.04, halfH * 0.75 + tailSway);
  } else if (species.tailShape === 'ribbon') {
    ctx.moveTo(tailBaseX, tailSway * 0.45);
    ctx.quadraticCurveTo(tailTipX - len * 0.16, -halfH * 0.5 + tailSway, tailTipX - len * 0.22, tailSway);
    ctx.quadraticCurveTo(tailTipX - len * 0.16, halfH * 0.5 + tailSway, tailBaseX, tailSway * 0.45);
  } else {
    ctx.moveTo(tailBaseX, tailSway * 0.45);
    ctx.quadraticCurveTo(tailTipX - len * 0.04, -halfH * 0.95 + tailSway, tailTipX, tailSway);
    ctx.quadraticCurveTo(tailTipX - len * 0.04, halfH * 0.95 + tailSway, tailBaseX, tailSway * 0.45);
  }
  ctx.closePath();
  ctx.fill();

  // Dorsal fin
  ctx.fillStyle = p.fin;
  ctx.beginPath();
  if (species.bodyShape === 'sail') {
    ctx.moveTo(len * 0.14, -halfH * 0.8);
    ctx.quadraticCurveTo(0, -halfH * 2.1 + sway * 0.3, -len * 0.28, -halfH * 0.6 + sway * 0.5);
  } else if (species.bodyShape === 'long') {
    ctx.moveTo(len * 0.25, -halfH * 0.85);
    ctx.lineTo(-len * 0.42, -halfH * 1.3 + sway * 0.5);
    ctx.lineTo(-len * 0.46, -halfH * 0.5 + sway * 0.4);
  } else {
    ctx.moveTo(len * 0.12, -halfH * 0.82);
    ctx.quadraticCurveTo(-len * 0.02, -halfH * 1.65 + sway * 0.25, -len * 0.18, -halfH * 0.75 + sway * 0.4);
  }
  ctx.closePath();
  ctx.fill();

  // Ventral & anal fin
  ctx.beginPath();
  ctx.moveTo(-len * 0.12, halfH * 0.76 + sway * 0.3);
  ctx.lineTo(-len * 0.26, halfH * 1.28 + sway * 0.45);
  ctx.lineTo(-len * 0.32, halfH * 0.58 + sway * 0.5);
  ctx.closePath();
  ctx.fill();

  // Main articulated body gradient
  const bodyGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
  bodyGrad.addColorStop(0, p.back);
  bodyGrad.addColorStop(0.52, p.flank);
  bodyGrad.addColorStop(1, p.belly);
  ctx.fillStyle = bodyGrad;

  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.bezierCurveTo(len * 0.34, -halfH * 1.05, -len * 0.08, -halfH * 1.02 + sway * 0.35, tailBaseX, -halfH * 0.28 + tailSway * 0.45);
  ctx.lineTo(tailBaseX, halfH * 0.28 + tailSway * 0.45);
  ctx.bezierCurveTo(-len * 0.08, halfH * 1.02 + sway * 0.35, len * 0.34, halfH * 1.05, len * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  // Species surface markings & sunlit dorsal rim highlight
  drawSpeciesPattern(ctx, species, len, halfH, sway, scale);
  ctx.strokeStyle = 'rgba(255, 252, 232, 0.36)';
  ctx.lineWidth = Math.max(1.1, 1.4 * scale);
  ctx.beginPath();
  ctx.moveTo(len * 0.38, -halfH * 0.56);
  ctx.quadraticCurveTo(len * 0.04, -halfH * 0.94 + sway * 0.2, -len * 0.34, -halfH * 0.42 + tailSway * 0.3);
  ctx.stroke();

  // Pectoral fin
  ctx.fillStyle = p.fin;
  ctx.globalAlpha = alpha * 0.88;
  ctx.beginPath();
  ctx.moveTo(len * 0.18, halfH * 0.24);
  ctx.quadraticCurveTo(len * 0.02, halfH * 0.95 + sway * 0.2, -len * 0.06, halfH * 0.52);
  ctx.closePath();
  ctx.fill();

  // Gill crescent & crisp eye
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(12, 34, 48, 0.45)';
  ctx.lineWidth = Math.max(1.2, 1.5 * scale);
  ctx.beginPath();
  ctx.arc(len * 0.23, 0, halfH * 0.55, -0.75, 0.75);
  ctx.stroke();

  const eyeX = len * 0.35;
  const eyeY = -halfH * 0.22;
  const eyeR = Math.max(2.1, 3.2 * scale);
  ctx.fillStyle = '#fff9eb';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f1f2b';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.18, eyeY, eyeR * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX - eyeR * 0.2, eyeY - eyeR * 0.24, eyeR * 0.26, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSpeciesPattern(ctx, species, len, halfH, sway, scale) {
  const p = species.palette;
  ctx.save();
  if (p.pattern === 'speckled') {
    ctx.fillStyle = p.accent;
    for (let i = 0; i < 7; i++) {
      const sx = len * (0.16 - i * 0.08);
      const sy = ((i % 2 === 0 ? -1 : 1) * halfH * 0.34) + sway * 0.2;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.9 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.pattern === 'stripes' || p.pattern === 'bars') {
    ctx.strokeStyle = p.accent;
    ctx.globalAlpha *= 0.48;
    ctx.lineWidth = 2.1 * scale;
    for (let i = 0; i < 4; i++) {
      const bx = len * (0.14 - i * 0.13);
      ctx.beginPath();
      ctx.moveTo(bx, -halfH * 0.65 + sway * 0.2);
      ctx.lineTo(bx - 4 * scale, halfH * 0.48 + sway * 0.25);
      ctx.stroke();
    }
  } else if (p.pattern === 'gilded') {
    ctx.strokeStyle = p.accent;
    ctx.globalAlpha *= 0.7;
    ctx.lineWidth = 2.0 * scale;
    ctx.beginPath();
    ctx.moveTo(len * 0.22, -halfH * 0.18);
    ctx.quadraticCurveTo(-len * 0.08, -halfH * 0.26 + sway * 0.3, -len * 0.38, sway * 0.4);
    ctx.stroke();
  } else if (p.pattern === 'armored') {
    ctx.fillStyle = p.accent;
    for (let i = 0; i < 5; i++) {
      const sx = len * (0.2 - i * 0.13);
      ctx.beginPath();
      ctx.moveTo(sx, -halfH * 0.72 + sway * 0.2);
      ctx.lineTo(sx - 4 * scale, -halfH * 0.42 + sway * 0.2);
      ctx.lineTo(sx + 4 * scale, -halfH * 0.42 + sway * 0.2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (p.pattern === 'luminous') {
    ctx.fillStyle = p.accent;
    for (let i = 0; i < 5; i++) {
      const sx = len * (0.18 - i * 0.12);
      ctx.beginPath();
      ctx.arc(sx, halfH * 0.12 + sway * 0.2, 2.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function renderSpeciesPortrait(canvas, species) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#e5f4f7');
  bg.addColorStop(1, '#c5e4ec');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  drawArticulatedFish(ctx, species, {
    x: w * 0.54,
    y: h * 0.52,
    scale: Math.min(w, h) / 76,
    angle: -0.05,
    spinePhase: 0.5,
    alpha: 1,
    highlight: species.trophy,
  });
}

export function drawRodAndLine(ctx, world, state, viewW, viewH) {
  const stats = getEffectiveTackleStats(state);
  const handle = getRodHandlePos(viewW, viewH);
  const bend = world.rodBend;
  const rodLen = 104 + stats.rod.castRangeMult * 12;

  const tipX = handle.x + rodLen * (0.86 - bend * 0.18);
  const tipY = handle.y - rodLen * (0.56 - bend * 0.85);
  const ctrlX = handle.x + rodLen * 0.52;
  const ctrlY = handle.y - rodLen * (0.52 - bend * 0.2);

  // Rod blank
  ctx.save();
  ctx.strokeStyle = stats.rod.color;
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(handle.x, handle.y);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  ctx.stroke();

  // Accent tip wrap + guide rings along blank
  ctx.strokeStyle = stats.rod.tipColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(tipX - 10, tipY + (bend > 0.3 ? 3 : -2));
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = '#eaeef2';
  for (const gt of [0.35, 0.6, 0.82]) {
    const mt = 1 - gt;
    const gx = mt * mt * handle.x + 2 * mt * gt * ctrlX + gt * gt * tipX;
    const gy = mt * mt * handle.y + 2 * mt * gt * ctrlY + gt * gt * tipY;
    ctx.beginPath();
    ctx.arc(gx, gy + 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass reel wheel
  ctx.fillStyle = '#d4a34a';
  ctx.beginPath();
  ctx.arc(handle.x + 12, handle.y - 3, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#473018';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Determine line endpoint (lure / bobber / hooked fish)
  const phase = state.phase;
  let endX = tipX + 8;
  let endY = tipY + 26;
  const isFighting = phase === 'fighting' && world.fight;

  if (isFighting) {
    const fg = world.fight;
    const mouthDist = fg.species.trophy ? 38 : 28;
    const mouthShift = Math.cos(fg.fishAngle) * mouthDist;
    const mouthShiftY = Math.sin(fg.fishAngle) * mouthDist;
    endX = fg.fishX + mouthShift;
    endY = fg.fishY + mouthShiftY;
  } else if (phase === 'casting' || phase === 'sinking' || phase === 'nibble' || phase === 'strike') {
    endX = world.bobber.x;
    endY = world.bobber.y;
  }

  // Draw fishing line
  ctx.save();
  if (isFighting) {
    const ratio = Math.min(1, world.fight.tension / world.fight.maxTension);
    ctx.strokeStyle = ratio > 0.78 ? '#ff775c' : ratio > 0.52 ? '#ffd166' : '#effaff';
    ctx.lineWidth = 1.6 + ratio * 1.4;
    const midX = (tipX + endX) * 0.5;
    const vib = ratio > 0.6 ? Math.sin(world.clock * 55) * ratio * 3.5 : 0;
    const sag = (1 - ratio) * 24 + vib;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, (tipY + endY) * 0.5 + sag, endX, endY);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(240, 251, 255, 0.8)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + endX) * 0.5, (tipY + endY) * 0.5 + 18, endX, endY);
    ctx.stroke();
  }
  ctx.restore();

  // Draw lure & surface bobber when in water / air
  if (phase === 'casting' || phase === 'sinking' || phase === 'nibble' || phase === 'strike' || phase === 'idle') {
    if (phase !== 'idle') {
      const weather = getWeatherById(state.weatherId);
      const surfaceY = sampleWaveY(endX, world.clock, weather, viewH);
      if (phase === 'sinking' || phase === 'nibble' || phase === 'strike') {
        drawSurfaceFloat(ctx, endX, surfaceY + (phase === 'nibble' ? 4 : phase === 'strike' ? 10 : 0));
        // Vertical leader line from float down to lure
        ctx.save();
        ctx.strokeStyle = 'rgba(235, 250, 255, 0.62)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(endX, surfaceY + 4);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.restore();
      }
      drawLure(ctx, endX, endY, stats.lure, world.clock);
    } else {
      drawLure(ctx, endX, endY, stats.lure, world.clock);
    }
  }

  // Draw hooked fighting fish + hydraulic surge thrash arcs + lure at lip
  if (isFighting) {
    const fg = world.fight;
    if (fg.behavior === 'surging') {
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 252, 255, 0.55)';
      ctx.lineWidth = 2.0;
      for (let a = 1; a <= 2; a++) {
        ctx.beginPath();
        ctx.arc(fg.fishX, fg.fishY, 44 + a * 12, -0.55, 0.55);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawArticulatedFish(ctx, fg.species, {
      x: fg.fishX,
      y: fg.fishY,
      scale: fg.species.trophy ? 1.4 : 1.05,
      angle: fg.fishAngle,
      flipY: Math.cos(fg.fishAngle) < 0,
      spinePhase: fg.fishSpinePhase,
      alpha: 1,
      highlight: true,
    });
    drawLure(ctx, endX, endY, stats.lure, world.clock);
  }
}

function drawSurfaceFloat(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = '#e65b3e';
  ctx.beginPath();
  ctx.arc(x, y - 3, 5.5, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#fff9ec';
  ctx.beginPath();
  ctx.arc(x, y - 3, 5.5, 0, Math.PI);
  ctx.fill();
  ctx.restore();
}

function drawLure(ctx, x, y, lure, clock) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(clock * 4) * 0.14);
  if (lure.id === 'glow-squid') {
    ctx.shadowColor = '#73e8f5';
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = lure.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lure.accent;
  ctx.beginPath();
  ctx.arc(3, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d4e2e8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-6, 3, 3.5, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

export function drawDiegeticIndicators(ctx, world, state, viewW, viewH) {
  const waterY = getWaterlineBaseY(viewH);

  if (state.phase === 'charging') {
    const handle = getRodHandlePos(viewW, viewH);
    const gaugeX = handle.x + 28;
    const gaugeY = handle.y - 54;
    ctx.save();
    ctx.strokeStyle = 'rgba(12, 34, 52, 0.65)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(gaugeX, gaugeY, 34, -Math.PI * 0.78, -Math.PI * 0.12);
    ctx.stroke();

    const grad = ctx.createLinearGradient(gaugeX - 34, gaugeY, gaugeX + 34, gaugeY);
    grad.addColorStop(0, '#72e6c0');
    grad.addColorStop(0.65, '#ffd469');
    grad.addColorStop(1, '#ff7352');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(gaugeX, gaugeY, 34, -Math.PI * 0.78, -Math.PI * 0.78 + Math.PI * 0.66 * world.charge);
    ctx.stroke();

    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#fff9ec';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(10, 28, 42, 0.85)';
    ctx.lineWidth = 3;
    const pct = `${Math.round(world.charge * 100)}%`;
    ctx.strokeText(pct, gaugeX, gaugeY - 40);
    ctx.fillText(pct, gaugeX, gaugeY - 40);
    ctx.restore();
  } else if (state.phase === 'strike') {
    const bx = world.bobber.x;
    const by = waterY - 12;
    const pulse = 1 + Math.sin(world.clock * 16) * 0.08;
    ctx.save();
    ctx.translate(bx, by - 36);
    ctx.scale(pulse, pulse);
    const label = 'STRIKE! CLICK OR SPACE';
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(12, 31, 46, 0.86)';
    roundRect(ctx, -tw * 0.5 - 14, -20, tw + 28, 30, 15);
    ctx.fill();
    ctx.strokeStyle = '#ffd15c';
    ctx.lineWidth = 1.8;
    roundRect(ctx, -tw * 0.5 - 14, -20, tw + 28, 30, 15);
    ctx.stroke();
    ctx.fillStyle = '#ffe17d';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  } else if (state.phase === 'fighting' && world.fight) {
    const fg = world.fight;
    const ratio = Math.min(1, fg.tension / fg.maxTension);
    const staminaRatio = Math.max(0, Math.min(1, fg.stamina / fg.maxStamina));
    const cardW = 290;
    const cardH = 68;
    const cx = Math.round(viewW * 0.5 - cardW * 0.5);
    const cy = waterY - 88;

    ctx.save();
    ctx.fillStyle = 'rgba(12, 31, 46, 0.82)';
    roundRect(ctx, cx, cy, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle =
      fg.behavior === 'surging'
        ? 'rgba(255, 134, 92, 0.9)'
        : fg.behavior === 'breaching'
          ? 'rgba(255, 218, 102, 0.95)'
          : 'rgba(120, 232, 212, 0.72)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, cx, cy, cardW, cardH, 12);
    ctx.stroke();

    // State cue line
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    const statusText =
      fg.behavior === 'surging'
        ? 'SURGING — EASE LINE / SHIFT DRAG'
        : fg.behavior === 'breaching'
          ? 'BREACHING — PRESS S TO DIP ROD!'
          : 'GLIDING — HOLD CLICK/SPACE TO REEL';
    ctx.fillStyle =
      fg.behavior === 'surging'
        ? '#ffb38a'
        : fg.behavior === 'breaching'
          ? '#ffe27a'
          : '#8bf0d4';
    ctx.fillText(statusText, cx + 12, cy + 20);

    // Line Tension Bar
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#d3e9f2';
    ctx.fillText('LINE TENSION', cx + 12, cy + 38);
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(ratio * 100)}%`, cx + cardW - 12, cy + 38);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    roundRect(ctx, cx + 12, cy + 43, cardW - 24, 7, 4);
    ctx.fill();

    const tGrad = ctx.createLinearGradient(cx + 12, 0, cx + cardW - 12, 0);
    tGrad.addColorStop(0, '#5ce0b8');
    tGrad.addColorStop(0.65, '#ffd469');
    tGrad.addColorStop(1, '#ff6a4d');
    ctx.fillStyle = tGrad;
    roundRect(ctx, cx + 12, cy + 43, Math.max(6, (cardW - 24) * ratio), 7, 4);
    ctx.fill();

    // Fish Stamina Bar
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(211, 233, 242, 0.8)';
    ctx.fillText(fg.species.name, cx + 12, cy + 61);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    roundRect(ctx, cx + 150, cy + 54, cardW - 162, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#73dcf5';
    roundRect(ctx, cx + 150, cy + 54, Math.max(4, (cardW - 162) * staminaRatio), 6, 3);
    ctx.fill();
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
