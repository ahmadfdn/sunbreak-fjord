// Above-water painterly fjord renderer: fBm alpine ridges, cumulus clouds, spot docks, moored skiff, and angler.

import { getSpotById, getTimeForCast, getWeatherById } from './config.js';
import { getPierEdgeX, getRodHandlePos, getWaterlineBaseY } from './physics.js';

let skyBufCanvas = null;

function hash1d(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function fbm1d(x, seed) {
  let val = 0;
  let amp = 0.52;
  let freq = 1;
  for (let o = 0; o < 4; o++) {
    const i = Math.floor(x * freq + seed);
    const f = x * freq + seed - i;
    const u = f * f * (3 - 2 * f);
    val += amp * (hash1d(i) * (1 - u) + hash1d(i + 1) * u);
    amp *= 0.48;
    freq *= 2.08;
  }
  return val;
}

export function renderSkyScene(ctx, world, state, viewW, viewH) {
  const spot = getSpotById(state.spotId);
  const timeObj = getTimeForCast(state.castIndex);
  const weather = getWeatherById(state.weatherId);
  const waterY = getWaterlineBaseY(viewH);
  const pierX = getPierEdgeX(viewW);
  const bufH = waterY + 14;

  if (typeof document !== 'undefined') {
    if (!skyBufCanvas) skyBufCanvas = document.createElement('canvas');
    if (skyBufCanvas.width !== viewW || skyBufCanvas.height !== bufH) {
      skyBufCanvas.width = viewW;
      skyBufCanvas.height = bufH;
    }
    const sctx = skyBufCanvas.getContext('2d');
    if (sctx) {
      sctx.clearRect(0, 0, viewW, bufH);
      drawAtmosphereAndSun(sctx, world, spot, timeObj, weather, viewW, waterY);
      drawMountainLayers(sctx, world, spot, timeObj, viewW, waterY);
      drawDockArchitecture(sctx, world, spot, timeObj, pierX, waterY);
      drawMooredSkiff(sctx, world, spot, pierX, waterY);
      drawAnglerFigure(sctx, world, viewW, viewH);
      ctx.drawImage(skyBufCanvas, 0, 0);
      return skyBufCanvas;
    }
  }

  drawAtmosphereAndSun(ctx, world, spot, timeObj, weather, viewW, waterY);
  drawMountainLayers(ctx, world, spot, timeObj, viewW, waterY);
  drawDockArchitecture(ctx, world, spot, timeObj, pierX, waterY);
  drawMooredSkiff(ctx, world, spot, pierX, waterY);
  drawAnglerFigure(ctx, world, viewW, viewH);
  return null;
}

function drawAtmosphereAndSun(ctx, world, spot, timeObj, weather, viewW, waterY) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, waterY + 14);
  skyGrad.addColorStop(0, timeObj.skyTop);
  skyGrad.addColorStop(0.54, timeObj.skyMid);
  skyGrad.addColorStop(1, timeObj.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, waterY + 14);

  const sunX = viewW * (spot.id === 'sunken-lighthouse' ? 0.72 : 0.67);
  const sunY = waterY * (1 - timeObj.sunElevation * 1.48);
  const sunR = timeObj.id === 'cobalt-dusk' ? 28 : 35;

  // Layered warm sun corona
  const corona = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 5.2);
  corona.addColorStop(0, timeObj.sunColor);
  corona.addColorStop(0.22, 'rgba(255, 240, 192, 0.46)');
  corona.addColorStop(0.55, 'rgba(255, 214, 152, 0.16)');
  corona.addColorStop(1, 'rgba(255, 214, 152, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 5.2, 0, Math.PI * 2);
  ctx.fill();

  if (spot.id === 'glacier-shelf') {
    ctx.save();
    ctx.strokeStyle = 'rgba(220, 248, 255, 0.24)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 2.7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = timeObj.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Multi-puff painterly cumulus banks
  const isDusk = timeObj.id === 'cobalt-dusk';
  const cloudAlpha = weather.id === 'sunshower' ? 0.62 : 0.9;
  const banks = [
    { x: 0.22, y: 0.25, w: 185, h: 42, spd: 4.8 },
    { x: 0.50, y: 0.17, w: 230, h: 48, spd: 3.6 },
    { x: 0.82, y: 0.27, w: 170, h: 38, spd: 4.3 },
  ];
  for (const b of banks) {
    const cx = ((b.x * viewW + world.clock * b.spd) % (viewW + 280)) - 140;
    const cy = waterY * b.y;
    ctx.save();
    ctx.globalAlpha = cloudAlpha;
    ctx.fillStyle = isDusk ? '#5f5278' : '#b2cedf';
    drawCumulusBank(ctx, cx + 2, cy + 5, b.w, b.h * 0.92);
    ctx.fillStyle = isDusk ? '#ebad8d' : '#fffdf6';
    drawCumulusBank(ctx, cx, cy, b.w, b.h * 0.88);
    ctx.restore();
  }

  // Gulls circling near the cliffline
  ctx.strokeStyle = isDusk ? 'rgba(28, 22, 46, 0.72)' : 'rgba(28, 52, 74, 0.56)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const bx = ((viewW * (0.39 + i * 0.14) + world.clock * (11 + i * 2)) % (viewW + 80)) - 40;
    const by = waterY * (0.21 + (i % 2) * 0.1) + Math.sin(world.clock * 2.4 + i) * 4;
    const flap = Math.sin(world.clock * 5.2 + i * 1.4) * 3.5;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + flap);
    ctx.stroke();
  }
}

