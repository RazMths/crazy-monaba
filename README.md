# جنون المناوبة — Vite

npm install
npm run dev      # تطوير
npm run build    # ينتج dist/ (جاهز للرفع، base نسبي)

src/
  main.js                  نقطة الدخول
  core/                    utils, AudioEngine, ParticleSystem, Renderer25D, GameEngine
  world/                   Door, WorldMap, ClassroomController   (هنا ندخل الطابق الثاني والدرج)
  entities/                Teacher, Student, Principal
  phases/                  waves.js   (هنا ندخل الطابور والسلام الملكي وألعاب الحصص)
  ui/                      styles.css (الـ HTML في index.html)

## الطابقان
- الطابق 1: غرفة المعلمين، مكتب المدير، المطبخ، الحمام (المدير والقهوة وأجيال هنا).
- الطابق 2: الصف الثامن، الصف التاسع، مختبر الحاسوب (تبدأ المناوبة هنا).
- الدرج في وسط أسفل الممر؛ المشي فوقه ينقلك للطابق الآخر ومعك الطلاب الملتصقون بك.
- الطلاب الهاربون ينزلون للمطبخ/الحمام عبر الدرج؛ أعدهم للصف الصحيح في الطابق 2.
- مؤشر الطوابق (src/ui/FloorHUD.js) يعرض الضجة والطلاب الهاربين وتنبيه أجيال/المدير لكل طابق.
- الاختبار الآلي: node tests/floors.sim.mjs
