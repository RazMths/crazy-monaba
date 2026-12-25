const NAMES = { 2: 'الطابق الثاني', 1: 'الطابق الأول' };

/** مؤشر الطوابق (خريطة مصغّرة نصية) + وميض الانتقال بين الطابقين */
export class FloorHUD {
  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'floor-hud';
    this.root.style.display = 'none';
    this.rows = {};
    for (const lv of [2, 1]) {
      const row = document.createElement('div');
      row.className = 'fh-floor';
      row.innerHTML = `<div class="fh-name">${NAMES[lv]}</div><div class="fh-info"></div>`;
      this.root.appendChild(row);
      this.rows[lv] = { row, info: row.querySelector('.fh-info'), last: '' };
    }
    this.flashEl = document.createElement('div');
    this.flashEl.id = 'floor-flash';
    document.body.append(this.root, this.flashEl);
  }

  hide() { this.root.style.display = 'none'; }

  flash(level) {
    this.flashEl.textContent = (level === 2 ? '⬆ ' : '⬇ ') + NAMES[level];
    this.flashEl.classList.remove('go');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('go');
  }

  update(engine) {
    this.root.style.display = '';
    const w = engine.world;
    for (const lv of [2, 1]) {
      const alerts = [];
      if (lv === 2 && engine.assistant && engine.assistant.active) {
        if (engine.assistant.difficulty === 'easy') {
          alerts.push('👨‍🏫 أ. أحمد مسيطر تماماً ✅');
        } else if (engine.assistant.needsHelp) {
          alerts.push('🆘 أ. أحمد يطلب مساعدتك!');
        } else {
          alerts.push('👨‍🏫 أ. أحمد يتابع الطابق');
        }
      }
      for (const id of Object.keys(engine.classrooms)) {
        const r = w.rooms[id];
        if (r.level === lv && engine.classrooms[id].noise >= 60) alerts.push(`⚠️ ضجة — ${r.name}`);
      }
      const loose = engine.students.filter(s => s.level === lv && s.state !== 'FOLLOWING').length;
      if (loose > 0) alerts.push(`🏃 ${loose} طالب هارب`);
      const aj = engine.ajyalTask;
      if (aj && aj.active && w.rooms.teachers.level === lv) alerts.push('📣 معلم يناديك لأجيال');
      if (engine.principal.state === 'PATROLLING' && engine.principal.level === lv) alerts.push('👔 المدير يفتّش');
      const here = engine.teacher.level === lv;
      const html = (here ? '<b>📍 أنت هنا</b>' : '') + alerts.map(a => `<div>${a}</div>`).join('');
      const R = this.rows[lv];
      const hasDanger = alerts.some(a => a.includes('⚠️') || a.includes('🏃') || a.includes('🆘') || a.includes('📣') || a.includes('👔'));
      const key = html + here + hasDanger;
      if (key !== R.last) {
        R.last = key;
        R.info.innerHTML = html || '<span class="fh-calm">هادئ ✅</span>';
        R.row.classList.toggle('here', here);
        R.row.classList.toggle('alert', hasDanger);
      }
    }
  }
}
