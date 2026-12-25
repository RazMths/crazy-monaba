import { clamp } from '../core/utils.js';
import { Door } from './Door.js';

/* =========================================================================
 * 3. WORLD MAP (2-Floor School Floor Plan, Enterable Rooms & Wall Physics)
 *    Floor 1: الصف السادس، المقصف المدرسي (أ. يزن)، الصف الخامس، المستودع، الصف السابع، باب الدخول
 *    Floor 2: الطابق الأصلي كاملاً (الثامن، المعلمين، المدير، الحمام، المطبخ، المختبر، التاسع)
 * ========================================================================= */
export class WorldMap {
  constructor() {
    this.width = 1040;
    this.height = 700;
    this.wallDepth = 22;
    this.wallThick = 10;

    this.corridor = { id: 'corridor', x: 330, y: 145, w: 380, h: 525 };

    this.rooms = {
      // ==================== الطابق الأول (Level 1) ====================
      blocked1: {
        id: 'blocked1', level: 1, name: '', type: 'blocked',
        x: 30, y: 30, w: 300, h: 115,
        floor: '#24342d', tileTint: 'rgba(255,255,255,0.04)', accent: '#475569',
        doorCfg: null
      },
      class6: {
        id: 'class6', level: 1, name: 'الصف السادس', type: 'classroom',
        x: 30, y: 145, w: 300, h: 525,
        floor: '#e0f2fe', tileTint: 'rgba(14,165,233,0.08)', accent: '#0ea5e9',
        teacherPos: { x: 96, y: 575 },
        boardPos: { x: 180, y: 650 },
        desks: [
          { x: 112, y: 205 }, { x: 232, y: 205 },
          { x: 112, y: 268 }, { x: 232, y: 268 },
          { x: 112, y: 331 }, { x: 232, y: 331 },
          { x: 112, y: 394 }, { x: 232, y: 394 },
          { x: 112, y: 457 }, { x: 232, y: 457 },
          { x: 185, y: 520 }, { x: 255, y: 520 }
        ],
        doorCfg: {
          roomId: 'class6', x: 330, y: 610, orientation: 'vertical', swingDir: -1,
          corridorPoint: { x: 372, y: 610 }, insidePoint: { x: 278, y: 610 }
        }
      },
      canteen: {
        id: 'canteen', level: 1, name: 'المقصف المدرسي', type: 'canteen',
        x: 330, y: 30, w: 380, h: 115,
        floor: '#fef3c7', tileTint: 'rgba(217,119,6,0.09)', accent: '#d97706',
        yazanPos: { x: 448, y: 94 },
        foodCounter: { x: 525, y: 56, w: 130, h: 42 },
        playSpots: [{ x: 405, y: 112 }, { x: 560, y: 116 }, { x: 645, y: 112 }],
        doorCfg: {
          roomId: 'canteen', x: 520, y: 145, orientation: 'horizontal', swingDir: -1,
          corridorPoint: { x: 520, y: 188 }, insidePoint: { x: 520, y: 108 }
        }
      },
      class5: {
        id: 'class5', level: 1, name: 'الصف الخامس', type: 'classroom',
        x: 710, y: 30, w: 300, h: 245,
        floor: '#fce7f3', tileTint: 'rgba(236,72,153,0.08)', accent: '#ec4899',
        teacherPos: { x: 754, y: 90 },
        desks: [
          { x: 798, y: 92 },  { x: 854, y: 92 },  { x: 910, y: 92 },  { x: 966, y: 92 },
          { x: 798, y: 144 }, { x: 854, y: 144 }, { x: 910, y: 144 }, { x: 966, y: 144 },
          { x: 798, y: 196 }, { x: 854, y: 196 }, { x: 910, y: 196 }, { x: 966, y: 196 }
        ],
        doorCfg: {
          roomId: 'class5', x: 710, y: 185, orientation: 'vertical', swingDir: 1,
          corridorPoint: { x: 668, y: 185 }, insidePoint: { x: 762, y: 185 }
        }
      },
      storage: {
        id: 'storage', level: 1, name: 'المستودع', type: 'distraction',
        x: 710, y: 275, w: 300, h: 155,
        floor: '#ede9e3', tileTint: 'rgba(120,113,108,0.1)', accent: '#78716c',
        playSpots: [{ x: 785, y: 345 }, { x: 830, y: 385 }, { x: 785, y: 392 }],
        doorCfg: {
          roomId: 'storage', x: 710, y: 352, orientation: 'vertical', swingDir: 1,
          corridorPoint: { x: 668, y: 352 }, insidePoint: { x: 762, y: 352 }
        }
      },
      class7: {
        id: 'class7', level: 1, name: 'الصف السابع', type: 'classroom',
        x: 710, y: 430, w: 300, h: 240,
        floor: '#ffedd5', tileTint: 'rgba(249,115,22,0.08)', accent: '#f97316',
        teacherPos: { x: 754, y: 618 },
        desks: [
          { x: 798, y: 492 }, { x: 854, y: 492 }, { x: 910, y: 492 }, { x: 966, y: 492 },
          { x: 798, y: 544 }, { x: 854, y: 544 }, { x: 910, y: 544 }, { x: 966, y: 544 },
          { x: 798, y: 596 }, { x: 854, y: 596 }, { x: 910, y: 596 }, { x: 966, y: 596 }
        ],
        doorCfg: {
          roomId: 'class7', x: 710, y: 550, orientation: 'vertical', swingDir: 1,
          corridorPoint: { x: 668, y: 550 }, insidePoint: { x: 762, y: 550 }
        }
      },

      // ==================== الطابق الثاني (Level 2 — الطابق الأصلي) ====================
      class8: {
        id: 'class8', level: 2, name: 'الصف الثامن', type: 'classroom',
        x: 30, y: 30, w: 300, h: 210,
        floor: '#e6f1fc', tileTint: 'rgba(59,130,246,0.08)', accent: '#3b82f6',
        teacherPos: { x: 282, y: 88 },
        desks: [
          { x: 68, y: 82 },  { x: 122, y: 82 },  { x: 176, y: 82 },  { x: 230, y: 82 },
          { x: 68, y: 126 }, { x: 122, y: 126 }, { x: 176, y: 126 }, { x: 230, y: 126 },
          { x: 68, y: 170 }, { x: 122, y: 170 }, { x: 176, y: 170 }, { x: 230, y: 170 }
        ],
        doorCfg: {
          roomId: 'class8', x: 330, y: 192, orientation: 'vertical', swingDir: -1,
          corridorPoint: { x: 372, y: 192 }, insidePoint: { x: 278, y: 192 }
        }
      },
      teachers: {
        id: 'teachers', level: 2, name: 'غرفة المعلمين', type: 'support',
        x: 30, y: 240, w: 300, h: 205,
        floor: '#f7ebd9', tileTint: 'rgba(180,83,9,0.08)', accent: '#b45309',
        coffeePos: { x: 180, y: 342 },
        doorCfg: {
          roomId: 'teachers', x: 330, y: 342, orientation: 'vertical', swingDir: -1,
          corridorPoint: { x: 372, y: 342 }, insidePoint: { x: 278, y: 342 }
        }
      },
      principal: {
        id: 'principal', level: 2, name: 'مكتب المدير', type: 'principal',
        x: 30, y: 445, w: 300, h: 225,
        floor: '#efe8f8', tileTint: 'rgba(139,92,246,0.07)', accent: '#7c3aed',
        homePos: { x: 205, y: 545 },
        doorCfg: {
          roomId: 'principal', x: 330, y: 558, orientation: 'vertical', swingDir: -1,
          corridorPoint: { x: 374, y: 558 }, insidePoint: { x: 278, y: 558 }
        }
      },
      bathroom: {
        id: 'bathroom', level: 2, name: 'الحمام', type: 'distraction',
        x: 330, y: 30, w: 380, h: 115,
        floor: '#dcf4f8', tileTint: 'rgba(6,182,212,0.1)', accent: '#06b6d4',
        playSpots: [{ x: 430, y: 95 }, { x: 520, y: 95 }, { x: 615, y: 95 }],
        doorCfg: {
          roomId: 'bathroom', x: 520, y: 145, orientation: 'horizontal', swingDir: -1,
          corridorPoint: { x: 520, y: 188 }, insidePoint: { x: 520, y: 105 }
        }
      },
      kitchen: {
        id: 'kitchen', level: 2, name: 'المطبخ', type: 'distraction',
        x: 710, y: 30, w: 300, h: 205,
        floor: '#fef0df', tileTint: 'rgba(249,115,22,0.08)', accent: '#f97316',
        playSpots: [{ x: 805, y: 102 }, { x: 855, y: 155 }, { x: 780, y: 178 }],
        surpriseSpots: [
          { x: 785, y: 102 }, { x: 855, y: 108 },
          { x: 800, y: 162 }, { x: 865, y: 176 }
        ],
        doorCfg: {
          roomId: 'kitchen', x: 710, y: 190, orientation: 'vertical', swingDir: 1,
          corridorPoint: { x: 668, y: 190 }, insidePoint: { x: 762, y: 190 }
        }
      },
      lab: {
        id: 'lab', level: 2, name: 'مختبر الحاسوب', type: 'classroom',
        x: 710, y: 235, w: 300, h: 210,
        floor: '#eef2ff', tileTint: 'rgba(99,102,241,0.08)', accent: '#6366f1',
        teacherPos: { x: 752, y: 398 },
        desks: [
          { x: 808, y: 288 }, { x: 862, y: 288 }, { x: 916, y: 288 }, { x: 970, y: 288 },
          { x: 808, y: 332 }, { x: 862, y: 332 }, { x: 916, y: 332 }, { x: 970, y: 332 },
          { x: 808, y: 376 }, { x: 862, y: 376 }, { x: 916, y: 376 }, { x: 970, y: 376 }
        ],
        doorCfg: {
          roomId: 'lab', x: 710, y: 340, orientation: 'vertical', swingDir: 1,
          corridorPoint: { x: 668, y: 340 }, insidePoint: { x: 762, y: 340 }
        }
      },
      class9: {
        id: 'class9', level: 2, name: 'الصف التاسع', type: 'classroom',
        x: 710, y: 445, w: 300, h: 225,
        floor: '#e2f8ee', tileTint: 'rgba(16,185,129,0.08)', accent: '#10b981',
        teacherPos: { x: 752, y: 618 },
        desks: [
          { x: 808, y: 500 }, { x: 862, y: 500 }, { x: 916, y: 500 }, { x: 970, y: 500 },
          { x: 808, y: 544 }, { x: 862, y: 544 }, { x: 916, y: 544 }, { x: 970, y: 544 },
          { x: 808, y: 588 }, { x: 862, y: 588 }, { x: 916, y: 588 }, { x: 970, y: 588 }
        ],
        doorCfg: {
          roomId: 'class9', x: 710, y: 555, orientation: 'vertical', swingDir: 1,
          corridorPoint: { x: 668, y: 555 }, insidePoint: { x: 762, y: 555 }
        }
      }
    };

    this.doors = {};
    for (const key of Object.keys(this.rooms)) {
      if (this.rooms[key].doorCfg) {
        this.doors[key] = new Door(this.rooms[key].doorCfg);
      }
    }

    // الدرج أسفل الممر وفوق باب الدخول
    this.stairs = { x: 654, y: 632, w: 84, h: 46 };
    this.wallsByLevel = { 1: this.buildWalls(1), 2: this.buildWalls(2) };
    this.walls = this.wallsByLevel[1];
  }

