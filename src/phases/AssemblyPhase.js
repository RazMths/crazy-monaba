import { clamp, dist, lerp } from '../core/utils.js';

// تخطيط ساحة الطابور الجديد: جناح أيسر (3 صفوف) + ممر شرفي مركزي نحو السارية + جناح أيمن (3 صفوف)
const CLASS_COLS = [
  { id: 'class5', name: 'الخامس',  color: '#ec4899', x: 150 },
  { id: 'class6', name: 'السادس',  color: '#0ea5e9', x: 265 },
  { id: 'class7', name: 'السابع',  color: '#f97316', x: 380 },
  { id: 'class8', name: 'الثامن',  color: '#3b82f6', x: 660 },
  { id: 'class9', name: 'التاسع',  color: '#10b981', x: 775 },
  { id: 'lab',    name: 'المختبر', color: '#6366f1', x: 890 }
];

const RADIO_SEGMENTS = [
  { label: '📖 تلاوة عطرة', line: 'بسم الله الرحمن الرحيم... 🕌', clapPrompt: '👏 صفّق بعد التلاوة!' },
  { label: '💡 حكمة اليوم', line: 'من جدّ وجد، ومن زرع حصد! ✨', clapPrompt: '👏 صفّق لحكمة اليوم!' },
  { label: '🌍 هل تعلم؟',   line: 'هل تعلم أن البتراء من عجائب الدنيا السبع؟ 🇯🇴', clapPrompt: '👏 صفّق لفقرة هل تعلم!' },
  { label: '🎤 ختام الإذاعة', line: 'نتمنى لكم يوماً دراسياً موفقاً! 🌟', clapPrompt: '👏 تصفيق ختامي حار!' }
];

const MISCHIEF_LINES = ['ههه شوف! 😆', 'وين مقلمتك؟', 'بدي أحكي!', 'مش واقف!', 'همس همس 🗣️'];

/* =========================================================================
 * LEVEL 2: ساحة الطابور الصباحي المطورة + السلام الملكي (بمشاركة طلاب الصف السابع)
 *   1. تنظيم صفوف الطابور
 *   2. السلام الملكي: يتقدم طلاب من الصف السابع إلى سارية العلم لرفع العلم الأردني!
 *   3. الإذاعة المدرسية والتصفيق التفاعلي وإصلاح المايك
 * ========================================================================= */
export class AssemblyPhase {
  constructor(engine) {
    this.engine = engine;
    this.width = engine.world.width;
    this.height = engine.world.height;
    this.reset();
  }

  reset() {
    this.stageIndex = 0; // 0: lineup, 1: anthem, 2: radio
    this.stages = [
      { title: '1/3 — تنظيم الطابور 📏', duration: 24 },
      { title: '2/3 — السلام الملكي 🇯🇴', duration: 28 },
      { title: '3/3 — الإذاعة المدرسية 🎙️', duration: 28 }
    ];
    this.stageTimeLeft = this.stages[0].duration;
    this.discipline = 100;
    this.noise = 10;
    this.fixedCount = 0;
    this.combo = 0;
    this.mistakes = 0;
    this.flagProgress = 0.08;
    this.ropePullAnim = 0;
    this.spacePrev = false;

    this.teacher = {
      x: 520,
      y: 605,
      vx: 0,
      vy: 0,
      facing: 1,
      flipScale: 1,
      leanAngle: 0,
      walkPhase: 0,
      blinkTimer: 2.0,
      actionPulse: 0
    };

    // المنصة الشرفية وسارية العلم
    this.flagpole = { x: 520, y: 170 };
    this.podium = { x: 372, y: 184 };
    this.principalPos = { x: 668, y: 184 };
    this.micBroken = false;
    this.micTimer = 9;

    this.rhythm = {
      pos: 0.1,
      dir: 1,
      speed: 1.22,
      zoneStart: 0.41,
      zoneEnd: 0.63,
      cooldown: 0,
      feedback: '',
      feedbackColor: '#fde047',
      feedbackTimer: 0
    };

    this.radioIdx = 0;
    this.radioTimer = 4.5;
    this.clapWindow = 0;
    this.clapDone = false;
    this.clapAnimTimer = 0;

    this.anthemBeatTimer = 0;
    this.anthemStep = 0;

    // 30 طالب في 6 طوابير منظمة (5 طلاب لكل صف)
    this.students = [];
    for (const col of CLASS_COLS) {
      for (let row = 0; row < 5; row++) {
        const homeX = col.x;
        const homeY = 278 + row * 68;
        this.students.push({
          classId: col.id,
          row,
          color: col.color,
          homeX,
          homeY,
          x: homeX,
          y: homeY,
          state: 'ALIGNED', // ALIGNED | MISBEHAVING | FLAG_DUTY
          flagSlot: null,
          mischiefTimer: 0,
          offsetX: 0,
          offsetY: 0,
          bubble: '',
          walkPhase: Math.random() * 6,
          facing: 1
        });
      }
    }

    for (let i = 0; i < 4; i++) this.triggerRandomMischief();
    this.mischiefSpawnTimer = 2.6;
  }

