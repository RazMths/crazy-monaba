import { clamp, dist, lerp } from './utils.js';
import { FloorHUD } from '../ui/FloorHUD.js';
import { VictoryFX } from '../ui/VictoryFX.js';
import { IntroCutscene } from '../ui/IntroCutscene.js';
import { AudioEngine } from './AudioEngine.js';
import { WorldMap } from '../world/WorldMap.js';
import { ParticleSystem } from './ParticleSystem.js';
import { ClassroomController } from '../world/ClassroomController.js';
import { Teacher } from '../entities/Teacher.js';
import { Student } from '../entities/Student.js';
import { Principal } from '../entities/Principal.js';
import { AssistantTeacher } from '../entities/AssistantTeacher.js';
import { Renderer25D } from './Renderer25D.js';
import { WAVES } from '../phases/waves.js';
import { AssemblyPhase } from '../phases/AssemblyPhase.js';
import { MathLessonsPhase, LESSONS_META } from '../phases/MathLessonsPhase.js';

/* =========================================================================
 * 10. MAIN GAME ENGINE (3-Wave System, Balancing, Responsive Canvas)
 * ========================================================================= */
export class GameEngine {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.world = new WorldMap();
    this.audio = new AudioEngine();
    this.particles = new ParticleSystem();
    this.renderer = new Renderer25D(this.ctx, this.world);
    this.victoryFX = new VictoryFX();
    this.victoryTimers = [];

    this.keys = {};
    this.touchInput = { x: 0, y: 0, bypass: false };
    this.running = false;
    this.gameMode = 'duty'; // 'duty' | 'assembly'
    this.assembly = null;
    this.mathLesson = null;
    this.activeLessonIdx = 0;
    this.activeLevelIdx = 0;
    this.isPaused = false;
    this.wavePaused = false;
    this.settingsReturnTo = 'start';
    this.settings = {
      difficulty: 'normal',
      showAura: true,
      cam3d: true,
      showHints: true
    };
    this.cam3d = {
      focusX: this.world.width / 2,
      focusY: this.world.height / 2,
      tiltX: 7,
      tiltY: 0,
      panX: 0,
      panY: 0
    };
    this.lastTime = 0;

    this.resizeCanvas();
    this.resetGame();
    this.bindEvents();
    this.applyCamera3D(0.016);
    this.renderer.draw(this);