function drawCumulusBank(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.28, cy + h * 0.16, w * 0.21, h * 0.28, 0, 0, Math.PI * 2);
  ctx.ellipse(cx - w * 0.1, cy - h * 0.04, w * 0.25, h * 0.42, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + w * 0.12, cy - h * 0.08, w * 0.27, h * 0.46, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + w * 0.3, cy + h * 0.14, w * 0.20, h * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMountainLayers(ctx, world, spot, timeObj, viewW, waterY) {
  const isDusk = timeObj.id === 'cobalt-dusk';
  const isIce = spot.id === 'glacier-shelf';

  // Far alpine range
  drawRidge(ctx, viewW, waterY, 44, 96, 0.0036, 11.4, isIce ? (isDusk ? '#4a648a' : '#8cbcd6') : isDusk ? '#393e66' : '#6c9cb3', true);
  // Mid fjord cliffs
  drawRidge(ctx, viewW, waterY, 22, 68, 0.0052, 29.7, isIce ? (isDusk ? '#334c70' : '#649ab8') : isDusk ? '#293352' : '#4a7788', false);

  // Valley mist softening the shoreline
  const mist = ctx.createLinearGradient(0, waterY - 38, 0, waterY + 8);
  mist.addColorStop(0, 'rgba(255, 255, 255, 0)');
  mist.addColorStop(1, isDusk ? 'rgba(220, 146, 118, 0.24)' : 'rgba(235, 250, 255, 0.34)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, waterY - 38, viewW, 46);

  // Near forested headland + spot-specific coastal features
  const nearColor = isIce ? (isDusk ? '#243a58' : '#4a7f9c') : isDusk ? '#1e2740' : '#315865';
  ctx.fillStyle = nearColor;
  ctx.beginPath();
  ctx.moveTo(0, waterY + 8);
  for (let x = 0; x <= viewW; x += 18) {
    const dip = Math.exp(-Math.pow((x - viewW * 0.56) / (viewW * 0.22), 2));
    const h = (1 - dip * 0.85) * (24 + fbm1d(x * 0.007, 53.2) * 44);
    ctx.lineTo(x, waterY - h);
  }
  ctx.lineTo(viewW, waterY + 8);
  ctx.closePath();
  ctx.fill();

  if (spot.id === 'birch-pier') {
    drawBirchAndPineShore(ctx, viewW, waterY, isDusk);
  } else if (spot.id === 'kelp-sound') {
    drawSeaStackArch(ctx, viewW * 0.84, waterY, nearColor);
  } else if (spot.id === 'glacier-shelf') {
    drawCrystallineIceberg(ctx, viewW * 0.53, waterY + 4, 134, 78);
    drawCrystallineIceberg(ctx, viewW * 0.84, waterY + 4, 174, 102);
  } else if (spot.id === 'sunken-lighthouse') {
    const tx = viewW * 0.89;
    ctx.fillStyle = '#1b2236';
    ctx.fillRect(tx - 11, waterY - 86, 22, 48);
    const beam = ctx.createLinearGradient(tx, waterY - 92, tx - 260, waterY - 140);
    beam.addColorStop(0, 'rgba(255, 224, 128, 0.45)');
    beam.addColorStop(1, 'rgba(255, 224, 128, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(tx - 6, waterY - 92);
    ctx.lineTo(tx - 260, waterY - 160);
    ctx.lineTo(tx - 250, waterY - 76);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(tx - 7, waterY - 95, 14, 9);
  }
}

function drawRidge(ctx, viewW, waterY, minH, spanH, freq, seed, color, snowTips) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, waterY + 8);
  const pts = [];
  for (let x = 0; x <= viewW; x += 22) {
    const h = minH + fbm1d(x * freq, seed) * spanH;
    pts.push({ x, y: waterY - h });
    ctx.lineTo(x, waterY - h);
  }
  ctx.lineTo(viewW, waterY + 8);
  ctx.closePath();
  ctx.fill();

  if (snowTips) {
    ctx.save();
    ctx.clip();
    const snowLine = waterY - (minH + spanH * 0.52);
    const snowGrad = ctx.createLinearGradient(0, waterY - minH - spanH, 0, snowLine + 24);
    snowGrad.addColorStop(0, 'rgba(255, 252, 244, 0.56)');
    snowGrad.addColorStop(0.65, 'rgba(240, 248, 255, 0.22)');
    snowGrad.addColorStop(1, 'rgba(240, 248, 255, 0)');
    ctx.fillStyle = snowGrad;
    ctx.fillRect(0, 0, viewW, snowLine + 26);
    ctx.restore();
  }
  ctx.restore();
}

function drawBirchAndPineShore(ctx, viewW, waterY, isDusk) {
  for (let i = 0; i < 11; i++) {
    const tx = viewW * (0.015 + i * 0.025);
    const ty = waterY - 38 - (i % 3) * 9;
    const th = 28 + (i % 3) * 10;
    ctx.fillStyle = isDusk ? '#1b3138' : '#285245';
    ctx.beginPath();
    ctx.moveTo(tx, ty - th);
    ctx.lineTo(tx - 11, ty - th * 0.35);
    ctx.lineTo(tx - 6, ty - th * 0.35);
    ctx.lineTo(tx - 13, ty);
    ctx.lineTo(tx + 13, ty);
    ctx.lineTo(tx + 6, ty - th * 0.35);
    ctx.lineTo(tx + 11, ty - th * 0.35);
    ctx.closePath();
    ctx.fill();
    if (i % 3 === 1) {
      ctx.fillStyle = '#efe5d6';
      ctx.fillRect(tx - 1.5, ty - 16, 3, 16);
    }
  }
}

function drawSeaStackArch(ctx, cx, waterY, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - 88, waterY + 6);
  ctx.lineTo(cx - 64, waterY - 96);
  ctx.lineTo(cx - 12, waterY - 108);
  ctx.lineTo(cx + 58, waterY - 82);
  ctx.lineTo(cx + 86, waterY + 6);
  ctx.lineTo(cx + 36, waterY + 6);
  ctx.quadraticCurveTo(cx + 10, waterY - 48, cx - 22, waterY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(235, 253, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - 54, waterY + 2, 34, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 60, waterY + 2, 30, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrystallineIceberg(ctx, cx, waterY, w, h) {
  ctx.save();
  ctx.fillStyle = '#f2fbff';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, waterY);
  ctx.lineTo(cx - w * 0.28, waterY - h * 0.72);
  ctx.lineTo(cx - w * 0.04, waterY - h);
  ctx.lineTo(cx + w * 0.05, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a4e1f5';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.04, waterY - h);
  ctx.lineTo(cx + w * 0.21, waterY - h * 0.66);
  ctx.lineTo(cx + w * 0.05, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#62b3d4';
  ctx.beginPath();
  ctx.moveTo(cx + w * 0.21, waterY - h * 0.66);
  ctx.lineTo(cx + w * 0.37, waterY - h * 0.54);
  ctx.lineTo(cx + w * 0.5, waterY);
  ctx.lineTo(cx + w * 0.05, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDockArchitecture(ctx, world, spot, timeObj, pierX, waterY) {
  const deckY = waterY - 22;
  const houseX = Math.max(10, pierX - 248);
  ctx.save();

  if (spot.id === 'birch-pier') {
    // Stone chimney + drifting hearth smoke
    ctx.fillStyle = '#5f6870';
    ctx.fillRect(houseX + 18, deckY - 110, 14, 28);
    ctx.fillStyle = 'rgba(245, 240, 232, 0.42)';
    for (let s = 0; s < 4; s++) {
      const sy = deckY - 118 - s * 11 - ((world.clock * 8 + s * 4) % 12);
      const sx = houseX + 25 + Math.sin(world.clock * 1.4 + s) * 6 + s * 5;
      ctx.beginPath();
      ctx.arc(sx, sy, 5 + s * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Red Nordic clapboard boathouse
    ctx.fillStyle = '#a33f2e';
    ctx.fillRect(houseX, deckY - 70, 100, 70);
    ctx.fillStyle = 'rgba(28, 10, 8, 0.16)';
    for (let y = deckY - 62; y < deckY; y += 9) ctx.fillRect(houseX, y, 100, 2);
    // Warm mullioned window
    ctx.fillStyle = '#f2e8d4';
    ctx.fillRect(houseX + 56, deckY - 48, 26, 26);
    ctx.fillStyle = timeObj.id === 'cobalt-dusk' ? '#ffc966' : '#ffe9a8';
    ctx.fillRect(houseX + 59, deckY - 45, 20, 20);
    ctx.fillStyle = '#73513a';
    ctx.fillRect(houseX + 68, deckY - 45, 2, 20);
    ctx.fillRect(houseX + 59, deckY - 36, 20, 2);
    // Shingled gable roof
    ctx.fillStyle = '#2b404e';
    ctx.beginPath();
    ctx.moveTo(houseX - 11, deckY - 68);
    ctx.lineTo(houseX + 50, deckY - 108);
    ctx.lineTo(houseX + 111, deckY - 68);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dfcfb8';
    ctx.fillRect(houseX - 2, deckY - 70, 104, 3);
  } else if (spot.id === 'kelp-sound') {
    ctx.fillStyle = '#4a5a63';
    ctx.fillRect(houseX + 8, deckY - 56, 82, 56);
    ctx.fillStyle = '#293e42';
    ctx.fillRect(houseX + 2, deckY - 64, 94, 10);
    ctx.fillStyle = '#c48339';
    ctx.fillRect(houseX + 104, deckY - 22, 22, 22);
    ctx.strokeStyle = '#634121';
    ctx.lineWidth = 2;
    ctx.strokeRect(houseX + 104, deckY - 22, 22, 22);
  } else if (spot.id === 'glacier-shelf') {
    ctx.fillStyle = '#4f6b82';
    ctx.fillRect(houseX + 6, deckY - 58, 84, 58);
    ctx.fillStyle = '#f0faff';
    ctx.beginPath();
    ctx.moveTo(houseX - 6, deckY - 56);
    ctx.lineTo(houseX + 48, deckY - 88);
    ctx.lineTo(houseX + 102, deckY - 56);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(houseX + 50, deckY - 40, 20, 18);
  } else {
    ctx.fillStyle = '#2b394a';
    ctx.fillRect(houseX + 10, deckY - 52, 74, 52);
    ctx.fillStyle = '#1b2433';
    ctx.fillRect(houseX + 4, deckY - 60, 86, 10);
    ctx.fillStyle = '#ffc966';
    ctx.fillRect(houseX + 50, deckY - 38, 16, 16);
  }

  // Pier pilings & cross-bracing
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

  // Planked timber deck + rope coil + tackle box
  ctx.fillStyle = '#735137';
  ctx.fillRect(0, deckY, pierX + 8, 10);
  ctx.fillStyle = spot.id === 'glacier-shelf' ? '#d8effa' : '#a17652';
  ctx.fillRect(0, deckY - 3, pierX + 10, 4);

  ctx.fillStyle = '#543b28';
  ctx.fillRect(pierX - 110, deckY - 18, 28, 15);
  ctx.fillStyle = '#385769';
  ctx.fillRect(pierX - 106, deckY - 21, 20, 4);
  ctx.strokeStyle = '#d4b787';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(pierX - 50, deckY - 5, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Warm brass pier lantern with soft glow halo + deck light pool
  const lx = pierX - 18;
  ctx.fillStyle = '#382f28';
  ctx.fillRect(lx - 2, deckY - 48, 4, 48);
  const deckGlow = ctx.createRadialGradient(lx, deckY, 2, lx, deckY, 44);
  deckGlow.addColorStop(0, 'rgba(255, 224, 128, 0.34)');
  deckGlow.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = deckGlow;
  ctx.fillRect(lx - 44, deckY - 4, 88, 12);

  const lGlow = ctx.createRadialGradient(lx, deckY - 50, 2, lx, deckY - 50, 30);
  lGlow.addColorStop(0, 'rgba(255, 224, 130, 0.88)');
  lGlow.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = lGlow;
  ctx.beginPath();
  ctx.arc(lx, deckY - 50, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe596';
  ctx.beginPath();
  ctx.arc(lx, deckY - 50, 5.2, 0, Math.PI * 2);
  ctx.fill();

  // Perched gull on outer pier piling post
  if (pilings[0] > 24) {
    const gx = pilings[0];
    const gy = deckY - 14;
    ctx.fillStyle = '#f4f0e8';
    ctx.beginPath();
    ctx.ellipse(gx, gy - 4, 7, 4.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + 5, gy - 9, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e59a38';
    ctx.beginPath();
    ctx.moveTo(gx + 8, gy - 9);
    ctx.lineTo(gx + 12, gy - 8);
    ctx.lineTo(gx + 8, gy - 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawMooredSkiff(ctx, world, spot, pierX, waterY) {
  if (spot.id === 'glacier-shelf') {
    ctx.save();
    ctx.fillStyle = '#e5f7ff';
    ctx.fillRect(pierX + 34, waterY - 4, 54, 8);
    ctx.fillStyle = '#8acfe8';
    ctx.fillRect(pierX + 38, waterY + 3, 46, 4);
    ctx.restore();
    return;
  }
  const bx = pierX + 46;
  const by = waterY + 1 + Math.sin(world.clock * 1.9) * 2.2;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.sin(world.clock * 1.6) * 0.035);
  ctx.fillStyle = '#8b5736';
  ctx.beginPath();
  ctx.moveTo(-34, -8);
  ctx.lineTo(36, -10);
  ctx.quadraticCurveTo(30, 5, 18, 6);
  ctx.lineTo(-22, 6);
  ctx.quadraticCurveTo(-32, 3, -34, -8);
  ctx.closePath();
  ctx.fill();
  // Wooden oar resting along gunwale
  ctx.strokeStyle = '#c49663';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-22, -11);
  ctx.lineTo(24, -8);
  ctx.stroke();
  ctx.fillStyle = '#efe5cf';
  ctx.fillRect(-34, -10, 70, 3);
  ctx.fillStyle = '#613a21';
  ctx.fillRect(-6, -7, 12, 3);
  ctx.strokeStyle = 'rgba(218, 194, 150, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-32, -8);
  ctx.quadraticCurveTo(-48, -4, -64, -20);
  ctx.stroke();
  ctx.restore();
}

function drawAnglerFigure(ctx, world, viewW, viewH) {
  const handle = getRodHandlePos(viewW, viewH);
  const footY = getWaterlineBaseY(viewH) - 24;
  const ax = handle.x - 24;
  const lean = world.anglerLean * 22;

  ctx.save();
  ctx.fillStyle = '#203546';
  ctx.fillRect(ax - 7, footY - 22, 6, 22);
  ctx.fillRect(ax + 3, footY - 22, 6, 22);
  ctx.fillStyle = '#18242e';
  ctx.fillRect(ax - 8, footY - 5, 9, 5);
  ctx.fillRect(ax + 3, footY - 5, 10, 5);

  ctx.translate(ax + lean * 0.45, footY - 22);
  ctx.rotate(world.anglerLean * 0.35);

  ctx.fillStyle = '#d98a2b';
  ctx.beginPath();
  ctx.moveTo(-11, 2);
  ctx.lineTo(-8, -28);
  ctx.lineTo(10, -28);
  ctx.lineTo(13, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 226, 156, 0.3)';
  ctx.fillRect(2, -26, 6, 26);

  const scarfFlutter = Math.sin(world.clock * 4.5) * 3;
  ctx.fillStyle = '#a83c32';
  ctx.fillRect(-7, -30, 16, 5);
  ctx.beginPath();
  ctx.moveTo(-7, -28);
  ctx.lineTo(-19, -24 + scarfFlutter);
  ctx.lineTo(-17, -19 + scarfFlutter);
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
