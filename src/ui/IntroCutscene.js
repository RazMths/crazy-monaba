import { clamp, lerp } from '../core/utils.js';

const PRINCIPAL_LINE_1 =
  'مثل عادتك بتتأخر على الشغل! الساعة 7:45... أنا بقول دايماً لازم الكل موجود على الـ 7:40، والمناوب على الـ 7:30!';
const PRINCIPAL_LINE_2 =
  'يلا خلينا نروح على الطابور... وثاني مرة لا تعيدها!';

/* =========================================================================
 * UPGRADED 2D SIDE-VIEW CARTOON INTRO CUTSCENE
 *   Scene 1 (0.0s - 5.6s): الخروج من البيت، السيارة الكرتونية المفصلة، والانطلاق
 *   White Wash 1 (5.4s - 7.0s): انتقال أبيض ناعم وانقشاع
 *   Scene 2 (6.2s - 17.5s): المدرسة من طابقين + توبيخ المدير + «يلا خلينا نروح على الطابور وثاني مرة لا تعيدها!»
 *   White Wash 2 (17.5s - 19.0s): انتقال أبيض ناعم إلى واجهة اللعبة
 * ========================================================================= */
export class IntroCutscene {
  constructor(audio, onComplete) {
    this.audio = audio;
    this.onComplete = onComplete;
    this.overlay = document.getElementById('cutscene-overlay');
    this.canvas = document.getElementById('cutscene-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.skipBtn = document.getElementById('btn-skip-cutscene');

    this.W = 1040;
    this.H = 620;
    this.running = false;
    this.t = 0;
    this.lastTime = 0;
    this.rafId = null;

    this.carStarted = false;
    this.principalScolded = false;
    this.puffs = [];
    this.steamPuffs = [];
    this.revealedUnderneath = false;

    if (this.skipBtn) {
      this.skipBtn.addEventListener('click', () => this.finish());
    }
    window.addEventListener('keydown', e => {
      if (this.running && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) {
        e.preventDefault();
        this.finish();
      }
    });
  }

  resize() {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = this.W / this.H;
    const availW = window.innerWidth - 28;
    const availH = window.innerHeight - 28;
    let drawW = availW;
    let drawH = drawW / aspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * aspect;
    }
    this.canvas.style.width = `${Math.max(320, Math.floor(drawW))}px`;
    this.canvas.style.height = `${Math.max(200, Math.floor(drawH))}px`;
    this.canvas.width = Math.floor(this.W * dpr);
    this.canvas.height = Math.floor(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  play() {
    if (!this.overlay || !this.canvas || !this.ctx) {
      if (this.onComplete) this.onComplete();
      return;
    }
    this.resize();
    this.overlay.classList.remove('hidden');
    this.overlay.style.opacity = '1';
    this.running = true;
    this.t = 0;
    this.carStarted = false;
    this.principalScolded = false;
    this.revealedUnderneath = false;
    this.puffs = [];
    this.steamPuffs = [];
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(ts => this.loop(ts));
  }

  finish() {
    if (!this.running) return;
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (this.overlay) this.overlay.classList.add('hidden');
    if (this.onComplete) this.onComplete();
  }

  loop(ts) {
    if (!this.running) return;
    const dt = Math.min(0.05, (ts - this.lastTime) / 1000);
    this.lastTime = ts;
    this.t += dt;

    this.update(dt);
    this.draw();

    if (this.t >= 19.0) {
      this.finish();
      return;
    }
    this.rafId = requestAnimationFrame(next => this.loop(next));
  }

  update(dt) {
    if (!this.carStarted && this.t >= 3.25) {
      this.carStarted = true;
      if (this.audio && this.audio.playCarStart) this.audio.playCarStart();
    }
    if (!this.principalScolded && this.t >= 8.1) {
      this.principalScolded = true;
      if (this.audio && this.audio.playAngryPrincipal) this.audio.playAngryPrincipal();
    }

    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life -= dt;
      if (p.life <= 0) { this.puffs.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 16 * dt;
    }
    for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
      const p = this.steamPuffs[i];
      p.life -= dt;
      if (p.life <= 0) { this.steamPuffs.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 10 * dt;
    }

    if (!this.revealedUnderneath && this.t >= 18.2) {
      this.revealedUnderneath = true;
      if (this.onComplete) this.onComplete(true);
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);

    if (this.t < 6.2) {
      this.drawScene1HouseAndCar(this.t);
    } else if (this.t < 18.2) {
      this.drawScene2SchoolAndPrincipal(this.t - 6.2);
    } else {
      const fadeOut = 1 - clamp((this.t - 18.2) / 0.8, 0, 1);
      this.overlay.style.opacity = String(fadeOut);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, this.W, this.H);
      return;
    }

    // انتقال أبيض ناعم بين المشهد 1 والمشهد 2
    if (this.t >= 5.3 && this.t <= 7.1) {
      let alpha = 0;
      if (this.t < 6.2) alpha = clamp((this.t - 5.3) / 0.85, 0, 1);
      else alpha = 1 - clamp((this.t - 6.2) / 0.85, 0, 1);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(0, 0, this.W, this.H);
    }

    // انتقال أبيض ناعم في النهاية إلى واجهة اللعبة
    if (this.t >= 17.4 && this.t < 18.2) {
      const alpha = clamp((this.t - 17.4) / 0.8, 0, 1);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(0, 0, this.W, this.H);
    }
  }

  /* ===================== SCENE 1: UPGRADED HOUSE & CAR ===================== */
  drawScene1HouseAndCar(t) {
    const ctx = this.ctx;
    const W = this.W, H = this.H;

    // 1. سماء صباحية متدرجة + أشعة شمس + عصافير
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(0.55, '#bae6fd');
    sky.addColorStop(1, '#fef3c7');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // شمس بأشعة دوّارة ناعمة
    ctx.save();
    ctx.translate(895, 98);
    ctx.rotate(t * 0.25);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(-10, -82); ctx.lineTo(10, -82); ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(895, 98, 42, 0, Math.PI * 2); ctx.fill();

    // تلال بعيدة ومباني حي كرتونية للعمق
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.quadraticCurveTo(220, 320, 520, 390);
    ctx.quadraticCurveTo(790, 310, W, 385);
    ctx.lineTo(W, 460); ctx.lineTo(0, 460); ctx.closePath();
    ctx.fill();

    this.drawCloud(150 + t * 14, 86, 1.05);
    this.drawCloud(530 + t * 10, 68, 0.85);
    this.drawCloud(740 + t * 12, 134, 0.72);
    this.drawBirds(620 - t * 28, 128, t);

    // 2. سياج حديقة، رصيف، وشارع
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, 412, W, 52);
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(0, 458, W, 40);
    ctx.strokeStyle = '#a8a29e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 498); ctx.lineTo(W, 498); ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 498, W, 122);
    ctx.fillStyle = '#fde047';
    for (let x = 20; x < W; x += 95) ctx.fillRect(x, 554, 52, 8);

    // 3. البيت الكرتوني المحسّن (قرميد، ظلال، شجيرات زهور)
    const hx = 68, hy = 182, hw = 320, hh = 276;
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(hx + 12, hy + 12, hw, hh);
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(hx, hy, hw, hh, 8); ctx.fill(); ctx.stroke();

    // خط حجري سفلي
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(hx + 2, hy + hh - 34, hw - 4, 32);

    // سقف قرميدي مع تدرج ولمعة
    const roofGrad = ctx.createLinearGradient(hx, hy - 90, hx, hy + 10);
    roofGrad.addColorStop(0, '#ef4444');
    roofGrad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(hx - 28, hy + 8);
    ctx.lineTo(hx + hw / 2, hy - 90);
    ctx.lineTo(hx + hw + 28, hy + 8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // نوافذ مع لمعان وستائر كرتونية
    [[hx + 34, hy + 46], [hx + 198, hy + 46]].forEach(([wx, wy]) => {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(wx, wy, 82, 68);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.moveTo(wx + 8, wy); ctx.lineTo(wx + 32, wy); ctx.lineTo(wx + 12, wy + 68); ctx.lineTo(wx, wy + 68); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(wx, wy, 82, 68);
      ctx.beginPath();
      ctx.moveTo(wx + 41, wy); ctx.lineTo(wx + 41, wy + 68);
      ctx.moveTo(wx, wy + 34); ctx.lineTo(wx + 82, wy + 34);
      ctx.stroke();
      // حوض زهور تحت النافذة
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.roundRect(wx - 4, wy + 68, 90, 12, 4); ctx.fill();
    });

    // باب البيت (يفتح بنعومة)
    const doorOpen = clamp((t - 0.35) / 0.45, 0, 1) * (t > 2.0 ? clamp(1 - (t - 2.0) / 0.4, 0, 1) : 1);
    const dx = hx + 122, dy = hy + 148, dw = 74, dh = 128;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(dx, dy, dw, dh);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(dx, dy, dw * (1 - doorOpen * 0.72), dh);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(dx, dy, dw, dh);

    // شجرة وشجيرة بجانب البيت
    ctx.fillStyle = '#78350f';
    ctx.fillRect(426, 348, 24, 110);
    ctx.fillStyle = '#15803d';
    ctx.beginPath(); ctx.arc(438, 326, 50, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.arc(424, 314, 36, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(416, 304, 18, 0, Math.PI * 2); ctx.fill();

    // 4. المعلم يركض من البيت إلى السيارة
    const carBaseX = 560;
    const teacherInCar = t >= 3.05;
    if (!teacherInCar && t >= 0.65) {
      const p = clamp((t - 0.65) / 2.3, 0, 1);
      const tx = lerp(dx + 34, carBaseX + 95, p);
      const ty = lerp(458, 495, clamp((p - 0.35) / 0.65, 0, 1));
      this.drawSideCartoonTeacher(tx, ty, t * 14, 1, false, true);
      if (t > 0.9 && t < 2.8) {
        this.drawCartoonBubble(tx + 12, ty - 122, 'يا ويلي تأخرت ع المدرسة! 😰⏰', '#f59e0b');
      }
    }

    // 5. السيارة الكرتونية المحسّنة
    let carX = carBaseX;
    let carBounce = 0;
    let engineOn = t >= 3.25;
    let wheelAngle = 0;

    if (t >= 3.0 && t < 3.25) {
      carBounce = Math.sin((t - 3.0) * 28) * 5; // قفزة دخول المعلم للسيارة!
    } else if (engineOn && t < 3.95) {
      carBounce = Math.sin(t * 55) * 2.8;
      if (Math.random() < 0.45) {
        this.puffs.push({ x: carX - 10, y: 504, vx: -55 - Math.random() * 40, vy: -18 - Math.random() * 18, r: 7, life: 0.65 });
      }
    } else if (t >= 3.95) {
      const dp = t - 3.95;
      carX = carBaseX + dp * dp * 395 + dp * 145;
      carBounce = Math.sin(t * 36) * 2.2;
      wheelAngle = dp * 19;
      if (Math.random() < 0.65) {
        this.puffs.push({ x: carX - 12, y: 504, vx: -95 - Math.random() * 50, vy: -12 - Math.random() * 16, r: 9, life: 0.55 });
      }
    }

    for (const p of this.puffs) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life * 1.4, 0, 0.78);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    this.drawCartoonCar(carX, 450 + carBounce, teacherInCar, engineOn, wheelAngle);
    if (engineOn && t < 4.5) this.drawCartoonBubble(carX + 115, 408, 'فررروم! 🚗💨', '#0284c7');

    this.drawCaptionPill('☀️ الساعة 7:35 صباحاً — الخروج بسرعة إلى المدرسة');
  }

  /* ===================== SCENE 2: 2-STORY SCHOOL & PRINCIPAL (2 BEATS) ===================== */
  drawScene2SchoolAndPrincipal(t) {
    const ctx = this.ctx;
    const W = this.W, H = this.H;

    // 1. سماء صباحية مشرقة
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.75);
    sky.addColorStop(0, '#0ea5e9');
    sky.addColorStop(0.6, '#bae6fd');
    sky.addColorStop(1, '#fef9c3');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    this.drawCloud(130 + t * 8, 70, 0.92);
    this.drawCloud(820 + t * 6, 82, 0.82);
    this.drawBirds(220 + t * 22, 118, t);

    // أرضية ساحة المدرسة
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(0, 470, W, 150);
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(0, 470, W, 12);

    // 2. مبنى المدرسة المكوّن من طابقين بتفاصيل كرتونية غنية
    const sx = 115, sy = 112, sw = 810, sh = 358;
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(sx + 10, sy + 10, sw, sh);
    ctx.fillStyle = '#f8f2e4';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(sx, sy, sw, sh, 10); ctx.fill(); ctx.stroke();

    // إفريز السطح وفاصل الطابقين
    ctx.fillStyle = '#b45309';
    ctx.fillRect(sx, sy + 168, sw, 14);
    ctx.fillStyle = '#243a31';
    ctx.fillRect(sx - 12, sy - 16, sw + 24, 24);

    // علم الأردن يرفرف فوق المدرسة
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(sx + sw / 2 - 3, sy - 96, 6, 82);
    const fx = sx + sw / 2 + 3, fy = sy - 94;
    const fWave = Math.sin(t * 7) * 2;
    ctx.fillStyle = '#111827'; ctx.fillRect(fx, fy, 62, 11);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(fx, fy + 11, 62, 11);
    ctx.fillStyle = '#15803d'; ctx.fillRect(fx, fy + 22, 62, 11);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 24, fy + 16.5 + fWave * 0.25); ctx.lineTo(fx, fy + 33); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(fx + 8, fy + 16.5, 2.4, 0, Math.PI * 2); ctx.fill();

    // نوافذ الطابق الثاني والأول مع لمعان زجاجي
    const drawSchoolWindow = (wx, wy) => {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(wx, wy, 80, 84);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(wx + 10, wy); ctx.lineTo(wx + 32, wy); ctx.lineTo(wx + 12, wy + 84); ctx.lineTo(wx, wy + 84); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, 80, 84);
      ctx.beginPath(); ctx.moveTo(wx + 40, wy); ctx.lineTo(wx + 40, wy + 84); ctx.stroke();
    };
    for (let i = 0; i < 6; i++) drawSchoolWindow(sx + 40 + i * 126, sy + 42);
    [0, 1, 4, 5].forEach(i => drawSchoolWindow(sx + 40 + i * 126, sy + 216));

