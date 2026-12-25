import { clamp, lerp } from '../core/utils.js';

/* =========================================================================
 * 8. PRINCIPAL PATROL AI
 * ========================================================================= */
export class Principal {
  constructor(world) {
    this.level = world.rooms.principal.level;
    const home = world.rooms.principal.homePos;
    this.homeX = home.x;
    this.homeY = home.y;
    this.x = this.homeX;
    this.y = this.homeY;
    this.radius = 16;
    this.state = 'IN_OFFICE';
    this.waypoints = [];
    this.wpIndex = 0;
    this.walkPhase = 0;
    this.facing = 1;
    this.flipScale = 1;
    this.leanAngle = 0;
    this.cooldown = 12;
    this.warningTimer = 0;
    this.warningBubble = '';
    this.angryTimer = 0;
    this.angryBubble = '';
    this.penaltyTick = 0;
    this.visionRadius = 138;
  }

  startWarning() {
    this.state = 'WARNING';
    this.warningTimer = 3.5;
    this.warningBubble = 'في صوت عالي بالممر! هيني جاي! 😠';
  }

  startPatrol(world) {
    const d = world.doors.principal;
    this.state = 'PATROLLING';
    this.warningBubble = '';
    this.waypoints = [
      { x: d.insidePoint.x, y: d.insidePoint.y },
      { x: d.x, y: d.y },
      { x: d.corridorPoint.x, y: d.corridorPoint.y },
      { x: 520, y: 540 },
      { x: 520, y: 225 },
      { x: 400, y: 365 },
      { x: d.corridorPoint.x, y: d.corridorPoint.y },
      { x: d.x, y: d.y },
      { x: d.insidePoint.x, y: d.insidePoint.y },
      { x: this.homeX, y: this.homeY }
    ];
    this.wpIndex = 0;
  }

  update(dt, world, waveCfg) {
    if (this.angryTimer > 0) this.angryTimer = Math.max(0, this.angryTimer - dt);
    this.flipScale = lerp(this.flipScale, this.facing, Math.min(1, dt * 14));

    if (this.state === 'IN_OFFICE') {
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.leanAngle = lerp(this.leanAngle, 0, Math.min(1, dt * 10));
      return null;
    }

    if (this.state === 'WARNING') {
      this.warningTimer -= dt;
      if (this.warningTimer <= 0) {
        this.startPatrol(world);
        return 'PATROL_STARTED';
      }
      return null;
    }

    const wp = this.waypoints[this.wpIndex];
    const dx = wp.x - this.x;
    const dy = wp.y - this.y;
    const d = Math.hypot(dx, dy);

    if (d < 10) {
      this.wpIndex++;
      if (this.wpIndex >= this.waypoints.length) {
        this.state = 'IN_OFFICE';
        this.x = this.homeX;
        this.y = this.homeY;
        this.cooldown = waveCfg.principalCooldown;
      }
    } else {
      const speed = 112;
      const vx = (dx / d) * speed;
      const vy = (dy / d) * speed;
      this.x += vx * dt;
      this.y += vy * dt;
      this.walkPhase += dt * 9.5;
      if (Math.abs(vx) > 5) this.facing = vx > 0 ? 1 : -1;
      this.leanAngle = lerp(this.leanAngle, clamp(vx / 180, -1, 1) * 0.08, Math.min(1, dt * 10));
    }
    return null;
  }
}
