import { clamp, dist, lerp } from '../core/utils.js';

const FLOOR2_CLASSES = ['class8', 'class9', 'lab'];

/* =========================================================================
 * ASSISTANT AI TEACHER — أستاذ أحمد (الطابق الثاني)
 *   - easy:   مسيطر على الطابق الثاني تماماً (تهدئة سريعة وإرجاع فوري للهاربين)
 *   - normal: يلفلف على الطابق الثاني ويساعد، لكن يحتاج فزعتك وقت الضغط
 *   - hard:   غير متواجد (اللاعب مسؤول عن الطابقين بالكامل)
 * ========================================================================= */
export class AssistantTeacher {
  constructor(world, difficulty = 'normal') {
    this.level = 2;
    this.x = 520;
    this.y = 350;
    this.vx = 0;
    this.vy = 0;
    this.radius = 15;
    this.walkPhase = 0;
    this.facing = 1;
    this.flipScale = 1;
    this.leanAngle = 0;
    this.blinkTimer = 2.0;

    this.setDifficulty(difficulty);
    this.targetRoom = 'class8';
    this.waypoints = [];
    this.replanTimer = 0;
    this.bubble = '';
    this.bubbleTimer = 0;
    this.helpToastCooldown = 0;
    this.needsHelp = false;
    this.carrying = null;
  }

  setDifficulty(difficulty) {
    this.difficulty = difficulty;
    if (difficulty === 'easy') {
      this.active = true;
      this.speed = 235;
      this.calmPower = 62;
      this.catchRadius = 56;
    } else if (difficulty === 'normal') {
      this.active = true;
      this.speed = 148;
      this.calmPower = 26;
      this.catchRadius = 38;
    } else {
      this.active = false;
      this.speed = 0;
      this.calmPower = 0;
      this.catchRadius = 0;
    }
  }

