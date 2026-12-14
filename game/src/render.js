// Canvas rendering for Emberfall Tactics: terrain tiles, unit sprites, UI chrome.
// All art is drawn with paths and gradients — no image assets.

import { CLASSES } from './data.js';

export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill || 'rgba(26,20,44,0.92)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(232,179,75,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  rr(ctx, x + 4, y + 4, w - 8, h - 8, 11);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color || '#f4ecd9';
  ctx.font = (weight || 600) + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawButton(ctx, b, hover, enabled) {
  ctx.save();
  const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  if (!enabled) { grad.addColorStop(0, '#4a4358'); grad.addColorStop(1, '#37304a'); }
  else if (hover) { grad.addColorStop(0, '#f0c35c'); grad.addColorStop(1, '#c98a2d'); }
  else if (b.primary) { grad.addColorStop(0, '#d9a441'); grad.addColorStop(1, '#a8741f'); }
  else { grad.addColorStop(0, '#4b3f6e'); grad.addColorStop(1, '#332a52'); }
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = enabled ? 'rgba(255,230,170,0.8)' : 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 17,
    !enabled ? '#9a93ad' : (b.primary || hover ? '#2a1c05' : '#f4ecd9'), 'center', 700);
  ctx.restore();
}

// Deterministic per-tile pseudo-random in [0,1) so decoration never flickers.
function hash2(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + (salt || 0) * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function tree(ctx, cx, cy, s, tone) {
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(cx - 2 * s, cy + 6 * s, 4 * s, 8 * s);
  const greens = tone ? ['#2e6b3e', '#3c8a50', '#55a866'] : ['#275c36', '#347a47', '#47965c'];
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.4) * s;
    const top = cy - (16 + i * 8) * s;
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(cx - w, top + 16 * s);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w, top + 16 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,220,0.25)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 32 * s);
  ctx.lineTo(cx + 5 * s, cy - 18 * s);
  ctx.lineTo(cx, cy - 18 * s);
  ctx.closePath();
  ctx.fill();
}

