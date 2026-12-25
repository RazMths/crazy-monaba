import { clamp } from '../core/utils.js';

export const LESSONS_META = [
  {
    id: 0,
    icon: '🧮',
    title: 'الحصة 1: السبورة السريعة',
    subtitle: 'الحساب الذهني وأولويات العمليات',
    color: '#3b82f6',
    levels: ['جمع وطرح سريع', 'ضرب وقسمة ذهنية', 'عمليات مركّبة']
  },
  {
    id: 1,
    icon: '⚖️',
    title: 'الحصة 2: ميزان المعادلات',
    subtitle: 'الجبر وإيجاد قيمة المجهول x',
    color: '#10b981',
    levels: ['معادلة خطوة واحدة', 'معادلة خطوتين', 'أقواس ومعاملات']
  },
  {
    id: 2,
    icon: '📐',
    title: 'الحصة 3: مختبر الهندسة',
    subtitle: 'المساحات، الزوايا، وفيثاغورس',
    color: '#f59e0b',
    levels: ['المساحة والمحيط', 'الزوايا والمثلثات', 'مساحة المثلث وفيثاغورس']
  }
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeChoices(correct, spread = 8, positiveOnly = true) {
  const set = new Set([correct]);
  let guard = 0;
  while (set.size < 4 && guard < 60) {
    guard++;
    const delta = randInt(-spread, spread);
    if (delta === 0) continue;
    const cand = correct + delta;
    if (positiveOnly && cand <= 0) continue;
    set.add(cand);
  }
  while (set.size < 4) set.add(correct + set.size + 1);
  return Array.from(set).sort(() => Math.random() - 0.5);
}

/* =========================================================================
 * LEVEL 3: ألعاب حصص الرياضيات (3 حصص × 3 مستويات)
 * ========================================================================= */
export class MathLessonsPhase {
  constructor(engine, lessonIdx = 0, levelIdx = 0) {
    this.engine = engine;
    this.width = engine.world.width;
    this.height = engine.world.height;
    this.lessonIdx = lessonIdx;
    this.levelIdx = levelIdx;
    this.totalQuestions = 6;
    this.reset();
  }

  reset() {
    this.qIndex = 0;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.lives = 3;
    this.combo = 0;
    this.score = 100;
    this.cheerTimer = 0;
    this.shakeTimer = 0;
    this.balanceTilt = 0;
    this.feedback = '';
    this.feedbackColor = '#34d399';
    this.feedbackTimer = 0;
    this.timePerQuestion = Math.max(9, 15 - this.levelIdx * 2.5);
    this.nextQuestion();
  }

  generateQuestion() {
    const L = this.lessonIdx;
    const lv = this.levelIdx;

    // ─── الحصة 1: السبورة السريعة (حساب ذهني) ───
    if (L === 0) {
      if (lv === 0) {
        const a = randInt(8, 35), b = randInt(5, 28);
        const add = Math.random() < 0.55;
        const ans = add ? a + b : Math.max(a, b) - Math.min(a, b);
        const expr = add ? `${a} + ${b} = ؟` : `${Math.max(a, b)} − ${Math.min(a, b)} = ؟`;
        return { kind: 'arith', prompt: 'احسب الناتج بسرعة!', expr, answer: ans, choices: makeChoices(ans, 7, false) };
      }
      if (lv === 1) {
        if (Math.random() < 0.6) {
          const a = randInt(3, 12), b = randInt(3, 11);
          const ans = a * b;
          return { kind: 'arith', prompt: 'جد ناتج الضرب!', expr: `${a} × ${b} = ؟`, answer: ans, choices: makeChoices(ans, 10) };
        } else {
          const b = randInt(3, 11), ans = randInt(3, 12);
          const a = b * ans;
          return { kind: 'arith', prompt: 'جد ناتج القسمة!', expr: `${a} ÷ ${b} = ؟`, answer: ans, choices: makeChoices(ans, 6) };
        }
      }
      // مستوى 3: أولويات العمليات
      const a = randInt(2, 9), b = randInt(3, 8), c = randInt(4, 15);
      const ans = a * b + c;
      return { kind: 'arith', prompt: 'تذكّر أولويات العمليات!', expr: `${a} × ${b} + ${c} = ؟`, answer: ans, choices: makeChoices(ans, 10) };
    }

    // ─── الحصة 2: ميزان المعادلات (الجبر) ───
    if (L === 1) {
      if (lv === 0) {
        const x = randInt(3, 18), b = randInt(4, 15);
        const add = Math.random() < 0.55;
        const rhs = add ? x + b : x - b;
        const leftTxt = add ? `x + ${b}` : `x − ${b}`;
        return { kind: 'balance', prompt: 'وازن الميزان: ما قيمة x ؟', leftTxt, rightTxt: `${rhs}`, expr: `${leftTxt} = ${rhs}`, answer: x, choices: makeChoices(x, 6) };
      }
      if (lv === 1) {
        const a = randInt(2, 6), x = randInt(2, 10), b = randInt(2, 12);
        const add = Math.random() < 0.6;
        const rhs = add ? a * x + b : a * x - b;
        const leftTxt = add ? `${a}x + ${b}` : `${a}x − ${b}`;
        return { kind: 'balance', prompt: 'وازن الميزان: ما قيمة x ؟', leftTxt, rightTxt: `${rhs}`, expr: `${leftTxt} = ${rhs}`, answer: x, choices: makeChoices(x, 5) };
      }
      // مستوى 3: أقواس a(x + b) = rhs
      const a = randInt(2, 5), x = randInt(2, 9), b = randInt(2, 7);
      const rhs = a * (x + b);
      const leftTxt = `${a}(x + ${b})`;
      return { kind: 'balance', prompt: 'فكّ القوس ووازن الميزان: ما قيمة x ؟', leftTxt, rightTxt: `${rhs}`, expr: `${leftTxt} = ${rhs}`, answer: x, choices: makeChoices(x, 5) };
    }

    // ─── الحصة 3: مختبر الهندسة ───
    if (lv === 0) {
      const w = randInt(4, 11), h = randInt(3, 9);
      const isArea = Math.random() < 0.55;
      const ans = isArea ? w * h : 2 * (w + h);
      return {
        kind: 'geom_rect',
        w, h,
        prompt: isArea ? 'احسب مساحة المستطيل (سم²)' : 'احسب محيط المستطيل (سم)',
        expr: isArea ? `المساحة = ${w} × ${h}` : `المحيط = 2 × (${w} + ${h})`,
        answer: ans,
        choices: makeChoices(ans, 9)
      };
    }
    if (lv === 1) {
      const a1 = randInt(35, 75), a2 = randInt(35, 75);
      const ans = 180 - a1 - a2;
      return {
        kind: 'geom_angle',
        a1, a2,
        prompt: 'مجموع زوايا المثلث 180° — ما قياس الزاوية المجهولة؟',
        expr: `؟ = 180° − (${a1}° + ${a2}°)`,
        answer: ans,
        choices: makeChoices(ans, 15)
      };
    }
    // مستوى 3: فيثاغورس أو مساحة مثلث
    if (Math.random() < 0.55) {
      const triples = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]];
      const [a, b, c] = triples[Math.floor(Math.random() * triples.length)];
      return {
        kind: 'geom_pyth',
        a, b,
        prompt: 'مثلث قائم الزاوية — جد طول الوتر (فيثاغورس)',
        expr: `الوتر = √(${a}² + ${b}²)`,
        answer: c,
        choices: makeChoices(c, 5)
      };
    } else {
      const base = randInt(4, 12) * 2;
      const height = randInt(3, 9);
      const ans = (base * height) / 2;
      return {
        kind: 'geom_tri_area',
        base, height,
        prompt: 'احسب مساحة المثلث (½ × القاعدة × الارتفاع)',
        expr: `القاعدة = ${base} ، الارتفاع = ${height}`,
        answer: ans,
        choices: makeChoices(ans, 10)
      };
    }
  }

  nextQuestion() {
    this.currentQ = this.generateQuestion();
    this.qTimeLeft = this.timePerQuestion;
    this.balanceTilt = (Math.random() < 0.5 ? -1 : 1) * 0.16;
    this.renderChoiceButtons();
  }

  renderChoiceButtons() {
    const bar = document.getElementById('math-choices-bar');
    if (!bar || !this.currentQ) return;
    bar.classList.remove('hidden');
    bar.innerHTML = '';
    this.currentQ.choices.forEach((val, idx) => {
      const btn = document.createElement('button');
      btn.className = 'math-choice-btn';
      btn.innerHTML = `<span class="mc-key">${idx + 1}</span> <span class="mc-val">${val}</span>`;
      btn.addEventListener('click', () => this.submitAnswer(val));
      bar.appendChild(btn);
    });
  }

  hideChoiceButtons() {
    const bar = document.getElementById('math-choices-bar');
    if (bar) bar.classList.add('hidden');
  }

  submitAnswer(val) {
    if (!this.engine.running || this.engine.isPaused || this.engine.wavePaused) return;
    const eng = this.engine;
    const isCorrect = Number(val) === Number(this.currentQ.answer);

    if (isCorrect) {
      this.correctCount++;
      this.combo++;
      this.cheerTimer = 1.1;
      this.balanceTilt = 0;
      this.feedback = this.combo >= 3 ? `🔥 رائع! كومبو x${this.combo}` : '✅ إجابة صحيحة! أحسنت!';
      this.feedbackColor = '#34d399';
      this.feedbackTimer = 1.0;
      eng.audio.playStarPop((this.combo - 1) % 3);
      eng.particles.spawnConfetti(520, 260, 24);
      eng.particles.spawnText(520, 190, '⭐ ممتاز أستاذ!', '#fde047');

      this.qIndex++;
      if (this.qIndex >= this.totalQuestions) {
        this.hideChoiceButtons();
        this.saveProgress();
        eng.evaluation = Math.max(55, Math.min(100, 60 + this.lives * 13 + this.combo * 2));
        eng.returnedCount = this.correctCount;
        eng.mixupsCount = this.wrongCount;
        eng.endGame(true, 'lesson_won');
        return;
      }
      this.nextQuestion();
    } else {
      this.handleWrong(`❌ خطأ! الإجابة الصحيحة كانت ${this.currentQ.answer}`);
    }
  }

  handleWrong(msg) {
    const eng = this.engine;
    this.wrongCount++;
    this.lives--;
    this.combo = 0;
    this.shakeTimer = 0.4;
    this.score = Math.max(0, Math.round((this.lives / 3) * 100));
    this.feedback = msg;
    this.feedbackColor = '#f87171';
    this.feedbackTimer = 1.4;
    eng.audio.playBoing();
    eng.particles.spawnText(520, 190, '❌ حاول مرة أخرى!', '#ef4444');

    if (this.lives <= 0) {
      this.hideChoiceButtons();
      eng.evaluation = 0;
      eng.returnedCount = this.correctCount;
      eng.mixupsCount = this.wrongCount;
      eng.endGame(false, 'lesson_lost');
      return;
    }
    this.nextQuestion();
  }

  saveProgress() {
    try {
      const key = 'munawaba_math_progress';
      const data = JSON.parse(localStorage.getItem(key) || '{}');
      const id = `${this.lessonIdx}_${this.levelIdx}`;
      const stars = this.lives === 3 ? 3 : this.lives === 2 ? 2 : 1;
      data[id] = Math.max(data[id] || 0, stars);
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {}
  }

  update(dt) {
    const eng = this.engine;
    eng.particles.update(dt);
    if (eng.wavePaused) return;

    if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.feedbackTimer > 0) this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);

    this.qTimeLeft -= dt;
    if (this.qTimeLeft <= 0) {
      this.handleWrong(`⏰ انتهى وقت السؤال! الجواب ${this.currentQ.answer}`);
      return;
    }

    this.updateHUD();
  }

  updateHUD() {
    const meta = LESSONS_META[this.lessonIdx];
    document.getElementById('ui-wave').textContent = `${meta.icon} ${meta.title} — م${this.levelIdx + 1}`;
    const sec = Math.max(0, Math.ceil(this.qTimeLeft));
    document.getElementById('ui-timer').textContent = `00:${String(sec).padStart(2, '0')}`;

    const evalBar = document.getElementById('ui-eval-bar');
    const hpPct = (this.lives / 3) * 100;
    evalBar.style.width = `${hpPct}%`;
    evalBar.style.background = this.lives === 3 ? '#10b981' : this.lives === 2 ? '#f59e0b' : '#ef4444';

    const chaosBar = document.getElementById('ui-chaos-bar');
    chaosBar.style.width = `${(this.qIndex / this.totalQuestions) * 100}%`;
    chaosBar.style.background = '#38bdf8';

    document.getElementById('ui-returned').textContent = `${this.qIndex}/${this.totalQuestions}`;
    document.getElementById('ui-carrying').textContent = `❤️`.repeat(Math.max(0, this.lives)) || '💔';
  }

  draw(ctx, renderer) {
    const W = this.width;
    const H = this.height;
    const now = performance.now() * 0.001;
    const shakeX = this.shakeTimer > 0 ? Math.sin(now * 60) * 8 : 0;

    ctx.save();
    ctx.translate(shakeX, 0);

    // 1. جدار الصف الدافئ والأرضية الخشبية
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 440);
    wallGrad.addColorStop(0, '#fef3c7');
    wallGrad.addColorStop(1, '#fde68a');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, 445);

    ctx.fillStyle = '#d6c3a5';
    ctx.fillRect(0, 445, W, H - 445);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 438, W, 10);

    // 2. السبورة الخضراء العملاقة بإطار خشبي
    const bx = 90, by = 32, bw = W - 180, bh = 378;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.roundRect(bx + 8, by + 10, bw, bh, 18); ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath(); ctx.roundRect(bx - 12, by - 12, bw + 24, bh + 24, 22); ctx.fill();
    ctx.fillStyle = '#14532d';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 12, by + 12, bw - 24, bh - 24);

    // شريط وقت السؤال أعلى السبورة
    const pct = clamp(this.qTimeLeft / this.timePerQuestion, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.roundRect(bx + 28, by + 20, bw - 56, 12, 6); ctx.fill();
    ctx.fillStyle = pct > 0.45 ? '#34d399' : pct > 0.22 ? '#fbbf24' : '#ef4444';
    ctx.beginPath(); ctx.roundRect(bx + 28, by + 20, (bw - 56) * pct, 12, 6); ctx.fill();

    // عنوان السؤال والتقدم
    const q = this.currentQ;
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 18px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText(`السؤال ${this.qIndex + 1} من ${this.totalQuestions} — ${q.prompt}`, W / 2, by + 64);

    // 3. عرض اللعبة الخاصة بكل حصة على السبورة!
    if (q.kind === 'arith') {
      // الحصة 1: معادلة عملاقة متوهجة على السبورة
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 240, by + 115, 480, 125, 22); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 58px Cairo';
      ctx.fillText(q.expr, W / 2, by + 196);
    } else if (q.kind === 'balance') {
      // الحصة 2: ميزان المعادلات الكرتوني التفاعلي!
      this.drawBalanceScale(ctx, W / 2, by + 215, q.leftTxt, q.rightTxt, this.balanceTilt);
      ctx.fillStyle = '#bbf7d0';
      ctx.font = '900 28px Cairo';
      ctx.fillText(q.expr, W / 2, by + 112);
    } else {
      // الحصة 3: رسومات هندسية واضحة مع القياسات!
      this.drawGeometryFigure(ctx, W / 2, by + 218, q);
    }

    // رسالة التغذية الراجعة
    if (this.feedbackTimer > 0 && this.feedback) {
      ctx.fillStyle = this.feedbackColor;
      ctx.font = '900 20px Cairo';
      ctx.fillText(this.feedback, W / 2, by + bh - 26);
    }

    // 4. طلاب الصف في الأسفل يتفاعلون ويصفقون عند الإجابة الصحيحة!
    const studentColors = ['#3b82f6', '#10b981', '#f97316', '#ec4899', '#0ea5e9', '#6366f1'];
    for (let i = 0; i < 6; i++) {
      const sx = 180 + i * 136;
      const sy = 528;
      const hop = this.cheerTimer > 0 ? Math.abs(Math.sin(now * 16 + i)) * -10 : 0;
      renderer.drawCartoonCharacter({
        x: sx, y: sy + hop,
        bodyColor: studentColors[i],
        scale: 1.05,
        walkPhase: 0,
        facing: 1,
        use3D: false,
        expression: this.cheerTimer > 0 ? 'starry' : 'happy'
      });
      // مقعد خشبي
      ctx.fillStyle = '#9a6838';
      ctx.beginPath(); ctx.roundRect(sx - 34, sy + 2, 68, 22, 6); ctx.fill();
      ctx.fillStyle = '#d4a373';
      ctx.beginPath(); ctx.roundRect(sx - 34, sy - 6, 68, 16, 5); ctx.fill();
      if (this.cheerTimer > 0 && i % 2 === 0) {
        ctx.font = '18px sans-serif';
        ctx.fillText('👏', sx, sy - 46 + hop);
      }
    }

    ctx.restore();
    renderer.drawParticles(this.engine.particles);
  }

  drawBalanceScale(ctx, cx, cy, leftTxt, rightTxt, tilt) {
    ctx.save();
    // قاعدة الميزان
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy + 88); ctx.lineTo(cx + 56, cy + 88); ctx.lineTo(cx + 12, cy + 20); ctx.lineTo(cx - 12, cy + 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(cx - 6, cy - 30, 12, 55);

    // عارضة الميزان المائلة
    ctx.translate(cx, cy - 26);
    ctx.rotate(tilt);
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.roundRect(-175, -6, 350, 12, 6); ctx.fill();

    // كفتا الميزان
    [[-145, leftTxt], [145, rightTxt]].forEach(([px, txt]) => {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(px, 4); ctx.lineTo(px - 36, 58); ctx.moveTo(px, 4); ctx.lineTo(px + 36, 58); ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.roundRect(px - 56, 56, 112, 16, 8); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.roundRect(px - 52, 16, 104, 38, 10); ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(txt, px, 42);
    });

    ctx.restore();
  }

  drawGeometryFigure(ctx, cx, cy, q) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 4;

    if (q.kind === 'geom_rect') {
      const rw = 240, rh = 135;
      ctx.fillRect(cx - rw / 2, cy - rh / 2, rw, rh);
      ctx.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 24px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(`${q.w} سم`, cx, cy - rh / 2 - 14);
      ctx.fillText(`${q.h} سم`, cx + rw / 2 + 44, cy + 8);
    } else if (q.kind === 'geom_angle') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 82);
      ctx.lineTo(cx - 135, cy + 72);
      ctx.lineTo(cx + 135, cy + 72);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 22px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(`${q.a1}°`, cx - 86, cy + 56);
      ctx.fillText(`${q.a2}°`, cx + 86, cy + 56);
      ctx.fillStyle = '#f87171';
      ctx.font = '900 26px Cairo';
      ctx.fillText('؟°', cx, cy - 34);
    } else if (q.kind === 'geom_pyth') {
      ctx.beginPath();
      ctx.moveTo(cx - 110, cy - 75);
      ctx.lineTo(cx - 110, cy + 72);
      ctx.lineTo(cx + 125, cy + 72);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // علامة الزاوية القائمة
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - 110, cy + 50, 22, 22);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 24px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(`${q.a}`, cx - 138, cy + 6);
      ctx.fillText(`${q.b}`, cx + 8, cy + 102);
      ctx.fillStyle = '#f87171';
      ctx.fillText('الوتر = ؟', cx + 38, cy - 16);
    } else {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 78);
      ctx.lineTo(cx - 130, cy + 72);
      ctx.lineTo(cx + 130, cy + 72);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(cx, cy - 78); ctx.lineTo(cx, cy + 72); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 22px Cairo';
      ctx.textAlign = 'center';
      ctx.fillText(`الارتفاع = ${q.height}`, cx + 68, cy);
      ctx.fillText(`القاعدة = ${q.base}`, cx, cy + 102);
    }
    ctx.restore();
  }
}