  assignClass7FlagGuard(active) {
    const class7Students = this.students.filter(s => s.classId === 'class7');
    const slots = [
      { x: this.flagpole.x - 36, y: this.flagpole.y + 34, bubble: 'جاهزين لرفع العلم! 🇯🇴' },
      { x: this.flagpole.x + 36, y: this.flagpole.y + 34, bubble: 'عاش المليك! 🫡' }
    ];

    class7Students.forEach(s => {
      if (active && s.row < 2) {
        s.state = 'FLAG_DUTY';
        s.flagSlot = slots[s.row];
        s.bubble = slots[s.row].bubble;
      } else if (!active && s.state === 'FLAG_DUTY') {
        s.state = 'ALIGNED';
        s.flagSlot = null;
        s.bubble = '';
      }
    });
  }

  triggerRandomMischief() {
    const aligned = this.students.filter(s => s.state === 'ALIGNED');
    if (aligned.length === 0) return;
    const s = aligned[Math.floor(Math.random() * aligned.length)];
    s.state = 'MISBEHAVING';
    s.mischiefTimer = 0;
    s.offsetX = (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 16);
    s.offsetY = (Math.random() - 0.5) * 18;
    s.bubble = MISCHIEF_LINES[Math.floor(Math.random() * MISCHIEF_LINES.length)];
    this.engine.audio.playStudentEscape();
  }

  getDifficultyScale() {
    const d = this.engine.settings.difficulty;
    if (d === 'easy') return 0.78;
    if (d === 'hard') return 1.25;
    return 1.0;
  }

