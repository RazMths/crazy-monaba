import { WorldMap } from '../src/world/WorldMap.js';
import { Student } from '../src/entities/Student.js';
import { Teacher } from '../src/entities/Teacher.js';
import { Principal } from '../src/entities/Principal.js';
import { AssistantTeacher } from '../src/entities/AssistantTeacher.js';
import { ParticleSystem } from '../src/core/ParticleSystem.js';
import { ClassroomController } from '../src/world/ClassroomController.js';
import { Renderer25D } from '../src/core/Renderer25D.js';
import { WAVES } from '../src/phases/waves.js';
import { AssemblyPhase } from '../src/phases/AssemblyPhase.js';

const world = new WorldMap();
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exitCode = 1; } else console.log('ok  :', m); };

// 1) الجدران والأبواب تحترم الطابقين
const door6Y = world.rooms.class6.doorCfg.y;
const gapOpen = (lv, wallX, y) => !world.wallsByLevel[lv].some(w => w.x < wallX && w.x + w.w > wallX && w.y <= y && w.y + w.h >= y);
ok(gapOpen(1, 330, door6Y) && !gapOpen(2, 330, door6Y), 'باب الصف السادس مفتوح في الطابق 1 فقط');
ok(gapOpen(2, 330, world.rooms.class8.doorCfg.y) && !gapOpen(1, 330, world.rooms.class8.doorCfg.y), 'باب الصف الثامن مفتوح في الطابق 2 فقط');

// 2) getZoneAt يميز بين الطابق الأول (المخطط الجديد) والطابق الثاني (الطابق الأصلي)
ok(world.getZoneAt(150, 300, 1) === 'class6', 'الطابق 1: الصف السادس على اليسار');
ok(world.getZoneAt(520, 80, 1) === 'canteen', 'الطابق 1: المقصف المدرسي في الأعلى');
ok(world.getZoneAt(800, 150, 1) === 'class5', 'الطابق 1: الصف الخامس أعلى اليمين');
ok(world.getZoneAt(800, 350, 1) === 'storage', 'الطابق 1: المستودع وسط اليمين');
ok(world.getZoneAt(800, 550, 1) === 'class7', 'الطابق 1: الصف السابع أسفل اليمين');

ok(world.getZoneAt(150, 100, 2) === 'class8', 'الطابق 2: الصف الثامن في مكانه الأصلي');
ok(world.getZoneAt(150, 340, 2) === 'teachers', 'الطابق 2: غرفة المعلمين في مكانها الأصلي');
ok(world.getZoneAt(150, 540, 2) === 'principal', 'الطابق 2: مكتب المدير في مكانه الأصلي');
ok(world.getZoneAt(520, 80, 2) === 'bathroom', 'الطابق 2: الحمام في مكانه الأصلي');
ok(world.getZoneAt(800, 120, 2) === 'kitchen', 'الطابق 2: المطبخ في مكانه الأصلي');
ok(world.getZoneAt(800, 340, 2) === 'lab', 'الطابق 2: مختبر الحاسوب في مكانه الأصلي');
ok(world.getZoneAt(800, 550, 2) === 'class9', 'الطابق 2: الصف التاسع في مكانه الأصلي');

// 3) طالب يهرب من الطابق الأول إلى المقصف/المستودع أو يصعد للطابق الثاني
const wave = { ...WAVES[0], distractionChance: 1, studentSpeed: 190 };
const t = new Teacher(); t.x = 900; t.y = 640; t.level = 1;
const p = new ParticleSystem();
let inDistractionRoom = false;
const st = new Student('class6', 0, 112, 205, world, wave, false, false);
ok(st.level === 1, 'طالب الصف السادس يبدأ في الطابق 1');
for (let i = 0; i < 4000; i++) {
  st.update(1 / 60, t, [st], world, wave, p);
  if (['canteen', 'storage', 'bathroom', 'kitchen'].includes(world.getZoneAt(st.x, st.y, st.level))) {
    inDistractionRoom = true;
  }
}
ok(inDistractionRoom, 'الطالب وصل إلى غرفة التشتت (المقصف/المستودع/الحمام/المطبخ)');

// 4) مفاجأة المطبخ تبدأ في الطابق 2 (حيث المطبخ)
const ks = new Student('lab', 0, 785, 102, world, wave, false, true);
ok(ks.level === 2, 'طالب مفاجأة المطبخ في الطابق 2');

// 5) الرسم على كانفس وهمي لكل طابق
const ctx = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 50 }) : /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
const classroomIds = Object.keys(world.rooms).filter(id => world.rooms[id].type === 'classroom');
const classrooms = Object.fromEntries(classroomIds.map(id => [id, new ClassroomController(world.rooms[id])]));
const principal = new Principal(world);
const assistant = new AssistantTeacher(world, 'easy');
ok(assistant.active && assistant.level === 2, 'أستاذ أحمد يعمل في الطابق 2 في الوضع السهل');
assistant.setDifficulty('hard');
ok(!assistant.active, 'أستاذ أحمد يغيب في الوضع الصعب');
assistant.setDifficulty('normal');
ok(assistant.active, 'أستاذ أحمد يعمل في الطابق 2 في الوضع المتوسط');
const engine = {
  teacher: t, students: [st, ks], principal, assistant, classrooms, particles: p, chaosDangerTimer: 0,
  settings: { cam3d: true, showAura: true }, cam3d: { focusX: 520, focusY: 350, tiltX: 0, tiltY: 0, panX: 0, panY: 0 },
  ajyalTask: { active: true, x: 200, y: 340, timeLeft: 10, maxTime: 16, workProgress: 0, workDuration: 2.5, thanksTimer: 0 },
  hamzaChat: { lineIdx: 0, timer: 1 }, hamzaLines: ['x'],
  yazanChat: { lineIdx: 0, timer: 1 }, yazanLines: ['x'],
  teacherChat: { text: 'x', showTimer: 1, speakerIdx: 0 }, teacherChatLines: ['x'],
  coffeeReady: true, waveIndex: 0
};
const r = new Renderer25D(ctx, world);
globalThis.performance ??= { now: () => 0 };
for (const lv of [1, 2]) {
  t.level = lv;
  try {
    r.draw(engine);
    ok(true, `رسم الطابق ${lv} بدون أخطاء`);
  } catch (e) {
    ok(false, `رسم الطابق ${lv}: ${e.message}`);
  }
}

// 6) اختبار المرحلة الثانية (الطابور والسلام الملكي)
const mockAudio = { playStudentEscape(){}, playReturnChime(){}, playStarPop(){}, playBoing(){}, playApplause(){}, playAnthemNote(){}, playAjyalCall(){}, playAjyalSuccess(){}, playCalmShhh(){}, playWaveFanfare(){} };
const asmEngine = { world, particles: p, audio: mockAudio, settings: { difficulty: 'normal', cam3d: true }, keys: {}, touchInput: { x: 0, y: 0, bypass: false }, getInput: () => ({ x: 0, y: 0 }), wavePaused: false, chaosDangerTimer: 0, showToast(){}, endGame(){} };
const asm = new AssemblyPhase(asmEngine);
try {
  asm.draw(ctx, r);
  ok(asm.students.length === 30, 'المرحلة الثانية: 30 طالب في 6 طوابير وتُرسَم بدون أخطاء');
} catch (e) {
  ok(false, `رسم المرحلة الثانية: ${e.message}`);
}