  stairExit() {
    return { x: 586, y: 626 };
  }

  buildWalls(level = 1) {
    const t = this.wallThick;
    const h = t / 2;
    const walls = [
      { x: 25, y: 25, w: 990, h: t },
      { x: 25, y: 665, w: 990, h: t },
      { x: 25, y: 25, w: t, h: 650 },
      { x: 1005, y: 25, w: t, h: 650 }
    ];

    const addVerticalWallWithDoor = (wallX, yStart, yEnd, doorY, gap = 68) => {
      if (doorY === null) { walls.push({ x: wallX - h, y: yStart, w: t, h: yEnd - yStart }); return; }
      const gTop = doorY - gap / 2;
      const gBot = doorY + gap / 2;
      if (gTop > yStart) walls.push({ x: wallX - h, y: yStart, w: t, h: gTop - yStart });
      if (yEnd > gBot) walls.push({ x: wallX - h, y: gBot, w: t, h: yEnd - gBot });
    };

    const addHorizontalWallWithDoor = (wallY, xStart, xEnd, doorX, gap = 68) => {
      if (doorX === null) { walls.push({ x: xStart, y: wallY - h, w: xEnd - xStart, h: t }); return; }
      const gLeft = doorX - gap / 2;
      const gRight = doorX + gap / 2;
      if (gLeft > xStart) walls.push({ x: xStart, y: wallY - h, w: gLeft - xStart, h: t });
      if (xEnd > gRight) walls.push({ x: gRight, y: wallY - h, w: xEnd - gRight, h: t });
    };

    if (level === 1) {
      // يسار: منطقة مغلقة أعلى اليسار + الصف السادس
      walls.push({ x: 30, y: 145 - h, w: 300, h: t });
      addVerticalWallWithDoor(330, 30, 145, null);
      addVerticalWallWithDoor(330, 145, 670, 610);

      // وسط: المقصف المدرسي
      addHorizontalWallWithDoor(145, 330, 710, 520, 86);

      // يمين: الصف الخامس + المستودع + الصف السابع
      walls.push({ x: 710, y: 275 - h, w: 300, h: t });
      walls.push({ x: 710, y: 430 - h, w: 300, h: t });
      addVerticalWallWithDoor(710, 30, 275, 185);
      addVerticalWallWithDoor(710, 275, 430, 352);
      addVerticalWallWithDoor(710, 430, 670, 550);
    } else {
      // الطابق الثاني (التصميم الأصلي)
      walls.push({ x: 30, y: 240 - h, w: 300, h: t });
      walls.push({ x: 30, y: 445 - h, w: 300, h: t });
      walls.push({ x: 710, y: 235 - h, w: 300, h: t });
      walls.push({ x: 710, y: 445 - h, w: 300, h: t });

      addVerticalWallWithDoor(330, 30, 240, 192);
      addVerticalWallWithDoor(330, 240, 445, 342);
      addVerticalWallWithDoor(330, 445, 670, 558);

      addHorizontalWallWithDoor(145, 330, 710, 520);

      addVerticalWallWithDoor(710, 30, 235, 190);
      addVerticalWallWithDoor(710, 235, 445, 340);
      addVerticalWallWithDoor(710, 445, 670, 555);
    }

    return walls;
  }

  resolveCollision(entity) {
    const r = entity.radius;
    for (let iter = 0; iter < 2; iter++) {
      for (const w of (this.wallsByLevel[entity.level || 1] || this.walls)) {
        const nearestX = clamp(entity.x, w.x, w.x + w.w);
        const nearestY = clamp(entity.y, w.y, w.y + w.h);
        const dx = entity.x - nearestX;
        const dy = entity.y - nearestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < r * r) {
          const d = Math.sqrt(distSq);
          if (d > 0.0001) {
            const overlap = r - d;
            entity.x += (dx / d) * overlap;
            entity.y += (dy / d) * overlap;
          } else {
            entity.y += r;
          }
        }
      }
    }
    entity.x = clamp(entity.x, 38 + r, this.width - 38 - r);
    entity.y = clamp(entity.y, 44 + r, this.height - 38 - r);
  }

  getZoneAt(x, y, level = 1) {
    for (const key of Object.keys(this.rooms)) {
      const r = this.rooms[key];
      if (r.level !== level) continue;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return key;
      }
    }
    return 'corridor';
  }
}
