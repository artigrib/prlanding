# CAD → MJCF: модель с суставами для общего движка

Общий инструмент областей F1–F3 (`docs/pipeline/PLAN.md`, раздел 6). Из CAD автора и файла правил
`tools/robots-cad/<id>-joints.json` конвертер `cad2mjcf.py` собирает папку `sim/models/<id>/` по контракту
`docs/pipeline/sim-models.md`. Модель не правится руками: всё, что отличает робота, лежит в файле правил.

```
pip install -r tools/robots-cad/requirements-sim.txt
git clone <репозиторий автора> /tmp/src && git -C /tmp/src checkout <commit из правил>

# 1. посмотреть детали: материал, звено, габариты в координатах CAD
python3 tools/robots-cad/cad2mjcf.py tools/robots-cad/<id>-joints.json --src /tmp/src --inspect

# 2. собрать sim/models/<id>/ (robot.xml, meshes/*.msh, visual.glb, meta.json, NOTICE.txt, LICENSE)
python3 tools/robots-cad/cad2mjcf.py tools/robots-cad/<id>-joints.json --src /tmp/src

# 3. добавить столкновения звеньев между собой (повторять после каждой сборки; см. «Столкновения звеньев»)
pip install -r tools/robots-cad/requirements-collide.txt
python3 tools/robots-cad/collide.py <id>

# 4. проверить браузерной сборкой MuJoCo: контракт, поза, суставы, демонстрация с контактами
node tools/robots-cad/check-model.mjs sim/models/<id>
```

Потом `<id>` в `sim/models/index.json`, `node --test tests/sim-models.test.mjs` и `node tests/sim-robot-e2e.cjs`.

## Что делает конвертер

1. Читает каждый файл из `source.files` (STEP-сборка или деталь через cadquery-ocp, STL) в его мировом
   положении. Путь детали — `<имя файла>/<сборка>/.../<деталь>`; по нему работают все регулярные выражения правил.
   Повторяющийся путь (одинаковые экземпляры: колёса, сервы ног) получает `#2`, `#3`… в порядке чтения.
   Или `source.urdf`: URDF (или простой `.xacro`: свойства и `${…}`), экспортированный автором из своего CAD
   (меши STL, Collada/OBJ через trimesh): звенья, суставы, пределы, `mimic` и массы/инерции берутся из него
   (`"inertia": "cad"` — оценить по мешам, если массы в URDF заглушки; `"urdf_skip_inertial": "<regex>"` — не брать инерции
   подходящих звеньев URDF, если заглушки только они), правила только дополняют. Звено `world`
   становится `base`.
2. Убирает детали из `drop` и с материалом `drop`, назначает материал и звено (первое совпадение по порядку).
   Деталь без звена — ошибка (или `rest`: звено для всех остальных).
3. Переводит координаты: `up` (ось «вверх» в CAD) → z MuJoCo, `units` → метры, `yaw` — поворот вокруг вертикали.
   Начало координат — на полу под центром корневого звена (или `origin`).
4. Звено = тело MJCF. Система тела — в точке сустава, оси параллельны мировым в позе CAD: поза CAD — это `qpos = 0`.
5. Масса и инерция каждого звена — из объёма деталей (замкнутая сетка, иначе её выпуклая оболочка) и материала,
   или из явной массы в `masses`. Печатные детали (`print`, `accent`, `rubber`) считаются как напечатанные: стенки
   1,6 мм по поверхности сплошные, остальное — 20 % заполнения; остальные материалы — сплошные.
6. Сетки: одна на звено и материал, упрощённая до бюджета `mesh.faces` (или `faces` у звена), формат `.msh`.
   Видимые геомы — группа 2 без контактов; те же сетки группой 3 — столкновения (выпуклые оболочки) с полом и
   предметами, звенья между собой не сталкиваются (как у SO-101; исключения — `exclude`).
   То, что видит посетитель, — отдельный `visual.glb`: те же сетки под теми же именами, но из полного CAD.
   STEP и FreeCAD для него тесселируются мельче, нормали считаются до упрощения, упрощение ограничено ошибкой
   (0,1–0,4 % размера сетки), упаковка meshopt (`npx gltfpack`, нужен node). Цель 900 КБ, жёсткий предел 1,5 МБ.
   На физику файл не влияет. `--no-visual` пропускает его, но без него модель не пройдёт `tests/sim-visual.test.mjs`.