    // شارات الطابق الأول والثاني
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath(); ctx.roundRect(sx + sw - 118, sy + 12, 104, 22, 6); ctx.fill();
    ctx.beginPath(); ctx.roundRect(sx + sw - 118, sy + 188, 104, 22, 6); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 11px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText('الطابق الثاني', sx + sw - 66, sy + 27);
    ctx.fillText('الطابق الأول', sx + sw - 66, sy + 203);

    // بوابة المدرسة الوسطى ودرج المدخل
    const gateX = sx + sw / 2 - 78;
    ctx.fillStyle = '#2d463c';
    ctx.beginPath(); ctx.roundRect(gateX, sy + 218, 156, 140, [18, 18, 0, 0]); ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(gateX + 18, sy + 244, 120, 114);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.roundRect(gateX - 22, sy + 184, 200, 32, 8); ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 14px Cairo';
    ctx.fillText('🏫 المدرسة — بوابة الدخول', sx + sw / 2, sy + 205);

    // ساعة المدرسة تشير إلى 07:45
    const cx = sx + sw / 2, cy = sy + 138;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 29, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 12, cy + 7); ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 21, cy); ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 12px Cairo';
    ctx.fillText('07:45', cx, cy + 45);

    // 3. حركة الشخصيات في المشهد الثاني
    // 0 -> 1.7s: المعلم يدخل ويتوقف أمام المدير
    // 1.7 -> 7.6s: المدير معصّب يوبّخه (الجملة 1)
    // 7.6 -> 11.2s: المدير يقول «يلا خلينا نروح على الطابور وثاني مرة لا تعيدها!» ثم يتحركان نحو الطابور
    const walkInP = clamp(t / 1.7, 0, 1);
    const walkOutP = clamp((t - 9.8) / 1.8, 0, 1);
    const isBeat2 = t >= 7.6;
    const isAngry = t >= 1.55 && t < 7.6;

    const teacherX = walkOutP > 0 ? lerp(625, 480, walkOutP) : lerp(965, 625, walkInP);
    const teacherWalk = (walkInP < 1 || walkOutP > 0) ? t * 14 : 0;
    const principalX = walkOutP > 0 ? lerp(445, 310, walkOutP) : 445;
    const shake = isAngry ? Math.sin(t * 36) * 2.6 : 0;

    // بخار غضب خفيف يطلع من المدير أثناء التوبيخ
    if (isAngry && Math.random() < 0.25) {
      this.steamPuffs.push({ x: principalX - 24, y: 382, vx: -28 - Math.random() * 20, vy: -35 - Math.random() * 20, r: 6, life: 0.55 });
    }
    for (const p of this.steamPuffs) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life * 1.5, 0, 0.75);
      ctx.fillStyle = '#fecaca';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    this.drawSideCartoonTeacher(teacherX, 495, teacherWalk, -1, walkInP >= 1 && walkOutP === 0, false);
    this.drawSideCartoonPrincipal(principalX + shake, 495, isAngry, isBeat2, walkOutP > 0 ? t * 12 : 0, t);

    // 4. صندوق الحوار (جملتان متتاليتان)
    if (t >= 1.75 && !isBeat2) {
      const chars = Math.floor(clamp((t - 1.75) / 4.6, 0, 1) * PRINCIPAL_LINE_1.length);
      this.drawDialogueBox('المدير (معصّب جداً) 😠💢', PRINCIPAL_LINE_1.slice(0, chars), '#dc2626');
    } else if (isBeat2) {
      const chars = Math.floor(clamp((t - 7.6) / 2.2, 0, 1) * PRINCIPAL_LINE_2.length);
      this.drawDialogueBox('المدير 👔☝️', PRINCIPAL_LINE_2.slice(0, chars), '#d97706');
    }

    this.drawCaptionPill('⏰ الساعة 7:45 صباحاً — بوابة المدرسة (طابقين)');
  }

  /* ===================== CARTOON ART HELPERS ===================== */
  drawBirds(x, y, t) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const bx = x + i * 24;
      const by = y + (i % 2) * 10;
      const flap = Math.sin(t * 9 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 8, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCloud(x, y, s = 1) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.arc(24, -8, 28, 0, Math.PI * 2);
    ctx.arc(52, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCartoonCar(x, y, hasDriver, engineOn, wheelAngle) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(105, 68, 108, 12, 0, 0, Math.PI * 2); ctx.fill();

    if (engineOn) {
      const beam = ctx.createLinearGradient(204, 34, 325, 34);
      beam.addColorStop(0, 'rgba(253, 224, 71, 0.58)');
      beam.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(202, 26); ctx.lineTo(325, 2); ctx.lineTo(325, 64); ctx.lineTo(202, 46);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(42, 16);
    ctx.quadraticCurveTo(60, -28, 118, -28);
    ctx.lineTo(148, -24);
    ctx.quadraticCurveTo(170, -20, 180, 16);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.roundRect(58, -18, 46, 30, 6);
    ctx.roundRect(112, -18, 52, 30, 6);
    ctx.fill(); ctx.stroke();

    if (hasDriver) {
      ctx.fillStyle = '#fdd5b1';
      ctx.beginPath(); ctx.arc(138, -2, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.beginPath(); ctx.arc(138, -5, 11, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(143, -2, 2, 0, Math.PI * 2); ctx.fill();
    }

    const bodyGrad = ctx.createLinearGradient(0, 12, 0, 56);
    bodyGrad.addColorStop(0, '#38bdf8');
    bodyGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath(); ctx.roundRect(4, 12, 202, 44, 14); ctx.fill(); ctx.stroke();

    // مقبض الباب وخط اللمعة
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(24, 20, 152, 4);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.roundRect(118, 28, 14, 4, 2); ctx.fill();

    ctx.fillStyle = engineOn ? '#fef08a' : '#cbd5e1';
    ctx.beginPath(); ctx.roundRect(194, 22, 14, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.roundRect(2, 22, 10, 16, 3); ctx.fill(); ctx.stroke();

    [52, 160].forEach(wx => {
      ctx.save();
      ctx.translate(wx, 56);
      ctx.rotate(wheelAngle);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
      ctx.restore();
    });

    ctx.restore();
  }

  drawSideCartoonTeacher(x, y, walkPhase, dir = 1, nervous = false, hasBag = false) {
    const ctx = this.ctx;
    const swing = Math.sin(walkPhase) * 14;
    const bob = Math.abs(Math.sin(walkPhase)) * -5;

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(dir, 1);

    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(0, 4 - bob, 24, 7, 0, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -34); ctx.lineTo(-5 - swing, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, -34); ctx.lineTo(5 + swing, 0); ctx.stroke();

    ctx.fillStyle = '#0f766e';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-18, -76, 36, 46, 12); ctx.fill(); ctx.stroke();
    // ياقة قميص بيضاء
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(-6, -76); ctx.lineTo(8, -76); ctx.lineTo(4, -64); ctx.closePath(); ctx.fill();

    ctx.strokeStyle = '#fdd5b1';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(6, -64); ctx.lineTo(14 + swing * 0.7, -40); ctx.stroke();
    if (hasBag) {
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(6 + swing * 0.7, -40, 22, 16, 4); ctx.fill(); ctx.stroke();
    }

    ctx.fillStyle = '#fdd5b1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -94, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(0, -98, 20.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(7, -95, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(8, -96, 1, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (nervous) ctx.arc(8, -84, 5, Math.PI * 1.1, Math.PI * 1.9);
    else ctx.arc(8, -88, 5, 0.1 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    if (nervous) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-14, -108); ctx.quadraticCurveTo(-8, -96, -14, -93); ctx.quadraticCurveTo(-20, -96, -14, -108);
      ctx.fill();
    }

    ctx.restore();
  }

  drawSideCartoonPrincipal(x, y, angry, pointingAway, walkPhase, t) {
    const ctx = this.ctx;
    const swing = Math.sin(walkPhase) * 12;
    const bob = Math.abs(Math.sin(walkPhase)) * -4;

    ctx.save();
    ctx.translate(x, y + bob);
    if (walkPhase > 0) ctx.scale(-1, 1);

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 4 - bob, 28, 8, 0, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -36); ctx.lineTo(-10 - swing, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -36); ctx.lineTo(10 + swing, 0); ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-22, -82, 44, 50, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(-8, -80); ctx.lineTo(10, -80); ctx.lineTo(2, -58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.moveTo(0, -78); ctx.lineTo(5, -78); ctx.lineTo(6, -50); ctx.lineTo(2, -44); ctx.lineTo(-2, -50); ctx.closePath(); ctx.fill();

    const armShake = angry ? Math.sin(t * 24) * 5 : 0;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8;
    ctx.beginPath();
    if (pointingAway && walkPhase === 0) {
      ctx.moveTo(-14, -68); ctx.lineTo(-42, -76);
    } else {
      ctx.moveTo(16, -68); ctx.lineTo(42, -74 + armShake);
    }
    ctx.stroke();

    ctx.fillStyle = angry ? '#fecaca' : '#fdd5b1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -102, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(0, -106, 22.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();

    ctx.fillStyle = 'rgba(224,242,254,0.45)';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(2, -109, 14, 10, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(10, -104, 2.8, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -116); ctx.lineTo(18, -110); ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.ellipse(9, -93, 10, 4, 0, 0, Math.PI * 2); ctx.fill();

    if (angry) {
      ctx.fillStyle = '#991b1b';
      ctx.beginPath(); ctx.ellipse(9, -86, 6, 4 + Math.abs(Math.sin(t * 16)) * 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💢', -24, -124 + Math.sin(t * 14) * 3);
    }

    ctx.restore();
  }

  drawCartoonBubble(x, y, text, borderColor = '#334155') {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '900 15px Cairo';
    const tw = ctx.measureText(text).width + 28;
    const bx = clamp(x - tw / 2, 16, this.W - tw - 16);
    const by = clamp(y - 34, 60, this.H - 60);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(bx, by, tw, 36, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(text, bx + tw / 2, by + 24);
    ctx.restore();
  }

  drawCaptionPill(text) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '900 14px Cairo';
    const tw = ctx.measureText(text).width + 32;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.beginPath(); ctx.roundRect(this.W / 2 - tw / 2, 16, tw, 32, 12); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'center';
    ctx.fillText(text, this.W / 2, 37);
    ctx.restore();
  }

  drawDialogueBox(speaker, text, accentColor = '#dc2626') {
    const ctx = this.ctx;
    const bx = 46, by = this.H - 128, bw = this.W - 92, bh = 104;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 18); ctx.fill(); ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.beginPath(); ctx.roundRect(bx + bw - 220, by - 18, 200, 32, 10); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 14px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText(speaker, bx + bw - 120, by + 3);

    ctx.fillStyle = '#fff9ef';
    ctx.font = '800 19px Cairo';
    ctx.textAlign = 'right';
    const maxW = bw - 48;
    const words = text.split(' ');
    let line1 = '';
    let line2 = '';
    for (const w of words) {
      const test = line1 ? `${line1} ${w}` : w;
      if (ctx.measureText(test).width <= maxW && !line2) line1 = test;
      else line2 = line2 ? `${line2} ${w}` : w;
    }
    ctx.fillText(line1, bx + bw - 24, by + 48);
    if (line2) ctx.fillText(line2, bx + bw - 24, by + 80);
    ctx.restore();
  }
}