    this.cutscene = new IntroCutscene(this.audio, () => {
      document.getElementById('start-overlay').classList.remove('hidden');
    });
    this.cutscene.play();
  }

  applyCamera3D(dt) {
    if (!this.settings.cam3d) {
      this.cam3d.focusX = this.world.width / 2;
      this.cam3d.focusY = this.world.height / 2;
      this.canvas.style.transform = 'none';
      return;
    }

    const t = (this.gameMode === 'assembly' && this.assembly) ? this.assembly.teacher : this.teacher;
    const smooth = Math.min(1, dt * 6.5);

    this.cam3d.focusX = lerp(this.cam3d.focusX, t.x, smooth);
    this.cam3d.focusY = lerp(this.cam3d.focusY, t.y, smooth);

    const nx = (t.x / this.world.width - 0.5) * 2;
    const ny = (t.y / this.world.height - 0.5) * 2;
    const vxImp = clamp(t.vx / 280, -1, 1);
    const vyImp = clamp(t.vy / 280, -1, 1);

    const targetTiltY = clamp(nx * 5.2 + vxImp * 4.2, -9.5, 9.5);
    const targetTiltX = clamp(7.5 - ny * 3.8 - vyImp * 2.6, 2.5, 13);
    const targetPanX = clamp(-nx * 14 - vxImp * 9, -22, 22);
    const targetPanY = clamp(-ny * 9 - vyImp * 6, -15, 15);

    this.cam3d.tiltX = lerp(this.cam3d.tiltX, targetTiltX, smooth);
    this.cam3d.tiltY = lerp(this.cam3d.tiltY, targetTiltY, smooth);
    this.cam3d.panX = lerp(this.cam3d.panX, targetPanX, smooth);
    this.cam3d.panY = lerp(this.cam3d.panY, targetPanY, smooth);

    this.canvas.style.transform =
      `rotateX(${this.cam3d.tiltX.toFixed(2)}deg) rotateY(${this.cam3d.tiltY.toFixed(2)}deg) translate3d(${this.cam3d.panX.toFixed(1)}px, ${this.cam3d.panY.toFixed(1)}px, 0) scale(1.02)`;
  }

  getDifficultyMods() {
    if (this.settings.difficulty === 'easy') return { noiseMult: 0.78, speedMult: 0.86 };
    if (this.settings.difficulty === 'hard') return { noiseMult: 1.26, speedMult: 1.16 };
    return { noiseMult: 1.0, speedMult: 1.0 };
  }

  pauseGame() {
    if (!this.running || this.isPaused || this.wavePaused) return;
    this.isPaused = true;
    this.keys = {};
    this.audio.playClick();
    document.getElementById('pause-overlay').classList.remove('hidden');
  }

  resumeGame() {
    if (!this.running || !this.isPaused) return;
    this.isPaused = false;
    this.audio.playClick();
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('settings-overlay').classList.add('hidden');
    document.getElementById('lessons-overlay').classList.add('hidden');
    if (this.mathLesson) this.mathLesson.hideChoiceButtons();
    this.lastTime = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  openSettings(from) {
    this.audio.init();
    this.audio.playClick();
    this.settingsReturnTo = from;
    if (from === 'start') document.getElementById('start-overlay').classList.add('hidden');
    if (from === 'pause') document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('settings-overlay').classList.remove('hidden');
  }

  closeSettings() {
    this.audio.playClick();
    document.getElementById('settings-overlay').classList.add('hidden');
    if (this.settingsReturnTo === 'start') {
      document.getElementById('start-overlay').classList.remove('hidden');
    } else if (this.settingsReturnTo === 'pause') {
      document.getElementById('pause-overlay').classList.remove('hidden');
    }
  }

  returnToMainMenu() {
    this.stopVictoryFX();
    this.floorHUD.hide();
    this.audio.playClick();
    this.running = false;
    this.isPaused = false;
    this.wavePaused = false;
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('end-overlay').classList.add('hidden');
    document.getElementById('settings-overlay').classList.add('hidden');
    document.getElementById('start-overlay').classList.remove('hidden');
    this.resetGame();
    this.renderer.draw(this);
  }

  resizeCanvas() {
    const wrap = document.getElementById('stage-wrap');
    const availW = wrap.clientWidth - 20;
    const availH = wrap.clientHeight - 114;
    const aspect = this.world.width / this.world.height;

    let drawW = availW;
    let drawH = drawW / aspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * aspect;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${Math.max(300, Math.floor(drawW))}px`;
    this.canvas.style.height = `${Math.max(200, Math.floor(drawH))}px`;
    this.canvas.width = Math.floor(this.world.width * dpr);
    this.canvas.height = Math.floor(this.world.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resetGame() {
    this.waveIndex = 0;
    this.totalDuration = WAVES.reduce((sum, w) => sum + w.duration, 0);
    this.waveTimeLeft = WAVES[0].duration;
    this.evaluation = 100;
    this.chaos = 0;
    this.returnedCount = 0;
    this.mixupsCount = 0;

    if (!this.floorHUD) this.floorHUD = new FloorHUD();
    this.floorHUD.hide();
    this.teacher = new Teacher();
    this.principal = new Principal(this.world);
    this.assistant = new AssistantTeacher(this.world, this.settings.difficulty);
    this.chaosDangerTimer = 0;
    this.classroomIds = Object.keys(this.world.rooms).filter(
      id => this.world.rooms[id].type === 'classroom'
    );
    this.classrooms = Object.fromEntries(
      this.classroomIds.map(id => [id, new ClassroomController(this.world.rooms[id])])
    );
    this.students = [];
    this.particles = new ParticleSystem();

    this.kitchenSurpriseTimer = 9;
    this.coffeeReady = true;
    this.coffeeCooldown = 0;
    this.toastTimeout = null;
    this.prevTeacherZone = 'corridor';
    this.lastTickSec = -1;
    this.principalScoldCooldown = 0;

    this.ajyalTask = {
      active: false,
      cooldown: 11,
      speakerIdx: 0,
      timeLeft: 0,
      maxTime: 16,
      workProgress: 0,
      workDuration: 2.5,
      typeSoundTimer: 0,
      x: 0,
      y: 0,
      thanksTimer: 0
    };

    this.teacherChatLines = [
      'مين عليه مناوبة اليوم؟ 😅',
      'وين كاسة الشاي؟ 🍵',
      'الطلاب اليوم طاقتهم فل!',
      'أوراق الامتحان خلصتها؟ 📄',
      'قهوة سادة ولا وسط؟ ☕',
      'أستاذ رمزي شفته؟ 👀',
      'الحصة الجاي عندي ثامن!'
    ];
    this.teacherChat = {
      timer: 1.5,
      speakerIdx: 0,
      text: this.teacherChatLines[0],
      showTimer: 3.4
    };

    this.hamzaLines = [
      'شوووو! منا قلتلك أنك مستحيل تسير أحسن مني! 😎',
      'خلي أستاذ رمزي يشوف هالشغل بس 💡',
      'أفكاري غير... ورمزي عارف هالشي 😏',
      'شوووو! صعب حدا يوصل لمستواي اليوم 😉'
    ];
    this.hamzaChat = {
      lineIdx: 0,
      timer: 4.5
    };

    this.yazanLines = [
      'أهلاً بالشباب! مين بده منقوشة؟ 🥪',
      'عصير بارد ومناقيش طازة! 🧃',
      'صفوا بالدور يا طلاب! 😊',
      'المقصف فاتح للاستراحة! 🥐'
    ];
    this.yazanChat = {
      lineIdx: 0,
      timer: 3.8
    };

    this.updateHUD(0);
  }

  openLessonsMenu() {
    this.stopVictoryFX();
    this.audio.init();
    this.audio.playClick();
    if (this.mathLesson) this.mathLesson.hideChoiceButtons();
    document.getElementById('start-overlay').classList.add('hidden');
    document.getElementById('end-overlay').classList.add('hidden');
    document.getElementById('pause-overlay').classList.add('hidden');

    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('munawaba_math_progress') || '{}'); } catch (e) {}

    const grid = document.getElementById('lessons-grid');
    grid.innerHTML = '';
    for (const lesson of LESSONS_META) {
      const card = document.createElement('div');
      card.className = 'lesson-card';
      card.style.borderColor = lesson.color;
      card.innerHTML = `<h3>${lesson.icon} ${lesson.title}</h3><p>${lesson.subtitle}</p>`;
      lesson.levels.forEach((lvName, lvIdx) => {
        const stars = saved[`${lesson.id}_${lvIdx}`] || 0;
        const starTxt = stars > 0 ? '⭐'.repeat(stars) : 'جديد';
        const btn = document.createElement('button');
        btn.className = 'lesson-lvl-btn';
        btn.innerHTML = `<span>المستوى ${lvIdx + 1}: ${lvName}</span><span>${starTxt}</span>`;
        btn.addEventListener('click', () => this.startMathLesson(lesson.id, lvIdx));
        card.appendChild(btn);
      });
      grid.appendChild(card);
    }
    document.getElementById('lessons-overlay').classList.remove('hidden');
  }

  startMathLesson(lessonIdx, levelIdx) {
    this.activeLessonIdx = lessonIdx;
    this.activeLevelIdx = levelIdx;
    document.getElementById('lessons-overlay').classList.add('hidden');
    this.start('math');
  }

  start(mode = null) {
    if (mode) this.gameMode = mode;
    this.stopVictoryFX();
    this.audio.init();
    this.audio.playClick();
    this.resetGame();
    if (this.gameMode === 'assembly') {
      this.assembly = new AssemblyPhase(this);
      this.floorHUD.hide();
      const bellTitle = document.querySelector('#intro-bell-overlay .bell-title');
      const bellSub = document.querySelector('#intro-bell-overlay .bell-sub');
      if (bellTitle) bellTitle.textContent = '🇯🇴 طابور الصباح والسلام الملكي!';
      if (bellSub) bellSub.textContent = 'نظّم الصفوف، ارفع العلم بالإيقاع، وتفاعل مع الإذاعة!';
    } else if (this.gameMode === 'math') {
      this.assembly = null;
      this.mathLesson = new MathLessonsPhase(this, this.activeLessonIdx, this.activeLevelIdx);
      this.floorHUD.hide();
      const meta = LESSONS_META[this.activeLessonIdx];
      const bellTitle = document.querySelector('#intro-bell-overlay .bell-title');
      const bellSub = document.querySelector('#intro-bell-overlay .bell-sub');
      if (bellTitle) bellTitle.textContent = `${meta.icon} ${meta.title}`;
      if (bellSub) bellSub.textContent = `المستوى ${this.activeLevelIdx + 1}: ${meta.levels[this.activeLevelIdx]}`;
    } else {
      this.assembly = null;
      if (this.mathLesson) this.mathLesson.hideChoiceButtons();
      this.mathLesson = null;
      const bellTitle = document.querySelector('#intro-bell-overlay .bell-title');
      const bellSub = document.querySelector('#intro-bell-overlay .bell-sub');
      if (bellTitle) bellTitle.textContent = 'رنّ جرس الاستراحة!';
      if (bellSub) bellSub.textContent = 'الموجة 1 — استعد لتنظيم الممر والصفوف';
    }
    this.isPaused = false;
    document.getElementById('start-overlay').classList.add('hidden');
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('settings-overlay').classList.add('hidden');
    document.getElementById('end-overlay').classList.add('hidden');

    const stage = document.getElementById('stage-wrap');
    const introBell = document.getElementById('intro-bell-overlay');

    this.running = true;
    this.wavePaused = true;
    stage.classList.add('intro-blur');
    introBell.classList.add('show');
    this.audio.playBell();

    this.lastTime = performance.now();
    requestAnimationFrame(t => this.loop(t));

    requestAnimationFrame(() => {
      setTimeout(() => {
        stage.classList.remove('intro-blur');
      }, 250);
    });

    setTimeout(() => {
      introBell.classList.remove('show');
    }, 1750);

    setTimeout(() => {
      if (this.running) {
        this.wavePaused = false;
      }
    }, 2150);
  }

  showWaveTransition(waveCfg) {
    this.wavePaused = true;
    const banner = document.getElementById('wave-banner');
    document.getElementById('wb-title').textContent = waveCfg.title;
    document.getElementById('wb-sub').textContent = waveCfg.desc;
    banner.classList.add('show');

    this.audio.playWaveFanfare();
    this.evaluation = Math.min(100, this.evaluation + 15);
    this.chaos = Math.max(0, this.chaos - 25);
    for (const id of this.classroomIds) {
      this.classrooms[id].noise = Math.min(this.classrooms[id].noise, 25);
    }
    this.kitchenSurpriseTimer = Math.max(4, waveCfg.kitchenInterval * 0.5);
    this.particles.spawnConfetti(520, 320, 42);

    setTimeout(() => {
      banner.classList.remove('show');
      this.wavePaused = false;
    }, 2400);
  }

  showToast(msg, isInfo = false, duration = 2400) {
    const el = document.getElementById('alert-toast');
    el.textContent = msg;
    el.classList.toggle('info', isInfo);
    el.classList.add('show');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => el.classList.remove('show'), duration);
  }

  getInput() {
    let x = this.touchInput.x;
    let y = this.touchInput.y;
    if (this.keys['ArrowRight'] || this.keys['KeyD']) x += 1;
    if (this.keys['ArrowLeft'] || this.keys['KeyA']) x -= 1;
    if (this.keys['ArrowDown'] || this.keys['KeyS']) y += 1;
    if (this.keys['ArrowUp'] || this.keys['KeyW']) y -= 1;
    this.teacher.bypassActive = Boolean(this.keys['Space'] || this.touchInput.bypass);
    return { x, y };
  }

  update(dt) {
    const baseWave = WAVES[this.waveIndex];
    const mods = this.getDifficultyMods();
    const waveCfg = {
      ...baseWave,
      noiseRate: baseWave.noiseRate * mods.noiseMult * 0.62,
      studentSpeed: baseWave.studentSpeed * mods.speedMult
    };
    this.particles.update(dt);

    const allActors = [this.teacher, this.principal, ...(this.assistant.active ? [this.assistant] : []), ...this.students];
    for (const key of Object.keys(this.world.doors)) {
      const lv = this.world.rooms[key].level;
      this.world.doors[key].update(dt, allActors.filter(a => a.level === lv), this.audio);
    }
    if (this.coffeeReady && Math.random() < dt * 3.5) {
      const cp = this.world.rooms.teachers.coffeePos;
      this.particles.spawnSparkle(cp.x, cp.y, '#fbbf24');
    }

    if (this.teacherChat.showTimer > 0) {
      this.teacherChat.showTimer -= dt;
    } else {
      this.teacherChat.timer -= dt;
      if (this.teacherChat.timer <= 0) {
        this.teacherChat.speakerIdx = (this.teacherChat.speakerIdx + 1) % 2;
        this.teacherChat.text = this.teacherChatLines[Math.floor(Math.random() * this.teacherChatLines.length)];
        this.teacherChat.showTimer = 3.2;
        this.teacherChat.timer = 2.0 + Math.random() * 2.2;
      }
    }

    this.hamzaChat.timer -= dt;
    if (this.hamzaChat.timer <= 0) {
      this.hamzaChat.lineIdx = (this.hamzaChat.lineIdx + 1) % this.hamzaLines.length;
      this.hamzaChat.timer = 4.2;
    }

    this.yazanChat.timer -= dt;
    if (this.yazanChat.timer <= 0) {
      this.yazanChat.lineIdx = (this.yazanChat.lineIdx + 1) % this.yazanLines.length;
      this.yazanChat.timer = 4.0;
    }

    if (this.wavePaused) return;

    this.waveTimeLeft = Math.max(0, this.waveTimeLeft - dt);
    if (this.waveIndex === WAVES.length - 1 && this.waveTimeLeft <= 5 && this.waveTimeLeft > 0) {
      const sec = Math.ceil(this.waveTimeLeft);
      if (sec !== this.lastTickSec) {
        this.lastTickSec = sec;
        this.audio.playTick();
      }
    }
    if (this.waveTimeLeft <= 0) {
      if (this.waveIndex < WAVES.length - 1) {
        this.waveIndex++;
        this.waveTimeLeft = WAVES[this.waveIndex].duration;
        this.showWaveTransition(WAVES[this.waveIndex]);
        return;
      } else {
        if (this.evaluation >= 40) {
          this.endGame(true, 'survived');
        } else {
          this.endGame(false, 'low_eval');
        }
        return;
      }
    }

    this.teacher.update(dt, this.getInput(), this.world, this.particles, this.audio);
    this.assistant.update(dt, this);
    if (this.teacher.stairCooldown > 0) this.teacher.stairCooldown -= dt;
    const st = this.world.stairs;
    if (this.teacher.stairCooldown <= 0 && Math.hypot(this.teacher.x - st.x, this.teacher.y - st.y) < 40) {
      this.useStairs();
    }
    const teacherZone = this.world.getZoneAt(this.teacher.x, this.teacher.y, this.teacher.level);

    if (this.principalScoldCooldown > 0) {
      this.principalScoldCooldown = Math.max(0, this.principalScoldCooldown - dt);
    }
    if (
      this.principal.state === 'IN_OFFICE' &&
      this.teacher.level === this.principal.level &&
      (teacherZone === 'principal' || dist(this.teacher, this.principal) < 76) &&
      this.principalScoldCooldown <= 0
    ) {
      this.principal.angryTimer = 2.8;
      this.principal.angryBubble = 'ارجع على شغلك! 😠';
      this.principalScoldCooldown = 3.6;
      this.audio.playAngryPrincipal();
      this.showToast('😠 المدير معصّب: ارجع على شغلك فوراً!', false, 2400);
      this.particles.spawnText(this.principal.x, this.principal.y - 44, 'ارجع على شغلك! 💢', '#ef4444');
    }

    const aj = this.ajyalTask;
    if (aj.thanksTimer > 0) aj.thanksTimer = Math.max(0, aj.thanksTimer - dt);

    if (this.settings.difficulty === 'easy') {
      aj.active = false;
    } else if (!aj.active) {
      aj.cooldown -= dt;
      if (aj.cooldown <= 0) {
        const tr = this.world.rooms.teachers;
        const colleagues = [
          { x: tr.x + 150, y: tr.y + 60 },
          { x: tr.x + 190, y: tr.y + 156 }
        ];
        aj.speakerIdx = Math.floor(Math.random() * colleagues.length);
        aj.x = colleagues[aj.speakerIdx].x;
        aj.y = colleagues[aj.speakerIdx].y;
        aj.active = true;
        aj.maxTime = this.waveIndex === 2 ? 14 : 16;
        aj.timeLeft = aj.maxTime;
        aj.workProgress = 0;
        aj.typeSoundTimer = 0;
        this.audio.playAjyalCall();
        this.showToast('📣💻 معلم يناديك من غرفة المعلمين: تعال دخّلني على أجيال!', true, 3200);
      }
    } else {
      const isHelping = this.teacher.level === this.world.rooms.teachers.level && dist(this.teacher, aj) < 58;
      if (isHelping) {
        aj.workProgress += dt;
        aj.timeLeft -= dt * 0.3;
        aj.typeSoundTimer -= dt;
        if (aj.typeSoundTimer <= 0) {
          this.audio.playAjyalType();
          this.particles.spawnSparkle(aj.x, aj.y - 14, '#38bdf8');
          aj.typeSoundTimer = 0.24;
        }
        if (aj.workProgress >= aj.workDuration) {
          aj.active = false;
          aj.workProgress = 0;
          aj.thanksTimer = 2.6;
          aj.cooldown = 18 + Math.random() * 6;
          this.evaluation = Math.min(100, this.evaluation + 10);
          this.chaos = Math.max(0, this.chaos - 10);
          this.audio.playAjyalSuccess();
          this.particles.spawnConfetti(aj.x, aj.y - 10, 20);
          this.particles.spawnText(aj.x, aj.y - 34, 'تم الدخول لأجيال! +10 ⭐', '#10b981');
          this.showToast('✅ كفو! دخّلت المعلم على منصة أجيال بنجاح!', true, 2400);
        }
      } else {
        aj.workProgress = Math.max(0, aj.workProgress - dt * 0.6);
        aj.timeLeft -= dt;
      }

      if (aj.active && aj.timeLeft <= 0) {
        aj.active = false;
        aj.workProgress = 0;
        aj.cooldown = 17 + Math.random() * 6;
        this.evaluation = Math.max(0, this.evaluation - 12);
        this.chaos = Math.min(100, this.chaos + 14);
        this.audio.playBoing();
        this.particles.spawnText(aj.x, aj.y - 34, 'فات وقت أجيال! -12 😫', '#ef4444');
        this.showToast('⚠️ نسيت تدخّل المعلم على أجيال! خُصم من تقييمك -12', false, 3000);
      }
    }

    if (teacherZone !== this.prevTeacherZone && this.classroomIds.includes(teacherZone)) {
      if (this.classrooms[teacherZone].noise > 30) {
        this.audio.playCalmShhh();
        this.particles.spawnText(this.teacher.x, this.teacher.y - 36, '🤫 هدوء يا شباب!', '#38bdf8');
      }
    }
    this.prevTeacherZone = teacherZone;

    if (!this.coffeeReady) {
      this.coffeeCooldown -= dt;
      if (this.coffeeCooldown <= 0) this.coffeeReady = true;
    } else {
      const cp = this.world.rooms.teachers.coffeePos;
      if (this.teacher.level === this.world.rooms.teachers.level && dist(this.teacher, cp) < 34) {
        this.coffeeReady = false;
        this.coffeeCooldown = waveCfg.coffeeCooldown;
        this.teacher.coffeeTimer = 7.5;
        this.audio.playCoffeePowerup();
        this.particles.spawnConfetti(cp.x, cp.y, 14);
        this.particles.spawnText(this.teacher.x, this.teacher.y - 36, '☕ طاقة القهوة!', '#fbbf24');
      }
    }

    const classroomIds = this.classroomIds;
    for (const id of classroomIds) {
      const ctrl = this.classrooms[id];
      const door = this.world.doors[id];
      if (ctrl.flashTimer > 0) ctrl.flashTimer = Math.max(0, ctrl.flashTimer - dt);
      if (ctrl.flashTimer < 0) ctrl.flashTimer = Math.min(0, ctrl.flashTimer + dt);

      const teacherInside = teacherZone === id;
      ctrl.updatePlay(dt, teacherInside, this.audio);

      if (teacherInside) {
        ctrl.noise = Math.max(0, ctrl.noise - 44 * dt);
      } else if (ctrl.insideCount > 0) {
        let floorMult = 1.0;
        if (this.settings.difficulty === 'easy') {
          floorMult = ctrl.data.level === 2 ? 0.25 : 0.95;
        } else if (this.settings.difficulty === 'normal') {
          floorMult = ctrl.data.level === 1 ? 1.18 : 0.85;
        } else {
          floorMult = 1.12;
        }
        ctrl.noise += waveCfg.noiseRate * floorMult * dt;
        if (ctrl.noise >= 100) {
          const deskIdx = ctrl.popSeatedStudent();
          if (deskIdx !== -1) {
            const desk = ctrl.data.desks[deskIdx];
            const isSpeedy = Math.random() < waveCfg.speedyChance;
            this.students.push(new Student(id, deskIdx, desk.x, desk.y, this.world, waveCfg, isSpeedy, false));
            ctrl.noise = 34;
            this.audio.playStudentEscape();
            this.particles.spawnText(door.x, door.y - 24, isSpeedy ? 'طالب سريع هرب! ⚡' : 'طلع طالب!', ctrl.data.accent);
          }
        }
      }
    }

    if (this.settings.difficulty !== 'easy') {
      this.kitchenSurpriseTimer -= dt;
      if (this.kitchenSurpriseTimer <= 0) {
        this.kitchenSurpriseTimer = waveCfg.kitchenInterval * (0.85 + Math.random() * 0.3);
        this.triggerKitchenSurprise(waveCfg);
      }
    }

    let looseCount = 0;
    let hidingCount = 0;
    let carryingCount = 0;

    for (let i = this.students.length - 1; i >= 0; i--) {
      const s = this.students[i];

      if (!this.teacher.bypassActive && (s.state === 'WANDERING' || s.state === 'PLAYING_IN_ROOM')) {
        if (s.level === this.teacher.level && dist(s, this.teacher) <= this.teacher.currentMagnetRadius) {
          s.state = 'FOLLOWING';
          s.bubble = s.pickFollowBubble();
          s.bubbleTimer = 1.8;
          this.audio.playMagnetPop();
          this.particles.spawnSparkle(s.x, s.y - 16, '#fbbf24');
        }
      }

      s.update(dt, this.teacher, this.students, this.world, waveCfg, this.particles);

      if (s.state === 'FOLLOWING') carryingCount++;
      else if (s.state === 'PLAYING_IN_ROOM') hidingCount++;
      else if (s.state === 'WANDERING') looseCount++;

      if (s.state === 'FOLLOWING') {
        const sZone = this.world.getZoneAt(s.x, s.y, s.level);
        let targetRoom = null;

        if (classroomIds.includes(sZone)) {
          targetRoom = sZone;
        } else {
          for (const id of classroomIds) {
            if (s.level === this.world.rooms[id].level && dist(s, this.world.doors[id]) < 42 && (teacherZone === id || dist(this.teacher, this.world.doors[id]) < 52)) {
              targetRoom = id;
              break;
            }
          }
        }

        if (targetRoom) {
          const ctrl = this.classrooms[targetRoom];
          const door = this.world.doors[targetRoom];

          if (s.classId === targetRoom) {
            ctrl.seatStudent(s.deskIndex);
            const desk = ctrl.data.desks[s.deskIndex] || { x: s.x, y: s.y };
            this.students.splice(i, 1);
            this.returnedCount++;
            this.evaluation = Math.min(100, this.evaluation + 2.5);
            this.chaos = Math.max(0, this.chaos - 7);
            this.audio.playReturnChime();
            this.particles.spawnConfetti(desk.x, desk.y - 10, 14);
            this.particles.spawnText(s.x, s.y - 24, 'رجعنا ع الصف! ⭐', '#10b981');
            continue;
          } else {
            ctrl.flashTimer = -0.65;
            this.mixupsCount++;
            this.evaluation = Math.max(0, this.evaluation - 8);
            this.chaos = Math.min(100, this.chaos + 15);
            this.audio.playBoing();
            this.showToast('⛔ صف خطأ! لا تخلط الصفوف! اضغط Space للتجاوز');
            this.particles.spawnText(door.x, door.y - 26, 'صف خطأ! ⛔', '#ef4444');

            s.state = 'EJECTED';
            s.ejectTimer = 1.25;
            s.x = door.corridorPoint.x;
            s.y = door.corridorPoint.y;
            const pushDir = ['class6', 'class8'].includes(targetRoom) ? 1 : -1;
            s.vx = pushDir * 210;
            s.vy = (Math.random() - 0.5) * 140;
          }
        }
      }
    }

    const chaosDelta = (looseCount * 2.1 + hidingCount * 4.4 - (looseCount === 0 && hidingCount === 0 ? 8.5 : 0)) * dt;
    this.chaos = clamp(this.chaos + chaosDelta, 0, 100);

    if (
      waveCfg.principalEnabled &&
      this.principal.state === 'IN_OFFICE' &&
      this.principal.cooldown <= 0 &&
      this.chaos >= waveCfg.principalChaosTrigger
    ) {
      this.principal.startWarning();
      this.audio.playPrincipalAlert();
      this.showToast('📢 المدير: في صوت عالي بالممر! هيني طالع أفتّش!', false, 3300);
    }

    const principalEvent = this.principal.update(dt, this.world, waveCfg);
    if (principalEvent === 'PATROL_STARTED') {
      this.audio.playPrincipalAlert();
      this.showToast('👔 المدير خرج للتفتيش الآن! اجذب الطلاب الهاربين!', false, 3000);
    }

    if (this.principal.state === 'PATROLLING') {
      this.principal.penaltyTick -= dt;
      if (this.principal.penaltyTick <= 0) {
        const spotted = this.students.find(s =>
          (s.state === 'WANDERING' || s.state === 'PLAYING_IN_ROOM') &&
          s.level === this.principal.level && dist(s, this.principal) < this.principal.visionRadius
        );
        if (spotted) {
          this.evaluation = Math.max(0, this.evaluation - 6);
          this.principal.penaltyTick = 1.3;
          this.audio.playBoing();
          this.particles.spawnText(this.principal.x, this.principal.y - 42, 'انتبه للممر! -6', '#ef4444');
        }
      }
    }

    if (this.chaos >= 96) {
      this.evaluation = Math.max(0, this.evaluation - 7.5 * dt);
    }

    if (this.chaos >= 99) {
      this.chaosDangerTimer += dt;
      if (this.chaosDangerTimer >= 3.5) {
        this.endGame(false, 'chaos');
        return;
      }
    } else {
      this.chaosDangerTimer = Math.max(0, this.chaosDangerTimer - dt * 1.5);
    }

    if (this.evaluation <= 0) {
      this.endGame(false, 'eval_zero');
      return;
    }

    this.updateHUD(carryingCount);
    this.floorHUD.update(this);
  }

  useStairs() {
    const t = this.teacher;
    const to = t.level === 1 ? 2 : 1;
    const ex = this.world.stairExit();
    const range = Math.max(220, t.currentMagnetRadius * 2.8);
    for (const s of this.students) {
      if (s.level !== t.level || s.state !== 'FOLLOWING') continue;
      if (dist(s, t) < range) {
        s.level = to;
        s.x = ex.x + (Math.random() - 0.5) * 70;
        s.y = ex.y + 14 + Math.random() * 34;
        s.vx = 0; s.vy = 0;
      } else {
        s.state = 'WANDERING';
        s.planNextDestination(this.world, WAVES[this.waveIndex]);
      }
    }
    t.level = to;
    t.x = ex.x; t.y = ex.y;
    t.vx = 0; t.vy = 0;
    t.stairCooldown = 1.2;
    this.audio.playMagnetPop();
    this.particles.spawnSparkle(t.x, t.y - 16, '#38bdf8');
    this.floorHUD.flash(to);
  }

  triggerKitchenSurprise(waveCfg) {
    const spots = this.world.rooms.kitchen.surpriseSpots;
    const count = waveCfg.kitchenMaxCount > 1 && Math.random() < 0.55 ? 2 : 1;
    const candidates = this.classroomIds.filter(id => this.classrooms[id].insideCount > 0);
    if (candidates.length === 0) return;

    let spawned = 0;
    for (let k = 0; k < count; k++) {
      const avail = this.classroomIds.filter(id => this.classrooms[id].insideCount > 0);
      if (avail.length === 0) break;
      const roomId = avail[Math.floor(Math.random() * avail.length)];
      const deskIdx = this.classrooms[roomId].popSeatedStudent();
      if (deskIdx === -1) continue;

      const spot = spots[(Math.floor(Math.random() * spots.length) + k) % spots.length];
      const sx = spot.x + (Math.random() - 0.5) * 16;
      const sy = spot.y + (Math.random() - 0.5) * 16;
      const isSpeedy = Math.random() < waveCfg.speedyChance;

      this.students.push(new Student(roomId, deskIdx, sx, sy, this.world, waveCfg, isSpeedy, true));
      this.particles.spawnPopBurst(sx, sy - 8);
      this.particles.spawnText(sx, sy - 30, '💥 فجأة بالمطبخ!', '#f97316');
      spawned++;
    }

    if (spawned > 0) {
      this.audio.playKitchenPop();
      this.showToast('🍳 تنبيه! طلاب تسللوا فجأة إلى المطبخ!', false, 2800);
    }
  }

  updateHUD(carryingCount) {
    const waveCfg = WAVES[this.waveIndex];
    document.getElementById('ui-wave').textContent = `🌊 الموجة ${waveCfg.num}/3`;

    let totalRemaining = this.waveTimeLeft;
    for (let i = this.waveIndex + 1; i < WAVES.length; i++) {
      totalRemaining += WAVES[i].duration;
    }
    const dutySec = Math.max(0, Math.ceil(totalRemaining));
    const m = String(Math.floor(dutySec / 60)).padStart(2, '0');
    const s = String(dutySec % 60).padStart(2, '0');
    document.getElementById('ui-timer').textContent = `${m}:${s}`;

    const evalBar = document.getElementById('ui-eval-bar');
    evalBar.style.width = `${this.evaluation}%`;
    evalBar.style.background = this.evaluation > 60 ? '#10b981' : this.evaluation > 30 ? '#f59e0b' : '#ef4444';

    const chaosBar = document.getElementById('ui-chaos-bar');
    chaosBar.style.width = `${this.chaos}%`;
    chaosBar.style.background = this.chaos > 70 ? '#ef4444' : '#f59e0b';

    document.getElementById('ui-returned').textContent = this.returnedCount;
    document.getElementById('ui-carrying').textContent = carryingCount;
  }

  stopVictoryFX() {
    if (this.victoryFX) this.victoryFX.stop();
    if (this.victoryTimers) {
      this.victoryTimers.forEach(id => clearTimeout(id));
      this.victoryTimers = [];
    }
    document.querySelectorAll('.v-star').forEach(el => el.classList.remove('earned'));
  }

  animateCountUp(el, target, durationMs = 700) {
    if (!el) return;
    if (target <= 0) { el.textContent = '0'; return; }
    const start = performance.now();
    const step = now => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  endGame(won, reason = 'survived') {
    this.stopVictoryFX();
    this.floorHUD.hide();
    this.running = false;
    if (won) this.audio.playVictoryCelebration();
    else this.audio.playDefeat();

    const overlay = document.getElementById('end-overlay');
    overlay.classList.toggle('win-state', won);
    overlay.classList.toggle('lose-state', !won);

    const trophyEl = document.getElementById('victory-trophy');
    const title = document.getElementById('end-title');
    const sub = document.getElementById('end-sub');
    const rankEl = document.getElementById('sum-rank');
    const evalPct = Math.round(this.evaluation);

    if (won) {
      if (trophyEl) trophyEl.textContent = '🏆';
      title.textContent = '🏆 انتصار! نجحت في المناوبة!';
      sub.textContent = `أنهيت المناوبة بنجاح بتقييم هيبة ${evalPct}% وبقيت المدرسة تحت السيطرة حتى رنين الجرس!`;
      let starsEarned = 1;
      if (this.evaluation >= 85 && this.mixupsCount <= 1) {
        starsEarned = 3;
        rankEl.textContent = 'بطل المناوبة 👑';
        rankEl.style.color = '#fde047';
      } else if (this.evaluation >= 65) {
        starsEarned = 2;
        rankEl.textContent = 'معلم قدير 👏';
        rankEl.style.color = '#34d399';
      } else {
        starsEarned = 1;
        rankEl.textContent = 'ناجح بصعوبة 👍';
        rankEl.style.color = '#60a5fa';
      }

      this.victoryFX.start(this.audio);
      const starEls = document.querySelectorAll('.v-star');
      for (let i = 0; i < starsEarned; i++) {
        const tid = setTimeout(() => {
          if (starEls[i]) starEls[i].classList.add('earned');
          this.audio.playStarPop(i);
        }, 320 + i * 320);
        this.victoryTimers.push(tid);
      }
      this.animateCountUp(document.getElementById('sum-returned'), this.returnedCount, 850);
      this.animateCountUp(document.getElementById('sum-mixups'), this.mixupsCount, 650);
    } else {
      if (trophyEl) trophyEl.textContent = '💥';
      title.textContent = '❌ خسرت المناوبة!';
      if (reason === 'chaos') {
        sub.textContent = 'انفجرت الفوضى في الممرات (100%) وخرجت المدرسة عن السيطرة!';
        rankEl.textContent = 'فوضى عارمة 🚨';
      } else if (reason === 'lesson_lost') {
        sub.textContent = 'انتهت محاولاتك الثلاث في حصة الرياضيات — جرّب مرة أخرى وستتقنها!';
        rankEl.textContent = 'حاول مجدداً 📐';
      } else if (reason === 'eval_zero') {
        sub.textContent = 'انهار تقييم هيبتك إلى 0% — المدير أنهى المناوبة فوراً!';
        rankEl.textContent = 'انهيار الهيبة 📉';
      } else {
        sub.textContent = `انتهى الوقت لكن تقييم الهيبة (${evalPct}%) كان أقل من حد النجاح المطلوب (40%)!`;
        rankEl.textContent = 'تقييم غير كافٍ ⚠️';
      }
      rankEl.style.color = '#f87171';
      document.getElementById('sum-returned').textContent = this.returnedCount;
      document.getElementById('sum-mixups').textContent = this.mixupsCount;
    }

    const nextBtn = document.getElementById('btn-next-assembly');
    if (nextBtn) {
      if (this.gameMode === 'math') {
        if (won && this.activeLevelIdx < 2) {
          nextBtn.textContent = `⏭️ المستوى التالي (المستوى ${this.activeLevelIdx + 2})`;
          nextBtn.onclick = () => this.startMathLesson(this.activeLessonIdx, this.activeLevelIdx + 1);
        } else {
          nextBtn.textContent = '📐 العودة لقائمة حصص الرياضيات';
          nextBtn.onclick = () => this.openLessonsMenu();
        }
      } else if (this.gameMode === 'assembly') {
        nextBtn.textContent = '📐 المرحلة 3: حصص الرياضيات';
        nextBtn.onclick = () => this.openLessonsMenu();
      } else {
        nextBtn.textContent = '🇯🇴 المرحلة 2: الطابور والسلام الملكي';
        nextBtn.onclick = () => this.start('assembly');
      }
    }
    overlay.classList.remove('hidden');
  }

  loop(timestamp) {
    if (!this.running || this.isPaused) return;
    const dt = Math.min(0.05, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;
    if (this.gameMode === 'assembly' && this.assembly) {
      this.assembly.update(dt);
      this.applyCamera3D(dt);
      this.assembly.draw(this.ctx, this.renderer);
    } else if (this.gameMode === 'math' && this.mathLesson) {
      this.mathLesson.update(dt);
      this.canvas.style.transform = 'none';
      this.mathLesson.draw(this.ctx, this.renderer);
    } else {
      this.update(dt);
      this.applyCamera3D(dt);
      this.renderer.draw(this);
    }
    requestAnimationFrame(t => this.loop(t));
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.resizeCanvas();
      if (this.victoryFX) this.victoryFX.resize();
      if (this.cutscene) this.cutscene.resize();
      if (!this.running || this.isPaused) this.renderer.draw(this);
    });

    window.addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.running && !this.wavePaused) {
        e.preventDefault();
        if (!document.getElementById('settings-overlay').classList.contains('hidden')) {
          this.closeSettings();
        } else if (this.isPaused) {
          this.resumeGame();
        } else {
          this.pauseGame();
        }
        return;
      }
      if (this.running && !this.isPaused && !this.wavePaused && this.gameMode === 'math' && this.mathLesson) {
        const map = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
        if (e.code in map && this.mathLesson.currentQ) {
          const val = this.mathLesson.currentQ.choices[map[e.code]];
          if (val !== undefined) this.mathLesson.submitAnswer(val);
        }
      }
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
    });

    document.getElementById('btn-start').addEventListener('click', () => this.start('duty'));
    const btnReplayCutscene = document.getElementById('btn-replay-cutscene');
    if (btnReplayCutscene) btnReplayCutscene.addEventListener('click', () => {
      this.audio.init();
      this.audio.playClick();
      this.cutscene.play();
    });
    const btnAssembly = document.getElementById('btn-start-assembly');
    if (btnAssembly) btnAssembly.addEventListener('click', () => this.start('assembly'));
    const btnOpenLessons = document.getElementById('btn-open-lessons');
    if (btnOpenLessons) btnOpenLessons.addEventListener('click', () => this.openLessonsMenu());
    const btnLessonsBack = document.getElementById('btn-lessons-back');
    if (btnLessonsBack) btnLessonsBack.addEventListener('click', () => {
      this.audio.playClick();
      document.getElementById('lessons-overlay').classList.add('hidden');
      document.getElementById('start-overlay').classList.remove('hidden');
    });
    document.getElementById('btn-restart').addEventListener('click', () => this.start(this.gameMode));
    document.getElementById('btn-pause').addEventListener('click', () => this.pauseGame());
    document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
    document.getElementById('btn-pause-restart').addEventListener('click', () => this.start());
    document.getElementById('btn-pause-main').addEventListener('click', () => this.returnToMainMenu());
    document.getElementById('btn-end-main').addEventListener('click', () => this.returnToMainMenu());

    document.getElementById('btn-menu-settings').addEventListener('click', () => this.openSettings('start'));
    document.getElementById('btn-pause-settings').addEventListener('click', () => this.openSettings('pause'));
    document.getElementById('btn-settings-back').addEventListener('click', () => this.closeSettings());

    const syncSoundButtons = () => {
      document.getElementById('btn-mute').textContent = this.audio.enabled ? '🔊 الصوت' : '🔇 صامت';
      const menuSoundBtn = document.getElementById('btn-menu-sound');
      if (menuSoundBtn) {
        menuSoundBtn.textContent = this.audio.enabled ? '🔊 الصوت: شغّال' : '🔇 الصوت: صامت';
      }
    };

    const volSlider = document.getElementById('set-volume');
    const volLabel = document.getElementById('set-vol-val');
    volSlider.addEventListener('input', e => {
      const val = Number(e.target.value);
      volLabel.textContent = `${val}%`;
      this.audio.volume = val / 100;
      this.audio.enabled = val > 0;
      syncSoundButtons();
    });

    const diffDescriptions = {
      easy: '🟢 سهل: ركّز على الطابق الأول فقط — أستاذ أحمد مسيطر على الطابق الثاني تماماً!',
      normal: '🟡 متوسط: الطابق الأول صعب، وأستاذ أحمد يلفلف في الطابق الثاني لكنه يحتاج مساعدتك!',
      hard: '🔴 صعب: أستاذ أحمد غائب — أنت مسؤول عن تهدئة الطابقين بالكامل لوحدك!'
    };
    const setDifficultyUI = diff => {
      this.settings.difficulty = diff;
      if (this.assistant) this.assistant.setDifficulty(diff);
      document.querySelectorAll('.diff-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.diff === diff);
      });
      const descEl = document.getElementById('menu-diff-desc');
      if (descEl) descEl.textContent = diffDescriptions[diff] || '';
    };
    setDifficultyUI(this.settings.difficulty);

    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.audio.init();
        this.audio.playClick();
        setDifficultyUI(btn.dataset.diff);
      });
    });

    const auraBtn = document.getElementById('set-aura');
    auraBtn.addEventListener('click', () => {
      this.audio.init();
      this.audio.playClick();
      this.settings.showAura = !this.settings.showAura;
      auraBtn.classList.toggle('on', this.settings.showAura);
      auraBtn.textContent = this.settings.showAura ? 'مفعّل' : 'مخفي';
      this.renderer.draw(this);
    });

    const cam3dBtn = document.getElementById('set-cam3d');
    cam3dBtn.addEventListener('click', () => {
      this.audio.init();
      this.audio.playClick();
      this.settings.cam3d = !this.settings.cam3d;
      cam3dBtn.classList.toggle('on', this.settings.cam3d);
      cam3dBtn.textContent = this.settings.cam3d ? 'مفعّل' : 'مغلق';
      this.applyCamera3D(0.016);
      this.renderer.draw(this);
    });

    const hintsBtn = document.getElementById('set-hints');
    const hintsBar = document.getElementById('controls-hint');
    hintsBtn.addEventListener('click', () => {
      this.audio.init();
      this.audio.playClick();
      this.settings.showHints = !this.settings.showHints;
      hintsBtn.classList.toggle('on', this.settings.showHints);
      hintsBtn.textContent = this.settings.showHints ? 'مفعّل' : 'مخفي';
      hintsBar.style.display = this.settings.showHints ? '' : 'none';
    });

    document.getElementById('btn-mute').addEventListener('click', () => {
      this.audio.init();
      this.audio.enabled = !this.audio.enabled;
      syncSoundButtons();
      if (this.audio.enabled) this.audio.playClick();
    });

    const menuSoundBtn = document.getElementById('btn-menu-sound');
    if (menuSoundBtn) {
      menuSoundBtn.addEventListener('click', () => {
        this.audio.init();
        this.audio.enabled = !this.audio.enabled;
        syncSoundButtons();
        if (this.audio.enabled) this.audio.playMagnetPop();
      });
    }

    const guideBtn = document.getElementById('btn-toggle-guide');
    const guideDrawer = document.getElementById('guide-drawer');
    if (guideBtn && guideDrawer) {
      guideBtn.addEventListener('click', () => {
        this.audio.init();
        this.audio.playClick();
        const isOpen = guideDrawer.classList.toggle('open');
        guideBtn.textContent = isOpen ? '🔼 إخفاء الدليل' : '📖 دليل اللعب';
      });
    }

    document.querySelectorAll('.overlay button').forEach(btn => {
      btn.addEventListener('mouseenter', () => {
        if (this.audio.ctx && this.audio.ctx.state === 'running') {
          this.audio.playHover();
        }
      });
    });

    document.querySelectorAll('.overlay').forEach(overlayEl => {
      const card = overlayEl.querySelector('.menu-3d-card');
      if (!card) return;
      overlayEl.addEventListener('mousemove', e => {
        if (overlayEl.classList.contains('hidden')) return;
        const rect = overlayEl.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `rotateX(${-ny * 14}deg) rotateY(${nx * 16}deg)`;
      });
      overlayEl.addEventListener('mouseleave', () => {
        card.style.transform = 'rotateX(0deg) rotateY(0deg)';
      });
    });

    // Touch Virtual Joystick
    const joyBase = document.getElementById('joystick-base');
    const joyKnob = document.getElementById('joystick-knob');
    let origin = null;

    joyBase.addEventListener('touchstart', e => {
      e.preventDefault();
      const rect = joyBase.getBoundingClientRect();
      origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    });

    joyBase.addEventListener('touchmove', e => {
      e.preventDefault();
      if (!origin) return;
      const t = e.touches[0];
      const dx = t.clientX - origin.x;
      const dy = t.clientY - origin.y;
      const maxR = 40;
      const d = Math.hypot(dx, dy);
      const cl = Math.min(d, maxR);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * cl;
      const ky = Math.sin(ang) * cl;
      joyKnob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
      this.touchInput.x = kx / maxR;
      this.touchInput.y = ky / maxR;
    });

    const resetJoy = () => {
      origin = null;
      joyKnob.style.transform = 'translate(-50%, -50%)';
      this.touchInput.x = 0;
      this.touchInput.y = 0;
    };
    joyBase.addEventListener('touchend', resetJoy);
    joyBase.addEventListener('touchcancel', resetJoy);

    const btnBypass = document.getElementById('btn-touch-bypass');
    btnBypass.addEventListener('touchstart', e => {
      e.preventDefault();
      this.touchInput.bypass = true;
      btnBypass.classList.add('active');
    });
    const endBypass = () => {
      this.touchInput.bypass = false;
      btnBypass.classList.remove('active');
    };
    btnBypass.addEventListener('touchend', endBypass);
    btnBypass.addEventListener('touchcancel', endBypass);
  }
}
