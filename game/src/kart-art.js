// All artwork is drawn with canvas paths at run time: paper-lantern karts,
// river-town houses, lantern poles, item boxes and HUD icons. No images.

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// A glowing paper lantern: ribbed oval with a warm core and soft halo.
export function drawLantern(ctx, cx, cy, r, hue = '#ffb347', core = '#ffe9b0') {
  const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.6);
  halo.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
  halo.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hue;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.82, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.45, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(146, 64, 20, 0.55)';
  ctx.lineWidth = Math.max(1, r * 0.07);
  for (const f of [-0.55, -0.28, 0, 0.28, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.abs(f) * r * 0.82 + r * 0.08, r * 0.98, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a3410';
  ctx.fillRect(cx - r * 0.3, cy - r * 1.12, r * 0.6, r * 0.18);
  ctx.fillRect(cx - r * 0.3, cy + r * 0.94, r * 0.6, r * 0.18);
}

// Rear view of a lantern kart. (cx, baseY) is the ground contact centre,
// w the kart width. opts: lean -1..1, spin radians, boost, shield, number,
// name label, flamePhase for flicker, bounce pixels.
export function drawKart(ctx, cx, baseY, w, racer, opts = {}) {
  const h = w * 0.78;
  const lean = opts.lean || 0;
  const bounce = opts.bounce || 0;
  ctx.save();
  ctx.translate(cx, baseY - bounce);
  if (opts.spin) ctx.rotate(opts.spin);
  ctx.rotate(lean * 0.06);

  // Ground shadow
  ctx.fillStyle = 'rgba(20, 8, 24, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.015, w * 0.54, h * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boost flames from twin exhausts
  if (opts.boost) {
    const flick = 0.75 + 0.45 * Math.sin((opts.flamePhase || 0) * 41 + cx * 0.01);
    for (const side of [-1, 1]) {
      const ex = side * w * 0.2;
      const ey = -h * 0.16;
      const len = h * 0.36 * flick;
      const grad = ctx.createLinearGradient(ex, ey, ex, ey + len);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.35, '#ffb347');
      grad.addColorStop(1, 'rgba(230, 59, 46, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.07, ey);
      ctx.lineTo(ex + w * 0.07, ey);
      ctx.lineTo(ex + side * w * 0.02, ey + len);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear wheels with cream hubs
  for (const side of [-1, 1]) {
    const wx = side * w * 0.42;
    ctx.fillStyle = '#1c1420';
    roundRect(ctx, wx - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.07);
    ctx.fill();
    ctx.fillStyle = '#f2e3c6';
    ctx.beginPath();
    ctx.arc(wx, -h * 0.15, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = racer.color;
    ctx.beginPath();
    ctx.arc(wx, -h * 0.15, w * 0.028, 0, Math.PI * 2);
    ctx.fill();
  }

  // Body shell
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.62, 0, -h * 0.08);
  bodyGrad.addColorStop(0, racer.color);
  bodyGrad.addColorStop(1, racer.dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -h * 0.1);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.42, -w * 0.34, -h * 0.52);
  ctx.lineTo(w * 0.34, -h * 0.52);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.42, w * 0.46, -h * 0.1);
  ctx.quadraticCurveTo(0, -h * 0.02, -w * 0.46, -h * 0.1);
  ctx.fill();
  // Cream racing stripe and number roundel
  ctx.fillStyle = 'rgba(247, 234, 208, 0.9)';
  ctx.fillRect(-w * 0.05, -h * 0.52, w * 0.1, h * 0.34);
  ctx.fillStyle = '#fff8ea';
  ctx.beginPath();
  ctx.arc(0, -h * 0.3, w * 0.115, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c1e4f';
  ctx.font = `bold ${Math.max(9, w * 0.13)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(opts.number || 1), 0, -h * 0.29);

  // Seat back and driver
  ctx.fillStyle = '#33203f';
  roundRect(ctx, -w * 0.2, -h * 0.72, w * 0.4, h * 0.3, w * 0.06);
  ctx.fill();
  ctx.fillStyle = racer.dark;
  roundRect(ctx, -w * 0.17, -h * 0.8, w * 0.34, h * 0.34, w * 0.08);
  ctx.fill();
  // Arms reaching to the wheel
  ctx.strokeStyle = racer.dark;
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15, -h * 0.72);
    ctx.lineTo(side * w * 0.3, -h * 0.58);
    ctx.stroke();
  }
  // Helmet with a visor band seen from behind
  const helmGrad = ctx.createRadialGradient(-w * 0.05, -h * 0.98, w * 0.03, 0, -h * 0.9, w * 0.2);
  helmGrad.addColorStop(0, '#ffffff');
  helmGrad.addColorStop(0.25, racer.helmet);
  helmGrad.addColorStop(1, racer.dark);
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(0, -h * 0.9, w * 0.165, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = racer.color;
  ctx.fillRect(-w * 0.045, -h * 1.065, w * 0.09, h * 0.3);

  // Signature lantern on a rear pole, swaying with the lean
  const poleTopX = w * 0.34 + lean * w * 0.05;
  const poleTopY = -h * 1.18;
  ctx.strokeStyle = '#4a2c18';
  ctx.lineWidth = Math.max(1.5, w * 0.022);
  ctx.beginPath();
  ctx.moveTo(w * 0.3, -h * 0.42);
  ctx.quadraticCurveTo(w * 0.38, -h * 0.85, poleTopX, poleTopY);
  ctx.stroke();
  drawLantern(ctx, poleTopX, poleTopY - w * 0.02, w * 0.105,
    opts.boost ? '#ffcf5e' : '#ffb347');

  // Paper shield bubble
  if (opts.shield) {
    const pulse = 1 + 0.03 * Math.sin((opts.flamePhase || 0) * 6);
    ctx.strokeStyle = 'rgba(140, 230, 255, 0.95)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(120, 210, 255, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.52, w * 0.62 * pulse, h * 0.72 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.ellipse(-w * 0.2, -h * 0.85, w * 0.16, h * 0.1, -0.6, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.restore();

  // Name label for rivals
  if (opts.name && w > 92) {
    ctx.save();
    ctx.font = `bold ${Math.max(11, Math.min(17, w * 0.11))}px system-ui, sans-serif`;
    const tw = ctx.measureText(opts.name).width + 16;
    const lx = cx - tw / 2;
    const ly = baseY - h * 1.42 - 12;
    ctx.fillStyle = 'rgba(24, 12, 36, 0.72)';
    roundRect(ctx, lx, ly, tw, 20, 10);
    ctx.fill();
    ctx.fillStyle = racer.color;
    ctx.beginPath();
    ctx.arc(lx + 11, ly + 10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8ea';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.name, cx + 6, ly + 11);
    ctx.restore();
  }
}

// Roadside scenery sprites. (cx, baseY) ground centre, w drawn width.
export function drawScenery(ctx, type, cx, baseY, w, time, variant = 0) {
  if (type === 'lantern') {
    const poleH = w * 2.7;
    ctx.strokeStyle = '#3a2114';
    ctx.lineWidth = Math.max(1.5, w * 0.07);
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx, baseY - poleH);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, baseY - poleH);
    ctx.lineTo(cx + w * 0.34, baseY - poleH);
    ctx.stroke();
    const sway = Math.sin(time * 1.6 + cx * 0.02) * w * 0.03;
    drawLantern(ctx, cx - w * 0.34 + sway, baseY - poleH + w * 0.34, w * 0.3);
    drawLantern(ctx, cx + w * 0.34 - sway, baseY - poleH + w * 0.34, w * 0.3, '#ff8c5e');
  } else if (type === 'house') {
    const wallH = w * 0.52;
    const walls = ['#6e4a3a', '#5d4460', '#74543a'][variant % 3];
    const roofs = ['#3a2440', '#4a2432', '#2e3049'][variant % 3];
    ctx.fillStyle = walls;
    ctx.fillRect(cx - w / 2, baseY - wallH, w, wallH);
    ctx.fillStyle = roofs;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.62, baseY - wallH);
    ctx.quadraticCurveTo(cx, baseY - wallH - w * 0.42, cx + w * 0.62, baseY - wallH);
    ctx.quadraticCurveTo(cx, baseY - wallH - w * 0.12, cx - w * 0.62, baseY - wallH);
    ctx.fill();
    // Lit windows
    ctx.fillStyle = '#ffd97a';
    const cols = 3;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < 2; j++) {
        if ((i + j + variant) % 3 === 2) continue;
        ctx.fillRect(
          cx - w * 0.36 + i * w * 0.28,
          baseY - wallH + wallH * 0.22 + j * wallH * 0.4,
          w * 0.11, wallH * 0.2,
        );
      }
    }
    drawLantern(ctx, cx + w * 0.52, baseY - wallH * 0.72, w * 0.07);
  } else if (type === 'tree') {
    ctx.fillStyle = '#3a2114';
    ctx.fillRect(cx - w * 0.045, baseY - w * 0.55, w * 0.09, w * 0.55);
    const blobs = [[0, -0.95, 0.42], [-0.3, -0.72, 0.3], [0.3, -0.74, 0.32], [0, -0.62, 0.34]];
    for (const [bx, by, br] of blobs) {
      ctx.fillStyle = '#14453c';
      ctx.beginPath();
      ctx.arc(cx + bx * w, baseY + by * w, br * w, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 150, 80, 0.18)';
      ctx.beginPath();
      ctx.arc(cx + bx * w - br * w * 0.3, baseY + by * w - br * w * 0.35, br * w * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    drawLantern(ctx, cx + w * 0.34, baseY - w * 0.55, w * 0.09, '#ff8c5e');
  } else if (type === 'sign') {
    ctx.fillStyle = '#4a2c18';
    ctx.fillRect(cx - w * 0.04, baseY - w * 0.9, w * 0.08, w * 0.9);
    ctx.fillStyle = '#8a5a30';
    roundRect(ctx, cx - w * 0.42, baseY - w * 1.28, w * 0.84, w * 0.42, w * 0.06);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.22, baseY - w * 1.16);
    ctx.lineTo(cx + w * 0.08, baseY - w * 1.16);
    ctx.lineTo(cx + w * 0.08, baseY - w * 1.26);
    ctx.lineTo(cx + w * 0.3, baseY - w * 1.07);
    ctx.lineTo(cx + w * 0.08, baseY - w * 0.88);
    ctx.lineTo(cx + w * 0.08, baseY - w * 0.98);
    ctx.lineTo(cx - w * 0.22, baseY - w * 0.98);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'item') {
    // Floating glowing lantern box you drive through to pick up an item.
    const bob = Math.sin(time * 3 + cx * 0.05) * w * 0.07;
    const cy = baseY - w * 0.62 + bob;
    const s = w * 0.5;
    const halo = ctx.createRadialGradient(cx, cy, s * 0.2, cx, cy, s * 1.9);
    halo.addColorStop(0, 'rgba(255, 210, 110, 0.65)');
    halo.addColorStop(1, 'rgba(255, 210, 110, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 1.9, 0, Math.PI * 2);
    ctx.fill();
    // Cube: front, top and side faces
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.moveTo(cx - s / 2, cy - s / 2);
    ctx.lineTo(cx - s * 0.28, cy - s * 0.78);
    ctx.lineTo(cx + s * 0.72, cy - s * 0.78);
    ctx.lineTo(cx + s / 2, cy - s / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e07b2e';
    ctx.beginPath();
    ctx.moveTo(cx + s / 2, cy - s / 2);
    ctx.lineTo(cx + s * 0.72, cy - s * 0.78);
    ctx.lineTo(cx + s * 0.72, cy + s * 0.22);
    ctx.lineTo(cx + s / 2, cy + s / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(122, 52, 16, 0.7)';
    ctx.lineWidth = Math.max(1.5, w * 0.03);
    ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
    drawLantern(ctx, cx, cy, s * 0.3, '#fff3d6', '#ffffff');
    // Sparkles
    ctx.fillStyle = '#fff8ea';
    for (let i = 0; i < 3; i++) {
      const a = time * 2.4 + i * 2.1 + cx * 0.01;
      const sx = cx + Math.cos(a) * s * 0.85;
      const sy = cy + Math.sin(a) * s * 0.7;
      const r = s * 0.07;
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 2);
      ctx.lineTo(sx + r, sy);
      ctx.lineTo(sx, sy + r * 2);
      ctx.lineTo(sx - r, sy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (type === 'gate') {
    // Golden lantern gate: two poles, a beam and a shimmering curtain.
    const poleH = w * 0.34;
    const half = w / 2;
    ctx.fillStyle = 'rgba(255, 205, 90, 0.14)';
    ctx.fillRect(cx - half, baseY - poleH, w, poleH);
    ctx.strokeStyle = '#7a4a16';
    ctx.lineWidth = Math.max(2, w * 0.016);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * half, baseY);
      ctx.lineTo(cx + side * half, baseY - poleH);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - half, baseY - poleH);
    ctx.lineTo(cx + half, baseY - poleH);
    ctx.stroke();
    for (let i = -2; i <= 2; i++) {
      drawLantern(ctx, cx + i * w * 0.2, baseY - poleH + w * 0.045, w * 0.038, '#ffd23f');
    }
  } else if (type === 'arch') {
    // Start/finish arch with banner and a string of lanterns.
    const poleH = w * 0.3;
    const half = w / 2;
    ctx.strokeStyle = '#4a2c18';
    ctx.lineWidth = Math.max(3, w * 0.014);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * half, baseY);
      ctx.lineTo(cx + side * half, baseY - poleH);
      ctx.stroke();
    }
    ctx.fillStyle = '#8e1f2f';
    roundRect(ctx, cx - half, baseY - poleH - w * 0.055, w, w * 0.085, w * 0.02);
    ctx.fill();
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = Math.max(1.5, w * 0.006);
    roundRect(ctx, cx - half, baseY - poleH - w * 0.055, w, w * 0.085, w * 0.02);
    ctx.stroke();
    if (w > 260) {
      ctx.fillStyle = '#fff3d6';
      ctx.font = `bold ${w * 0.045}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LANTERN KART GP', cx, baseY - poleH - w * 0.012);
    }
    const cols = ['#ffb347', '#ff6b5e', '#ffd23f', '#ff8c5e'];
    for (let i = 0; i <= 10; i++) {
      const lx = cx - half + (i / 10) * w;
      const sag = Math.sin((i / 10) * Math.PI) * w * 0.035;
      drawLantern(ctx, lx, baseY - poleH + w * 0.055 + sag, w * 0.026, cols[i % cols.length]);
    }
    // Checkered flags on the poles
    for (const side of [-1, 1]) {
      const fx = cx + side * half;
      const fy = baseY - poleH - w * 0.1;
      const cell = w * 0.016;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#fff8ea' : '#241636';
          ctx.fillRect(fx + (side > 0 ? c : -c - 1) * cell, fy + r * cell, cell, cell);
        }
      }
    }
  } else if (type === 'ink') {
    // Glossy ink slick puddle.
    ctx.fillStyle = 'rgba(16, 10, 34, 0.88)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY, w * 0.5, w * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(124, 77, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.14, baseY - w * 0.04, w * 0.2, w * 0.055, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx + w * 0.18, baseY - w * 0.05, w * 0.09, w * 0.03, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Item icons for the HUD slot and title legend, centred at (cx, cy), size s.
export function drawItemIcon(ctx, key, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  if (key === 'chili') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.42);
    ctx.quadraticCurveTo(s * 0.48, -s * 0.2, s * 0.3, s * 0.34);
    ctx.quadraticCurveTo(s * 0.18, s * 0.55, -s * 0.05, s * 0.42);
    ctx.quadraticCurveTo(-s * 0.34, s * 0.05, -s * 0.1, -s * 0.42);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.08, -s * 0.08, s * 0.09, s * 0.24, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2e9e4f';
    ctx.lineWidth = s * 0.11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.42);
    ctx.quadraticCurveTo(-s * 0.02, -s * 0.62, s * 0.2, -s * 0.66);
    ctx.stroke();
    // Flame lick
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(s * 0.28, s * 0.3);
    ctx.quadraticCurveTo(s * 0.62, s * 0.42, s * 0.44, s * 0.68);
    ctx.quadraticCurveTo(s * 0.3, s * 0.5, s * 0.16, s * 0.52);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'shield') {
    ctx.fillStyle = 'rgba(140, 230, 255, 0.28)';
    ctx.strokeStyle = '#8ce6ff';
    ctx.lineWidth = s * 0.09;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.44, s * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawLantern(ctx, 0, s * 0.02, s * 0.26, '#fff3d6', '#ffffff');
  } else if (key === 'ink') {
    ctx.fillStyle = '#241636';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.52);
    ctx.quadraticCurveTo(s * 0.44, s * 0.05, s * 0.36, s * 0.3);
    ctx.quadraticCurveTo(s * 0.26, s * 0.56, 0, s * 0.56);
    ctx.quadraticCurveTo(-s * 0.26, s * 0.56, -s * 0.36, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.44, s * 0.05, 0, -s * 0.52);
    ctx.fill();
    ctx.fillStyle = 'rgba(160, 120, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.13, s * 0.18, s * 0.1, s * 0.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'magnet') {
    drawLantern(ctx, 0, -s * 0.08, s * 0.3, '#ffd23f');
    ctx.strokeStyle = '#ff6b5e';
    ctx.lineWidth = s * 0.07;
    for (const r of [0.48, 0.64]) {
      ctx.beginPath();
      ctx.arc(0, -s * 0.08, s * r, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -s * 0.08, s * r, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export { roundRect };