  planPathToRoom(world, roomId) {
    const myZone = world.getZoneAt(this.x, this.y, this.level);
    this.waypoints = [];
    if (myZone !== 'corridor' && myZone !== roomId && world.doors[myZone]) {
      const outDoor = world.doors[myZone];
      this.waypoints.push({ x: outDoor.x, y: outDoor.y });
      this.waypoints.push({ x: outDoor.corridorPoint.x, y: outDoor.corridorPoint.y });
    }
    const targetDoor = world.doors[roomId];
    if (targetDoor && myZone !== roomId) {
      this.waypoints.push({ x: targetDoor.corridorPoint.x, y: targetDoor.corridorPoint.y });
      this.waypoints.push({ x: targetDoor.x, y: targetDoor.y });
      this.waypoints.push({ x: targetDoor.insidePoint.x, y: targetDoor.insidePoint.y });
    }
    const r = world.rooms[roomId];
    this.waypoints.push({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  }

  update(dt, engine) {
    if (!this.active) {
      this.needsHelp = false;
      return;
    }

    const world = engine.world;
    if (this.bubbleTimer > 0) this.bubbleTimer = Math.max(0, this.bubbleTimer - dt);
    if (this.helpToastCooldown > 0) this.helpToastCooldown = Math.max(0, this.helpToastCooldown - dt);
    this.blinkTimer -= dt;
    if (this.blinkTimer <= -0.14) this.blinkTimer = 2.2 + Math.random() * 2.4;

    // 1. في الوضع السهل: سيطرة تامة على الطابق الثاني
    if (this.difficulty === 'easy') {
      for (const id of FLOOR2_CLASSES) {
        const ctrl = engine.classrooms[id];
        if (ctrl && ctrl.noise > 38) {
          ctrl.noise = Math.max(20, ctrl.noise - 24 * dt);
        }
      }
      // إرجاع تلقائي سريع لأي طالب هرب في الطابق الثاني
      for (let i = engine.students.length - 1; i >= 0; i--) {
        const s = engine.students[i];
        if (s.level === 2 && FLOOR2_CLASSES.includes(s.classId) && s.state !== 'FOLLOWING') {
          if (dist(this, s) < 120) {
            engine.classrooms[s.classId].seatStudent(s.deskIndex);
            engine.students.splice(i, 1);
            if (engine.teacher.level === 2) {
              engine.particles.spawnText(this.x, this.y - 34, 'أ. أحمد رجّع الطالب 👍', '#10b981');
            }
          }
        }
      }
    }

    // 2. التحقق إذا أستاذ أحمد بحاجة لمساعدة (في الوضع المتوسط)
    const looseF2 = engine.students.filter(s => s.level === 2 && s.state !== 'FOLLOWING');
    const maxNoiseF2 = Math.max(...FLOOR2_CLASSES.map(id => engine.classrooms[id]?.noise || 0));
    this.needsHelp = this.difficulty === 'normal' && (looseF2.length >= 2 || maxNoiseF2 >= 74);

    if (this.needsHelp && this.helpToastCooldown <= 0) {
      this.helpToastCooldown = 14;
      this.bubble = 'أستاذ! ساعدني بالطابق الثاني! 🆘';
      this.bubbleTimer = 3.5;
      if (engine.teacher.level === 1) {
        engine.showToast('📣 أستاذ أحمد يناديك من الطابق الثاني: محتاج مساعدتك!', true, 3200);
      }
    }

    // 3. تهدئة الصف الذي يتواجد فيه أستاذ أحمد حالياً
    const myZone = world.getZoneAt(this.x, this.y, this.level);
    if (FLOOR2_CLASSES.includes(myZone)) {
      const ctrl = engine.classrooms[myZone];
      if (ctrl) {
        ctrl.noise = Math.max(0, ctrl.noise - this.calmPower * dt);
      }
    }

    // 4. التقاط طالب هارب في الطابق الثاني (إن كان قريباً)
    if (looseF2.length > 0) {
      const nearest = looseF2.reduce((best, s) => (dist(this, s) < dist(this, best) ? s : best), looseF2[0]);
      if (dist(this, nearest) <= this.catchRadius && FLOOR2_CLASSES.includes(nearest.classId)) {
        const idx = engine.students.indexOf(nearest);
        if (idx !== -1) {
          engine.classrooms[nearest.classId].seatStudent(nearest.deskIndex);
          engine.students.splice(idx, 1);
          this.bubble = 'ارجع ع صفك يا بطل! 👨‍🏫';
          this.bubbleTimer = 2.2;
          if (engine.teacher.level === 2) {
            engine.particles.spawnSparkle(this.x, this.y - 16, '#38bdf8');
          }
        }
      }
    }

    // 5. اختيار الوجهة التالية (أكثر صف فيه ضجة أو طالب هارب في الطابق 2)
    this.replanTimer -= dt;
    if (this.replanTimer <= 0 || this.waypoints.length === 0) {
      this.replanTimer = this.difficulty === 'easy' ? 1.4 : 2.2;
      if (looseF2.length > 0 && world.getZoneAt(looseF2[0].x, looseF2[0].y, 2) === 'corridor') {
        this.waypoints = [{ x: looseF2[0].x, y: looseF2[0].y }];
      } else {
        let loudest = FLOOR2_CLASSES[0];
        let bestNoise = -1;
        for (const id of FLOOR2_CLASSES) {
          const n = engine.classrooms[id]?.noise || 0;
          if (n > bestNoise) { bestNoise = n; loudest = id; }
        }
        if (bestNoise > 22) {
          this.targetRoom = loudest;
          this.planPathToRoom(world, loudest);
        } else if (this.waypoints.length === 0) {
          // دورية هادئة في الممر
          this.waypoints = [{ x: 460 + Math.random() * 120, y: 240 + Math.random() * 240 }];
        }
      }
      if (this.bubbleTimer <= 0 && Math.random() < 0.35) {
        const easyLines = ['الطابق الثاني تحت السيطرة! 💪', 'هدوء يا شباب! 🤫', 'كل شي تمام فوق 👍'];
        const normLines = ['هدوء يا ثامن! 🤫', 'جاي ع المختبر!', 'الحقني لو زاد الضغط! 😅'];
        const pool = this.difficulty === 'easy' ? easyLines : normLines;
        this.bubble = pool[Math.floor(Math.random() * pool.length)];
        this.bubbleTimer = 2.6;
      }
    }

    // 6. الحركة نحو النقطة الحالية
    if (this.waypoints.length > 0) {
      const wp = this.waypoints[0];
      const dx = wp.x - this.x;
      const dy = wp.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 16) {
        this.waypoints.shift();
        this.vx *= 0.5;
        this.vy *= 0.5;
      } else {
        this.vx = (dx / d) * this.speed;
        this.vy = (dy / d) * this.speed;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        world.resolveCollision(this);
        this.walkPhase += dt * (this.difficulty === 'easy' ? 11 : 8.5);
        if (Math.abs(this.vx) > 6) this.facing = this.vx > 0 ? 1 : -1;
      }
    } else {
      this.vx *= 0.8;
      this.vy *= 0.8;
    }

    this.flipScale = lerp(this.flipScale, this.facing, Math.min(1, dt * 14));
    this.leanAngle = lerp(this.leanAngle, clamp(this.vx / 260, -1, 1) * 0.1, Math.min(1, dt * 10));
  }
}
