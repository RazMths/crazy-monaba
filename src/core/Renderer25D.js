import { clamp, lerp } from './utils.js';

/* =========================================================================
 * 9. CHEERFUL 2.5D/3D CARTOON RENDERER (Y-Sorted Entities, Doors & Interiors)
 * ========================================================================= */
export class Renderer25D {
  constructor(ctx, world) {
    this.ctx = ctx;
    this.world = world;
    this.activeBubbles = [];
  }

  draw(engine) {
    const ctx = this.ctx;
    const W = this.world.width;
    const H = this.world.height;
    this.activeBubbles = [];
    this.viewLevel = engine.teacher.level;

    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = '#1f2e28';
    ctx.fillRect(0, 0, W, H);

    // 1. Floors & Furniture
    this.drawCorridorFloor();
    this.drawRoomFloorsAndFurniture(engine);

    // 2. Coffee Collectible & Magnet Aura
    if (this.world.rooms.teachers.level === this.viewLevel) this.drawCoffeeItem(engine);
    if (engine.settings.showAura) {
      this.drawMagnetAura(engine.teacher);
    }

    // 3. Dynamic 3D Perspective Walls
    this.drawWalls25D(engine);

    // 4. Animated Swinging Doors
    this.drawDoors();
    this.drawStairs(engine);

    // 5. Y-Sorted Characters
    const renderList = [];
    renderList.push({ y: engine.teacher.y, draw: () => this.drawTeacher(engine.teacher, engine) });
    for (const s of engine.students) {
      if (s.level !== this.viewLevel) continue;
      renderList.push({ y: s.y, draw: () => this.drawStudent(s, engine) });
    }
    if (engine.assistant && engine.assistant.active && engine.assistant.level === this.viewLevel) {
      renderList.push({
        y: engine.assistant.y,
        draw: () => this.drawAssistant(engine.assistant, engine)
      });
    }
    if (engine.principal.level === this.viewLevel) {
      renderList.push({
        y: engine.principal.y,
        draw: () => this.drawPrincipal(engine.principal, engine)
      });
    }
    renderList.sort((a, b) => a.y - b.y);
    for (const item of renderList) item.draw();

    // 5b. Interactive 3D Atmospheric Lighting
    if (engine.settings.cam3d) {
      this.drawAtmosphericLighting(engine);
    }

    // 6. Room Name Badges & Classroom Noise Meters
    this.drawRoomLabels();
    for (const id of Object.keys(engine.classrooms)) {
      if (this.world.rooms[id].level === this.viewLevel) this.drawClassroomNoiseBar(engine.classrooms[id]);
    }

    // 7. NPC Speech Bubbles
    this.drawNPCSpeechBubbles(engine);

    // 8. Particles & Floating Texts
    this.drawParticles(engine.particles);

    // 9. Chaos Overdrive Danger Warning
    if (engine.chaosDangerTimer > 0) {
      const pulse = 0.25 + 0.2 * Math.sin(performance.now() * 0.015);
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.7 + pulse})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, W - 14, H - 14);
      const rem = Math.max(0.1, 3.5 - engine.chaosDangerTimer).toFixed(1);
      ctx.fillStyle = 'rgba(185, 28, 28, 0.92)';
      ctx.beginPath();
      ctx.roundRect(W / 2 - 190, 14, 380, 34, 12);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '900 14px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(`🚨 الفوضى 100%! هدّئ الوضع خلال ${rem} ثانية وإلا ستخسر!`, W / 2, 36);
      ctx.restore();
    }
  }

  drawCorridorFloor() {
    const ctx = this.ctx;
    const c = this.world.corridor;

    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(c.x, c.y, c.w, c.h);

    ctx.strokeStyle = 'rgba(148, 128, 102, 0.16)';
    ctx.lineWidth = 1;
    const tile = 38;
    for (let x = c.x; x <= c.x + c.w; x += tile) {
      ctx.beginPath(); ctx.moveTo(x, c.y); ctx.lineTo(x, c.y + c.h); ctx.stroke();
    }
    for (let y = c.y; y <= c.y + c.h; y += tile) {
      ctx.beginPath(); ctx.moveTo(c.x, y); ctx.lineTo(c.x + c.w, y); ctx.stroke();
    }

    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
    ctx.beginPath();
    ctx.roundRect(c.x + c.w / 2 - 48, c.y + 30, 96, c.h - 60, 18);
    ctx.fill();

    ctx.fillStyle = 'rgba(110, 95, 76, 0.22)';
    ctx.font = '900 28px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText('الممـــر', c.x + c.w / 2, c.y + c.h / 2 + 10);

    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(c.x + c.w / 2 - 52, c.y + c.h - 22, 104, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.font = '800 11px Cairo';
    ctx.fillText(this.viewLevel === 1 ? '🚪 باب الدخول' : '🚪 الممر الرئيسي', c.x + c.w / 2, c.y + c.h - 9);
  }

  drawClosedRoom(r) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = '#18231f';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(255,249,239,0.38)';
    ctx.font = '800 15px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText('🔒 ' + r.name, r.x + r.w / 2, r.y + r.h / 2 - 4);
    ctx.font = '700 12px Cairo';
    ctx.fillText(r.level === 1 ? 'في الطابق الأول' : 'في الطابق الثاني', r.x + r.w / 2, r.y + r.h / 2 + 16);
    ctx.restore();
  }

  drawStairs(engine) {
    const ctx = this.ctx;
    const s = this.world.stairs;
    const up = this.viewLevel === 1;
    const x = s.x - s.w / 2;
    const y = s.y - s.h / 2;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x + 3, y + 5, s.w, s.h);
    ctx.fillStyle = '#8b6b4a';
    ctx.fillRect(x, y, s.w, s.h);
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const k = up ? i : steps - 1 - i;
      ctx.fillStyle = `rgb(${150 + k * 14},${112 + k * 12},${74 + k * 10})`;
      ctx.fillRect(x + 2, y + 2 + i * (s.h - 4) / steps, s.w - 4, (s.h - 4) / steps - 2);
    }
    ctx.strokeStyle = `rgba(253,224,71,${0.45 + pulse * 0.45})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, s.w, s.h);
    ctx.fillStyle = '#fff9ef';
    ctx.font = '900 13px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText(up ? '⬆ الطابق الثاني' : '⬇ الطابق الأول', s.x, y - 6);
    ctx.restore();
  }

  drawRoomFloorsAndFurniture(engine) {
    const ctx = this.ctx;
    for (const key of Object.keys(this.world.rooms)) {
      const r = this.world.rooms[key];
      if (r.level !== this.viewLevel || !r.name) continue;

      ctx.fillStyle = r.floor;
      ctx.fillRect(r.x, r.y, r.w, r.h);

      ctx.strokeStyle = r.tileTint;
      ctx.lineWidth = 1;
      for (let x = r.x; x <= r.x + r.w; x += 30) {
        ctx.beginPath(); ctx.moveTo(x, r.y); ctx.lineTo(x, r.y + r.h); ctx.stroke();
      }
      for (let y = r.y; y <= r.y + r.h; y += 30) {
        ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); ctx.stroke();
      }

      if (r.type === 'classroom') {
        const ctrl = engine.classrooms[r.id];
        if (ctrl.flashTimer > 0) {
          ctx.fillStyle = `rgba(16, 185, 129, ${ctrl.flashTimer * 0.4})`;
          ctx.fillRect(r.x, r.y, r.w, r.h);
        } else if (ctrl.flashTimer < 0) {
          ctx.fillStyle = `rgba(239, 68, 68, ${Math.abs(ctrl.flashTimer) * 0.45})`;
          ctx.fillRect(r.x, r.y, r.w, r.h);
        }
      }

      if (r.type !== 'blocked') {
        ctx.fillStyle = '#53685e';
        ctx.fillRect(r.x, r.y, r.w, this.world.wallDepth);
      }

      this.drawFurniture(r, engine);
    }
  }

  drawSimpleNPC(x, y, bodyColor, badge = '') {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.roundRect(x - 9, y - 13, 18, 18, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (badge) {
      ctx.fillStyle = '#fff';
      ctx.font = '900 9.5px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(badge, x, y - 1);
    }

    ctx.fillStyle = '#fdd5b1';
    ctx.beginPath();
    ctx.arc(x, y - 19, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(x, y - 21, 7.6, Math.PI, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(x - 2.6, y - 19, 1.3, 0, Math.PI * 2);
    ctx.arc(x + 2.6, y - 19, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Smile
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y - 16.8, 2.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  drawFurniture(r, engine) {
    const ctx = this.ctx;
    const now = performance.now() * 0.001;

    if (r.id === 'lab') {
      const ctrl = engine.classrooms.lab;
      const noiseRatio = clamp(ctrl.noise / 100, 0, 1);
      const bounceSpeed = 2.4 + noiseRatio * 4.2;
      const bounceAmp = noiseRatio > 0.35 ? (1.2 + (noiseRatio - 0.35) * 6.5) : 0;

      r.desks.forEach((desk, i) => {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath();
        ctx.roundRect(desk.x - 18, desk.y + 5, 36, 10, 3);
        ctx.fill();
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.roundRect(desk.x - 18, desk.y - 6, 36, 13, 3);
        ctx.fill();
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.roundRect(desk.x - 10, desk.y - 12, 20, 9, 2);
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(desk.x - 8, desk.y - 10, 16, 5);

        if (ctrl.seatedMask[i]) {
          const hop = Math.abs(Math.sin(now * bounceSpeed + i * 1.37)) * bounceAmp;
          const sway = noiseRatio > 0.45 ? Math.sin(now * 3.2 + i * 1.9) * 2.2 : 0;
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.beginPath();
          ctx.ellipse(desk.x + sway, desk.y + 9, 6, 2.5, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = r.accent;
          ctx.beginPath();
          ctx.arc(desk.x + sway, desk.y + 5 - hop, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fdd5b1';
          ctx.beginPath();
          ctx.arc(desk.x + sway, desk.y - 1 - hop, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#2b2b2b';
          ctx.beginPath();
          ctx.arc(desk.x + sway, desk.y - 2.5 - hop, 5.2, Math.PI, Math.PI * 2);
          ctx.fill();
        }
      });

      this.drawClassroomPlayItems(ctrl);
    } else if (r.type === 'blocked') {
      ctx.save();
      ctx.beginPath();
      ctx.rect(r.x, r.y, r.w, r.h);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 249, 239, 0.14)';
      ctx.lineWidth = 3;
      for (let i = -r.h; i < r.w + r.h; i += 18) {
        ctx.beginPath();
        ctx.moveTo(r.x + i, r.y);
        ctx.lineTo(r.x + i - r.h, r.y + r.h);
        ctx.stroke();
      }
      ctx.restore();
    } else if (r.id === 'canteen') {
      const fc = r.foodCounter;
      // 2.5D Food Counter (مأكولات)
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath(); ctx.roundRect(fc.x, fc.y + 6, fc.w, fc.h, 8); ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.roundRect(fc.x, fc.y + 2, fc.w, fc.h, 8); ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.roundRect(fc.x, fc.y - 4, fc.w, fc.h - 4, 8); ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.roundRect(fc.x + 8, fc.y + 2, fc.w - 16, fc.h - 16, 5); ctx.fill();
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🥪  🧃  🥐', fc.x + fc.w / 2, fc.y + 21);
      ctx.fillStyle = '#78350f';
      ctx.font = '900 10px Cairo';
      ctx.fillText('مأكولات', fc.x + fc.w / 2, fc.y + fc.h - 5);

      // أستاذ المقصف: أستاذ يزن
      const yp = r.yazanPos;
      this.drawSimpleNPC(yp.x, yp.y, '#d97706', 'ي');
      ctx.fillStyle = '#78350f';
      ctx.font = '900 10.5px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText('أ. يزن 🥪', yp.x, yp.y + 19);
    } else if (r.id === 'storage') {
      // منطقة التظليل والرفوف في المستودع (مطابقة للمخطط)
      ctx.save();
      ctx.fillStyle = 'rgba(120, 113, 108, 0.22)';
      ctx.fillRect(r.x + 150, r.y + 52, 134, 84);
      ctx.beginPath();
      ctx.rect(r.x + 150, r.y + 52, 134, 84);
      ctx.clip();
      ctx.strokeStyle = 'rgba(87, 83, 78, 0.32)';
      ctx.lineWidth = 2.5;
      for (let i = -84; i < 220; i += 14) {
        ctx.beginPath();
        ctx.moveTo(r.x + 150 + i, r.y + 52);
        ctx.lineTo(r.x + 150 + i - 84, r.y + 136);
        ctx.stroke();
      }
      ctx.restore();
      // صناديق خشبية
      [[175, 76], [225, 76], [202, 106]].forEach(([bx, by]) => {
        ctx.fillStyle = '#a16207';
        ctx.beginPath(); ctx.roundRect(r.x + bx, r.y + by, 34, 24, 4); ctx.fill();
        ctx.fillStyle = '#ca8a04';
        ctx.beginPath(); ctx.roundRect(r.x + bx, r.y + by - 5, 34, 20, 4); ctx.fill();
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(r.x + bx + 4, r.y + by - 2, 26, 14);
      });
    } else if (r.type === 'classroom') {
      const ctrl = engine.classrooms[r.id];
      const noiseRatio = clamp(ctrl.noise / 100, 0, 1);
      const bounceSpeed = 2.4 + noiseRatio * 4.2;
      const bounceAmp = noiseRatio > 0.35 ? (1.2 + (noiseRatio - 0.35) * 6.5) : 0;

      // اللوح (في الصف السادس يكون في الأسفل حسب المخطط)
      const boardX = r.boardPos ? r.boardPos.x - 58 : r.x + r.w / 2 - 58;
      const boardY = r.boardPos ? r.boardPos.y : r.y + 4;
      ctx.fillStyle = '#1b4332';
      ctx.fillRect(boardX, boardY, 116, 14);
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.strokeRect(boardX, boardY, 116, 14);

      if (r.id === 'class6' && r.teacherPos) {
        const tp = r.teacherPos;
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath(); ctx.roundRect(tp.x - 28, tp.y + 4, 56, 24, 6); ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.beginPath(); ctx.roundRect(tp.x - 28, tp.y - 8, 56, 28, 6); ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.beginPath(); ctx.roundRect(tp.x - 28, tp.y - 13, 56, 24, 6); ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.font = '800 9px Cairo';
        ctx.textAlign = 'center';
        ctx.fillText('طاولة المعلم', tp.x, tp.y + 2);
      }

      r.desks.forEach((desk, i) => {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath();
        ctx.roundRect(desk.x - 16, desk.y + 4, 32, 10, 3);
        ctx.fill();
        ctx.fillStyle = '#9a6838';
        ctx.fillRect(desk.x - 16, desk.y, 32, 6);
        ctx.fillStyle = '#d4a373';
        ctx.beginPath();
        ctx.roundRect(desk.x - 16, desk.y - 8, 32, 10, 3);
        ctx.fill();

        if (ctrl.seatedMask[i]) {
          const hop = Math.abs(Math.sin(now * bounceSpeed + i * 1.43)) * bounceAmp;
          const sway = noiseRatio > 0.45 ? Math.sin(now * 3.2 + i * 1.7) * 2.2 : 0;
          ctx.fillStyle = r.accent;
          ctx.beginPath();
          ctx.arc(desk.x + sway, desk.y - 12 - hop, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fdd5b1';
          ctx.beginPath();
          ctx.arc(desk.x + sway, desk.y - 18 - hop, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#2b2b2b';
          ctx.beginPath();
          ctx.arc(desk.x + sway, desk.y - 19.5 - hop, 5.2, Math.PI, Math.PI * 2);
          ctx.fill();
        }
      });

      this.drawClassroomPlayItems(ctrl);
    } else if (r.id === 'teachers') {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.roundRect(r.x + 80, r.y + 84, 146, 58, 12); ctx.fill();
      ctx.fillStyle = '#9a6838';
      ctx.beginPath(); ctx.roundRect(r.x + 80, r.y + 80, 146, 52, 10); ctx.fill();
      ctx.fillStyle = '#d4a373';
      ctx.beginPath(); ctx.roundRect(r.x + 80, r.y + 72, 146, 48, 10); ctx.fill();

      const colleagues = [
        { x: r.x + 150, y: r.y + 60, color: '#475569' },
        { x: r.x + 190, y: r.y + 156, color: '#0f766e' }
      ];
      colleagues.forEach((col, idx) => {
        const isCalling = engine.ajyalTask && engine.ajyalTask.active && engine.ajyalTask.speakerIdx === idx;
        const callJump = isCalling ? Math.abs(Math.sin(now * 9)) * -7 : 0;

        if (isCalling) {
          for (let ring = 0; ring < 2; ring++) {
            const phase = (now * 1.5 + ring * 0.5) % 1;
            ctx.save();
            ctx.strokeStyle = `rgba(14, 165, 233, ${(1 - phase) * 0.85})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(col.x, col.y - 4, 14 + phase * 34, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
          ctx.beginPath();
          ctx.arc(col.x, col.y + 2, 22, 0, Math.PI * 2);
          ctx.fill();
        }

        this.drawSimpleNPC(col.x, col.y + callJump, col.color);

        if (isCalling) {
          const iconBob = Math.sin(now * 11) * 3;
          ctx.font = '18px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('📣💻', col.x, col.y - 34 + callJump + iconBob);
        }
      });
    } else if (r.id === 'principal') {
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath(); ctx.roundRect(r.x + 116, r.y + 86, 118, 48, 8); ctx.fill();
      ctx.fillStyle = '#5c3a21';
      ctx.beginPath(); ctx.roundRect(r.x + 116, r.y + 80, 118, 44, 8); ctx.fill();
      ctx.fillStyle = '#7c5030';
      ctx.beginPath(); ctx.roundRect(r.x + 116, r.y + 72, 118, 40, 8); ctx.fill();

      // Ustaz Hamza next to the Principal on his computer desk
      const hx = r.x + 56;
      const hy = r.y + 102;
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.roundRect(hx - 24, hy + 2, 48, 22, 6); ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.roundRect(hx - 24, hy - 8, 48, 24, 6); ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.roundRect(hx - 14, hy - 15, 28, 13, 3); ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(hx - 11, hy - 12, 22, 7);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(hx - 10, hy + 2, 20, 5);

      const typeBob = Math.sin(now * 14) * 1.4;
      this.drawSimpleNPC(hx, hy + 26 + typeBob, '#0369a1', 'ح');
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '900 10.5px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText('أ. حمزة 💻', hx, hy + 46);

      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#6d28d9';
        ctx.beginPath();
        ctx.roundRect(r.x + 30 + i * 42, r.y + 180, 28, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#8b5cf6';
        ctx.beginPath();
        ctx.roundRect(r.x + 30 + i * 42, r.y + 174, 28, 12, 4);
        ctx.fill();
      }
    } else if (r.id === 'bathroom') {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(r.x + 40, r.y + 26, 10, 56);
      ctx.fillRect(r.x + 115, r.y + 26, 10, 56);
      [250, 298, 342].forEach(ox => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(r.x + ox, r.y + 42, 13, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    } else if (r.id === 'kitchen') {
      ctx.fillStyle = '#e5d5be';
      ctx.beginPath(); ctx.roundRect(r.x + 210, r.y + 34, 72, 148, 8); ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.roundRect(r.x + 222, r.y + 56, 48, 48, 6); ctx.fill();
      ctx.fillStyle = '#ef4444';
      [[234, 68], [258, 68], [234, 92], [258, 92]].forEach(([bx, by]) => {
        ctx.beginPath(); ctx.arc(r.x + bx, r.y + by, 6, 0, Math.PI * 2); ctx.fill();
      });
    }
  }

  drawClassroomPlayItems(ctrl) {
    const ctx = this.ctx;
    for (const item of ctrl.playItems) {
      const px = lerp(item.x1, item.x2, item.t);
      const py = lerp(item.y1, item.y2, item.t) - Math.sin(item.t * Math.PI) * item.arc;
      const angle = Math.atan2(item.y2 - item.y1, item.x2 - item.x1);

      ctx.save();
      ctx.translate(px, py);
      if (item.kind === 'plane') {
        ctx.rotate(angle);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-7, -5);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === 'ball') {
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    if (ctrl.playBubble) {
      this.drawSpeechBubble(
        ctrl.playBubble.x,
        ctrl.playBubble.y,
        ctrl.playBubble.text,
        ctrl.data.accent
      );
    }
  }

  drawCoffeeItem(engine) {
    if (!engine.coffeeReady) return;
    const ctx = this.ctx;
    const cp = this.world.rooms.teachers.coffeePos;
    const bob = Math.sin(performance.now() * 0.006) * 4;

    ctx.save();
    const glow = ctx.createRadialGradient(cp.x, cp.y, 4, cp.x, cp.y, 26);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cp.x, cp.y, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('☕', cp.x, cp.y + 8 + bob);
    ctx.restore();
  }

  drawWalls25D(engine) {
    const ctx = this.ctx;
    const use3D = engine && engine.settings.cam3d;
    const camX = use3D ? engine.cam3d.focusX : this.world.width / 2;
    const camY = use3D ? engine.cam3d.focusY : this.world.height / 2;
    const depthFactor = use3D ? 0.036 : 0;
    const wallLift = use3D ? 11 : 0;

    for (const w of this.world.wallsByLevel[this.viewLevel]) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(w.x + 3, w.y + 5, w.w, w.h);

      if (!use3D) {
        ctx.fillStyle = '#2b3d35';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#40594e';
        ctx.fillRect(w.x + 1, w.y + 1, Math.max(0, w.w - 2), Math.max(0, w.h - 4));
        continue;
      }

      const cx = w.x + w.w * 0.5;
      const cy = w.y + w.h * 0.5;
      const ex = clamp((cx - camX) * depthFactor, -15, 15);
      const ey = clamp((cy - camY) * depthFactor, -12, 12) - wallLift;

      const tx = w.x + ex;
      const ty = w.y + ey;

      ctx.fillStyle = '#24342d';
      if (ey < 0) {
        ctx.beginPath();
        ctx.moveTo(w.x, w.y + w.h);
        ctx.lineTo(w.x + w.w, w.y + w.h);
        ctx.lineTo(tx + w.w, ty + w.h);
        ctx.lineTo(tx, ty + w.h);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(w.x + w.w, w.y);
        ctx.lineTo(tx + w.w, ty);
        ctx.lineTo(tx, ty);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#31473e';
      if (ex > 0) {
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(w.x, w.y + w.h);
        ctx.lineTo(tx, ty + w.h);
        ctx.lineTo(tx, ty);
        ctx.closePath();
        ctx.fill();
      } else if (ex < 0) {
        ctx.beginPath();
        ctx.moveTo(w.x + w.w, w.y);
        ctx.lineTo(w.x + w.w, w.y + w.h);
        ctx.lineTo(tx + w.w, ty + w.h);
        ctx.lineTo(tx + w.w, ty);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#476357';
      ctx.fillRect(tx, ty, w.w, w.h);
      ctx.strokeStyle = 'rgba(255, 249, 239, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + 0.5, ty + 0.5, Math.max(0, w.w - 1), Math.max(0, w.h - 1));
    }
  }

  drawDoors() {
    const ctx = this.ctx;
    for (const key of Object.keys(this.world.doors)) {
      if (this.world.rooms[key].level !== this.viewLevel) continue;
      const d = this.world.doors[key];
      ctx.save();

      // Doorway threshold strip
      ctx.fillStyle = 'rgba(120, 80, 42, 0.2)';
      if (d.orientation === 'vertical') {
        ctx.fillRect(d.x - 7, d.y - d.openingSize / 2, 14, d.openingSize);
      } else {
        ctx.fillRect(d.x - d.openingSize / 2, d.y - 7, d.openingSize, 14);
      }

      // Swinging wooden door leaf
      ctx.translate(d.hingeX, d.hingeY);
      ctx.rotate(d.angle);

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, -3, d.openingSize, 10);

      ctx.fillStyle = '#b0723b';
      ctx.strokeStyle = '#5c3718';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(0, -4.5, d.openingSize, 9, 3);
      ctx.fill();
      ctx.stroke();

      // Brass doorknob
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(d.openingSize - 10, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Hinge pin
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  drawAtmosphericLighting(engine) {
    const ctx = this.ctx;
    const t = engine.teacher;
    const teacherZone = this.world.getZoneAt(t.x, t.y, t.level);

    ctx.save();
    for (const key of Object.keys(this.world.rooms)) {
      if (key === teacherZone) continue;
      const r = this.world.rooms[key];
      if (r.level !== this.viewLevel) continue;
      ctx.fillStyle = 'rgba(12, 22, 20, 0.11)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }

    const light = ctx.createRadialGradient(t.x, t.y - 12, 18, t.x, t.y - 12, 230);
    light.addColorStop(0, 'rgba(255, 250, 230, 0.12)');
    light.addColorStop(1, 'rgba(255, 250, 230, 0)');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 12, 230, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawMagnetAura(teacher) {
    const ctx = this.ctx;
    const r = teacher.currentMagnetRadius;
    ctx.save();
    ctx.beginPath();
    ctx.arc(teacher.x, teacher.y, r, 0, Math.PI * 2);

    if (teacher.bypassActive) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      const grad = ctx.createRadialGradient(teacher.x, teacher.y, 12, teacher.x, teacher.y, r);
      const isBoost = teacher.coffeeTimer > 0;
      grad.addColorStop(0, isBoost ? 'rgba(251, 191, 36, 0.28)' : 'rgba(16, 185, 129, 0.22)');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0.02)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = isBoost ? 'rgba(245, 158, 11, 0.75)' : 'rgba(16, 185, 129, 0.58)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Articulated Cartoon Character Renderer (Arms, Legs, 3D Paper-Flip, Squash & Stretch)
  drawCartoonCharacter(opts) {
    const {
      x, y, bodyColor, scale = 1, walkPhase = 0, facing = 1,
      flipScale = 1, leanAngle = 0, use3D = true,
      badge = '', expression = 'happy', isBlinking = false,
      hairColor = '#262626', isSpeedy = false, hasGlasses = false, hasMustache = false,
      isPrincipal = false, isStern = false
    } = opts;

    const ctx = this.ctx;
    const swing = Math.sin(walkPhase);
    const bounce = Math.abs(swing) * -2.6 * scale;
    const turnWidth = use3D ? Math.max(0.22, Math.abs(flipScale)) : 1;
    const squashX = (1 + Math.abs(swing) * 0.035) * turnWidth;
    const squashY = 1 - Math.abs(swing) * 0.03;

    ctx.save();
    // 1. Soft Dynamic Ground Shadow
    const shadowShiftX = use3D ? -leanAngle * 18 : 0;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x + shadowShiftX, y + 7 * scale, 13 * scale * (0.75 + turnWidth * 0.25), 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isSpeedy) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(x - facing * 14, y - 10 + i * 7);
        ctx.lineTo(x - facing * 26, y - 10 + i * 7);
        ctx.stroke();
      }
    }

    ctx.translate(x, y + bounce);
    if (use3D) ctx.rotate(leanAngle);
    ctx.scale(squashX, squashY);

    // 2. Articulated Swinging Legs
    const legSwing = swing * 5.5 * scale;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4.2 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4.5 * scale, 1 * scale);
    ctx.lineTo(-4.5 * scale - legSwing * 0.4, 7 * scale + Math.max(0, legSwing * 0.4));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4.5 * scale, 1 * scale);
    ctx.lineTo(4.5 * scale + legSwing * 0.4, 7 * scale + Math.max(0, -legSwing * 0.4));
    ctx.stroke();

    // 3. Articulated Swinging Arms
    const armSwing = -swing * 5 * scale;
    ctx.strokeStyle = isPrincipal ? '#1e293b' : '#fdd5b1';
    ctx.lineWidth = 3.8 * scale;
    ctx.beginPath();
    ctx.moveTo(-9 * scale, -10 * scale);
    ctx.lineTo(-12.5 * scale, -3 * scale + armSwing);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(9 * scale, -10 * scale);
    ctx.lineTo(12.5 * scale, -3 * scale - armSwing);
    ctx.stroke();

    if (isPrincipal) {
      ctx.fillStyle = '#fdd5b1';
      ctx.beginPath();
      ctx.arc(-12.5 * scale, -2.5 * scale + armSwing, 2.2 * scale, 0, Math.PI * 2);
      ctx.arc(12.5 * scale, -2.5 * scale - armSwing, 2.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Torso / Shirt
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.roundRect(-10 * scale, -16 * scale, 20 * scale, 20 * scale, 7 * scale);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (isPrincipal) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-4.5 * scale, -15.5 * scale);
      ctx.lineTo(4.5 * scale, -15.5 * scale);
      ctx.lineTo(0, -6.5 * scale);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(-1.4 * scale, -14 * scale);
      ctx.lineTo(1.4 * scale, -14 * scale);
      ctx.lineTo(2 * scale, -4 * scale);
      ctx.lineTo(0, -1.5 * scale);
      ctx.lineTo(-2 * scale, -4 * scale);
      ctx.closePath();
      ctx.fill();
    } else if (badge) {
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${Math.round(10 * scale)}px Cairo`;
      ctx.textAlign = 'center';
      ctx.fillText(badge, 0, -2.5 * scale);
    }

    // 5. Head
    const headY = -23 * scale;
    ctx.fillStyle = '#fdd5b1';
    ctx.beginPath();
    ctx.arc(0, headY, 9.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(0, headY - 2 * scale, 9.3 * scale, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();

    if (isPrincipal) {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(-9.2 * scale, headY - 4.5 * scale, 2.6 * scale, 4.5 * scale, 1.5 * scale);
      ctx.roundRect(6.6 * scale, headY - 4.5 * scale, 2.6 * scale, 4.5 * scale, 1.5 * scale);
      ctx.fill();
    }

    if (isSpeedy) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-9 * scale, headY - 5 * scale, 18 * scale, 3 * scale);
    }

    // 6. Expressive Face (Eyes, Glasses, Mustache & Mouth)
    const eyeOffsetX = facing * 1.4 * scale;
    const eyeY = headY - 0.5 * scale;

    if (isBlinking) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.moveTo(-4.6 * scale + eyeOffsetX, eyeY);
      ctx.lineTo(-1.8 * scale + eyeOffsetX, eyeY);
      ctx.moveTo(1.8 * scale + eyeOffsetX, eyeY);
      ctx.lineTo(4.6 * scale + eyeOffsetX, eyeY);
      ctx.stroke();
    } else {
      ctx.fillStyle = expression === 'starry' ? '#f59e0b' : '#0f172a';
      ctx.beginPath();
      ctx.arc(-3.2 * scale + eyeOffsetX, eyeY, 1.6 * scale, 0, Math.PI * 2);
      ctx.arc(3.2 * scale + eyeOffsetX, eyeY, 1.6 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-3.6 * scale + eyeOffsetX, eyeY - 0.5 * scale, 0.55 * scale, 0, Math.PI * 2);
      ctx.arc(2.8 * scale + eyeOffsetX, eyeY - 0.5 * scale, 0.55 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    if (hasGlasses) {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2 * scale;
      ctx.beginPath();
      ctx.roundRect(-6.2 * scale + eyeOffsetX, eyeY - 2.4 * scale, 5.2 * scale, 4.4 * scale, 2 * scale);
      ctx.roundRect(1 * scale + eyeOffsetX, eyeY - 2.4 * scale, 5.2 * scale, 4.4 * scale, 2 * scale);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-1 * scale + eyeOffsetX, eyeY - 0.3 * scale);
      ctx.lineTo(1 * scale + eyeOffsetX, eyeY - 0.3 * scale);
      ctx.stroke();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      if (isStern) {
        ctx.moveTo(-5.6 * scale + eyeOffsetX, eyeY - 4.3 * scale);
        ctx.lineTo(-1.4 * scale + eyeOffsetX, eyeY - 3.1 * scale);
        ctx.moveTo(5.6 * scale + eyeOffsetX, eyeY - 4.3 * scale);
        ctx.lineTo(1.4 * scale + eyeOffsetX, eyeY - 3.1 * scale);
      } else {
        ctx.moveTo(-5.4 * scale + eyeOffsetX, eyeY - 3.8 * scale);
        ctx.lineTo(-1.8 * scale + eyeOffsetX, eyeY - 3.8 * scale);
        ctx.moveTo(1.8 * scale + eyeOffsetX, eyeY - 3.8 * scale);
        ctx.lineTo(5.4 * scale + eyeOffsetX, eyeY - 3.8 * scale);
      }
      ctx.stroke();
    }

    if (hasMustache) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(eyeOffsetX, headY + 2.4 * scale);
      ctx.quadraticCurveTo(-3.2 * scale + eyeOffsetX, headY + 1.5 * scale, -4.4 * scale + eyeOffsetX, headY + 3.8 * scale);
      ctx.quadraticCurveTo(-2 * scale + eyeOffsetX, headY + 4.4 * scale, eyeOffsetX, headY + 3.4 * scale);
      ctx.quadraticCurveTo(2 * scale + eyeOffsetX, headY + 4.4 * scale, 4.4 * scale + eyeOffsetX, headY + 3.8 * scale);
      ctx.quadraticCurveTo(3.2 * scale + eyeOffsetX, headY + 1.5 * scale, eyeOffsetX, headY + 2.4 * scale);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.4 * scale;
      ctx.beginPath();
      if (expression === 'cheeky') {
        ctx.fillStyle = '#ef4444';
        ctx.arc(eyeOffsetX, headY + 3.5 * scale, 2.6 * scale, 0, Math.PI);
        ctx.fill();
      } else if (expression === 'obedient') {
        ctx.arc(eyeOffsetX, headY + 4.2 * scale, 1.8 * scale, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.arc(eyeOffsetX, headY + 2.8 * scale, 2.8 * scale, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  drawTeacher(t, engine) {
    this.drawCartoonCharacter({
      x: t.x, y: t.y,
      bodyColor: '#0f766e',
      scale: 1.14,
      walkPhase: t.walkPhase,
      facing: t.facing,
      flipScale: t.flipScale,
      leanAngle: t.leanAngle,
      use3D: engine ? engine.settings.cam3d : true,
      badge: 'أ',
      expression: t.coffeeTimer > 0 ? 'starry' : 'happy',
      isBlinking: t.blinkTimer <= 0,
      hairColor: '#1f2937'
    });

    const ctx = this.ctx;
    if (t.bypassActive) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = '900 12px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText('تجاوز 🚫', t.x, t.y - 44);
    } else if (t.coffeeTimer > 0) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = '900 12px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText('⚡ نشاط القهوة!', t.x, t.y - 44);
    }
  }

  drawAssistant(a, engine) {
    this.drawCartoonCharacter({
      x: a.x, y: a.y,
      bodyColor: '#0284c7',
      scale: 1.1,
      walkPhase: a.walkPhase,
      facing: a.facing,
      flipScale: a.flipScale,
      leanAngle: a.leanAngle,
      use3D: engine ? engine.settings.cam3d : true,
      badge: 'أح',
      expression: a.needsHelp ? 'obedient' : 'happy',
      isBlinking: a.blinkTimer <= 0,
      hairColor: '#1e293b',
      hasGlasses: true
    });

    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = a.needsHelp ? '#dc2626' : '#0369a1';
    ctx.font = '900 11px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText(a.needsHelp ? '🆘 أ. أحمد' : '👨‍🏫 أ. أحمد', a.x, a.y + 18);
    ctx.restore();

    if (a.bubbleTimer > 0 && a.bubble) {
      this.drawSpeechBubble(
        a.x,
        a.y - 40,
        a.bubble,
        a.needsHelp ? '#dc2626' : '#0284c7',
        a.needsHelp ? 'rgba(254, 226, 226, 0.97)' : 'rgba(224, 242, 254, 0.97)'
      );
    }
  }

  drawStudent(s, engine) {
    const expr = s.state === 'FOLLOWING' ? 'obedient' : 'cheeky';
    const badgeMap = { class5: '5', class6: '6', class7: '7', class8: '8', class9: '9', lab: 'ح' };
    const badge = badgeMap[s.classId] || '؟';
    const popScale = s.popAnimTimer > 0 ? 0.9 * (1 + Math.sin(s.popAnimTimer * 18) * 0.22) : 0.9;

    this.drawCartoonCharacter({
      x: s.x, y: s.y,
      bodyColor: s.color,
      scale: popScale,
      walkPhase: s.walkPhase,
      facing: s.facing,
      flipScale: s.flipScale,
      leanAngle: s.leanAngle,
      use3D: engine ? engine.settings.cam3d : true,
      badge,
      expression: expr,
      isBlinking: s.blinkTimer <= 0,
      hairColor: s.classId === 'class8' ? '#292524' : s.classId === 'class9' ? '#3f2e21' : '#1c1917',
      isSpeedy: s.isSpeedy
    });

    const ctx = this.ctx;
    if (s.popAnimTimer > 0) {
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💥', s.x, s.y - 40);
    } else if (s.state === 'FOLLOWING') {
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🧲', s.x, s.y - 38);
    } else if (s.state === 'PLAYING_IN_ROOM') {
      const zone = this.world.getZoneAt(s.x, s.y, s.level);
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      const zIcon = zone === 'kitchen' ? '🍳' : zone === 'canteen' ? '🥪' : zone === 'storage' ? '📦' : '💧';
      ctx.fillText(zIcon, s.x, s.y - 38);
    }

    if (s.bubbleTimer > 0 && s.bubble) {
      this.drawSpeechBubble(s.x, s.y - 36, s.bubble, s.color);
    }
  }

  drawPrincipal(p, engine) {
    const ctx = this.ctx;
    if (p.state === 'PATROLLING') {
      ctx.save();
      ctx.fillStyle = 'rgba(139, 92, 246, 0.14)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.visionRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.55)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    const warnShake = (p.state === 'WARNING' || p.angryTimer > 0)
      ? Math.sin(performance.now() * 0.05) * 3
      : 0;

    this.drawCartoonCharacter({
      x: p.x + warnShake, y: p.y,
      bodyColor: '#1e293b',
      scale: 1.16,
      walkPhase: p.state === 'PATROLLING' ? p.walkPhase : 0,
      facing: p.facing,
      flipScale: p.flipScale,
      leanAngle: p.leanAngle,
      use3D: engine ? engine.settings.cam3d : true,
      expression: 'happy',
      hairColor: '#334155',
      hasGlasses: true,
      hasMustache: true,
      isPrincipal: true,
      isStern: p.state !== 'IN_OFFICE' || p.angryTimer > 0
    });

    if (p.angryTimer > 0) {
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💢', p.x + 18, p.y - 36);
    }

    if (p.state === 'PATROLLING') {
      ctx.fillStyle = '#dc2626';
      ctx.font = '900 13px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText('المدير يفتّش 🧐', p.x, p.y - 46);
    }
  }

  drawSpeechBubble(x, y, text, borderColor = '#334155', bgColor = 'rgba(255, 255, 255, 0.96)') {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '800 11px Cairo';
    const tw = ctx.measureText(text).width + 18;
    const bh = 22;
    const pad = 4;
    let bx = clamp(x - tw / 2, 14, this.world.width - tw - 14);
    let by = clamp(y - bh, 12, this.world.height - bh - 12);

    const overlaps = (rx, ry) => this.activeBubbles.some(b =>
      rx < b.x + b.w + pad &&
      rx + tw + pad > b.x &&
      ry < b.y + b.h + pad &&
      ry + bh + pad > b.y
    );

    let attempts = 0;
    while (overlaps(bx, by) && attempts < 8) {
      by -= (bh + pad);
      if (by < 12) {
        by = clamp(y + 14 + attempts * (bh + pad), 12, this.world.height - bh - 12);
      }
      attempts++;
    }

    this.activeBubbles.push({ x: bx, y: by, w: tw, h: bh });

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, bh, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'center';
    ctx.fillText(text, bx + tw / 2, by + 15);
    ctx.restore();
  }

  drawNPCSpeechBubbles(engine) {
    if (this.viewLevel === 1) {
      const cr = this.world.rooms.canteen;
      if (cr && engine.yazanChat && engine.yazanLines && engine.yazanLines.length > 0) {
        const line = engine.yazanLines[engine.yazanChat.lineIdx];
        this.drawSpeechBubble(cr.yazanPos.x - 16, cr.yazanPos.y - 30, line, '#d97706', 'rgba(255, 251, 235, 0.96)');
      }
      return;
    }

    const tr = this.world.rooms.teachers;
    const pr = this.world.rooms.principal;
    const now = performance.now() * 0.001;

    if (engine.principal.angryTimer > 0 && engine.principal.angryBubble) {
      this.drawSpeechBubble(
        engine.principal.x,
        engine.principal.y - 48,
        engine.principal.angryBubble,
        '#dc2626',
        'rgba(254, 226, 226, 0.98)'
      );
    } else if (engine.principal.state === 'WARNING' && engine.principal.warningBubble) {
      this.drawSpeechBubble(
        engine.principal.x,
        engine.principal.y - 46,
        engine.principal.warningBubble,
        '#dc2626',
        'rgba(254, 242, 242, 0.98)'
      );
    }

    if (engine.hamzaChat && engine.hamzaLines.length > 0 && engine.principal.angryTimer <= 0) {
      const hx = pr.x + 56;
      const hy = pr.y + 84;
      const line = engine.hamzaLines[engine.hamzaChat.lineIdx];
      this.drawSpeechBubble(hx + 46, hy, line, '#0369a1', 'rgba(240, 249, 255, 0.96)');
    }

    if (engine.teacherChat && engine.teacherChat.showTimer > 0 && !(engine.ajyalTask && engine.ajyalTask.active)) {
      const speakers = [
        { x: tr.x + 150, y: tr.y + 34 },
        { x: tr.x + 190, y: tr.y + 130 }
      ];
      const sp = speakers[engine.teacherChat.speakerIdx % speakers.length];
      this.drawSpeechBubble(sp.x, sp.y, engine.teacherChat.text, '#b45309');
    }

    const aj = engine.ajyalTask;
    if (aj && aj.active) {
      const ctx = this.ctx;
      const isWorking = aj.workProgress > 0;
      const msg = isWorking
        ? 'جاري الدخول لأجيال... 💻'
        : `دخّلني على أجيال! (${Math.ceil(aj.timeLeft)}ث)`;
      this.drawSpeechBubble(
        aj.x,
        aj.y - 48,
        msg,
        isWorking ? '#10b981' : '#0284c7',
        isWorking ? 'rgba(236, 253, 245, 0.98)' : 'rgba(224, 242, 254, 0.98)'
      );

      const bw = 96;
      const bx = aj.x - bw / 2;
      const by = aj.y - 44;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, bw + 4, 10, 5); ctx.fill();
      const timePct = clamp(aj.timeLeft / aj.maxTime, 0, 1);
      ctx.fillStyle = timePct < 0.35 ? '#ef4444' : '#38bdf8';
      ctx.beginPath(); ctx.roundRect(bx, by, bw * timePct, 6, 3); ctx.fill();

      if (isWorking) {
        const pPct = clamp(aj.workProgress / aj.workDuration, 0, 1);
        const py = engine.teacher.y - 54;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath(); ctx.roundRect(engine.teacher.x - 42, py, 84, 12, 6); ctx.fill();
        ctx.fillStyle = '#10b981';
        ctx.beginPath(); ctx.roundRect(engine.teacher.x - 40, py + 2, 80 * pPct, 8, 4); ctx.fill();
      }

      if (this.world.getZoneAt(engine.teacher.x, engine.teacher.y, engine.teacher.level) !== 'teachers') {
        const door = this.world.doors.teachers;
        const pulse = Math.sin(now * 10) * 6;
        ctx.save();
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(door.x + 12 + pulse, door.y - 16, 106, 30, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 12px Cairo';
        ctx.textAlign = 'center';
        ctx.fillText('👈 أجيال! 💻', door.x + 65 + pulse, door.y + 4);
        ctx.restore();
      }
    } else if (aj && aj.thanksTimer > 0) {
      this.drawSpeechBubble(aj.x, aj.y - 36, 'يسلمو إيديك! فتحت أجيال! 🙌', '#10b981', 'rgba(236, 253, 245, 0.98)');
    }
  }

  drawRoomLabels() {
    const ctx = this.ctx;
    for (const key of Object.keys(this.world.rooms)) {
      const r = this.world.rooms[key];
      if (r.level !== this.viewLevel) continue;
      ctx.fillStyle = 'rgba(20, 32, 27, 0.86)';
      ctx.beginPath();
      ctx.roundRect(r.x + r.w / 2 - 64, r.y + 4, 128, 22, 8);
      ctx.fill();
      ctx.fillStyle = '#fff9ef';
      ctx.font = '800 12.5px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(r.name, r.x + r.w / 2, r.y + 19);
    }
  }

  drawClassroomNoiseBar(ctrl) {
    const ctx = this.ctx;
    const r = ctrl.data;
    const bx = r.x + r.w / 2 - 58;
    const by = r.boardPos ? r.y + r.h - 46 : r.y + r.h - 26;
    const bw = 116;
    const bh = 11;

    ctx.fillStyle = 'rgba(20, 32, 27, 0.88)';
    ctx.beginPath();
    ctx.roundRect(bx - 6, by - 16, bw + 12, 32, 8);
    ctx.fill();

    ctx.fillStyle = ctrl.noise > 75 ? '#fca5a5' : '#e2f0e9';
    ctx.font = '800 11px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText(`الضجة (${ctrl.insideCount}/${ctrl.maxStudents})`, bx + bw / 2, by - 4);

    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 5);
    ctx.fill();

    const pct = clamp(ctrl.noise / 100, 0, 1);
    ctx.fillStyle = pct > 0.75 ? '#ef4444' : pct > 0.45 ? '#f59e0b' : '#10b981';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw * pct, bh, 5);
    ctx.fill();
  }

  drawParticles(ps) {
    const ctx = this.ctx;
    for (const p of ps.particles) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.translate(p.x, p.y);
      if (p.rot) ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'rect') {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      } else {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? p.size : p.size * 0.4;
          const a = (i * Math.PI) / 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    for (const ft of ps.texts) {
      ctx.save();
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = '900 16px Cairo';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
