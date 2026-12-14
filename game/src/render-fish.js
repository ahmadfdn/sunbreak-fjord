// Illustrated articulated fish painter, flexing fishing rod & tension VFX, lures, and maritime brass fight HUD.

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
    ctx.shadowColor = 'rgba(255, 232, 140, 0.72)';
    ctx.shadowBlur = 18;
  }

  // Caudal tail fin + delicate fin rays
  const tailBaseX = -len * 0.48;
  const tailTipX = -len * 0.74;
  ctx.fillStyle = p.fin;
  ctx.beginPath();
  if (species.tailShape === 'forked') {
    ctx.moveTo(tailBaseX, tailSway * 0.45);
    ctx.lineTo(tailTipX, -halfH * 0.98 + tailSway);
    ctx.lineTo(tailTipX + len * 0.11, tailSway * 0.75);
    ctx.lineTo(tailTipX, halfH * 0.98 + tailSway);
  } else if (species.tailShape === 'shark') {
    ctx.moveTo(tailBaseX, tailSway * 0.45);
    ctx.lineTo(tailTipX - len * 0.08, -halfH * 1.2 + tailSway);
    ctx.lineTo(tailTipX + len * 0.08, tailSway * 0.6);
    ctx.lineTo(tailTipX + len * 0.04, halfH * 0.75 + tailSway);
  } else if (species.tailShape === 'ribbon') {
    ctx.moveTo(tailBaseX, tailSway * 0.45);
    ctx.quadraticCurveTo(tailTipX - len * 0.16, -halfH * 0.5 + tailSway, tailTipX - len * 0.22, tailSway);
    ctx.quadraticCurveTo(tailTipX - len * 0.16, halfH * 0.5 + tailSway, tailBaseX, tailSway * 0.45);
  } else {
    ctx.moveTo(tailBaseX, tailSway * 0.45);
    ctx.quadraticCurveTo(tailTipX - len * 0.04, -halfH * 0.98 + tailSway, tailTipX, tailSway);
    ctx.quadraticCurveTo(tailTipX - len * 0.04, halfH * 0.98 + tailSway, tailBaseX, tailSway * 0.45);
  }
  ctx.closePath();
  ctx.fill();

  // Fin-ray striations on tail
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = Math.max(0.9, 1.0 * scale);
  for (let r = -2; r <= 2; r++) {
    ctx.beginPath();
    ctx.moveTo(tailBaseX, tailSway * 0.45);
    ctx.lineTo(tailTipX + len * 0.05, r * halfH * 0.34 + tailSway * 0.85);
    ctx.stroke();
  }

  // Dorsal fin
  ctx.fillStyle = p.fin;
  ctx.beginPath();
  if (species.bodyShape === 'sail') {
    ctx.moveTo(len * 0.14, -halfH * 0.8);
    ctx.quadraticCurveTo(0, -halfH * 2.15 + sway * 0.3, -len * 0.28, -halfH * 0.6 + sway * 0.5);
  } else if (species.bodyShape === 'long') {
    ctx.moveTo(len * 0.25, -halfH * 0.85);
    ctx.lineTo(-len * 0.42, -halfH * 1.32 + sway * 0.5);
    ctx.lineTo(-len * 0.46, -halfH * 0.5 + sway * 0.4);
  } else {
    ctx.moveTo(len * 0.12, -halfH * 0.82);
    ctx.quadraticCurveTo(-len * 0.02, -halfH * 1.7 + sway * 0.25, -len * 0.18, -halfH * 0.75 + sway * 0.4);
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
  bodyGrad.addColorStop(0.5, p.flank);
  bodyGrad.addColorStop(1, p.belly);
  ctx.fillStyle = bodyGrad;

  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.bezierCurveTo(len * 0.34, -halfH * 1.05, -len * 0.08, -halfH * 1.02 + sway * 0.35, tailBaseX, -halfH * 0.28 + tailSway * 0.45);
  ctx.lineTo(tailBaseX, halfH * 0.28 + tailSway * 0.45);
  ctx.bezierCurveTo(-len * 0.08, halfH * 1.02 + sway * 0.35, len * 0.34, halfH * 1.05, len * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  // Subtle crescent scale shimmer & lateral line on larger/hero fish
  if (scale >= 0.75) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = Math.max(0.8, 0.95 * scale);
    for (let sx = -2; sx <= 2; sx++) {
      for (let sy = -1; sy <= 1; sy++) {
        ctx.beginPath();
        ctx.arc(len * (0.04 + sx * 0.09), sy * halfH * 0.3 + sway * 0.18, 3.8 * scale, -0.85, 0.85);
        ctx.stroke();
      }
    }
  }

  // Species surface markings & sunlit dorsal rim highlight
  drawSpeciesPattern(ctx, species, len, halfH, sway, scale);
  ctx.strokeStyle = 'rgba(255, 252, 232, 0.42)';
  ctx.lineWidth = Math.max(1.1, 1.5 * scale);
  ctx.beginPath();
  ctx.moveTo(len * 0.38, -halfH * 0.56);
  ctx.quadraticCurveTo(len * 0.04, -halfH * 0.94 + sway * 0.2, -len * 0.34, -halfH * 0.42 + tailSway * 0.3);
  ctx.stroke();

  // Pectoral fin
  ctx.fillStyle = p.fin;
  ctx.globalAlpha = alpha * 0.9;
  ctx.beginPath();
  ctx.moveTo(len * 0.18, halfH * 0.24);
  ctx.quadraticCurveTo(len * 0.02, halfH * 0.98 + sway * 0.2, -len * 0.06, halfH * 0.52);
  ctx.closePath();
  ctx.fill();

  // Gill crescent & crisp ringed eye
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(12, 34, 48, 0.5)';
  ctx.lineWidth = Math.max(1.2, 1.6 * scale);
  ctx.beginPath();
  ctx.arc(len * 0.23, 0, halfH * 0.55, -0.75, 0.75);
  ctx.stroke();

  const eyeX = len * 0.35;
  const eyeY = -halfH * 0.22;
  const eyeR = Math.max(2.2, 3.3 * scale);
  ctx.fillStyle = '#fff9eb';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f1f2b';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.16, eyeY, eyeR * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX - eyeR * 0.22, eyeY - eyeR * 0.24, eyeR * 0.26, 0, Math.PI * 2);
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
    ctx.globalAlpha *= 0.52;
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
    ctx.globalAlpha *= 0.78;
    ctx.lineWidth = 2.1 * scale;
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
  const rodLen = 108 + stats.rod.castRangeMult * 12;

  const tipX = handle.x + rodLen * (0.86 - bend * 0.18);
  const tipY = handle.y - rodLen * (0.56 - bend * 0.85);
  const ctrlX = handle.x + rodLen * 0.52;
  const ctrlY = handle.y - rodLen * (0.52 - bend * 0.2);

  // Cork grip + flexing rod blank
  ctx.save();
  ctx.strokeStyle = '#c49663';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(handle.x - 10, handle.y + 5);
  ctx.lineTo(handle.x + 12, handle.y - 6);
  ctx.stroke();

  ctx.strokeStyle = stats.rod.color;
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(handle.x, handle.y);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  ctx.stroke();

  ctx.strokeStyle = stats.rod.tipColor;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(tipX - 10, tipY + (bend > 0.3 ? 3 : -2));
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Metallic guide rings
  ctx.fillStyle = '#f0e3c2';
  for (const gt of [0.35, 0.6, 0.82]) {
    const mt = 1 - gt;
    const gx = mt * mt * handle.x + 2 * mt * gt * ctrlX + gt * gt * tipX;
    const gy = mt * mt * handle.y + 2 * mt * gt * ctrlY + gt * gt * tipY;
    ctx.beginPath();
    ctx.arc(gx, gy + 2, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass reel wheel
  ctx.fillStyle = '#d4a34a';
  ctx.beginPath();
  ctx.arc(handle.x + 12, handle.y - 3, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#473018';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  const phase = state.phase;
  let endX = tipX + 8;
  let endY = tipY + 26;
  const isFighting = phase === 'fighting' && world.fight;

  if (isFighting) {
    const fg = world.fight;
    const heroScale = fg.species.trophy ? 1.72 : 1.28;
    const mouthDist = (fg.species.bodyShape === 'long' ? 42 : 33) * heroScale;
    endX = fg.fishX + Math.cos(fg.fishAngle) * mouthDist;
    endY = fg.fishY + Math.sin(fg.fishAngle) * mouthDist;
  } else if (phase === 'casting' || phase === 'sinking' || phase === 'nibble' || phase === 'strike') {
    endX = world.bobber.x;
    endY = world.bobber.y;
  }

  // Fishing line + taut tension shimmer + waterline slice spray
  ctx.save();
  if (isFighting) {
    const ratio = Math.min(1, world.fight.tension / world.fight.maxTension);
    ctx.strokeStyle = ratio > 0.78 ? '#ff775c' : ratio > 0.52 ? '#ffd166' : '#effaff';
    ctx.lineWidth = 1.8 + ratio * 1.5;
    if (ratio > 0.55) {
      ctx.shadowColor = ratio > 0.78 ? 'rgba(255, 119, 92, 0.7)' : 'rgba(255, 209, 102, 0.65)';
      ctx.shadowBlur = 7;
    }
    const midX = (tipX + endX) * 0.5;
    const vib = ratio > 0.6 ? Math.sin(world.clock * 55) * ratio * 3.5 : 0;
    const sag = (1 - ratio) * 20 + vib;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, (tipY + endY) * 0.5 + sag, endX, endY);
    ctx.stroke();

    // Waterline entry V-wake where taut line cuts surface
    const waterY = getWaterlineBaseY(viewH);
    const tCut = Math.max(0.05, Math.min(0.95, (waterY - tipY) / Math.max(1, endY - tipY)));
    const cutX = tipX + (endX - tipX) * tCut;
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(242, 253, 255, 0.82)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cutX - 18, waterY + 5);
    ctx.lineTo(cutX, waterY - 1);
    ctx.lineTo(cutX + 16, waterY + 6);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(240, 251, 255, 0.82)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + endX) * 0.5, (tipY + endY) * 0.5 + 18, endX, endY);
    ctx.stroke();
  }
  ctx.restore();

  if (phase === 'casting' || phase === 'sinking' || phase === 'nibble' || phase === 'strike' || phase === 'idle') {
    if (phase !== 'idle') {
      const weather = getWeatherById(state.weatherId);
      const surfaceY = sampleWaveY(endX, world.clock, weather, viewH);
      if (phase === 'sinking' || phase === 'nibble' || phase === 'strike') {
        drawSurfaceFloat(ctx, endX, surfaceY + (phase === 'nibble' ? 4 : phase === 'strike' ? 10 : 0));
        ctx.save();
        ctx.strokeStyle = 'rgba(235, 250, 255, 0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(endX, surfaceY + 4);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.restore();
      }
    }
    drawLure(ctx, endX, endY, stats.lure, world.clock);
  }

  // Readable strike predator lunging into the flashing lure during 'strike'
  if (phase === 'strike' && world.bobber.hookedSpecies) {
    const sp = world.bobber.hookedSpecies;
    const prog = world.bobber.strikeProgress ?? 0.55;
    const lungeX = endX + 44 + (1 - prog) * 34;
    const lungeY = endY + 14 + (1 - prog) * 18;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 125, 0.55)';
    ctx.lineWidth = 1.8;
    for (let r = 1; r <= 2; r++) {
      ctx.beginPath();
      ctx.arc(endX, endY, 14 + r * 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    drawArticulatedFish(ctx, sp, {
      x: lungeX,
      y: lungeY,
      scale: sp.trophy ? 1.48 : 1.12,
      angle: Math.PI + 0.24,
      flipY: true,
      spinePhase: world.clock * 14,
      alpha: 0.96,
      highlight: true,
    });
  }

  // Hero hooked fighting fish + underwater shadow + hydraulic surge arcs + lure
  if (isFighting) {
    const fg = world.fight;
    const heroScale = fg.species.trophy ? 1.72 : 1.28;
    // Soft underwater depth shadow beneath hero fish
    ctx.save();
    ctx.fillStyle = 'rgba(6, 22, 34, 0.24)';
    ctx.beginPath();
    ctx.ellipse(fg.fishX + 4, fg.fishY + 26, 48 * heroScale, 9 * heroScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (fg.behavior === 'surging') {
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 253, 255, 0.72)';
      ctx.lineWidth = 2.6;
      for (let a = 1; a <= 3; a++) {
        ctx.beginPath();
        ctx.arc(fg.fishX, fg.fishY, 54 + a * 14, -0.58, 0.58);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawArticulatedFish(ctx, fg.species, {
      x: fg.fishX,
      y: fg.fishY,
      scale: heroScale,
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
  ctx.arc(x, y - 3, 5.8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#fff9ec';
  ctx.beginPath();
  ctx.arc(x, y - 3, 5.8, 0, Math.PI);
  ctx.fill();
  ctx.restore();
}

function drawLure(ctx, x, y, lure, clock) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(clock * 4) * 0.14);
  if (lure.id === 'glow-squid') {
    ctx.shadowColor = '#73e8f5';
    ctx.shadowBlur = 11;
  }
  ctx.fillStyle = lure.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 4.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lure.accent;
  ctx.beginPath();
  ctx.arc(3.2, 0, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d4e2e8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-6, 3, 3.6, 0, Math.PI);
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
    ctx.strokeStyle = 'rgba(10, 27, 40, 0.72)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(gaugeX, gaugeY, 35, -Math.PI * 0.78, -Math.PI * 0.12);
    ctx.stroke();

    const grad = ctx.createLinearGradient(gaugeX - 34, gaugeY, gaugeX + 34, gaugeY);
    grad.addColorStop(0, '#72e6c0');
    grad.addColorStop(0.65, '#ffd469');
    grad.addColorStop(1, '#ff7352');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(gaugeX, gaugeY, 35, -Math.PI * 0.78, -Math.PI * 0.78 + Math.PI * 0.66 * world.charge);
    ctx.stroke();

    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#fff9ec';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(10, 28, 42, 0.88)';
    ctx.lineWidth = 3;
    const pct = `${Math.round(world.charge * 100)}%`;
    ctx.strokeText(pct, gaugeX, gaugeY - 41);
    ctx.fillText(pct, gaugeX, gaugeY - 41);
    ctx.restore();
  } else if (state.phase === 'strike') {
    const bx = world.bobber.x;
    const by = waterY - 12;
    const pulse = 1 + Math.sin(world.clock * 16) * 0.08;
    ctx.save();
    ctx.translate(bx, by - 40);
    ctx.scale(pulse, pulse);
    const label = 'STRIKE! CLICK OR SPACE';
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(10, 27, 40, 0.88)';
    roundRect(ctx, -tw * 0.5 - 16, -21, tw + 32, 32, 16);
    ctx.fill();
    ctx.strokeStyle = '#e8bc6c';
    ctx.lineWidth = 2;
    roundRect(ctx, -tw * 0.5 - 16, -21, tw + 32, 32, 16);
    ctx.stroke();
    ctx.fillStyle = '#ffe27d';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  } else if (state.phase === 'fighting' && world.fight) {
    // Sleek diegetic curved maritime brass tension & stamina arc (keeps skyline open)
    const fg = world.fight;
    const ratio = Math.min(1, fg.tension / fg.maxTension);
    const staminaRatio = Math.max(0, Math.min(1, fg.stamina / fg.maxStamina));
    const cx = Math.round(viewW * 0.49);
    const cy = waterY - 8;
    const rOuter = 68;
    const aStart = -Math.PI * 0.88;
    const aEnd = -Math.PI * 0.12;
    const aSpan = aEnd - aStart;

    ctx.save();
    // Outer brass bezel arc
    ctx.strokeStyle = 'rgba(10, 27, 40, 0.82)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, aStart, aEnd);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(232, 188, 108, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter + 7, aStart, aEnd);
    ctx.stroke();

    // Tension fill arc
    const tGrad = ctx.createLinearGradient(cx - rOuter, cy, cx + rOuter, cy);
    tGrad.addColorStop(0, '#5ce0b8');
    tGrad.addColorStop(0.62, '#ffd469');
    tGrad.addColorStop(1, '#ff6a4d');
    ctx.strokeStyle = tGrad;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, aStart, aStart + aSpan * Math.max(0.04, ratio));
    ctx.stroke();

    // Inner fish stamina arc
    ctx.strokeStyle = 'rgba(10, 27, 40, 0.72)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter - 13, aStart + 0.08, aEnd - 0.08);
    ctx.stroke();
    ctx.strokeStyle = '#73dcf5';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter - 13, aStart + 0.08, aStart + 0.08 + (aSpan - 0.16) * Math.max(0.03, staminaRatio));
    ctx.stroke();

    // Glowing needle dot on tension arc
    const needleAngle = aStart + aSpan * ratio;
    ctx.fillStyle = '#fff9ec';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(needleAngle) * rOuter, cy + Math.sin(needleAngle) * rOuter, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp center readout & compact action cue pill
    ctx.textAlign = 'center';
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = ratio > 0.78 ? '#ff9d82' : '#ffe399';
    ctx.strokeStyle = 'rgba(8, 22, 34, 0.88)';
    ctx.lineWidth = 3.5;
    const pctText = `${Math.round(ratio * 100)}%`;
    ctx.strokeText(pctText, cx, cy - 22);
    ctx.fillText(pctText, cx, cy - 22);

    const statusText =
      fg.behavior === 'surging'
        ? `${fg.species.name} · SURGING (EASE / SHIFT)`
        : fg.behavior === 'breaching'
          ? `${fg.species.name} · BREACHING (PRESS S!)`
          : `${fg.species.name} · GLIDING (REEL)`;
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    const pw = ctx.measureText(statusText).width + 24;
    ctx.fillStyle = 'rgba(10, 27, 40, 0.86)';
    roundRect(ctx, cx - pw * 0.5, cy - rOuter - 32, pw, 22, 11);
    ctx.fill();
    ctx.strokeStyle = fg.behavior === 'surging' ? '#ff9262' : fg.behavior === 'breaching' ? '#ffe27a' : 'rgba(232, 188, 108, 0.6)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, cx - pw * 0.5, cy - rOuter - 32, pw, 22, 11);
    ctx.stroke();
    ctx.fillStyle = fg.behavior === 'surging' ? '#ffb68a' : fg.behavior === 'breaching' ? '#ffe27a' : '#8bf0d4';
    ctx.fillText(statusText, cx, cy - rOuter - 17);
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
