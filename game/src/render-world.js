// Painterly coastal fjord world renderer: layered sky, spot landmarks, god-rays, caustics, and water VFX.

import { getSpotById, getTimeForCast, getWeatherById } from './config.js';
import { getPierEdgeX, getRodHandlePos, getWaterlineBaseY, sampleWaveY } from './physics.js';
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

export function renderWorldScene(ctx, world, state, viewW, viewH) {
  const spot = getSpotById(state.spotId);
  const timeObj = getTimeForCast(state.castIndex);
  const weather = getWeatherById(state.weatherId);
  const waterY = getWaterlineBaseY(viewH);
  const pierX = getPierEdgeX(viewW);

  ctx.save();
  if (world.cameraShake > 0.2) {
    ctx.translate(
      Math.sin(world.clock * 48) * world.cameraShake * 0.45,
      Math.cos(world.clock * 54) * world.cameraShake * 0.35,
    );
  }

  drawSkyAndSun(ctx, world, spot, timeObj, weather, viewW, waterY);
  drawDistantFjord(ctx, world, spot, timeObj, viewW, waterY);
  drawUnderwaterVolume(ctx, world, spot, timeObj, pierX, waterY, viewW, viewH);
  drawSpotUnderwaterScenery(ctx, world, spot, pierX, waterY, viewW, viewH);
  drawAmbientShoal(ctx, world);
  drawPierAndSpotDock(ctx, world, spot, timeObj, pierX, waterY);
  drawAngler(ctx, world, viewW, viewH);
  drawWaterSurface(ctx, world, spot, timeObj, weather, viewW, viewH, waterY);
  drawWeatherOverlay(ctx, world, weather, viewW, viewH);

  const grain = getGrainPattern(ctx);
  if (grain) {
    ctx.save();
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }
  ctx.restore();
}

export function renderParticlesAndCallouts(ctx, world) {
  for (const p of world.particles) {
    const t = p.life / p.maxLife;
    const alpha = Math.max(0, 1 - t);
    if (p.type === 'ripple') {
      const r = 6 + (p.maxRadius - 6) * (1 - Math.pow(1 - t, 2));
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha * 0.78;
      ctx.lineWidth = 2.0 - t * 1.1;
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
    } else {
      ctx.save();
      ctx.globalAlpha = alpha * (p.type === 'wake' ? 0.54 : 0.9);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.32), 0, Math.PI * 2);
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
    ctx.strokeStyle = 'rgba(7, 24, 38, 0.85)';
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }
}

function drawSkyAndSun(ctx, world, spot, timeObj, weather, viewW, waterY) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, waterY + 8);
  skyGrad.addColorStop(0, timeObj.skyTop);
  skyGrad.addColorStop(0.56, timeObj.skyMid);
  skyGrad.addColorStop(1, timeObj.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, waterY + 8);

  const sunX = viewW * (spot.id === 'sunken-lighthouse' ? 0.72 : 0.68);
  const sunY = waterY * (1 - timeObj.sunElevation * 1.45);
  const sunR = timeObj.id === 'cobalt-dusk' ? 30 : 38;

  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.25, sunX, sunY, sunR * 4.8);
  halo.addColorStop(0, timeObj.sunColor);
  halo.addColorStop(0.28, 'rgba(255, 240, 196, 0.45)');
  halo.addColorStop(1, 'rgba(255, 240, 196, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 4.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = timeObj.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Layered painterly cumulus clouds with cool undersides & sunlit rims
  const isDusk = timeObj.id === 'cobalt-dusk';
  const alphaScale = weather.id === 'sunshower' ? 0.56 : 0.86;
  const clouds = [
    { x: 0.26, y: 0.25, w: 168, h: 36, speed: 5.5 },
    { x: 0.52, y: 0.17, w: 210, h: 42, speed: 4.2 },
    { x: 0.83, y: 0.29, w: 155, h: 32, speed: 5.0 },
  ];
  for (const cl of clouds) {
    const cx = ((cl.x * viewW + world.clock * cl.speed) % (viewW + 260)) - 130;
    const cy = waterY * cl.y;
    ctx.save();
    ctx.globalAlpha = alphaScale;
    ctx.fillStyle = isDusk ? '#6d5e80' : '#bfd8e6';
    drawCloudCluster(ctx, cx, cy + 5, cl.w, cl.h * 0.9);
    ctx.fillStyle = isDusk ? '#f0b897' : '#fffdf7';
    drawCloudCluster(ctx, cx - 2, cy, cl.w * 0.96, cl.h * 0.88);
    ctx.restore();
  }

  // Circling seabirds
  ctx.strokeStyle = isDusk ? 'rgba(32, 26, 52, 0.72)' : 'rgba(29, 55, 78, 0.56)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const bx = ((viewW * (0.42 + i * 0.13) + world.clock * (12 + i * 2)) % (viewW + 80)) - 40;
    const by = waterY * (0.21 + (i % 2) * 0.11) + Math.sin(world.clock * 2.5 + i) * 5;
    const flap = Math.sin(world.clock * 5.2 + i * 1.4) * 3.5;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + flap);
    ctx.stroke();
  }
}