7. Приводы: position-актуатор на каждый сустав с `servo` из `servos.json` (момент → `forcerange`, `kp`;
   `kv`, `damping`, `armature`, `frictionloss` → сустав). Сустав с `follow` повторяет другой через equality
   (вторая губка, связанные фаланги) и не показывается на панели. Сустав с `"passive": true` (свободное колесо,
   балансир, ось ровера, поворотный ролик) — без привода и не на панели, с `damping`/`frictionloss` из правил.
   На S2/S3 у каждого сустава должно быть одно из `servo`, `follow`, `passive`.
8. Пишет keyframe `home` (поза `home` суставов), `meta.json` (подписи, группы, вид, цвет печати), `NOTICE.txt`
   и копирует `LICENSE` из источника.

## Файл правил `<id>-joints.json`

```jsonc
{
  "id": "koch", "level": "S2",
  "name": { "cs": "Koch v1.1", "en": "Koch v1.1" },
  "source": {
    "url": "https://github.com/jess-moss/koch-v1-1", "commit": "…",
    "authors": "Jess Moss, Hugging Face (after Alexander Koch)", "license": "Apache-2.0",
    "license_file": "LICENSE", "modified": "2026-12-18",
    "files": ["hardware/follower/STEP/Follower_Arm.STEP",            // путь от корня checkout
              { "file": "x.zip", "member": "Base.step" },             // файл внутри архива
              { "assembly": "hardware/STEP/Arm.STEP" },              // сборка SolidWorks с внешними файлами деталей
              { "file": "part.stl", "translate": [0, 0, 10], "rotate": [[0, 0, 1], 90] }],
    "up": "z", "units": "mm", "yaw": 0,
    "notice": ["строки NOTICE от автора, если лицензия их требует"], "changes": "что ещё изменено"
  },
  "drop": ["screw|nut|washer"],                         // детали, которых нет в модели
  // Любой шаблон (drop, materials, masses, links.parts, pos.part) — регулярка по пути или область:
  //   { "part": "Buggy wheel", "box": [[-999, 0, -999], [999, 999, 999]] }  — центр габарита детали внутри box (CAD)
  "materials": [["XL430|XL330|servo", "servo"], ["TPU", "rubber"]], "default": "print",
  "masses": [["XL430_W250", 0.0577]],                   // кг на экземпляр детали
  "links": [                                            // порядок важен: первое совпадение
    { "name": "base", "parts": ["Base", "Servo_1"] },
    { "name": "shoulder", "parts": ["Shoulder_Rotation"], "faces": 4000 }
  ],
  "joints": [{
    "name": "shoulder_pan", "parent": "base", "child": "shoulder",
    "type": "hinge",                                    // или slide
    "axis": [0, 0, 1],                                  // в координатах CAD
    "pos": [0, 0, 52.5],                                // точка на оси, CAD; или по детали:
    // "pos": { "part": "XL430.*#1/Horn", "at": "center" | "min" | "max" | ["center", "max", "center"], "offset": [0, 0, 0] },
    "range": [-150, 150],                               // градусы (slide: единицы CAD)
    // "reverse": true — положительный угол в другую сторону; "shift": [x, y, z] — сдвинуть точку на оси (единицы CAD)
    "home": 0, "servo": "xl430",                        // пресет из servos.json; "torque", "kp", … переопределяют
    "label": { "cs": "Otočení základny", "en": "Base rotation" }, "group": "arm", "grip": false
    // "follow": { "joint": "gripper", "ratio": -1, "offset": 0 }  — без привода, повторяет другой сустав
    // "passive": true, "damping": 0.01, "frictionloss": 0.001        — без привода (колесо, балансир)
    // "wheel": "left" | "right" | "<id>" (не left/right — только с omni), "torque": 1, "kv": 1                 — ведущее колесо: velocity-привод, в meta.drive
    // "omni": true | {"radius": мм}                                  — омни-колесо: ось ведущая, с полом касается капсула
    //                                                                вдоль оси: держит по ходу, скользит вбок ("slide": 0.01);
    //                                                                в meta.drive.omni:
    //                                                                {actuator, dir: [x, y] (ось × верх), pos: [x, y] от корня}
    // "steer": true (+ "servo")                                         — рулевой сустав: в meta.drive.steer, не на панели
  }],
  "groups": [{ "id": "arm", "label": { "cs": "Ruka", "en": "Arm" } }],
  "view": { "target": [0, 0, 0.12], "distance": 0.8, "azimuth": 140, "elevation": 25 },
  "mesh": { "faces": 3000, "tol": 0.2, "ang": 0.4 },  // бюджет граней на звено, точность тесселяции (CAD)
  "primitives": [{ "name": "m5stack", "link": "head", "type": "box", "center": [0, 0, 60], "size": [54, 54, 16],
                   "material": "accent", "mass": 0.05 }],  // покупная деталь, которой нет в CAD: box или cylinder
                                                        // ("radius", "length", "axis"); в NOTICE — как упрощённая замена
  "exclude": [["link_a", "link_b"]],                    // пары, которые не сталкиваются никогда; обычно не нужен (collide.py)
  "shift": [["_wheel/", [0, 0, -0.0085]]],              // сдвинуть детали, которые автор поставил неточно (единицы CAD)
  "glide": ["collision\\d+_sphere"],                    // деталь из urdf_collision — шариковая опора: скользит по полу
  "free": null,                                         // { "height": 0.05 } — свободное тело (мобильные, F2)
  "drive": { "speed": 12, "steer_max": 30 }             // скорость колёс, рад/с; предел руля, ° (по умолчанию из range)
  // "view": { …, "follow": "chassis" } — камера следует за телом
}
```

