import { clamp, dist, lerp } from '../core/utils.js';

const CLASS_COLORS = {
  class5: '#ec4899',
  class6: '#0ea5e9',
  class7: '#f97316',
  class8: '#3b82f6',
  class9: '#10b981',
  lab: '#6366f1'
};

/* =========================================================================
 * 7. STUDENT AI (Door-Aware Room Navigation + Speedy Variant)
 * ========================================================================= */
export class Student {
  constructor(classId, deskIndex, x, y, world, waveCfg, isSpeedy = false, isKitchenSurprise = false) {
    this.classId = classId;
    this.deskIndex = deskIndex;
    this.color = CLASS_COLORS[classId] || '#3b82f6';
    this.isSpeedy = isSpeedy;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = 11.5;
    this.state = isKitchenSurprise ? 'PLAYING_IN_ROOM' : 'WANDERING';
    this.waypoints = [];
    this.waitTimer = isKitchenSurprise ? (4.0 + Math.random() * 2.5) : 0;
    this.ejectTimer = 0;
    this.popAnimTimer = isKitchenSurprise ? 0.65 : 0;
    this.walkPhase = Math.random() * Math.PI * 2;
    this.level = isKitchenSurprise ? world.rooms.kitchen.level : world.rooms[classId].level;
    this.facing = 1;
    this.flipScale = 1;
    this.leanAngle = 0;
    this.blinkTimer = 1.5 + Math.random() * 2.5;
    this.dustTimer = 0;

    if (isKitchenSurprise) {
      this.bubble = this.pickKitchenBubble();
      this.bubbleTimer = 3.2;
    } else {
      this.bubble = this.pickEscapeBubble();
      this.bubbleTimer = 2.6;
      const originDoor = world.doors[classId];
      this.waypoints.push({ x: originDoor.corridorPoint.x, y: originDoor.corridorPoint.y });
      this.planNextDestination(world, waveCfg, true);
    }
  }

