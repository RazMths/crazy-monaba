/* =========================================================================
 * 4. PARTICLE & FLOATING TEXT SYSTEM
 * ========================================================================= */
export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.texts = [];
  }

  spawnDust(x, y) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + 6,
      vx: (Math.random() - 0.5) * 20,
      vy: -8 - Math.random() * 14,
      size: 3 + Math.random() * 3.5,
      color: 'rgba(215, 200, 178, 0.7)',
      life: 0.35 + Math.random() * 0.2,
      maxLife: 0.55,
      shape: 'circle'
    });
  }

  spawnConfetti(x, y, count = 16) {
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#fde047'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 150;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        gravity: 220,
        size: 4 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.6 + Math.random() * 0.5,
        maxLife: 1.1,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 12,
        shape: i % 2 === 0 ? 'rect' : 'star'
      });
    }
  }

  spawnSparkle(x, y, color = '#fbbf24') {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 24,
      y: y + (Math.random() - 0.5) * 24,
      vx: (Math.random() - 0.5) * 14,
      vy: -22 - Math.random() * 20,
      size: 4 + Math.random() * 3,
      color,
      life: 0.55,
      maxLife: 0.55,
      shape: 'star'
    });
  }

  spawnPopBurst(x, y) {
    const colors = ['#f97316', '#fde047', '#ef4444', '#ffffff'];
    for (let i = 0; i < 14; i++) {
      const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.25;
      const spd = 55 + Math.random() * 95;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 4.5 + Math.random() * 3.5,
        color: colors[i % colors.length],
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65,
        shape: 'star'
      });
    }
  }

  spawnText(x, y, text, color = '#fff') {
    this.texts.push({ x, y, text, color, life: 1.25, maxLife: 1.25 });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gravity) p.vy += p.gravity * dt;
      if (p.vrot) p.rot += p.vrot * dt;
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y -= 36 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }
}
