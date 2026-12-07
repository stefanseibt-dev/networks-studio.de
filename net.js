// Animiertes 3D-Netz im Kopfbereich der Startseite: Punkte in einer Wolke, die sich langsam dreht.
// Perspektive: nahe Punkte größer und heller, ferne kleiner und blasser. Nahe Punkte sind verbunden,
// Lichtimpulse laufen über die Verbindungen; die Maus neigt das Netz leicht.
// Läuft nur, solange der Bereich sichtbar ist. Bei „Bewegung reduzieren“ steht es still,
// ohne JavaScript bleibt die statische SVG-Grafik.
(() => {
  const canvas = document.querySelector('canvas.net');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const W = 600, H = 480, CX = W / 2, CY = H / 2;
  const R = 230;           // Radius der Punktwolke
  const FOCAL = 520;       // Brennweite der Perspektive
  const LINK = 150;        // Verbindungsabstand im Raum
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let seed = 11;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  // Punkte gleichmäßig in einer Kugel verteilen (leicht abgeflacht)
  const nodes = [];
  while (nodes.length < 46) {
    const x = rnd() * 2 - 1, y = rnd() * 2 - 1, z = rnd() * 2 - 1;
    if (x * x + y * y + z * z > 1) continue;
    nodes.push({ x: x * R, y: y * R * 0.85, z: z * R, r: 2.2 + rnd() * 4.5, ph: rnd() * Math.PI * 2 });
  }
  // Verbindungen einmal im Raum bestimmen – sie drehen sich mit
  const links = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (d < LINK) links.push([i, j, d]);
    }
  }
  const pulses = [];
  let rotY = 0.6, rotX = -0.25, tiltX = 0, tiltY = 0, aimX = 0, aimY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform((w * dpr) / W, 0, 0, (h * dpr) / H, 0, 0);
  }

  // 3D → 2D mit Drehung um Y und X und Perspektive
  function project(n) {
    const ay = rotY + tiltY, ax = rotX + tiltX;
    const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
    const x1 = n.x * cy + n.z * sy, z1 = -n.x * sy + n.z * cy;
    const y2 = n.y * cx - z1 * sx, z2 = n.y * sx + z1 * cx;
    const s = FOCAL / (FOCAL + z2 + R);         // > 0, nah = groß
    return { x: CX + x1 * s * 1.25, y: CY + y2 * s * 1.25, s, depth: (R - z2) / (2 * R) }; // depth 1 = vorne
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    const p = nodes.map(project);
    // Linien: Helligkeit nach Tiefe und Länge
    ctx.lineWidth = 1.1;
    for (const [i, j, d] of links) {
      const dep = (p[i].depth + p[j].depth) / 2;
      const a = (0.08 + 0.42 * dep) * (1 - d / LINK * 0.6);
      ctx.strokeStyle = `rgba(115,156,194,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(p[i].x, p[i].y); ctx.lineTo(p[j].x, p[j].y); ctx.stroke();
    }
    // Punkte von hinten nach vorne zeichnen
    const order = p.map((q, i) => i).sort((a, b) => p[a].depth - p[b].depth);
    for (const i of order) {
      const q = p[i], n = nodes[i];
      const glow = still ? 0 : 0.1 * Math.sin(t / 900 + n.ph);
      const r = n.r * q.s * 1.6;
      const a = Math.min(1, 0.18 + 0.75 * q.depth + glow);
      ctx.fillStyle = `rgba(${Math.round(115 + 60 * q.depth)},${Math.round(156 + 50 * q.depth)},${Math.round(194 + 40 * q.depth)},${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Lichtimpulse
    if (!still && links.length && pulses.length < 7 && Math.random() < 0.04) {
      const [i, j] = links[Math.floor(Math.random() * links.length)];
      pulses.push(Math.random() < 0.5 ? { a: i, b: j, k: 0 } : { a: j, b: i, k: 0 });
    }
    for (let k = pulses.length - 1; k >= 0; k--) {
      const s = pulses[k];
      s.k += 0.014;
      if (s.k >= 1) { pulses.splice(k, 1); continue; }
      const A = p[s.a], B = p[s.b];
      const x = A.x + (B.x - A.x) * s.k, y = A.y + (B.y - A.y) * s.k;
      const dep = A.depth + (B.depth - A.depth) * s.k;
      const rad = 5 + 7 * dep;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(225,238,252,${(0.45 + 0.5 * dep).toFixed(2)})`); g.addColorStop(1, 'rgba(115,156,194,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
  }

  let visible = true, raf = 0, last = 0;
  function loop(t) {
    const dt = Math.min(50, t - (last || t)); last = t;
    rotY += dt * 0.00012;                         // eine Umdrehung in knapp 15 Minuten … gemächlich
    rotX = -0.25 + 0.08 * Math.sin(t / 7000);     // leichtes Schaukeln
    tiltX += (aimX - tiltX) * 0.04; tiltY += (aimY - tiltY) * 0.04;
    draw(t);
    raf = visible ? requestAnimationFrame(loop) : 0;
    if (!visible) last = 0;
  }

  canvas.previousElementSibling?.classList.contains('net') && canvas.previousElementSibling.remove(); // statische Grafik ersetzen
  canvas.hidden = false; // erst sichtbar machen, dann messen
  resize();
  window.addEventListener('resize', () => { resize(); if (still) draw(0); });
  if (still) { draw(0); return; }
  // Maus neigt das Netz ein wenig
  canvas.closest('section')?.addEventListener('pointermove', (e) => {
    aimY = (e.clientX / window.innerWidth - 0.5) * 0.5;
    aimX = (e.clientY / window.innerHeight - 0.5) * -0.3;
  });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(loop);
  }).observe(canvas);
})();
