/* =========================================================================
 * VICTORY DOPAMINE FX ENGINE (Fireworks, Confetti Cannons & Golden Sparkles)
 * ========================================================================= */
const COLORS = ['#fde047', '#34d399', '#38bdf8', '#f472b6', '#fb923c', '#a78bfa', '#ffffff'];

export class VictoryFX {
  constructor() {
    this.canvas = document.getElementById('victory-fx-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.rockets = [];
    this.sparks = [];
    this.confetti = [];
    this.rings = [];
    this.spawnTimer = 0;
    this.burstCount = 0;
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start(audio) {
    if (!this.canvas || !this.ctx) return;
    this.stop();
    this.audio = audio;
    this.resize();
    this.canvas.classList.add('active');
    this.running = true;
    this.rockets = [];
    this.sparks = [];
    this.confetti = [];
    this.rings = [];
    this.spawnTimer = 0;
    this.burstCount = 0;

    // مدافع كونفيتي فورية من الجانبين
    this.fireConfettiCannon(0, this.h * 0.72, 1, 46);
    this.fireConfettiCannon(this.w, this.h * 0.72, -1, 46);
    // أول 3 صواريخ ألعاب نارية متتالية
    this.launchRocket(this.w * 0.25);
    this.launchRocket(this.w * 0.5);
    this.launchRocket(this.w * 0.75);

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(t => this.loop(t));
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (this.canvas && this.ctx) {
      this.canvas.classList.remove('active');
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  fireConfettiCannon(originX, originY, dirX, count) {
    for (let i = 0; i < count; i++) {
      const angle = (dirX > 0 ? -Math.PI * 0.34 : -Math.PI * 0.66) + (Math.random() - 0.5) * 0.65;
      const spd = 420 + Math.random() * 520;
      this.confetti.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        w: 7 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        tilt: Math.random() * Math.PI * 2,
        vtilt: 6 + Math.random() * 7,
        life: 3.6 + Math.random() * 2.2
      });
    }
  }

  launchRocket(targetX) {
    const x = targetX ?? (this.w * 0.15 + Math.random() * this.w * 0.7);
    const targetY = this.h * 0.16 + Math.random() * this.h * 0.34;
    this.rockets.push({
      x,
      y: this.h + 12,
      vx: (Math.random() - 0.5) * 65,
      vy: -(680 + Math.random() * 220),
      targetY,
      color: COLORS[Math.floor(Math.random() * COLORS.length)]
    });
  }

  explode(x, y, baseColor) {
    const count = 42 + Math.floor(Math.random() * 22);
    const altColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.rings.push({ x, y, r: 6, maxR: 85 + Math.random() * 45, color: baseColor, life: 0.45, maxLife: 0.45 });

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
      const spd = 95 + Math.random() * 260;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.2 + Math.random() * 2.8,
        color: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? baseColor : altColor),
        life: 0.85 + Math.random() * 0.65,
        maxLife: 1.45,
        twinkle: Math.random() * 10
      });
    }
    if (this.audio && this.burstCount < 7) {
      this.audio.playFireworkPop();
    }
    this.burstCount++;
  }

  loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.launchRocket();
      if (Math.random() < 0.45) {
        this.fireConfettiCannon(Math.random() < 0.5 ? 0 : this.w, this.h * 0.65, Math.random() < 0.5 ? 1 : -1, 14);
      }
      this.spawnTimer = 0.55 + Math.random() * 0.55;
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    // 1. Shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      const p = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.7;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3.5 * (1 - p);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + (r.maxR - r.r) * p, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const rk = this.rockets[i];
      rk.x += rk.vx * dt;
      rk.y += rk.vy * dt;
      rk.vy += 420 * dt;

      ctx.save();
      ctx.fillStyle = rk.color;
      ctx.shadowColor = rk.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(rk.x, rk.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (rk.y <= rk.targetY || rk.vy >= -40) {
        this.explode(rk.x, rk.y, rk.color);
        this.rockets.splice(i, 1);
      }
    }

    // 3. Firework sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) { this.sparks.splice(i, 1); continue; }
      sp.vx *= 0.965;
      sp.vy = sp.vy * 0.965 + 220 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      const alpha = Math.max(0, Math.min(1, sp.life / sp.maxLife)) * (0.7 + 0.3 * Math.sin(now * 0.025 + sp.twinkle));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Confetti ribbons
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= dt;
      if (c.life <= 0 || c.y > this.h + 30) { this.confetti.splice(i, 1); continue; }
      c.vx *= 0.985;
      c.vy = Math.min(260, c.vy + 460 * dt);
      c.x += c.vx * dt + Math.sin(c.tilt) * 28 * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      c.tilt += c.vtilt * dt;

      ctx.save();
      ctx.globalAlpha = Math.min(1, c.life * 1.4);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(1, Math.cos(c.tilt));
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }

    this.rafId = requestAnimationFrame(t => this.loop(t));
  }
}
