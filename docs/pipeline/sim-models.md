# Модели симуляции и общий движок

Область E пайплайны (`pipeline/PLAN.md`, раздел 6). Здесь описан контракт модели робота в `sim/models/<id>/`
и то, как её открывает общий движок `sim/core/` на странице `/sim/robot/?id=<id>`.

## Как добавить модель

1. Папка `sim/models/<id>/`, где `<id>` — id робота из `data/robots/_order.json`.
2. В ней `meta.json` (контракт ниже), MJCF (обычно `robot.xml`), меши, `NOTICE.txt` и текст лицензии (`LICENSE`).
3. Добавить `<id>` в `sim/models/index.json`.
4. Проверить:
   ```
   node --test tests/sim-models.test.mjs tests/sim-core.test.mjs   # контракт, компиляция MuJoCo, суставы
   node tests/sim-robot-e2e.cjs                                     # страница в браузере (Playwright)
   ```
   и открыть `python3 -m http.server` → `http://127.0.0.1:8000/sim/robot/?id=<id>`.

Код движка менять не нужно: всё, что отличает робота, лежит в `meta.json`.

Модели роботов каталога строятся из CAD автора конвертером `tools/robots-cad/cad2mjcf.py` по файлу правил
`tools/robots-cad/<id>-joints.json`, а не руками: `tools/robots-cad/CAD2MJCF.md`.

## Контракт `meta.json` (версия 1)

Схема: `sim/models/_schema/meta.schema.json`. Проверка, которую выполняют движок и тесты: `sim/core/meta.js`
(`validateMeta` — структура, `checkModel` — соответствие MJCF).

| Поле | Обяз. | Что это |
|---|---|---|
| `id` | да | id робота, равен имени папки |
| `version` | да | `1` |
| `level` | да | `S1` кинематика, `S2` физика, `S3` задачи на своей странице (уровни — PLAN.md, 3.3) |
| `name` | да | `{cs, en}` |
| `page` | для S3 | адрес своей страницы с задачами, например `/sim/so101/` |
| `model` | да | входной MJCF, ключ из `files` |
| `files` | да | виртуальная ФС MuJoCo: путь, как на него ссылается MJCF → URL относительно `meta.json`. URL может вести в другую папку внутри `sim/` (общие исходники), но не наружу |
| `keyframe` | нет | имя keyframe MJCF, который задаёт стартовую позу (и `ctrl` для S2) |
| `joints` | да | управляемые суставы: `name` (hinge или slide с `range`), `actuator` (position-привод этого сустава; обязателен на S2/S3), `label {cs, en}`, `group`, `grip` |
| `groups` | нет | группы суставов на панели: `{id, label}` |
| `view` | нет | стартовая камера в координатах MuJoCo: `target`, `distance`, `azimuth` (°, 0 = камера на −y), `elevation` (°). Без него кадр строится по габаритам модели |
| `render` | нет | `materials` (материал MJCF → цвет `#rrggbb`, напр. печатные детали в цвет филамента), `hideBodies` (не рисовать тела и их потомков), `floor` (сетка пола, по умолчанию да) |
| `source` | да | `cad` (откуда модель), `authors`, `license` (SPDX), `notice` (файл NOTICE), `joints` (файл правил конвертера `tools/robots-cad/<id>-joints.json`, если есть) |

Правила MJCF, которые проверяет `checkModel` и `tests/sim-models.test.mjs`:

- каждый сустав из `joints` существует, это hinge или slide, у него задан `range`;
- `actuator` существует и приводит именно этот сустав;
- `keyframe`, `hideBodies`, `materials` существуют;
- модель стоит в стартовой позе секунду без дрейфа и без NaN;
- каждый сустав доходит до 25 % и 75 % своего диапазона (контакты в этом тесте выключены: проверяются приводы и пределы).

Рисуются геомы групп 0–2 (соглашение MuJoCo Menagerie: 3+ только для столкновений) и с непрозрачным цветом:
mesh, box, sphere, capsule, cylinder, ellipsoid. Плоскости заменяет сетка пола.

## Уровни на общей странице

- **S1** — суставы двигаются кинематически с ограниченной скоростью (1,5 рад/с, 0,15 м/с), физика не идёт.
- **S2** — ползунки задают `ctrl` position-приводов, `mj_step` считает динамику (массы, контакты, сила серв).
- **S3** — на общей странице как S2, плюс кнопка на свою страницу задач (`page`).

Управление: ползунки; клавиши ↑/↓ выбор сустава, ←/→ движение, 1–9 сустав, G захват, H стартовая поза,
пробел — демонстрация движения (каждый сустав проходит 70 % диапазона). Геймпад: стики двигают выбранный сустав
и три следующих, LB/RB сдвигают выбор, A стартовая поза, B захват.

## Модули `sim/core/`

| Файл | Что делает | DOM / three.js |
|---|---|---|
| `meta.js` | контракт: `validateMeta`, `checkModel`, `tr` | нет |
| `mujoco.js` | загрузка MuJoCo wasm (один экземпляр с `sim/so101/vendor/mujoco`), `mountModel`, `resetPose` | нет |
| `joints.js` | `Joints`: цели, пределы, S1/S2, демонстрация, защита от NaN | нет |
| `geometry.js` | сглаженные нормали мешей | three |
| `render.js` | `Viewer`: геомы MuJoCo → three.js, кадр по габаритам, свет, тени | three |
| `panel.js` | `JointPanel`: ползунки по группам, реальное значение сустава | DOM |
| `input.js` | `Input`: клавиатура и геймпад | DOM |
| `engine.js` | `loadRobot(id)`, `RobotSim`: цикл, `advance()` для тестов | оба |
| `i18n.js` | язык (`?lang=`, `pr-lang`) и строки cs/en | — |

`meta.js`, `mujoco.js`, `joints.js` работают в node — на них построены тесты.

Хуки страницы для тестов (`?test=1` останавливает часы): `window.__sim.ready`, `.error`, `.advance(sec)`,
`.state()` (суставы, время, число сбросов после NaN, число геомов).

## Тесты и CI

- `tests/sim-core.test.mjs` — контракт и контроллер на модели SO-101 (S1 и S2).
- `tests/sim-models.test.mjs` — каждая модель `sim/models/`: контракт, файлы внутри `sim/`, NOTICE, компиляция, суставы.
  Оба запускаются в CI в `build-check` (`node --test tests/*.test.mjs`) и в `npm run test:unit`.
- `tests/sim-robot-e2e.cjs` — Chromium: каждая модель на `/sim/robot/` в cs и en, ползунок, клавиши, демонстрация,
  телефон. CI: `e2e-sim-robot` в `site-tests.yml`, скриншоты — артефакт `sim-robot-screenshots`.

## SO-101

`sim/models/so101` — эталонная модель контракта. Файлы руки не копируются: `files` ссылается на
`sim/so101/model/so101.xml` и меши, свой только `robot.xml` (пол, свет, keyframe `home`). Уровень S3: задачи,
миссии и экспорт LeRobot остаются на `/sim/so101/`.