  pickKitchenBubble() {
    const lines = ['جعان!', 'في شاي؟', 'وين الفطور؟', 'ريحة أكل!', 'ع المطبخ!'];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  pickCanteenBubble() {
    const lines = ['بدي منقوشة! 🥪', 'ع المقصف!', 'أستاذ يزن في عصير؟', 'جعان!'];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  pickStorageBubble() {
    const lines = ['تخبيت بالمستودع!', 'ما حدا شايفني 🤫', 'شو في هون؟'];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  pickEscapeBubble() {
    const lines = [
      'الأستاذ جاي!', 'ع المقصف!', 'يلا نلعب!',
      'ع المطبخ!', 'بدي أشرب مي!', 'ع الحمام!'
    ];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  pickFollowBubble() {
    const lines = ['حاضر أستاذ!', 'راجعين ع الصف!', 'طيب أستاذ!', 'يلا ع الصف!'];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  planNextDestination(world, waveCfg, keepExisting = false) {
    if (!keepExisting) this.waypoints = [];
    const currentZone = world.getZoneAt(this.x, this.y, this.level);

    if (currentZone !== 'corridor' && world.doors[currentZone]) {
      const d = world.doors[currentZone];
      this.waypoints.push({ x: d.x, y: d.y });
      this.waypoints.push({ x: d.corridorPoint.x, y: d.corridorPoint.y });
    }

    if (Math.random() < waveCfg.distractionChance) {
      const sameFloorTargets = this.level === 1 ? ['canteen', 'storage'] : ['bathroom', 'kitchen'];
      const otherFloorTargets = this.level === 1 ? ['bathroom', 'kitchen'] : ['canteen', 'storage'];
      const targets = Math.random() < 0.72 ? sameFloorTargets : otherFloorTargets;
      const roomId = targets[Math.floor(Math.random() * targets.length)];
      const room = world.rooms[roomId];
      const door = world.doors[roomId];
      const spot = room.playSpots[Math.floor(Math.random() * room.playSpots.length)];

      if (room.level !== this.level) {
        this.waypoints.push({ x: world.stairs.x, y: world.stairs.y, stairsTo: room.level });
      }
      this.waypoints.push({ x: door.corridorPoint.x, y: door.corridorPoint.y });
      this.waypoints.push({ x: door.x, y: door.y });
      this.waypoints.push({ x: door.insidePoint.x, y: door.insidePoint.y });
      this.waypoints.push({ x: spot.x + (Math.random() - 0.5) * 18, y: spot.y + (Math.random() - 0.5) * 18, isPlaySpot: true });

      if (roomId === 'bathroom') this.bubble = 'بدي أشرب مي!';
      else if (roomId === 'canteen') this.bubble = this.pickCanteenBubble();
      else if (roomId === 'storage') this.bubble = this.pickStorageBubble();
      else this.bubble = this.pickKitchenBubble();
      this.bubbleTimer = 2.4;
    } else {
      const c = world.corridor;
      this.waypoints.push({
        x: c.x + 50 + Math.random() * (c.w - 100),
        y: c.y + 45 + Math.random() * (c.h - 135),
        isPlaySpot: false
      });
    }
  }

  update(dt, teacher, allStudents, world, waveCfg, particles) {
    if (this.bubbleTimer > 0) this.bubbleTimer -= dt;
    if (this.popAnimTimer > 0) this.popAnimTimer = Math.max(0, this.popAnimTimer - dt);
    this.blinkTimer -= dt;
    if (this.blinkTimer <= -0.14) this.blinkTimer = 2.0 + Math.random() * 2.8;
    this.flipScale = lerp(this.flipScale, this.facing, Math.min(1, dt * 14));
    this.leanAngle = lerp(this.leanAngle, clamp(this.vx / 240, -1, 1) * 0.11, Math.min(1, dt * 10));

    const myZone = world.getZoneAt(this.x, this.y, this.level);
    const teacherZone = world.getZoneAt(teacher.x, teacher.y, teacher.level);

    if (this.state === 'EJECTED') {
      this.ejectTimer -= dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= 0.91;
      this.vy *= 0.91;
      world.resolveCollision(this);
      if (this.ejectTimer <= 0) {
        this.state = 'WANDERING';
        this.planNextDestination(world, waveCfg);
      }
      return;
    }

    if (this.state === 'FOLLOWING' && this.level !== teacher.level) {
      this.state = 'WANDERING';
      this.planNextDestination(world, waveCfg);
      return;
    }

    if (this.state === 'FOLLOWING') {
      let goalX = teacher.x;
      let goalY = teacher.y;
      let throughDoor = false;

      if (myZone !== teacherZone) {
        if (myZone !== 'corridor' && world.doors[myZone]) {
          goalX = world.doors[myZone].x;
          goalY = world.doors[myZone].y;
          throughDoor = true;
        } else if (teacherZone !== 'corridor' && world.doors[teacherZone]) {
          const d = world.doors[teacherZone];
          if (dist(this, d) > 36) {
            goalX = d.x;
            goalY = d.y;
            throughDoor = true;
          }
        }
      }

      const dx = goalX - this.x;
      const dy = goalY - this.y;
      const d = Math.hypot(dx, dy) || 1;
      const desiredDist = throughDoor ? 6 : 36;
      let ax = 0, ay = 0;

      if (d > desiredDist) {
        const pull = Math.min(315, (d - desiredDist) * 6.2 + 135);
        ax += (dx / d) * pull;
        ay += (dy / d) * pull;
      }

      for (const other of allStudents) {
        if (other === this) continue;
        const ox = this.x - other.x;
        const oy = this.y - other.y;
        const od = Math.hypot(ox, oy);
        if (od > 0 && od < 27) {
          const push = (27 - od) * 14;
          ax += (ox / od) * push;
          ay += (oy / od) * push;
        }
      }

      this.vx = this.vx * 0.78 + ax * 0.22;
      this.vy = this.vy * 0.78 + ay * 0.22;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      world.resolveCollision(this);

      const spd = Math.hypot(this.vx, this.vy);
      if (spd > 15) {
        this.walkPhase += dt * 9;
        if (Math.abs(this.vx) > 8) this.facing = this.vx > 0 ? 1 : -1;
      }

      if (dist(this, teacher) > Math.max(200, teacher.currentMagnetRadius * 2.8)) {
        this.state = 'WANDERING';
        this.planNextDestination(world, waveCfg);
      }
      return;
    }

    if (this.waypoints.length === 0) {
      this.waitTimer -= dt;
      this.vx *= 0.8;
      this.vy *= 0.8;
      if (this.waitTimer <= 0) {
        this.planNextDestination(world, waveCfg);
      }
    } else {
      const wp = this.waypoints[0];
      const dx = wp.x - this.x;
      const dy = wp.y - this.y;
      const d = Math.hypot(dx, dy);

      if (d < 14) {
        const finished = this.waypoints.shift();
        if (finished.stairsTo) {
          const ex = world.stairExit();
          this.level = finished.stairsTo;
          this.x = ex.x + (Math.random() - 0.5) * 40;
          this.y = ex.y;
          this.vx = 0; this.vy = 0;
        }
        if (this.waypoints.length === 0) {
          this.state = finished.isPlaySpot ? 'PLAYING_IN_ROOM' : 'WANDERING';
          this.waitTimer = finished.isPlaySpot ? (3.2 + Math.random() * 2.5) : (1.8 + Math.random() * 2.2);
          if (Math.random() < 0.45) {
            this.bubble = this.pickEscapeBubble();
            this.bubbleTimer = 2.2;
          }
        }
      } else {
        this.state = 'WANDERING';
        const moveSpd = (this.isSpeedy ? waveCfg.studentSpeed * 1.24 : waveCfg.studentSpeed);
        this.vx = (dx / d) * moveSpd;
        this.vy = (dy / d) * moveSpd;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        world.resolveCollision(this);

        this.walkPhase += dt * clamp(moveSpd * 0.085, 7, 13);
        if (Math.abs(this.vx) > 5) this.facing = this.vx > 0 ? 1 : -1;

        if (this.isSpeedy) {
          this.dustTimer -= dt;
          if (this.dustTimer <= 0) {
            particles.spawnDust(this.x, this.y);
            this.dustTimer = 0.2;
          }
        }
      }
    }
  }
}
