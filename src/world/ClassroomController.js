import { clamp, lerp } from '../core/utils.js';

/* =========================================================================
 * 5. CLASSROOM CONTROLLER
 * ========================================================================= */
export class ClassroomController {
  constructor(roomData) {
    this.data = roomData;
    this.noise = 12 + Math.random() * 16;
    this.maxStudents = roomData.desks.length;
    this.seatedMask = new Array(this.maxStudents).fill(true);
    this.flashTimer = 0;
    this.playItems = [];
    this.playSpawnTimer = 1.2;
    this.playBubble = null;
  }

  get insideCount() {
    return this.seatedMask.filter(Boolean).length;
  }

  updatePlay(dt, teacherInside, audio) {
    for (let i = this.playItems.length - 1; i >= 0; i--) {
      const item = this.playItems[i];
      item.t += dt * item.speed;
      if (item.t >= 1) this.playItems.splice(i, 1);
    }

    if (this.playBubble) {
      this.playBubble.timer -= dt;
      if (this.playBubble.timer <= 0) this.playBubble = null;
    }

    if (teacherInside || this.noise < 42 || this.insideCount < 2) {
      if (teacherInside) this.playBubble = null;
      return;
    }

    this.playSpawnTimer -= dt;
    if (this.playSpawnTimer <= 0) {
      const occupied = this.seatedMask
        .map((occ, idx) => (occ ? idx : -1))
        .filter(i => i !== -1);

      if (occupied.length >= 2) {
        const fromIdx = occupied[Math.floor(Math.random() * occupied.length)];
        let toIdx = occupied[Math.floor(Math.random() * occupied.length)];
        if (toIdx === fromIdx) toIdx = occupied[(occupied.indexOf(fromIdx) + 1) % occupied.length];

        const fromDesk = this.data.desks[fromIdx];
        const toDesk = this.data.desks[toIdx];
        const types = ['plane', 'paper', 'ball'];
        const kind = types[Math.floor(Math.random() * types.length)];

        this.playItems.push({
          x1: fromDesk.x, y1: fromDesk.y - 16,
          x2: toDesk.x, y2: toDesk.y - 16,
          t: 0,
          speed: 0.95 + Math.random() * 0.45,
          arc: 22 + Math.random() * 14,
          kind
        });

        if (audio && Math.random() < 0.65) audio.playClassroomPlay();

        if (!this.playBubble && Math.random() < 0.55) {
          const lines = ['امسك الطيارة! ✈️', 'شوت! ⚽', 'هات الورقة! 📄', 'الأستاذ مش هون! 😄', 'يلا نلعب!'];
          this.playBubble = {
            x: fromDesk.x,
            y: fromDesk.y - 34,
            text: lines[Math.floor(Math.random() * lines.length)],
            timer: 1.8
          };
        }
      }

      const intensity = clamp((this.noise - 40) / 60, 0, 1);
      this.playSpawnTimer = lerp(2.1, 0.75, intensity);
    }
  }

  popSeatedStudent() {
    const occupied = this.seatedMask
      .map((occ, idx) => (occ ? idx : -1))
      .filter(i => i !== -1);
    if (occupied.length === 0) return -1;
    const pick = occupied[Math.floor(Math.random() * occupied.length)];
    this.seatedMask[pick] = false;
    return pick;
  }

  seatStudent(preferredIdx) {
    if (preferredIdx >= 0 && !this.seatedMask[preferredIdx]) {
      this.seatedMask[preferredIdx] = true;
    } else {
      const free = this.seatedMask.findIndex(o => !o);
      if (free !== -1) this.seatedMask[free] = true;
    }
    this.noise = Math.max(0, this.noise - 15);
    this.flashTimer = 0.55;
  }
}
