import { clamp, lerp } from '../core/utils.js';

/* =========================================================================
 * 6. TEACHER (PLAYER)
 * ========================================================================= */
export class Teacher {
  constructor() {
    this.x = 520;
    this.y = 400;
    this.level = 1;
    this.stairCooldown = 0;
    this.vx = 0;
    this.vy = 0;
    this.radius = 15;
    this.baseSpeed = 272;
    this.magnetRadius = 72;
    this.bypassActive = false;
    this.coffeeTimer = 0;
    this.walkPhase = 0;
    this.facing = 1;
    this.flipScale = 1;
    this.leanAngle = 0;
    this.blinkTimer = 2.5;
    this.dustTimer = 0;
    this.stepSoundTimer = 0;
  }

  get speed() {
    return this.coffeeTimer > 0 ? this.baseSpeed * 1.38 : this.baseSpeed;
  }

  get currentMagnetRadius() {
    return this.coffeeTimer > 0 ? this.magnetRadius * 1.18 : this.magnetRadius;
  }

  update(dt, input, world, particles, audio) {
    let dx = input.x;
    let dy = input.y;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }

    this.vx = dx * this.speed;
    this.vy = dy * this.speed;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    world.resolveCollision(this);

    if (len > 0.12) {
      this.walkPhase += dt * (this.coffeeTimer > 0 ? 15 : 11);
      if (Math.abs(dx) > 0.1) this.facing = dx > 0 ? 1 : -1;
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        particles.spawnDust(this.x, this.y);
        if (this.coffeeTimer > 0) particles.spawnSparkle(this.x, this.y - 12, '#fbbf24');
        this.dustTimer = this.coffeeTimer > 0 ? 0.09 : 0.19;
      }
      this.stepSoundTimer -= dt;
      if (this.stepSoundTimer <= 0) {
        if (audio) audio.playFootstep();
        this.stepSoundTimer = this.coffeeTimer > 0 ? 0.19 : 0.27;
      }
    } else {
      this.walkPhase = lerp(this.walkPhase, Math.round(this.walkPhase / Math.PI) * Math.PI, dt * 10);
    }

    this.flipScale = lerp(this.flipScale, this.facing, Math.min(1, dt * 16));
    const targetLean = clamp(this.vx / 280, -1, 1) * 0.13;
    this.leanAngle = lerp(this.leanAngle, targetLean, Math.min(1, dt * 12));

    if (this.coffeeTimer > 0) this.coffeeTimer = Math.max(0, this.coffeeTimer - dt);
    this.blinkTimer -= dt;
    if (this.blinkTimer <= -0.14) this.blinkTimer = 2.4 + Math.random() * 2.5;
  }
}