  update(dt) {
    const eng = this.engine;
    const diffScale = this.getDifficultyScale();
    eng.particles.update(dt);
    if (eng.wavePaused) return;

    // 1. مؤقت المرحلة
    this.stageTimeLeft = Math.max(0, this.stageTimeLeft - dt);
    if (this.stageTimeLeft <= 0) {
      if (this.stageIndex < this.stages.length - 1) {
        this.stageIndex++;
        this.stageTimeLeft = this.stages[this.stageIndex].duration;
        this.onStageEnter(this.stageIndex);
      } else {
        if (this.discipline >= 40) eng.endGame(true, 'survived');
        else eng.endGame(false, 'low_eval');
        return;
      }
    }

    // 2. حركة المعلم في الساحة
    const inp = eng.getInput();
    let dx = inp.x;
    let dy = inp.y;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    const spd = 295;
    this.teacher.vx = dx * spd;
    this.teacher.vy = dy * spd;
    this.teacher.x = clamp(this.teacher.x + this.teacher.vx * dt, 78, this.width - 78);
    this.teacher.y = clamp(this.teacher.y + this.teacher.vy * dt, 200, this.height - 54);

    if (len > 0.12) {
      this.teacher.walkPhase += dt * 12;
      if (Math.abs(dx) > 0.1) this.teacher.facing = dx > 0 ? 1 : -1;
    }
    this.teacher.flipScale = lerp(this.teacher.flipScale, this.teacher.facing, Math.min(1, dt * 15));
    this.teacher.leanAngle = lerp(this.teacher.leanAngle, clamp(this.teacher.vx / 280, -1, 1) * 0.12, Math.min(1, dt * 12));
    this.teacher.blinkTimer -= dt;
    if (this.teacher.blinkTimer <= -0.14) this.teacher.blinkTimer = 2.4 + Math.random() * 2.4;
    if (this.teacher.actionPulse > 0) this.teacher.actionPulse = Math.max(0, this.teacher.actionPulse - dt);
    if (this.ropePullAnim > 0) this.ropePullAnim = Math.max(0, this.ropePullAnim - dt);

    // 3. زر التفاعل Space
    const spaceNow = Boolean(eng.keys['Space'] || eng.touchInput.bypass);
    const spaceJustPressed = spaceNow && !this.spacePrev;
    this.spacePrev = spaceNow;
    if (spaceJustPressed) this.handleActionPress();

    // 4. مرحلة السلام الملكي
    if (this.rhythm.cooldown > 0) this.rhythm.cooldown = Math.max(0, this.rhythm.cooldown - dt);
    if (this.rhythm.feedbackTimer > 0) this.rhythm.feedbackTimer = Math.max(0, this.rhythm.feedbackTimer - dt);
    if (this.clapAnimTimer > 0) this.clapAnimTimer = Math.max(0, this.clapAnimTimer - dt);

    if (this.stageIndex === 1) {
      this.rhythm.pos += this.rhythm.dir * this.rhythm.speed * diffScale * dt;
      if (this.rhythm.pos >= 1) { this.rhythm.pos = 1; this.rhythm.dir = -1; }
      if (this.rhythm.pos <= 0) { this.rhythm.pos = 0; this.rhythm.dir = 1; }

      this.anthemBeatTimer -= dt;
      if (this.anthemBeatTimer <= 0) {
        eng.audio.playAnthemNote(this.anthemStep++);
        this.anthemBeatTimer = 0.62;
      }
      this.flagProgress = clamp(this.flagProgress + dt * 0.014, 0.08, 1);
    }

    // 5. مرحلة الإذاعة المدرسية
    if (this.stageIndex === 2) {
      if (this.clapWindow > 0) {
        this.clapWindow -= dt;
        if (this.clapWindow <= 0 && !this.clapDone) {
          this.mistakes++;
          this.combo = 0;
          this.discipline = Math.max(0, this.discipline - 6);
          eng.audio.playBoing();
          eng.particles.spawnText(this.podium.x, this.podium.y - 36, 'فات وقت التصفيق! -6', '#ef4444');
        }
      } else {
        this.radioTimer -= dt;
        if (this.radioTimer <= 0) {
          this.radioTimer = 6.2;
          this.clapWindow = 3.2;
          this.clapDone = false;
          this.radioIdx = (this.radioIdx + 1) % RADIO_SEGMENTS.length;
          eng.audio.playAjyalCall();
        }
      }

      if (!this.micBroken) {
        this.micTimer -= dt * diffScale;
        if (this.micTimer <= 0) {
          this.micBroken = true;
          this.micTimer = 11 + Math.random() * 4;
          eng.audio.playBoing();
          eng.showToast('🎤 انقطع صوت المايك! أسرع للمنصة لإصلاحه!', false, 2800);
        }
      } else {
        this.noise = clamp(this.noise + 7 * dt, 0, 100);
        if (dist(this.teacher, this.podium) < 68) {
          this.micBroken = false;
          this.fixedCount++;
          this.discipline = Math.min(100, this.discipline + 7);
          this.noise = Math.max(0, this.noise - 14);
          eng.audio.playAjyalSuccess();
          eng.particles.spawnConfetti(this.podium.x, this.podium.y - 16, 18);
          eng.particles.spawnText(this.podium.x, this.podium.y - 38, '🎤 تم إصلاح المايك! +7', '#10b981');
        }
      }
    }

    // 6. تحديث الطلاب (بما فيهم طلاب الصف السابع المتجهون للسارية!)
    this.mischiefSpawnTimer -= dt * diffScale;
    const maxMischief = this.stageIndex === 0 ? 5 : 3;
    const activeMischief = this.students.filter(s => s.state === 'MISBEHAVING').length;
    if (this.mischiefSpawnTimer <= 0 && activeMischief < maxMischief) {
      this.triggerRandomMischief();
      this.mischiefSpawnTimer = (this.stageIndex === 0 ? 2.4 : 3.6) / diffScale;
    }

    let currentMischief = 0;
    for (const s of this.students) {
      if (s.state === 'FLAG_DUTY' && s.flagSlot) {
        const dxF = s.flagSlot.x - s.x;
        const dyF = s.flagSlot.y - s.y;
        const dF = Math.hypot(dxF, dyF);
        if (dF > 6) {
          const stepSpd = 145;
          s.x += (dxF / dF) * stepSpd * dt;
          s.y += (dyF / dF) * stepSpd * dt;
          s.walkPhase += dt * 11;
          s.facing = dxF >= 0 ? 1 : -1;
        } else {
          s.x = lerp(s.x, s.flagSlot.x, dt * 8);
          s.y = lerp(s.y, s.flagSlot.y, dt * 8);
          s.facing = s.x < this.flagpole.x ? 1 : -1;
          if (this.ropePullAnim > 0) s.walkPhase += dt * 16;
        }
      } else if (s.state === 'MISBEHAVING') {
        currentMischief++;
        s.mischiefTimer += dt;
        s.walkPhase += dt * 10;
        s.x = lerp(s.x, s.homeX + s.offsetX, dt * 4);
        s.y = lerp(s.y, s.homeY + s.offsetY, dt * 4);
        if (dist(this.teacher, s) < 58) {
          this.calmStudent(s);
          currentMischief--;
        }
      } else {
        const dxH = s.homeX - s.x;
        const dyH = s.homeY - s.y;
        const dH = Math.hypot(dxH, dyH);
        if (dH > 5) {
          s.x += (dxH / dH) * 155 * dt;
          s.y += (dyH / dH) * 155 * dt;
          s.walkPhase += dt * 10;
          s.facing = dxH >= 0 ? 1 : -1;
        } else {
          s.x = lerp(s.x, s.homeX, dt * 8);
          s.y = lerp(s.y, s.homeY, dt * 8);
        }
      }
    }

    // 7. الضجة والانضباط وشروط الخسارة
    const noiseDelta = (currentMischief * 3.8 * diffScale - (currentMischief === 0 ? 11 : 0)) * dt;
    this.noise = clamp(this.noise + noiseDelta, 0, 100);
    if (this.noise >= 78) this.discipline = Math.max(0, this.discipline - 6.5 * dt);

    if (this.noise >= 99) {
      eng.chaosDangerTimer += dt;
      if (eng.chaosDangerTimer >= 3.5) {
        eng.endGame(false, 'chaos');
        return;
      }
    } else {
      eng.chaosDangerTimer = Math.max(0, eng.chaosDangerTimer - dt * 1.5);
    }

    if (this.discipline <= 0) {
      eng.endGame(false, 'eval_zero');
      return;
    }

    eng.evaluation = this.discipline;
    eng.chaos = this.noise;
    eng.returnedCount = this.fixedCount;
    eng.mixupsCount = this.mistakes;
    this.updateHUD();
  }