export function drawTile(ctx, gx, gy, px, py, ts, glyph, time) {
  const even = (gx + gy) % 2 === 0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, ts, ts);
  ctx.clip();
  if (glyph === '~' || glyph === 'B') {
    const g = ctx.createLinearGradient(px, py, px, py + ts);
    g.addColorStop(0, '#2d6fa8');
    g.addColorStop(1, '#1c4d7d');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, ts, ts);
    ctx.strokeStyle = 'rgba(190,230,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 12 + i * 16 + Math.sin(time * 2 + gx * 1.7 + i) * 2;
      ctx.beginPath();
      for (let x = 0; x <= ts; x += 6) {
        const yy = wy + Math.sin((x / ts) * Math.PI * 2 + time * 3 + i * 2) * 2.2;
        if (x === 0) ctx.moveTo(px + x, yy); else ctx.lineTo(px + x, yy);
      }
      ctx.stroke();
    }
    if (glyph === 'B') {
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(px, py + 8, ts, ts - 16);
      ctx.fillStyle = '#a87c48';
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 3 + i * 11, py + 10, 8, ts - 20);
      ctx.fillStyle = '#6e4c28';
      ctx.fillRect(px, py + 6, ts, 5);
      ctx.fillRect(px, py + ts - 11, ts, 5);
      ctx.fillStyle = '#54391d';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.arc(px + 7 + i * 11, py + 8.5, 1.8, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(px + 7 + i * 11, py + ts - 8.5, 1.8, 0, 7); ctx.fill();
      }
    }
  } else {
    const base = glyph === '=' ? (even ? '#c2a06b' : '#b8935c')
      : glyph === '#' ? (even ? '#8d8fa3' : '#7e8095')
      : glyph === 'S' ? (even ? '#a8b8a0' : '#99ab91')
      : (even ? '#6fae52' : '#64a249');
    ctx.fillStyle = base;
    ctx.fillRect(px, py, ts, ts);
    const shade = ctx.createLinearGradient(px, py, px, py + ts);
    shade.addColorStop(0, 'rgba(255,255,230,0.14)');
    shade.addColorStop(1, 'rgba(0,40,0,0.16)');
    ctx.fillStyle = shade;
    ctx.fillRect(px, py, ts, ts);
    // speckles / grass tufts / pebbles
    for (let i = 0; i < 7; i++) {
      const dx = px + 5 + hash2(gx, gy, i) * (ts - 10);
      const dy = py + 5 + hash2(gy, gx, i + 20) * (ts - 10);
      if (glyph === '=' || glyph === '#') {
        ctx.fillStyle = 'rgba(90,70,45,0.35)';
        ctx.beginPath(); ctx.ellipse(dx, dy, 3.2, 2, 0, 0, 7); ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(30,80,30,0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(dx, dy); ctx.lineTo(dx - 2, dy - 5);
        ctx.moveTo(dx + 2, dy); ctx.lineTo(dx + 3, dy - 6);
        ctx.stroke();
        if (hash2(gx, gy, i + 40) > 0.82) {
          ctx.fillStyle = ['#f6d365', '#f2a7c3', '#ffffff'][i % 3];
          ctx.beginPath(); ctx.arc(dx + 4, dy - 3, 2, 0, 7); ctx.fill();
        }
      }
    }
    if (glyph === 'F') {
      tree(ctx, px + ts * 0.34, py + ts * 0.62, 0.92, even);
      tree(ctx, px + ts * 0.68, py + ts * 0.7, 0.72, !even);
      tree(ctx, px + ts * 0.52, py + ts * 0.44, 0.58, even);
    } else if (glyph === 'H') {
      ctx.fillStyle = '#8a9a58';
      ctx.beginPath();
      ctx.moveTo(px + 4, py + ts - 8);
      ctx.quadraticCurveTo(px + ts / 2, py - 6, px + ts - 4, py + ts - 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a5b56e';
      ctx.beginPath();
      ctx.moveTo(px + ts / 2, py + 8);
      ctx.quadraticCurveTo(px + ts * 0.78, py + ts * 0.55, px + ts - 4, py + ts - 8);
      ctx.lineTo(px + ts / 2, py + ts - 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,240,0.75)';
      ctx.beginPath();
      ctx.moveTo(px + ts / 2 - 7, py + 16);
      ctx.quadraticCurveTo(px + ts / 2, py + 6, px + ts / 2 + 7, py + 16);
      ctx.quadraticCurveTo(px + ts / 2, py + 21, px + ts / 2 - 7, py + 16);
      ctx.fill();
    } else if (glyph === '#') {
      ctx.strokeStyle = 'rgba(50,52,70,0.55)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 7, py + 7, ts - 14, ts - 14);
      ctx.fillStyle = '#6d6f84';
      [[8, 8], [ts - 16, 8], [8, ts - 16], [ts - 16, ts - 16]].forEach(([cx, cy]) => {
        ctx.fillRect(px + cx, py + cy, 8, 8);
      });
      ctx.fillStyle = '#c24a3d';
      ctx.beginPath();
      ctx.moveTo(px + ts / 2, py + 12);
      ctx.lineTo(px + ts / 2 + 11, py + 16);
      ctx.lineTo(px + ts / 2, py + 20);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#4a3a22';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + ts / 2, py + 10); ctx.lineTo(px + ts / 2, py + 24); ctx.stroke();
    } else if (glyph === 'S') {
      ctx.fillStyle = '#cfd6c8';
      [[0.3, 0.62, 15], [0.7, 0.62, 15], [0.5, 0.4, 19]].forEach(([fx, fy, h]) => {
        ctx.fillRect(px + ts * fx - 4, py + ts * fy - h, 8, h);
        ctx.fillStyle = '#aebba6';
        ctx.fillRect(px + ts * fx - 5, py + ts * fy - h - 4, 10, 5);
        ctx.fillStyle = '#cfd6c8';
      });
      const glow = 0.35 + Math.sin(time * 2.4 + gx) * 0.15;
      const rg = ctx.createRadialGradient(px + ts / 2, py + ts / 2, 2, px + ts / 2, py + ts / 2, ts * 0.55);
      rg.addColorStop(0, 'rgba(255,240,180,' + glow + ')');
      rg.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(px, py, ts, ts);
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,30,20,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
}

// ---- unit sprites -------------------------------------------------------
// Each class gets a distinct silhouette: plumed knight, hooded archer,
// pointy-hat mage, robed cleric, horse-mounted cavalry, and foe variants.

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function humanoid(ctx, u, cx, cy, s, bob) {
  const c = CLASSES[u.cls];
  const foe = u.side === 'foe';
  const y = cy + bob;
  // legs
  limb(ctx, cx - 4 * s, y + 8 * s, cx - 5 * s, y + 17 * s, 4.4 * s, c.dark);
  limb(ctx, cx + 4 * s, y + 8 * s, cx + 5 * s, y + 17 * s, 4.4 * s, c.dark);
  // torso (robe classes flare wider)
  const robe = u.cls === 'mage' || u.cls === 'cleric' || u.cls === 'hexer' || u.cls === 'shaman' || u.cls === 'warden';
  const grad = ctx.createLinearGradient(cx, y - 12 * s, cx, y + 12 * s);
  grad.addColorStop(0, c.color);
  grad.addColorStop(1, c.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  if (robe) {
    ctx.moveTo(cx - 6 * s, y - 10 * s);
    ctx.lineTo(cx + 6 * s, y - 10 * s);
    ctx.lineTo(cx + 10 * s, y + 16 * s);
    ctx.lineTo(cx - 10 * s, y + 16 * s);
  } else {
    ctx.moveTo(cx - 8 * s, y - 10 * s);
    ctx.lineTo(cx + 8 * s, y - 10 * s);
    ctx.lineTo(cx + 6.5 * s, y + 10 * s);
    ctx.lineTo(cx - 6.5 * s, y + 10 * s);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.1 * s;
  ctx.stroke();
  // belt / sash
  ctx.fillStyle = foe ? '#2a2026' : '#5a3d22';
  ctx.fillRect(cx - 7 * s, y + 4 * s, 14 * s, 3 * s);
  ctx.fillStyle = '#e8b34b';
  ctx.fillRect(cx - 2 * s, y + 4 * s, 4 * s, 3 * s);
  // head
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(cx, y - 16 * s, 6.4 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.stroke();
  // eyes
  ctx.fillStyle = foe ? '#ff5a3d' : '#26202e';
  ctx.beginPath(); ctx.arc(cx - 2.3 * s, y - 16 * s, 1 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 2.3 * s, y - 16 * s, 1 * s, 0, 7); ctx.fill();
  return { c, y };
}

function drawGear(ctx, u, cx, cy, s, bob, time) {
  const c = CLASSES[u.cls];
  const y = cy + bob;
  const foe = u.side === 'foe';
  if (u.cls === 'knight' || u.cls === 'warden') {
    // helm + plume / horns
    ctx.fillStyle = u.cls === 'knight' ? '#cfd6e4' : '#232633';
    ctx.beginPath(); ctx.arc(cx, y - 17 * s, 7 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 7 * s, y - 17.5 * s, 14 * s, 2.6 * s);
    if (u.cls === 'knight') {
      ctx.fillStyle = '#c24a3d';
      ctx.beginPath();
      ctx.moveTo(cx - 2 * s, y - 23 * s);
      ctx.quadraticCurveTo(cx + 8 * s, y - 27 * s, cx + 9 * s, y - 19 * s);
      ctx.quadraticCurveTo(cx + 3 * s, y - 21 * s, cx - 2 * s, y - 20 * s);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#e8e2d2';
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath(); ctx.moveTo(cx - 6 * s, y - 20 * s); ctx.quadraticCurveTo(cx - 12 * s, y - 26 * s, cx - 10 * s, y - 30 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 6 * s, y - 20 * s); ctx.quadraticCurveTo(cx + 12 * s, y - 26 * s, cx + 10 * s, y - 30 * s); ctx.stroke();
    }
    // shield
    ctx.fillStyle = foe ? '#3a3f52' : '#b03a30';
    ctx.beginPath();
    ctx.moveTo(cx - 14 * s, y - 8 * s);
    ctx.lineTo(cx - 6 * s, y - 8 * s);
    ctx.lineTo(cx - 6 * s, y + 4 * s);
    ctx.quadraticCurveTo(cx - 10 * s, y + 10 * s, cx - 14 * s, y + 4 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 1.4 * s; ctx.stroke();
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath(); ctx.arc(cx - 10 * s, y - 1 * s, 2.2 * s, 0, 7); ctx.fill();
    // sword raised
    limb(ctx, cx + 7 * s, y - 6 * s, cx + 13 * s, y - 12 * s, 4 * s, c.dark);
    limb(ctx, cx + 13 * s, y - 12 * s, cx + 19 * s, y - 24 * s, 3 * s, '#e6ecf5');
    limb(ctx, cx + 10.5 * s, y - 15 * s, cx + 15.5 * s, y - 10 * s, 2.2 * s, '#e8b34b');
  } else if (u.cls === 'archer') {
    // hood
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(cx, y - 16.5 * s, 7.6 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 7.6 * s, y - 16 * s);
    ctx.quadraticCurveTo(cx, y - 29 * s, cx + 7.6 * s, y - 16 * s);
    ctx.quadraticCurveTo(cx, y - 21 * s, cx - 7.6 * s, y - 16 * s);
    ctx.fill();
    // bow
    limb(ctx, cx + 6 * s, y - 5 * s, cx + 12 * s, y - 4 * s, 4 * s, c.dark);
    ctx.strokeStyle = '#7a5326';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.arc(cx + 10 * s, y - 4 * s, 13 * s, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.85)';
    ctx.lineWidth = 1.1 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 10 * s + Math.cos(-1.25) * 13 * s, y - 4 * s + Math.sin(-1.25) * 13 * s);
    ctx.lineTo(cx + 10 * s + Math.cos(1.25) * 13 * s, y - 4 * s + Math.sin(1.25) * 13 * s);
    ctx.stroke();
    // quiver
    ctx.fillStyle = '#6e4c28';
    ctx.save();
    ctx.translate(cx - 8 * s, y - 6 * s);
    ctx.rotate(0.4);
    ctx.fillRect(-2.4 * s, -6 * s, 4.8 * s, 12 * s);
    ctx.restore();
  } else if (u.cls === 'mage' || u.cls === 'hexer') {
    // pointy hat
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(cx - 9 * s, y - 20 * s);
    ctx.quadraticCurveTo(cx + 1 * s, y - 38 * s, cx + 8 * s, y - 34 * s);
    ctx.quadraticCurveTo(cx + 4 * s, y - 27 * s, cx + 9 * s, y - 20 * s);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, y - 20 * s, 10 * s, 2.8 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f6d365';
    ctx.beginPath(); ctx.arc(cx + 2 * s, y - 28 * s, 1.8 * s, 0, 7); ctx.fill();
    // staff with glowing orb
    limb(ctx, cx + 11 * s, y + 14 * s, cx + 13 * s, y - 18 * s, 2.6 * s, '#6e4c28');
    const pulse = 0.75 + Math.sin(time * 4 + cx) * 0.25;
    const orb = ctx.createRadialGradient(cx + 13 * s, y - 21 * s, 0.5, cx + 13 * s, y - 21 * s, 7 * s);
    orb.addColorStop(0, 'rgba(255,255,255,0.95)');
    orb.addColorStop(0.4, foe ? 'rgba(255,90,160,' + pulse + ')' : 'rgba(170,120,255,' + pulse + ')');
    orb.addColorStop(1, 'rgba(120,60,220,0)');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(cx + 13 * s, y - 21 * s, 7 * s, 0, 7); ctx.fill();
    limb(ctx, cx + 6 * s, y - 5 * s, cx + 11.5 * s, y - 8 * s, 4 * s, c.dark);
  } else if (u.cls === 'cleric' || u.cls === 'shaman') {
    // circlet / bone mask band
    ctx.fillStyle = foe ? '#e8e2d2' : '#e8b34b';
    ctx.fillRect(cx - 6.5 * s, y - 21.5 * s, 13 * s, 3 * s);
    ctx.fillStyle = foe ? '#7d5016' : '#57b0d9';
    ctx.beginPath(); ctx.arc(cx, y - 20 * s, 2 * s, 0, 7); ctx.fill();
    // hair / feathers
    if (foe) {
      ctx.strokeStyle = '#c24a3d'; ctx.lineWidth = 2.2 * s;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 4 * s, y - 21 * s);
        ctx.quadraticCurveTo(cx + i * 7 * s, y - 30 * s, cx + i * 9 * s, y - 33 * s);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#7a4a2a';
      ctx.fillRect(cx - 8 * s, y - 19 * s, 3.4 * s, 13 * s);
      ctx.fillRect(cx + 4.6 * s, y - 19 * s, 3.4 * s, 13 * s);
    }
    // staff with cross / totem
    limb(ctx, cx + 11 * s, y + 15 * s, cx + 12 * s, y - 16 * s, 2.6 * s, '#8a6238');
    ctx.fillStyle = foe ? '#e8e2d2' : '#f6d365';
    ctx.fillRect(cx + 10.4 * s, y - 25 * s, 3.2 * s, 11 * s);
    ctx.fillRect(cx + 7.4 * s, y - 22 * s, 9.2 * s, 3.2 * s);
    const glow = ctx.createRadialGradient(cx + 12 * s, y - 20 * s, 0.5, cx + 12 * s, y - 20 * s, 9 * s);
    glow.addColorStop(0, foe ? 'rgba(190,230,140,0.55)' : 'rgba(255,240,180,0.6)');
    glow.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx + 12 * s, y - 20 * s, 9 * s, 0, 7); ctx.fill();
    limb(ctx, cx + 6 * s, y - 5 * s, cx + 11.5 * s, y - 7 * s, 4 * s, c.dark);
  } else if (u.cls === 'brute') {
    ctx.fillStyle = '#3a2a22';
    ctx.beginPath(); ctx.arc(cx, y - 19 * s, 6.8 * s, Math.PI, 0); ctx.fill();
    // horns
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.moveTo(cx - 6 * s, y - 20 * s); ctx.quadraticCurveTo(cx - 11 * s, y - 23 * s, cx - 11 * s, y - 27 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 6 * s, y - 20 * s); ctx.quadraticCurveTo(cx + 11 * s, y - 23 * s, cx + 11 * s, y - 27 * s); ctx.stroke();
    // big axe
    limb(ctx, cx + 7 * s, y - 6 * s, cx + 13 * s, y - 13 * s, 4.6 * s, c.skin);
    limb(ctx, cx + 12 * s, y - 6 * s, cx + 17 * s, y - 24 * s, 3 * s, '#6e4c28');
    ctx.fillStyle = '#b9c2d4';
    ctx.beginPath();
    ctx.moveTo(cx + 17 * s, y - 26 * s);
    ctx.quadraticCurveTo(cx + 27 * s, y - 22 * s, cx + 25 * s, y - 12 * s);
    ctx.quadraticCurveTo(cx + 20 * s, y - 16 * s, cx + 16 * s, y - 15 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1 * s; ctx.stroke();
    // spiked pauldron
    ctx.fillStyle = '#5a4a52';
    ctx.beginPath(); ctx.arc(cx - 8 * s, y - 9 * s, 5 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8dee9';
    ctx.beginPath();
    ctx.moveTo(cx - 10 * s, y - 13 * s); ctx.lineTo(cx - 8 * s, y - 18 * s); ctx.lineTo(cx - 6 * s, y - 13 * s);
    ctx.fill();
  } else if (u.cls === 'goblin') {
    // long ears
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.moveTo(cx - 5 * s, y - 18 * s); ctx.lineTo(cx - 14 * s, y - 23 * s); ctx.lineTo(cx - 5 * s, y - 13 * s);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 5 * s, y - 18 * s); ctx.lineTo(cx + 14 * s, y - 23 * s); ctx.lineTo(cx + 5 * s, y - 13 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c3a1e';
    ctx.beginPath(); ctx.arc(cx, y - 20 * s, 6 * s, Math.PI, 0); ctx.fill();
    // daggers
    limb(ctx, cx - 7 * s, y - 5 * s, cx - 13 * s, y - 2 * s, 3.6 * s, c.dark);
    limb(ctx, cx - 13 * s, y - 2 * s, cx - 18 * s, y + 3 * s, 2.4 * s, '#dfe6f2');
    limb(ctx, cx + 7 * s, y - 5 * s, cx + 13 * s, y - 9 * s, 3.6 * s, c.dark);
    limb(ctx, cx + 13 * s, y - 9 * s, cx + 18 * s, y - 15 * s, 2.4 * s, '#dfe6f2');
  }
}

function drawMount(ctx, u, cx, cy, s, bob) {
  const foe = u.side === 'foe';
  const y = cy + bob * 0.5;
  const coat = foe ? '#5a5f6e' : '#8a5a38';
  const darkCoat = foe ? '#3d414e' : '#64401f';
  // legs
  limb(ctx, cx - 13 * s, y + 8 * s, cx - 15 * s, y + 18 * s, 4 * s, darkCoat);
  limb(ctx, cx - 7 * s, y + 9 * s, cx - 6 * s, y + 18 * s, 4 * s, coat);
  limb(ctx, cx + 10 * s, y + 9 * s, cx + 12 * s, y + 18 * s, 4 * s, darkCoat);
  limb(ctx, cx + 15 * s, y + 8 * s, cx + 18 * s, y + 17 * s, 4 * s, coat);
  // body
  const grad = ctx.createLinearGradient(cx, y - 6 * s, cx, y + 12 * s);
  grad.addColorStop(0, coat);
  grad.addColorStop(1, darkCoat);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, y + 3 * s, 19 * s, 9.5 * s, 0, 0, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.1 * s; ctx.stroke();
  // tail
  ctx.strokeStyle = darkCoat; ctx.lineWidth = 4.4 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 18 * s, y);
  ctx.quadraticCurveTo(cx - 26 * s, y + 8 * s, cx - 23 * s, y + 17 * s);
  ctx.stroke();
  // neck + head
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(cx + 12 * s, y - 2 * s);
  ctx.lineTo(cx + 22 * s, y - 14 * s);
  ctx.lineTo(cx + 30 * s, y - 10 * s);
  ctx.lineTo(cx + 24 * s, y + 3 * s);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 27 * s, y - 11 * s, 7 * s, 4.4 * s, 0.5, 0, 7); ctx.fill();
  // ears / wolf snout
  ctx.fillStyle = darkCoat;
  ctx.beginPath();
  ctx.moveTo(cx + 20 * s, y - 15 * s); ctx.lineTo(cx + 22 * s, y - 21 * s); ctx.lineTo(cx + 25 * s, y - 15 * s);
  ctx.closePath(); ctx.fill();
  // mane
  ctx.strokeStyle = foe ? '#2c2f38' : '#4a2f16';
  ctx.lineWidth = 4.6 * s;
  ctx.beginPath();
  ctx.moveTo(cx + 13 * s, y - 4 * s);
  ctx.quadraticCurveTo(cx + 17 * s, y - 13 * s, cx + 21 * s, y - 15 * s);
  ctx.stroke();
  ctx.fillStyle = foe ? '#ff5a3d' : '#26202e';
  ctx.beginPath(); ctx.arc(cx + 26 * s, y - 13 * s, 1.3 * s, 0, 7); ctx.fill();
  // saddle blanket in class color
  ctx.fillStyle = CLASSES[u.cls].color;
  rr(ctx, cx - 8 * s, y - 6 * s, 16 * s, 10 * s, 3 * s);
  ctx.fill();
  ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 1.2 * s; ctx.stroke();
}

export function drawUnitSprite(ctx, u, cx, cy, scale, time, opts) {
  const s = scale || 1;
  const o = opts || {};
  ctx.save();
  if (o.ghost) ctx.globalAlpha = 0.45;
  // soft shadow
  ctx.fillStyle = 'rgba(10,20,10,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 19 * s, (u.cls === 'cavalry' || u.cls === 'rider' ? 24 : 15) * s, 5.5 * s, 0, 0, 7);
  ctx.fill();
  const bob = o.still ? 0 : Math.sin(time * 3 + (u.id || 0) * 1.7) * 1.3 * s;
  const flash = o.flash || 0;
  if (u.cls === 'cavalry' || u.cls === 'rider') {
    drawMount(ctx, u, cx, cy, s, bob);
    // rider torso above saddle
    const fake = { cls: u.cls === 'cavalry' ? 'knight' : 'goblin', side: u.side, id: u.id };
    const c = CLASSES[u.cls];
    const ry = cy - 12 * s + bob;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(cx - 7 * s, ry - 8 * s);
    ctx.lineTo(cx + 7 * s, ry - 8 * s);
    ctx.lineTo(cx + 5.5 * s, ry + 8 * s);
    ctx.lineTo(cx - 5.5 * s, ry + 8 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.1 * s; ctx.stroke();
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.arc(cx, ry - 14 * s, 6 * s, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = u.side === 'foe' ? '#ff5a3d' : '#26202e';
    ctx.beginPath(); ctx.arc(cx - 2.2 * s, ry - 14 * s, 1 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 2.2 * s, ry - 14 * s, 1 * s, 0, 7); ctx.fill();
    if (u.cls === 'cavalry') {
      ctx.fillStyle = '#cfd6e4';
      ctx.beginPath(); ctx.arc(cx, ry - 15 * s, 6.6 * s, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#4a90d9';
      ctx.beginPath();
      ctx.moveTo(cx - 2 * s, ry - 21 * s);
      ctx.quadraticCurveTo(cx + 7 * s, ry - 25 * s, cx + 8 * s, ry - 17 * s);
      ctx.quadraticCurveTo(cx + 2 * s, ry - 19 * s, cx - 2 * s, ry - 18 * s);
      ctx.fill();
      // lance
      limb(ctx, cx + 6 * s, ry - 4 * s, cx + 12 * s, ry - 8 * s, 4 * s, c.dark);
      limb(ctx, cx + 8 * s, ry + 2 * s, cx + 26 * s, ry - 20 * s, 2.6 * s, '#a87c48');
      ctx.fillStyle = '#e6ecf5';
      ctx.beginPath();
      ctx.moveTo(cx + 26 * s, ry - 20 * s);
      ctx.lineTo(cx + 31 * s, ry - 26 * s);
      ctx.lineTo(cx + 23 * s, ry - 16 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c24a3d';
      ctx.beginPath();
      ctx.moveTo(cx + 24 * s, ry - 18 * s);
      ctx.lineTo(cx + 17 * s, ry - 14 * s);
      ctx.lineTo(cx + 23 * s, ry - 13 * s);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = c.skin;
      ctx.beginPath();
      ctx.moveTo(cx - 5 * s, ry - 16 * s); ctx.lineTo(cx - 13 * s, ry - 21 * s); ctx.lineTo(cx - 5 * s, ry - 11 * s);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 5 * s, ry - 16 * s); ctx.lineTo(cx + 13 * s, ry - 21 * s); ctx.lineTo(cx + 5 * s, ry - 11 * s);
      ctx.closePath(); ctx.fill();
      limb(ctx, cx + 6 * s, ry - 4 * s, cx + 12 * s, ry - 8 * s, 3.8 * s, c.dark);
      limb(ctx, cx + 9 * s, ry + 2 * s, cx + 25 * s, ry - 18 * s, 2.4 * s, '#6e4c28');
      ctx.fillStyle = '#e8e2d2';
      ctx.beginPath();
      ctx.moveTo(cx + 25 * s, ry - 18 * s);
      ctx.lineTo(cx + 30 * s, ry - 24 * s);
      ctx.lineTo(cx + 22 * s, ry - 14 * s);
      ctx.closePath(); ctx.fill();
    }
    void fake;
  } else {
    humanoid(ctx, u, cx, cy, s, bob);
    drawGear(ctx, u, cx, cy, s, bob, time);
  }
  if (flash > 0) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,80,60,' + Math.min(0.65, flash) + ')';
    ctx.beginPath(); ctx.arc(cx, cy - 4 * s, 24 * s, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

export function drawSkyBackdrop(ctx, w, h, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1d1533');
  sky.addColorStop(0.45, '#3a2560');
  sky.addColorStop(0.75, '#8a4a6e');
  sky.addColorStop(1, '#e08a4c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // stars
  for (let i = 0; i < 90; i++) {
    const sx = hash2(i, 7, 1) * w;
    const sy = hash2(i, 13, 2) * h * 0.42;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + i));
    ctx.fillStyle = 'rgba(255,246,220,' + (0.75 * tw) + ')';
    ctx.beginPath(); ctx.arc(sx, sy, hash2(i, 3, 3) * 1.6 + 0.5, 0, 7); ctx.fill();
  }
  // low sun with halo
  const sunX = w * 0.82;
  const sunY = h * 0.62;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 240);
  halo.addColorStop(0, 'rgba(255,214,140,0.85)');
  halo.addColorStop(0.25, 'rgba(255,170,90,0.4)');
  halo.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = '#ffd98f';
  ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, 7); ctx.fill();
  // mountain silhouettes, two ridges
  const ridge = (baseY, amp, color, salt) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 40) {
      const y = baseY - (hash2(Math.floor(x / 40), salt, 5) * amp + Math.sin(x * 0.004 + salt) * amp * 0.4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath(); ctx.fill();
  };
  ridge(h * 0.78, 90, 'rgba(52,36,84,0.85)', 11);
  ridge(h * 0.9, 60, 'rgba(32,22,56,0.95)', 23);
  // drifting embers
  for (let i = 0; i < 46; i++) {
    const ex = (hash2(i, 31, 7) * w + time * (14 + hash2(i, 5, 8) * 22)) % w;
    const ey = h - ((hash2(i, 41, 9) * h + time * (18 + hash2(i, 9, 10) * 30)) % h);
    const a = 0.25 + 0.55 * Math.abs(Math.sin(time * 2.2 + i * 2.1));
    ctx.fillStyle = 'rgba(255,' + (150 + Math.floor(hash2(i, 2, 4) * 70)) + ',70,' + a + ')';
    ctx.beginPath(); ctx.arc(ex, ey, 1.4 + hash2(i, 6, 6) * 2, 0, 7); ctx.fill();
  }
}