У `passive` (свободное колесо) `range` можно не задавать: крутится без конца. Широкий предел вроде ±36000° — упор.

## Столкновения звеньев

`cad2mjcf.py` сталкивает звенья только с полом и кубиком. `collide.py <id>` дописывает в `robot.xml` выпуклые куски
каждого звена (V-HACD по `visual.glb`, то есть по той форме, которую видно). Куски (`class="self"`, группа 4, биты 4)
встречают только друг друга, поэтому колёса, походка и захват кубика работают как раньше.

- Соседние звенья (общий сустав) перекрываются в шарнире и исключены: их останавливает `range`. Где кончается ход,
  показывает `collide.py --limits <id> [сустав]`: глубина перекрытия CAD по всему ходу, мм.
- Звенья, которые касаются в стартовой позе или связаны передачей, исключены целиком, но их далёкие друг от друга
  куски сталкиваются (`<pair>`).
- Корпусу, внутри которого ходят звенья, десяти кусков мало: `"pieces": 40` у звена в правилах (Sidekick).
  Стартовая поза не должна стоять на упоре: пары, которые касаются в ней, не сталкиваются.
- Куски грубее CAD: пара, которая чаще мешает там, где у CAD зазор, отбрасывается.

Проверка: `node --test tests/sim-collide.test.mjs`.

FreeCAD: `{"file": "car/Chassis.FCStd", "object": "Body071"}` (объект из Document.xml, его BREP). Собранный
одним файлом STL: `{"file": "car.stl", "split": true}` — каждая связная часть становится деталью `car/part_<n>`,
точные дубликаты берутся один раз. Для STEP, где весь робот — одна деталь (`otto-joints.json`), каждое тело
становится `<файл>/part_<n>` в порядке файла, дубликаты остаются.