  calmStudent(s) {
    const eng = this.engine;
    s.state = 'ALIGNED';
    s.bubble = '';
    this.fixedCount++;
    this.combo++;
    this.discipline = Math.min(100, this.discipline + 3);
    this.noise = Math.max(0, this.noise - 8);
    eng.audio.playReturnChime();
    eng.particles.spawnSparkle(s.x, s.y - 18, '#34d399');
    const txt = this.combo >= 3 ? `🤫 انتظام! كومبو x${this.combo}` : '🤫 ارجع ع الخط! ⭐';
    eng.particles.spawnText(s.x, s.y - 30, txt, '#10b981');
  }

  handleActionPress() {
    const eng = this.engine;
    this.teacher.actionPulse = 0.35;

    if (this.stageIndex === 1 && this.rhythm.cooldown <= 0) {
      this.rhythm.cooldown = 0.45;
      const inZone = this.rhythm.pos >= this.rhythm.zoneStart && this.rhythm.pos <= this.rhythm.zoneEnd;
      if (inZone) {
        this.flagProgress = clamp(this.flagProgress + 0.14, 0, 1);
        this.ropePullAnim = 0.45;
        this.fixedCount++;
        this.combo++;
        this.discipline = Math.min(100, this.discipline + 6);
        this.noise = Math.max(0, this.noise - 10);
        this.rhythm.feedback = '🇯🇴 كفو! طلاب السابع يرفعون العلم!';
        this.rhythm.feedbackColor = '#34d399';
        this.rhythm.feedbackTimer = 1.2;
        eng.audio.playStarPop(this.combo % 3);
        eng.particles.spawnConfetti(this.flagpole.x, this.flagpole.y - 25, 18);
      } else {
        this.mistakes++;
        this.combo = 0;
        this.discipline = Math.max(0, this.discipline - 4);
        this.rhythm.feedback = '⚠️ توقيت غير دقيق!';
        this.rhythm.feedbackColor = '#f87171';
        this.rhythm.feedbackTimer = 0.9;
        eng.audio.playBoing();
      }
      return;
    }

    if (this.stageIndex === 2 && this.clapWindow > 0 && !this.clapDone) {
      this.clapDone = true;
      this.clapWindow = 0;
      this.clapAnimTimer = 1.4;
      this.fixedCount++;
      this.combo++;
      this.discipline = Math.min(100, this.discipline + 8);
      this.noise = Math.max(0, this.noise - 12);
      eng.audio.playApplause();
      eng.particles.spawnConfetti(520, 320, 32);
      eng.particles.spawnText(520, 230, '👏 تصفيق جماعي رائع! +8', '#fde047');
      return;
    }

    let caught = 0;
    for (const s of this.students) {
      if (s.state === 'MISBEHAVING' && dist(this.teacher, s) < 125) {
        this.calmStudent(s);
        caught++;
      }
    }
    if (caught > 0) eng.audio.playCalmShhh();
  }