function drawCloudCluster(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.36, h * 0.44, 0, 0, Math.PI * 2);
  ctx.ellipse(cx - w * 0.23, cy + h * 0.12, w * 0.24, h * 0.34, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + w * 0.25, cy + h * 0.14, w * 0.25, h * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDistantFjord(ctx, world, spot, timeObj, viewW, waterY) {
  const isDusk = timeObj.id === 'cobalt-dusk';
  const farColor = spot.id === 'glacier-shelf' ? (isDusk ? '#4a6287' : '#8cbcd4') : isDusk ? '#393d63' : '#6b9ab0';
  const nearColor = spot.id === 'glacier-shelf' ? (isDusk ? '#314c70' : '#6298b5') : isDusk ? '#262f4d' : '#416d7d';
  const sunLit = isDusk ? 'rgba(247, 174, 126, 0.22)' : 'rgba(255, 249, 224, 0.25)';

  // Far mountain ridge
  ctx.fillStyle = farColor;
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.lineTo(0, waterY - 74);
  ctx.lineTo(viewW * 0.18, waterY - 106);
  ctx.lineTo(viewW * 0.36, waterY - 64);
  ctx.lineTo(viewW * 0.56, waterY - 118);
  ctx.lineTo(viewW * 0.78, waterY - 78);
  ctx.lineTo(viewW, waterY - 98);
  ctx.lineTo(viewW, waterY);
  ctx.closePath();
  ctx.fill();

  // Sunlit alpine ridge highlight facet
  ctx.fillStyle = sunLit;
  ctx.beginPath();
  ctx.moveTo(viewW * 0.56, waterY - 118);
  ctx.lineTo(viewW * 0.78, waterY - 78);
  ctx.lineTo(viewW * 0.62, waterY - 68);
  ctx.closePath();
  ctx.fill();

  // Soft horizon atmospheric mist
  const mist = ctx.createLinearGradient(0, waterY - 46, 0, waterY);
  mist.addColorStop(0, 'rgba(255, 255, 255, 0)');
  mist.addColorStop(1, isDusk ? 'rgba(223, 144, 114, 0.2)' : 'rgba(232, 248, 255, 0.28)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, waterY - 46, viewW, 46);

  // Mid headland cliffs
  ctx.fillStyle = nearColor;
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.lineTo(0, waterY - 52);
  ctx.lineTo(viewW * 0.14, waterY - 64);
  ctx.lineTo(viewW * 0.30, waterY - 26);
  ctx.lineTo(viewW * 0.44, waterY - 12);
  ctx.lineTo(viewW * 0.62, waterY - 4);
  ctx.lineTo(viewW * 0.80, waterY - 34);
  ctx.lineTo(viewW * 0.92, waterY - 58);
  ctx.lineTo(viewW, waterY - 44);
  ctx.lineTo(viewW, waterY);
  ctx.closePath();
  ctx.fill();

  if (spot.id === 'kelp-sound') {
    drawSeaStack(ctx, viewW * 0.78, waterY, 58, 78, nearColor);
    drawSeaStack(ctx, viewW * 0.89, waterY, 76, 98, '#2b4754');
  } else if (spot.id === 'glacier-shelf') {
    drawFacetedIceberg(ctx, viewW * 0.52, waterY + 2, 122, 70);
    drawFacetedIceberg(ctx, viewW * 0.83, waterY + 2, 158, 92);
  } else if (spot.id === 'sunken-lighthouse') {
    const tx = viewW * 0.88;
    ctx.fillStyle = '#1f263d';
    ctx.fillRect(tx - 10, waterY - 92, 20, 46);
    ctx.fillStyle = '#ffd175';
    ctx.fillRect(tx - 6, waterY - 96, 12, 8);
  } else {
    for (let i = 0; i < 8; i++) {
      const tx = viewW * (0.025 + i * 0.032);
      const ty = waterY - 48 - (i % 3) * 8;
      ctx.fillStyle = isDusk ? '#1f363c' : '#2d5c4e';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 34);
      ctx.lineTo(tx - 12, ty);
      ctx.lineTo(tx + 12, ty);
      ctx.closePath();
      ctx.fill();
      if (i % 2 === 1) {
        ctx.fillStyle = '#ece3d5';
        ctx.fillRect(tx - 1.5, ty - 15, 3, 15);
      }
    }
  }
}

function drawSeaStack(ctx, x, waterY, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.52, waterY + 4);
  ctx.lineTo(x - w * 0.35, waterY - h);
  ctx.lineTo(x + w * 0.25, waterY - h * 0.92);
  ctx.lineTo(x + w * 0.52, waterY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(235, 252, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(x, waterY + 1, w * 0.56, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFacetedIceberg(ctx, cx, waterY, w, h) {
  ctx.save();
  ctx.fillStyle = '#eefaff';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, waterY);
  ctx.lineTo(cx - w * 0.28, waterY - h * 0.72);
  ctx.lineTo(cx - w * 0.04, waterY - h);
  ctx.lineTo(cx + w * 0.05, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a4dff2';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.04, waterY - h);
  ctx.lineTo(cx + w * 0.2, waterY - h * 0.66);
  ctx.lineTo(cx + w * 0.05, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6dbad9';
  ctx.beginPath();
  ctx.moveTo(cx + w * 0.2, waterY - h * 0.66);
  ctx.lineTo(cx + w * 0.36, waterY - h * 0.54);
  ctx.lineTo(cx + w * 0.5, waterY);
  ctx.lineTo(cx + w * 0.05, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawUnderwaterVolume(ctx, world, spot, timeObj, pierX, waterY, viewW, viewH) {
  const waterGrad = ctx.createLinearGradient(0, waterY, 0, viewH);
  waterGrad.addColorStop(0, spot.waterTop);
  waterGrad.addColorStop(0.45, spot.waterMid);
  waterGrad.addColorStop(1, spot.waterDeep);
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterY, viewW, viewH - waterY);

  // Sun specular reflection column on water surface
  const sunX = viewW * (spot.id === 'sunken-lighthouse' ? 0.72 : 0.68);
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const ry = waterY + 6 + i * 7;
    const rw = (48 - i * 5) + Math.sin(world.clock * 2.6 + i) * 10;
    ctx.fillStyle = timeObj.id === 'cobalt-dusk'
      ? `rgba(255, 198, 128, ${0.36 - i * 0.045})`
      : `rgba(255, 250, 224, ${0.38 - i * 0.05})`;
    ctx.beginPath();
    ctx.ellipse(sunX + Math.sin(world.clock * 1.8 + i) * 6, ry, rw, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Volumetric diagonal sun god-rays
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const baseX = viewW * (0.24 + i * 0.13) + Math.sin(world.clock * 0.45 + i) * 24;
    const topW = 42 + (i % 3) * 20;
    const botW = topW * 2.6;
    const shiftX = -118;
    const rayGrad = ctx.createLinearGradient(baseX, waterY, baseX + shiftX, viewH);
    const a = timeObj.rayAlpha * (0.72 + 0.28 * Math.sin(world.clock * 0.9 + i * 1.3));
    rayGrad.addColorStop(0, `rgba(224, 253, 255, ${a})`);
    rayGrad.addColorStop(0.68, `rgba(145, 232, 240, ${a * 0.34})`);
    rayGrad.addColorStop(1, 'rgba(145, 232, 240, 0)');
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
  ctx.fillStyle = isTrench ? 'rgba(255, 224, 130, 0.52)' : 'rgba(232, 254, 255, 0.38)';
  for (let i = 0; i < 22; i++) {
    const mx = pierX + 40 + ((i * 113 + world.clock * (6 + (i % 3) * 3)) % Math.max(200, viewW - pierX - 60));
    const my = waterY + 35 + ((i * 71 + Math.sin(world.clock + i) * 14) % Math.max(120, viewH - waterY - 80));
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

function drawSpotUnderwaterScenery(ctx, world, spot, pierX, waterY, viewW, viewH) {
  // Back reef shelves
  ctx.save();
  ctx.fillStyle = spot.rockColor;
  ctx.globalAlpha = 0.58;
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  ctx.lineTo(0, viewH - 96);
  ctx.quadraticCurveTo(viewW * 0.2, viewH - 134, viewW * 0.42, viewH - 74);
  ctx.quadraticCurveTo(viewW * 0.65, viewH - 122, viewW * 0.88, viewH - 86);
  ctx.lineTo(viewW, viewH - 108);
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (spot.id === 'glacier-shelf') {
    drawSubmergedIceKeel(ctx, viewW * 0.52, waterY, 130, 182);
    drawSubmergedIceKeel(ctx, viewW * 0.83, waterY, 168, 224);
  }

  if (spot.id === 'sunken-lighthouse') {
    drawSunkenLighthouseRuin(ctx, world, viewW * 0.78, viewH - 48);
  }

  // Sculpted seabed sand + boulder clusters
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

  const boulders = [0.32, 0.54, 0.74, 0.91];
  for (let i = 0; i < boulders.length; i++) {
    const bx = viewW * boulders[i];
    const by = viewH - 28 + Math.sin(bx * 0.008 + 1.2) * 8;
    const bw = 34 + (i % 2) * 18;
    const bh = 16 + (i % 3) * 6;
    ctx.fillStyle = spot.rockColor;
    ctx.beginPath();
    ctx.ellipse(bx, by, bw, bh, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 255, 250, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(bx, by, bw, bh, 0, Math.PI + 0.3, -0.3);
    ctx.stroke();
  }

  // Shimmering seabed caustic ribbons
  ctx.save();
  ctx.strokeStyle = 'rgba(220, 255, 250, 0.36)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 6; i++) {
    const cx = viewW * (0.28 + i * 0.12) + Math.sin(world.clock * 1.4 + i) * 18;
    const cy = viewH - 20 + Math.sin(cx * 0.01) * 7;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 36 + (i % 2) * 14, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Swaying ribbon kelp fronds
  const kelpClusters = spot.id === 'kelp-sound'
    ? [0.26, 0.31, 0.42, 0.54, 0.65, 0.72, 0.84, 0.92]
    : spot.id === 'glacier-shelf'
      ? [0.30, 0.68]
      : [0.28, 0.48, 0.72, 0.88];
  for (let i = 0; i < kelpClusters.length; i++) {
    const kx = viewW * kelpClusters[i];
    const kh = spot.id === 'kelp-sound' ? 148 + (i % 3) * 62 : 76 + (i % 2) * 32;
    drawKelpStalk(ctx, world, kx, viewH - 26, kh, spot.foliageColor, i);
  }

  // Pier underwater pilings with barnacle/algae band near waterline
  const pilings = [pierX - 135, pierX - 75, pierX - 20];
  for (const px of pilings) {
    if (px < 10) continue;
    ctx.fillStyle = '#253c47';
    ctx.fillRect(px - 7, waterY, 14, viewH - waterY - 22);
    ctx.fillStyle = 'rgba(130, 222, 224, 0.2)';
    ctx.fillRect(px - 7, waterY, 4, viewH - waterY - 22);
    ctx.fillStyle = 'rgba(42, 92, 74, 0.75)';
    ctx.fillRect(px - 8, waterY + 4, 16, 16);
  }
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
  ctx.fillStyle = 'rgba(130, 165, 195, 0.16)';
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

  const glowPulse = 0.84 + Math.sin(world.clock * 2.2) * 0.14;
  const coneGrad = ctx.createLinearGradient(0, -140, -250, -180);
  coneGrad.addColorStop(0, `rgba(255, 228, 128, ${0.44 * glowPulse})`);
  coneGrad.addColorStop(1, 'rgba(255, 196, 84, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(-8, -142);
  ctx.lineTo(-250, -236);
  ctx.lineTo(-244, -98);
  ctx.lineTo(-8, -134);
  ctx.closePath();
  ctx.fill();

  const beamGrad = ctx.createRadialGradient(0, -140, 4, 0, -140, 195);
  beamGrad.addColorStop(0, `rgba(255, 228, 125, ${0.9 * glowPulse})`);
  beamGrad.addColorStop(0.28, `rgba(255, 182, 74, ${0.38 * glowPulse})`);
  beamGrad.addColorStop(1, 'rgba(255, 182, 74, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.arc(0, -140, 195, 0, Math.PI * 2);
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
  grad.addColorStop(0, 'rgba(154, 238, 255, 0.54)');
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

function drawAmbientShoal(ctx, world) {
  for (const fish of world.ambientFish) {
    drawArticulatedFish(ctx, fish.species, {
      x: fish.x,
      y: fish.y,
      scale: fish.scale,
      angle: fish.dir >= 0 ? 0 : Math.PI,
      flipY: fish.dir < 0,
      spinePhase: fish.spinePhase,
      alpha: 0.82,
      highlight: false,
    });
  }
}

function drawPierAndSpotDock(ctx, world, spot, timeObj, pierX, waterY) {
  const deckY = waterY - 22;
  const houseX = Math.max(12, pierX - 245);
  ctx.save();

  // Spot-specific dock architecture so every spot looks distinct above water!
  if (spot.id === 'birch-pier') {
    ctx.fillStyle = '#a84432';
    ctx.fillRect(houseX, deckY - 68, 96, 68);
    ctx.fillStyle = 'rgba(30, 12, 10, 0.14)';
    for (let y = deckY - 60; y < deckY; y += 10) ctx.fillRect(houseX, y, 96, 2);
    ctx.fillStyle = '#f2e6cf';
    ctx.fillRect(houseX + 54, deckY - 46, 24, 24);
    ctx.fillStyle = timeObj.id === 'cobalt-dusk' ? '#ffcf70' : '#ffe6a3';
    ctx.fillRect(houseX + 57, deckY - 43, 18, 18);
    ctx.fillStyle = '#2f4554';
    ctx.beginPath();
    ctx.moveTo(houseX - 10, deckY - 66);
    ctx.lineTo(houseX + 48, deckY - 104);
    ctx.lineTo(houseX + 106, deckY - 66);
    ctx.closePath();
    ctx.fill();
  } else if (spot.id === 'kelp-sound') {
    // Weathered stone & timber kelp-harbor shed + lobster pots
    ctx.fillStyle = '#4e5d66';
    ctx.fillRect(houseX + 8, deckY - 54, 78, 54);
    ctx.fillStyle = '#2f4547';
    ctx.fillRect(houseX + 4, deckY - 60, 86, 8);
    ctx.fillStyle = '#c9883e';
    ctx.fillRect(houseX + 102, deckY - 22, 22, 22);
    ctx.strokeStyle = '#6b4726';
    ctx.lineWidth = 2;
    ctx.strokeRect(houseX + 102, deckY - 22, 22, 22);
  } else if (spot.id === 'glacier-shelf') {
    // Frosted timber expedition cabin + snow roof + floating foreground ice floe
    ctx.fillStyle = '#536e85';
    ctx.fillRect(houseX + 6, deckY - 56, 82, 56);
    ctx.fillStyle = '#eff9ff';
    ctx.beginPath();
    ctx.moveTo(houseX - 4, deckY - 54);
    ctx.lineTo(houseX + 47, deckY - 84);
    ctx.lineTo(houseX + 98, deckY - 54);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffdf87';
    ctx.fillRect(houseX + 48, deckY - 38, 20, 18);
    // Drifting ice floe at right edge
    ctx.fillStyle = '#dff5ff';
    ctx.fillRect(pierX + 42, waterY - 4, 48, 8);
    ctx.fillStyle = '#8acfe8';
    ctx.fillRect(pierX + 46, waterY + 3, 40, 4);
  } else {
    // Sunken Lighthouse: weathered dark storm shelter + mooring bollard
    ctx.fillStyle = '#2d3b4d';
    ctx.fillRect(houseX + 10, deckY - 50, 72, 50);
    ctx.fillStyle = '#1d2736';
    ctx.fillRect(houseX + 4, deckY - 58, 84, 10);
    ctx.fillStyle = '#ffc966';
    ctx.fillRect(houseX + 50, deckY - 36, 16, 16);
  }

  // Pier pilings & cross bracing
  const pilings = [pierX - 135, pierX - 75, pierX - 20];
  ctx.strokeStyle = '#4e3725';
  ctx.lineWidth = 4;
  if (pilings[0] > 10) {
    ctx.beginPath();
    ctx.moveTo(pilings[0], deckY + 8);
    ctx.lineTo(pilings[1], waterY + 2);
    ctx.moveTo(pilings[1], deckY + 8);
    ctx.lineTo(pilings[0], waterY + 2);
    ctx.stroke();
  }
  for (const px of pilings) {
    if (px < 10) continue;
    ctx.fillStyle = '#5c412c';
    ctx.fillRect(px - 7, deckY - 12, 14, waterY - deckY + 14);
    ctx.fillStyle = spot.id === 'glacier-shelf' ? '#e7f6ff' : '#8c6647';
    ctx.fillRect(px - 7, deckY - 14, 14, 4);
  }

  // Cedar deck planks
  ctx.fillStyle = '#755338';
  ctx.fillRect(0, deckY, pierX + 8, 10);
  ctx.fillStyle = spot.id === 'glacier-shelf' ? '#d8effa' : '#9c7350';
  ctx.fillRect(0, deckY - 3, pierX + 10, 4);

  // Tackle crate & hanging lantern post with warm glow halo
  ctx.fillStyle = '#543b28';
  ctx.fillRect(pierX - 108, deckY - 18, 28, 15);
  ctx.fillStyle = '#385769';
  ctx.fillRect(pierX - 104, deckY - 21, 20, 4);

  const lx = pierX - 18;
  ctx.fillStyle = '#3e332c';
  ctx.fillRect(lx - 2, deckY - 48, 4, 48);
  const lGlow = ctx.createRadialGradient(lx, deckY - 50, 2, lx, deckY - 50, 26);
  lGlow.addColorStop(0, 'rgba(255, 224, 130, 0.85)');
  lGlow.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = lGlow;
  ctx.beginPath();
  ctx.arc(lx, deckY - 50, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe596';
  ctx.beginPath();
  ctx.arc(lx, deckY - 50, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAngler(ctx, world, viewW, viewH) {
  const handle = getRodHandlePos(viewW, viewH);
  const footY = getWaterlineBaseY(viewH) - 24;
  const ax = handle.x - 24;
  const lean = world.anglerLean * 22;

  ctx.save();
  ctx.fillStyle = '#213647';
  ctx.fillRect(ax - 7, footY - 22, 6, 22);
  ctx.fillRect(ax + 3, footY - 22, 6, 22);
  ctx.fillStyle = '#18242e';
  ctx.fillRect(ax - 8, footY - 5, 9, 5);
  ctx.fillRect(ax + 3, footY - 5, 10, 5);

  ctx.translate(ax + lean * 0.45, footY - 22);
  ctx.rotate(world.anglerLean * 0.35);

  // Oilskin coat + highlight fold
  ctx.fillStyle = '#d98a2b';
  ctx.beginPath();
  ctx.moveTo(-11, 2);
  ctx.lineTo(-8, -28);
  ctx.lineTo(10, -28);
  ctx.lineTo(13, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 224, 150, 0.28)';
  ctx.fillRect(2, -26, 6, 26);

  // Fluttering crimson scarf tail
  const scarfFlutter = Math.sin(world.clock * 4.5) * 3;
  ctx.fillStyle = '#a83c32';
  ctx.fillRect(-7, -30, 16, 5);
  ctx.beginPath();
  ctx.moveTo(-7, -28);
  ctx.lineTo(-18, -24 + scarfFlutter);
  ctx.lineTo(-16, -19 + scarfFlutter);
  ctx.lineTo(-6, -25);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f2cbb0';
  ctx.beginPath();
  ctx.arc(2, -37, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#294c66';
  ctx.beginPath();
  ctx.arc(1, -40, 8.5, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-8, -42, 18, 4);

  ctx.strokeStyle = '#c97b22';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, -22);
  ctx.lineTo(22, -16);
  ctx.stroke();
  ctx.restore();
}

function drawWaterSurface(ctx, world, spot, timeObj, weather, viewW, viewH, waterY) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, waterY + 26);
  for (let x = 0; x <= viewW; x += 14) {
    ctx.lineTo(x, sampleWaveY(x, world.clock, weather, viewH));
  }
  ctx.lineTo(viewW, waterY + 26);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.fill();

  ctx.beginPath();
  for (let x = 0; x <= viewW; x += 10) {
    const wy = sampleWaveY(x, world.clock, weather, viewH);
    if (x === 0) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.strokeStyle = timeObj.id === 'cobalt-dusk' ? 'rgba(255, 210, 165, 0.78)' : 'rgba(235, 253, 255, 0.88)';
  ctx.lineWidth = 2.8;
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
    ctx.strokeStyle = 'rgba(232, 248, 255, 0.28)';
    ctx.lineWidth = 1.2;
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
