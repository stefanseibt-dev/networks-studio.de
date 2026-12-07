// Animiertes Netz im Kopfbereich der Startseite: Punkte treiben langsam, nahe Punkte sind verbunden,
// kleine Lichtimpulse laufen über die Verbindungen. Ohne JavaScript bleibt die statische SVG-Grafik stehen.
(() => {
  const canvas = document.querySelector('canvas.net');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const W = 600, H = 480, LINK = 125;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const nodes = Array.from({ length: 34 }, () => ({
    x: rnd() * W, y: rnd() * H, r: 2 + rnd() * 7,
    vx: (rnd() - 0.5) * 0.25, vy: (rnd() - 0.5) * 0.25, ph: rnd() * Math.PI * 2,
  }));
  const pulses = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform((w * dpr) / W, 0, 0, (h * dpr) / H, 0, 0);
  }

  function links() {
    const out = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (d < LINK) out.push([i, j, d]);
      }
    }
    return out;
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    const ls = links();
    ctx.lineWidth = 1.2;
    for (const [i, j, d] of ls) {
      ctx.strokeStyle = `rgba(115,156,194,${(0.45 * (1 - d / LINK)).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(nodes[i].x, nodes[i].y); ctx.lineTo(nodes[j].x, nodes[j].y); ctx.stroke();
    }
    for (const n of nodes) {
      const glow = still ? 0 : 0.12 * Math.sin(t / 900 + n.ph);
      ctx.fillStyle = `rgba(115,156,194,${Math.min(1, 0.35 + n.r / 14 + glow).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
    }
    // Lichtimpulse auf den Verbindungen
    if (!still && ls.length && pulses.length < 6 && Math.random() < 0.03) {
      const [i, j] = ls[Math.floor(Math.random() * ls.length)];
      pulses.push(Math.random() < 0.5 ? { a: i, b: j, p: 0 } : { a: j, b: i, p: 0 });
    }
    for (let k = pulses.length - 1; k >= 0; k--) {
      const s = pulses[k], A = nodes[s.a], B = nodes[s.b];
      s.p += 0.012;
      if (s.p >= 1 || Math.hypot(A.x - B.x, A.y - B.y) > LINK) { pulses.splice(k, 1); continue; }
      const x = A.x + (B.x - A.x) * s.p, y = A.y + (B.y - A.y) * s.p;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
      g.addColorStop(0, 'rgba(220,235,250,.95)'); g.addColorStop(1, 'rgba(115,156,194,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    }
  }

  function step() {
    for (const n of nodes) {
      n.x += n.vx; n.y += n.vy;
      if (n.x < 0 || n.x > W) n.vx *= -1;
      if (n.y < 0 || n.y > H) n.vy *= -1;
    }
  }

  let visible = true, raf = 0;
  function loop(t) {
    step(); draw(t);
    raf = visible ? requestAnimationFrame(loop) : 0;
  }

  canvas.previousElementSibling?.classList.contains('net') && canvas.previousElementSibling.remove(); // statische Grafik ersetzen
  canvas.hidden = false; // erst sichtbar machen, dann messen
  resize();
  window.addEventListener('resize', () => { resize(); if (still) draw(0); });
  if (still) { draw(0); return; }
  // nur animieren, solange der Kopfbereich sichtbar ist
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(loop);
  }).observe(canvas);
})();
