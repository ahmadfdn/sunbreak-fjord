// Underwater optical renderer: wave-rippled sky reflections, additive god-rays, caustic lattice, kelp, and splash VFX.

import { getSpotById, getTimeForCast, getWeatherById } from './config.js';
import { getPierEdgeX, getWaterlineBaseY, sampleWaveY } from './physics.js';
import { drawArticulatedFish } from './render-fish.js';

let grainPatternCache = null;

function getGrainPattern(ctx) {
  if (grainPatternCache) return grainPatternCache;
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  const img = tctx.createImageData(96, 96);
  let s = 1337;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const v = 115 + (s & 31);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v - 6;
    img.data[i + 3] = 10;
  }
  tctx.putImageData(img, 0, 0);
  grainPatternCache = ctx.createPattern(tile, 'repeat');
  return grainPatternCache;
}

export function renderWaterScene(ctx, skyBuf, world, state, viewW, viewH) {
  const spot = getSpotById(state.spotId);
  const timeObj = getTimeForCast(state.castIndex);
  const weather = getWeatherById(state.weatherId);
  const waterY = getWaterlineBaseY(viewH);
  const pierX = getPierEdgeX(viewW);

  drawWaterColumn(ctx, skyBuf, world, spot, timeObj, pierX, waterY, viewW, viewH);
  drawUnderwaterScenery(ctx, world, spot, pierX, waterY, viewW, viewH);
  drawDepthFoggedShoal(ctx, world, waterY, viewH);
  drawWaterMeniscusAndGlint(ctx, world, spot, timeObj, weather, viewW, viewH, waterY);
  drawDepthRuler(ctx, world, state, spot, waterY, viewW, viewH);
  drawWeatherOverlay(ctx, world, weather, viewW, viewH);

  const grain = getGrainPattern(ctx);
  if (grain) {
    ctx.save();
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }
}