  onStageEnter(idx) {
    const eng = this.engine;
    const st = this.stages[idx];

    if (idx === 1) {
      this.assignClass7FlagGuard(true);
      eng.showToast('🇯🇴 يتقدّم طلاب من الصف السابع لرفع العلم الأردني!', true, 3400);
    } else if (idx === 2) {
      this.assignClass7FlagGuard(false);
    }

    const banner = document.getElementById('wave-banner');
    document.getElementById('wb-title').textContent = st.title;
    document.getElementById('wb-sub').textContent =
      idx === 1
        ? 'تقدّم طلاب الصف السابع للسارية! اضغط Space عند الأخضر لرفع العلم!'
        : 'اضغط Space للتصفيق بعد كل فقرة إذاعية وأصلح المايك إذا تعطل!';
    banner.classList.add('show');
    eng.wavePaused = true;
    eng.audio.playWaveFanfare();
    eng.particles.spawnConfetti(520, 300, 36);
    setTimeout(() => {
      banner.classList.remove('show');
      eng.wavePaused = false;
    }, 2300);
  }

  updateHUD() {
    document.getElementById('ui-wave').textContent = `🇯🇴 ${this.stages[this.stageIndex].title}`;
    let totalRem = this.stageTimeLeft;
    for (let i = this.stageIndex + 1; i < this.stages.length; i++) totalRem += this.stages[i].duration;
    const sec = Math.max(0, Math.ceil(totalRem));
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    document.getElementById('ui-timer').textContent = `${m}:${s}`;

    const evalBar = document.getElementById('ui-eval-bar');
    evalBar.style.width = `${this.discipline}%`;
    evalBar.style.background = this.discipline > 60 ? '#10b981' : this.discipline > 30 ? '#f59e0b' : '#ef4444';

    const chaosBar = document.getElementById('ui-chaos-bar');
    chaosBar.style.width = `${this.noise}%`;
    chaosBar.style.background = this.noise > 70 ? '#ef4444' : '#f59e0b';

    document.getElementById('ui-returned').textContent = this.fixedCount;
    document.getElementById('ui-carrying').textContent = `x${this.combo}`;
  }