Источник URDF (пример — `so102-joints.json`): `"source": {"urdf": "simulation/urdf/robot.urdf", …}`,
`"rename": {"link2_1": "upper_arm"}` переименовывает звенья, а `joints` дополняют суставы URDF по имени:
`{"urdf": "link1_to_link2", "name": "shoulder_lift", "servo": "sts3215", "torque": 4.9, "home": -21, "label": {…}}`.
Пределы и `home` у slide-суставов URDF — в метрах.
Сустав URDF `continuous` приходит без предела: колесу он не нужен, остальным — `range` из правил. Сустав `floating`/`planar` от корня
(`world` → шасси) отбрасывается: корнем становится его дочернее звено, а `free` в правилах даёт freejoint. Настоящий xacro (`pip install xacro`): `"xacro": {"args": {"collision": "simple"}, "packages": {"osr_gazebo":
"ROS/osr_gazebo"}}` в `source` — аргументы и папки пакетов для `$(find …)`; без него читается простой xacro.
Неподвижный сустав URDF можно сделать шарниром: `{"urdf": "pivot", "type": "hinge", "urdf_axis": [0, 1, 0], "range": […]}`
(ось — в системе сустава). Рулевой сустав с `"steer": -1` поворачивается против команды (`gear="-1"`). Примитивы URDF (`box`, `cylinder`, `sphere`) в `<visual>` становятся
деталями; у звена без `<visual>` деталями становятся примитивы его `<collision>` (колёса, коробки шасси).
`"urdf_collision": ["chassis"]` (имена звеньев URDF) добавляет звену с visual его примитивы `<collision>` только для
контакта. `"nocollide"` списком шаблонов деталей (`["raskogwheel"]`) оставляет детали видимыми без контакта (словарь
`{звено: true}` по-прежнему выключает контакт всего звена); у `primitives` флаг `"visual": false` — только контакт. Пути мешей:
`package://имя/…`, `package:///…` и `package://../…` ищутся рядом с URDF, в его `assets/` и на папку выше.

Источник MJCF авторов (пример — `hand-joints.json`, AmazingHand): `"source": {"mjcf": "…/robot.xml", …}`. Модель
берётся как есть (замкнутые рычажные механизмы, шаровые суставы, `equality`, массы и приводы авторов); конвертер
переводит меши в `.msh` с бюджетом `mesh.faces`, убирает меши по шаблонам `"drop": ["screw"]`, добавляет пол и
ставит модель `"place": {"pos": [x, y, z] (м), "euler": [град]}`. `joints` перечисляют управляемые суставы для
`meta.json` (`name` = имя сустава и привода в MJCF, `label`, `group`, `grip`).
Модель, разбитая авторами на файлы для `include` (пример — `orca-joints.json`): `"mjcf": ["options.xml", "hand.mjcf"]`
сливаются по порядку, `"body": "hand_body.xml"` — тела в worldbody, `"meshdir"` — папка, от которой считаются пути
мешей. Масштаб меша по умолчанию (`<default><mesh scale>`) вносится в вершины; `"regroup": {"1": 3}` переносит
геометрию столкновений в группу 3 (так её ждёт движок).

Как найти ось и точку сустава: `--inspect` печатает центр и размер каждой детали. Ось сустава — ось выходного
вала сервы: у серв в сборке есть отдельные детали вала/качалки (`Horn`, `Main Wheel`), их центр — хорошая точка
`pos` (`{"part": …, "at": "center"}`), а ось — та, вдоль которой деталь тоньше всего. Пределы — из документации
автора или по упорам в CAD; источник пределов пишется в описании PR модели.

## Проверки

- `tools/robots-cad/test_cad2mjcf.py` — синтетическая рука из STL и STEP: правила, массы и инерция против формул,
  кадры и суставы в MuJoCo (python), контракт в браузерной сборке. CI: `.github/workflows/robots-cad.yml`.
- `tools/robots-cad/check-model.mjs <папка>` — проверки `tests/sim-models.test.mjs` плюс 8 с демонстрации с
  контактами, без NaN; печатает массу, число тел и точность выхода каждого сустава на 25/75 % диапазона.