export function renderParticlesAndCallouts(ctx, world) {
  for (const p of world.particles) {
    const t = p.life / p.maxLife;
    const alpha = Math.max(0, 1 - t);
    if (p.type === 'ripple') {
      const r = 6 + (p.maxRadius - 6) * (1 - Math.pow(1 - t, 2));
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha * 0.82;
      ctx.lineWidth = 2.2 - t * 1.2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (p.type === 'sparkle') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(world.clock * 3 + p.size);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const s = p.size * (1 - t * 0.4);
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.4);
      ctx.lineTo(s * 0.4, -s * 0.4);
      ctx.lineTo(s * 1.4, 0);
      ctx.lineTo(s * 0.4, s * 0.4);
      ctx.lineTo(0, s * 1.4);
      ctx.lineTo(-s * 0.4, s * 0.4);
      ctx.lineTo(-s * 1.4, 0);
      ctx.lineTo(-s * 0.4, -s * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.type === 'splash') {
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = p.color;
      const r = p.size * (1.25 - t * 0.35);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.arc(p.x - r * 0.65, p.y + r * 0.25, r * 0.68, 0, Math.PI * 2);
      ctx.arc(p.x + r * 0.65, p.y + r * 0.25, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = alpha * (p.type === 'wake' ? 0.64 : 0.92);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.3), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  for (const c of world.callouts) {
    const t = c.life / c.maxLife;
    const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(7, 24, 38, 0.86)';
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }
}

function drawWaterColumn(ctx, skyBuf, world, spot, timeObj, pierX, waterY, viewW, viewH) {
  const waterGrad = ctx.createLinearGradient(0, waterY, 0, viewH);
  waterGrad.addColorStop(0, spot.waterTop);
  waterGrad.addColorStop(0.42, spot.waterMid);
  waterGrad.addColorStop(1, spot.waterDeep);
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterY, viewW, viewH - waterY);

  // Real-time vertically flipped, wave-rippled sky/mountain/boathouse reflection
  if (skyBuf) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, waterY, viewW, 108);
    ctx.clip();
    const reflDepth = 104;
    const bandH = 4;
    const srcH = skyBuf.height;
    for (let dy = 0; dy < reflDepth; dy += bandH) {
      const ratio = dy / reflDepth;
      const sy = Math.max(0, srcH - 16 - dy * 1.45);
      const dispX = Math.sin(world.clock * 2.4 + dy * 0.22) * (2.5 + ratio * 7.5);
      ctx.globalAlpha = 0.26 * (1 - ratio * 0.88);
      ctx.drawImage(skyBuf, 0, sy, viewW, bandH + 1, dispX, waterY + dy, viewW, bandH + 1);
    }
    ctx.restore();
  }

  // Additive diagonal volumetric sun god-rays
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const baseX = viewW * (0.24 + i * 0.13) + Math.sin(world.clock * 0.45 + i) * 24;
    const topW = 46 + (i % 3) * 22;
    const botW = topW * 2.7;
    const shiftX = -124;
    const rayGrad = ctx.createLinearGradient(baseX, waterY, baseX + shiftX, viewH);
    const a = timeObj.rayAlpha * 0.65 * (0.72 + 0.28 * Math.sin(world.clock * 0.9 + i * 1.3));
    rayGrad.addColorStop(0, `rgba(175, 245, 255, ${a})`);
    rayGrad.addColorStop(0.66, `rgba(92, 198, 224, ${a * 0.3})`);
    rayGrad.addColorStop(1, 'rgba(92, 198, 224, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(baseX, waterY);
    ctx.lineTo(baseX + topW, waterY);
    ctx.lineTo(baseX + botW + shiftX, viewH);
    ctx.lineTo(baseX + shiftX, viewH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Floating sunlit plankton / bioluminescent motes
  ctx.save();
  const isTrench = spot.id === 'sunken-lighthouse';
  ctx.fillStyle = isTrench ? 'rgba(255, 224, 130, 0.56)' : 'rgba(232, 254, 255, 0.42)';
  for (let i = 0; i < 24; i++) {
    const mx = pierX + 40 + ((i * 113 + world.clock * (6 + (i % 3) * 3)) % Math.max(200, viewW - pierX - 60));
    const my = waterY + 36 + ((i * 71 + Math.sin(world.clock + i) * 14) % Math.max(120, viewH - waterY - 80));
    ctx.beginPath();
    ctx.arc(mx, my, 1.2 + (i % 3) * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Rising oxygen bubbles
  ctx.save();
  for (const b of world.bubbles) {
    ctx.globalAlpha = b.alpha;
    ctx.strokeStyle = 'rgba(232, 252, 255, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawUnderwaterScenery(ctx, world, spot, pierX, waterY, viewW, viewH) {
  // Parallax back reef ridge
  ctx.save();
  ctx.fillStyle = spot.rockColor;
  ctx.globalAlpha = 0.58;
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  ctx.lineTo(0, viewH - 96);
  ctx.quadraticCurveTo(viewW * 0.2, viewH - 134, viewW * 0.42, viewH - 74);
  ctx.quadraticCurveTo(viewW * 0.65, viewH - 124, viewW * 0.88, viewH - 86);
  ctx.lineTo(viewW, viewH - 108);
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (spot.id === 'glacier-shelf') {
    drawSubmergedIceKeel(ctx, viewW * 0.53, waterY, 134, 186);
    drawSubmergedIceKeel(ctx, viewW * 0.84, waterY, 174, 232);
  } else if (spot.id === 'sunken-lighthouse') {
    drawSunkenLighthouseRuin(ctx, world, viewW * 0.78, viewH - 48);
  }

  // Sculpted seabed + boulder outcrops
  ctx.fillStyle = spot.sandColor;
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  ctx.lineTo(0, viewH - 36);
  for (let x = 0; x <= viewW; x += 64) {
    const h = Math.sin(x * 0.008 + 1.2) * 14 + Math.cos(x * 0.02) * 7;
    ctx.lineTo(x, viewH - 34 + h);
  }
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();

  const boulders = [0.30, 0.52, 0.72, 0.90];
  for (let i = 0; i < boulders.length; i++) {
    const bx = viewW * boulders[i];
    const by = viewH - 28 + Math.sin(bx * 0.008 + 1.2) * 8;
    const bw = 36 + (i % 2) * 18;
    const bh = 16 + (i % 3) * 6;
    ctx.fillStyle = spot.rockColor;
    ctx.beginPath();
    ctx.ellipse(bx, by, bw, bh, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 255, 250, 0.36)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(bx, by, bw, bh, 0, Math.PI + 0.3, -0.3);
    ctx.stroke();
  }

  // Interlocking seabed caustic light lattice
  ctx.save();
  ctx.strokeStyle = 'rgba(220, 255, 250, 0.38)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 8; i++) {
    const cx = viewW * (0.24 + i * 0.1) + Math.sin(world.clock * 1.4 + i) * 16;
    const cy = viewH - 20 + Math.sin(cx * 0.01) * 7;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34 + (i % 2) * 14, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Dense swaying ribbon kelp
  const kelpClusters = spot.id === 'kelp-sound'
    ? [0.25, 0.31, 0.40, 0.51, 0.62, 0.70, 0.82, 0.91]
    : spot.id === 'glacier-shelf'
      ? [0.30, 0.68]
      : [0.28, 0.48, 0.71, 0.88];
  for (let i = 0; i < kelpClusters.length; i++) {
    const kx = viewW * kelpClusters[i];
    const kh = spot.id === 'kelp-sound' ? 156 + (i % 3) * 60 : 78 + (i % 2) * 32;
    drawKelpStalk(ctx, world, kx, viewH - 26, kh, spot.foliageColor, i);
  }

  // Coral fans / sea anemones on reef boulders
  const coralSpots = [0.31, 0.53, 0.73];
  for (let i = 0; i < coralSpots.length; i++) {
    const cx = viewW * coralSpots[i] + 18;
    const cy = viewH - 34 + Math.sin(cx * 0.008 + 1.2) * 8;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(232, 134, 96, 0.62)' : 'rgba(104, 212, 184, 0.56)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let b = -1; b <= 1; b++) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + b * 8, cy - 12, cx + b * 14, cy - 20);
      ctx.stroke();
    }
  }

  // Submerged pier pilings with vertical depth fog
  const pilings = [pierX - 135, pierX - 75, pierX - 20];
  for (const px of pilings) {
    if (px < 10) continue;
    const pGrad = ctx.createLinearGradient(px, waterY, px, viewH - 22);
    pGrad.addColorStop(0, 'rgba(33, 55, 66, 0.95)');
    pGrad.addColorStop(1, 'rgba(16, 44, 58, 0.32)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(px - 7, waterY, 14, viewH - waterY - 22);
    ctx.fillStyle = 'rgba(130, 222, 224, 0.18)';
    ctx.fillRect(px - 7, waterY, 4, viewH - waterY - 22);
    ctx.fillStyle = 'rgba(42, 94, 74, 0.78)';
    ctx.fillRect(px - 8, waterY + 4, 16, 16);
  }
}

function drawDepthRuler(ctx, world, state, spot, waterY, viewW, viewH) {
  if (state.phase === 'caught' && state.lastCatch && !state.activePanel) return;
  const rx = viewW - 14;
  const topY = waterY + 18;
  const botY = viewH - 104;
  if (botY <= topY + 60) return;

  let activeY = null;
  if (state.phase === 'fighting' && world.fight) activeY = world.fight.fishY;
  else if (state.phase === 'sinking' || state.phase === 'nibble' || state.phase === 'strike') activeY = world.bobber.y;
  const clampedY = activeY !== null ? Math.max(topY, Math.min(botY, activeY)) : null;

  ctx.save();
  ctx.strokeStyle = 'rgba(220, 246, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rx, topY);
  ctx.lineTo(rx, botY);
  ctx.stroke();

  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(220, 246, 255, 0.56)';
  for (let i = 0; i <= 3; i++) {
    const t = i / 3;
    const ty = topY + (botY - topY) * t;
    const m = Math.round(t * spot.maxDepthM);
    ctx.beginPath();
    ctx.moveTo(rx - 5, ty);
    ctx.lineTo(rx, ty);
    ctx.stroke();
    if (clampedY === null || Math.abs(ty - clampedY) > 15) {
      ctx.fillText(`${m}m`, rx - 8, ty + 3);
    }
  }

  if (clampedY !== null) {
    const depthM = Math.max(1, Math.round(((clampedY - topY) / (botY - topY)) * spot.maxDepthM));
    ctx.fillStyle = '#ffd978';
    ctx.beginPath();
    ctx.moveTo(rx - 7, clampedY);
    ctx.lineTo(rx + 1, clampedY - 4);
    ctx.lineTo(rx + 1, clampedY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillText(`${depthM}m`, rx - 10, clampedY + 3);
  }
  ctx.restore();
}

function drawSunkenLighthouseRuin(ctx, world, lx, ly) {
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#253147';
  ctx.beginPath();
  ctx.moveTo(-34, 14);
  ctx.lineTo(-20, -124);
  ctx.lineTo(20, -124);
  ctx.lineTo(34, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(130, 165, 195, 0.18)';
  ctx.fillRect(-21, -88, 42, 16);
  ctx.fillRect(-25, -44, 50, 16);
  ctx.fillStyle = '#b57f2c';
  ctx.fillRect(-22, -128, 44, 6);
  ctx.fillStyle = '#d49d42';
  ctx.fillRect(-15, -150, 30, 22);
  ctx.fillStyle = '#334257';
  ctx.beginPath();
  ctx.moveTo(-22, -150);
  ctx.lineTo(0, -170);
  ctx.lineTo(22, -150);
  ctx.closePath();
  ctx.fill();

  const glowPulse = 0.85 + Math.sin(world.clock * 2.2) * 0.14;
  const coneGrad = ctx.createLinearGradient(0, -140, -260, -180);
  coneGrad.addColorStop(0, `rgba(255, 228, 128, ${0.46 * glowPulse})`);
  coneGrad.addColorStop(1, 'rgba(255, 196, 84, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(-8, -142);
  ctx.lineTo(-260, -242);
  ctx.lineTo(-252, -96);
  ctx.lineTo(-8, -134);
  ctx.closePath();
  ctx.fill();

  const beamGrad = ctx.createRadialGradient(0, -140, 4, 0, -140, 200);
  beamGrad.addColorStop(0, `rgba(255, 228, 125, ${0.92 * glowPulse})`);
  beamGrad.addColorStop(0.28, `rgba(255, 182, 74, ${0.4 * glowPulse})`);
  beamGrad.addColorStop(1, 'rgba(255, 182, 74, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.arc(0, -140, 200, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff3b8';
  ctx.beginPath();
  ctx.arc(0, -140, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSubmergedIceKeel(ctx, cx, waterY, w, depth) {
  ctx.save();
  const grad = ctx.createLinearGradient(cx, waterY, cx, waterY + depth);
  grad.addColorStop(0, 'rgba(154, 238, 255, 0.56)');
  grad.addColorStop(1, 'rgba(42, 130, 178, 0.08)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.46, waterY);
  ctx.lineTo(cx - w * 0.18, waterY + depth * 0.76);
  ctx.lineTo(cx + w * 0.04, waterY + depth);
  ctx.lineTo(cx + w * 0.42, waterY + depth * 0.54);
  ctx.lineTo(cx + w * 0.48, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawKelpStalk(ctx, world, x, baseY, height, color, idx) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  const sway1 = Math.sin(world.clock * 1.5 + idx) * 14;
  const sway2 = Math.cos(world.clock * 1.2 + idx * 1.7) * 20;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.bezierCurveTo(x + sway1, baseY - height * 0.35, x - sway1 * 0.6, baseY - height * 0.7, x + sway2, baseY - height);
  ctx.stroke();

  ctx.fillStyle = color;
  for (let s = 1; s <= 5; s++) {
    const t = s / 5.4;
    const lx = x + sway2 * t;
    const ly = baseY - height * t;
    const side = s % 2 === 0 ? 1 : -1;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(lx + side * 9, ly, 11, 4.2, side * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDepthFoggedShoal(ctx, world, waterY, viewH) {
  const span = Math.max(180, viewH - waterY);
  const fg = world.fight;
  for (const fish of world.ambientFish) {
    if (fg && Math.hypot(fish.x - fg.fishX, fish.y - fg.fishY) < 110) continue;
    const depthRatio = Math.max(0, Math.min(1, (fish.y - waterY) / span));
    // Depth-fogged alpha (0.44..0.68) so the bright Hero Hooked Fish dominates visually!
    const fogAlpha = 0.66 - depthRatio * 0.22;
    drawArticulatedFish(ctx, fish.species, {
      x: fish.x,
      y: fish.y,
      scale: fish.scale * 0.92,
      angle: fish.dir >= 0 ? 0 : Math.PI,
      flipY: fish.dir < 0,
      spinePhase: fish.spinePhase,
      alpha: fogAlpha,
      highlight: false,
    });
  }
}

function drawWaterMeniscusAndGlint(ctx, world, spot, timeObj, weather, viewW, viewH, waterY) {
  const sunX = viewW * (spot.id === 'sunken-lighthouse' ? 0.72 : 0.67);

  // Sun specular reflection column dancing on surface ripples
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const ry = waterY + 6 + i * 7;
    const rw = (52 - i * 5) + Math.sin(world.clock * 2.6 + i) * 11;
    ctx.fillStyle = timeObj.id === 'cobalt-dusk'
      ? `rgba(255, 198, 128, ${0.4 - i * 0.048})`
      : `rgba(255, 252, 228, ${0.42 - i * 0.052})`;
    ctx.beginPath();
    ctx.ellipse(sunX + Math.sin(world.clock * 1.8 + i) * 6, ry, rw, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Translucent surface meniscus band
  ctx.beginPath();
  ctx.moveTo(0, waterY + 22);
  for (let x = 0; x <= viewW; x += 12) {
    ctx.lineTo(x, sampleWaveY(x, world.clock, weather, viewH));
  }
  ctx.lineTo(viewW, waterY + 22);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.fill();

  // Crisp sunlit waterline foam crest
  ctx.beginPath();
  for (let x = 0; x <= viewW; x += 10) {
    const wy = sampleWaveY(x, world.clock, weather, viewH);
    if (x === 0) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.strokeStyle = timeObj.id === 'cobalt-dusk' ? 'rgba(255, 214, 168, 0.82)' : 'rgba(240, 254, 255, 0.92)';
  ctx.lineWidth = 3.0;
  ctx.stroke();
  ctx.restore();
}

function drawWeatherOverlay(ctx, world, weather, viewW, viewH) {
  if (weather.mistAlpha > 0) {
    ctx.fillStyle = `rgba(220, 240, 248, ${weather.mistAlpha})`;
    ctx.fillRect(0, 0, viewW, viewH * 0.42);
  }
  if (weather.rainCount > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 248, 255, 0.32)';
    ctx.lineWidth = 1.25;
    for (let i = 0; i < weather.rainCount; i++) {
      const rx = ((i * 89 + world.clock * 180) % (viewW + 40)) - 20;
      const ry = (i * 53 + world.clock * 520) % (viewH * 0.42);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 16);
      ctx.stroke();
    }
    ctx.restore();
  }
}