  draw(ctx, renderer) {
    const W = this.width;
    const H = this.height;
    const now = performance.now() * 0.001;
    renderer.activeBubbles = [];

    // 1. أرضية ساحة المدرسة المبلطة والملونة (خريطة جديدة كلياً!)
    ctx.fillStyle = '#2d443b';
    ctx.fillRect(0, 0, W, H);

    // أرضية الساحة الرئيسية (إسفلت/بلاط مدرسي دافئ)
    const courtGrad = ctx.createLinearGradient(0, 175, 0, H - 20);
    courtGrad.addColorStop(0, '#f3ece0');
    courtGrad.addColorStop(1, '#e5dccb');
    ctx.fillStyle = courtGrad;
    ctx.beginPath();
    ctx.roundRect(44, 172, W - 88, H - 196, 16);
    ctx.fill();

    // خطوط ملعب الساحة المرسومة بالأبيض
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 3;
    ctx.strokeRect(66, 224, W - 132, H - 268);
    // دائرة منتصف الساحة
    ctx.beginPath();
    ctx.arc(W / 2, 430, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // الممر الشرفي المركزي (سجادة/بلاط خاص نحو سارية العلم)
    ctx.fillStyle = 'rgba(220, 38, 38, 0.14)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 46, 206, 92, H - 246, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 46, 206, 92, H - 246);

    // 2. واجهة مبنى المدرسة في الأعلى (طابقين بنوافذ مشرقة)
    ctx.fillStyle = '#efe5d3';
    ctx.fillRect(44, 18, W - 88, 134);
    ctx.fillStyle = '#334d42';
    ctx.fillRect(36, 12, W - 72, 16);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(44, 82, W - 88, 8);

    // نوافذ مبنى المدرسة
    for (let i = 0; i < 8; i++) {
      const wx = 78 + i * 116;
      if (i === 3 || i === 4) continue; // مكان البوابة الوسطى واللافتة
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(wx, 36, 62, 36);
      ctx.fillRect(wx, 98, 62, 36);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, 36, 62, 36);
      ctx.strokeRect(wx, 98, 62, 36);
    }

    // لافتة ساحة الطابور
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.roundRect(W / 2 - 165, 32, 330, 38, 10); ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = '900 15px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText('🏫 ساحة الطابور الصباحي والملعب', W / 2, 56);

    // 3. المنصة الرخامية المرتفعة (الإذاعة + العلم + المدير + السماعات)
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.roundRect(274, 152, 492, 66, 14); ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.roundRect(274, 142, 492, 66, 14); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.roundRect(280, 146, 480, 54, 11); ctx.fill();

    // سماعات الإذاعة على طرفي المنصة (تنبض مع الصوت!)
    const soundPulse = (this.stageIndex === 1 || (this.stageIndex === 2 && !this.micBroken))
      ? Math.abs(Math.sin(now * 10)) * 4
      : 0;
    [304, 736].forEach(sx => {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.roundRect(sx - 15, 148, 30, 42, 6); ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.arc(sx, 162, 8 + soundPulse * 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, 180, 6 + soundPulse * 0.25, 0, Math.PI * 2); ctx.fill();
      if (soundPulse > 1.5) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, 168, 22 + soundPulse * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // أشجار وحدائق خضراء على جانبي الساحة
    [[64, 240], [64, 420], [64, 600], [W - 64, 240], [W - 64, 420], [W - 64, 600]].forEach(([tx, ty]) => {
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath(); ctx.ellipse(tx, ty + 14, 20, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath(); ctx.arc(tx, ty, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(tx - 5, ty - 5, 13, 0, Math.PI * 2); ctx.fill();
    });

    // 4. علامات صفوف الطابور ومواضع الوقوف
    for (const col of CLASS_COLS) {
      ctx.save();
      ctx.strokeStyle = col.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.moveTo(col.x, 260);
      ctx.lineTo(col.x, 575);
      ctx.stroke();
      ctx.restore();

      for (let r = 0; r < 5; r++) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
        ctx.beginPath();
        ctx.ellipse(col.x, 284 + r * 68, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = col.color;
      ctx.beginPath(); ctx.roundRect(col.x - 36, 226, 72, 22, 8); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '900 11.5px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(col.name, col.x, 241);
    }

    // 5. سارية العلم الأردني في وسط المنصة
    const fx = this.flagpole.x;
    const fy = this.flagpole.y + 22;
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.roundRect(fx - 26, fy - 6, 52, 14, 5); ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(fx - 3.5, 72, 7, fy - 76);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(fx, 70, 7, 0, Math.PI * 2); ctx.fill();

    // حبل العلم (يهتز عندما يشده طلاب الصف السابع!)
    const ropeShift = this.ropePullAnim > 0 ? Math.sin(now * 32) * 3 : 0;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx - 6, 76);
    ctx.lineTo(fx - 6 + ropeShift, fy - 6);
    ctx.stroke();

    // العلم الأردني
    const flagY = lerp(fy - 36, 78, this.flagProgress);
    const wave = Math.sin(now * 6) * 2.5;
    const fw = 62, fh = 34;
    ctx.save();
    ctx.translate(fx + 4, flagY);
    ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, fw, fh / 3);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, fh / 3, fw, fh / 3);
    ctx.fillStyle = '#15803d'; ctx.fillRect(0, (2 * fh) / 3, fw, fh / 3);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(24, fh / 2 + wave * 0.2); ctx.lineTo(0, fh); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(8, fh / 2, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 6. منصة الإذاعة (يسار السارية) والمدير (يمين السارية)
    const px = this.podium.x;
    const py = this.podium.y;
    ctx.fillStyle = '#78350f';
    ctx.beginPath(); ctx.roundRect(px - 26, py - 14, 52, 28, 7); ctx.fill();
    ctx.fillStyle = '#b45309';
    ctx.beginPath(); ctx.roundRect(px - 22, py - 20, 44, 11, 4); ctx.fill();
    renderer.drawSimpleNPC(px, py - 18, '#0284c7', 'إذ');
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.micBroken ? '🔇' : '🎙️', px + 20, py - 22);

    // المدير يراقب الطابور من المنصة
    renderer.drawCartoonCharacter({
      x: this.principalPos.x,
      y: this.principalPos.y - 6,
      bodyColor: '#1e293b',
      scale: 0.96,
      walkPhase: 0,
      facing: -1,
      use3D: this.engine.settings.cam3d,
      expression: 'happy',
      hairColor: '#334155',
      hasGlasses: true,
      hasMustache: true,
      isPrincipal: true,
      isStern: this.noise > 65
    });

    if (this.micBroken) {
      const pulse = Math.sin(now * 12) * 4;
      renderer.drawSpeechBubble(px, py - 56 + pulse, '🎤 المايك طفى! أسرع أصلحه!', '#dc2626', 'rgba(254, 226, 226, 0.98)');
    } else if (this.stageIndex === 2) {
      const seg = RADIO_SEGMENTS[this.radioIdx];
      renderer.drawSpeechBubble(px, py - 56, seg.line, '#0284c7', 'rgba(224, 242, 254, 0.97)');
    }

    // 7. الطلاب والمعلم (Y-Sorted)
    const list = [];
    for (const s of this.students) {
      list.push({
        y: s.y,
        draw: () => {
          const clapHop = this.clapAnimTimer > 0 ? Math.abs(Math.sin(now * 16 + s.homeX)) * -6 : 0;
          const isGuard = s.state === 'FLAG_DUTY';
          renderer.drawCartoonCharacter({
            x: s.x,
            y: s.y + clapHop,
            bodyColor: s.color,
            scale: isGuard ? 0.96 : 0.88,
            walkPhase: (s.state === 'MISBEHAVING' || isGuard) ? s.walkPhase : 0,
            facing: s.facing,
            use3D: this.engine.settings.cam3d,
            badge: isGuard ? '7' : '',
            expression: s.state === 'MISBEHAVING' ? 'cheeky' : 'happy'
          });
          if (isGuard) {
            ctx.font = '15px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🫡', s.x, s.y - 38);
            if (s.bubble && this.stageTimeLeft > 22) {
              renderer.drawSpeechBubble(s.x, s.y - 46, s.bubble, '#f97316', 'rgba(255, 247, 237, 0.96)');
            }
          } else if (s.state === 'MISBEHAVING') {
            ctx.font = '15px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('⚠️', s.x, s.y - 36);
            if (s.bubble) renderer.drawSpeechBubble(s.x, s.y - 42, s.bubble, '#dc2626');
          } else if (this.clapAnimTimer > 0) {
            ctx.font = '14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('👏', s.x, s.y - 36 + clapHop);
          }
        }
      });
    }

    list.push({
      y: this.teacher.y,
      draw: () => {
        if (this.teacher.actionPulse > 0) {
          ctx.save();
          ctx.strokeStyle = `rgba(250, 204, 21, ${this.teacher.actionPulse * 2.5})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(this.teacher.x, this.teacher.y, 28 + (0.35 - this.teacher.actionPulse) * 260, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        renderer.drawCartoonCharacter({
          x: this.teacher.x,
          y: this.teacher.y,
          bodyColor: '#0f766e',
          scale: 1.15,
          walkPhase: this.teacher.walkPhase,
          facing: this.teacher.facing,
          flipScale: this.teacher.flipScale,
          leanAngle: this.teacher.leanAngle,
          use3D: this.engine.settings.cam3d,
          badge: 'أ',
          expression: 'happy',
          isBlinking: this.teacher.blinkTimer <= 0,
          hairColor: '#1f2937'
        });
      }
    });

    list.sort((a, b) => a.y - b.y);
    for (const item of list) item.draw();

    // 8. شريط التفاعل (إيقاع رفع العلم في المرحلة 2 / التصفيق في المرحلة 3)
    if (this.stageIndex === 1) {
      const bx = W / 2 - 175;
      const by = H - 62;
      const bw = 350;
      const bh = 22;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath(); ctx.roundRect(bx - 12, by - 28, bw + 24, 62, 14); ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.font = '900 13px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText('🇯🇴 اضغط Space عند الأخضر ليساعد طلاب السابع برفع العلم!', W / 2, by - 9);

      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 9); ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.roundRect(bx + bw * this.rhythm.zoneStart, by, bw * (this.rhythm.zoneEnd - this.rhythm.zoneStart), bh, 6);
      ctx.fill();

      const mx = bx + bw * this.rhythm.pos;
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.roundRect(mx - 6, by - 4, 12, bh + 8, 5); ctx.fill();

      if (this.rhythm.feedbackTimer > 0) {
        ctx.fillStyle = this.rhythm.feedbackColor;
        ctx.font = '900 13px Cairo';
        ctx.fillText(this.rhythm.feedback, W / 2, by - 36);
      }
      ctx.restore();
    } else if (this.stageIndex === 2 && this.clapWindow > 0 && !this.clapDone) {
      const pulse = 1 + 0.06 * Math.sin(now * 16);
      ctx.save();
      ctx.translate(W / 2, H - 54);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#059669';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-185, -22, 370, 44, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '900 16px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(`${RADIO_SEGMENTS[this.radioIdx].clapPrompt} (Space)`, 0, 6);
      ctx.restore();
    }

    renderer.drawParticles(this.engine.particles);
    if (this.engine.chaosDangerTimer > 0) {
      const pulse = 0.25 + 0.2 * Math.sin(performance.now() * 0.015);
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.7 + pulse})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, W - 14, H - 14);
      ctx.restore();
    }
  }
}
