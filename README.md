# Eesti B2

**Õpi päris eesti keelt. Harjuta. Saavuta B2.**

Учебная платформа для самостоятельной подготовки к государственному экзамену по эстонскому языку уровня B2. Принцип: обучение и практика по навыкам плюс пробные экзамены с ограничением времени (чтение, аудирование, письмо; говорение пока не входит).

> Платформа — независимый учебный проект. Упражнения не являются официальными заданиями HARNO, а результат на платформе не равен результату экзамена.

- **Текущая версия:** 0.1.1 (технический фундамент + исправления по первому аудиту, см. [CHANGELOG](CHANGELOG.md))
- **Сайт:** https://renatshupilov-sudo.github.io/eesti-b2/ (после включения GitHub Pages, см. ниже)
- **План:** [ROADMAP.md](ROADMAP.md) · **Известные проблемы:** [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md)

## Технологии

React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS 4 · zod 4 (схема и валидация учебных данных) · Vitest + Testing Library · Playwright · GitHub Actions · GitHub Pages. Данные — JSON в `data/`, прогресс — LocalStorage. Сервера, аналитики и внешних API нет.

## Запуск

Нужен Node.js 20.19+ (CI использует 22).

```bash
npm ci
npm run dev            # http://localhost:5173/eesti-b2/
npm run validate:data  # проверка всех JSON в data/
npm run typecheck
npm test               # unit- и компонентные тесты (Vitest, jsdom)
npm run build          # validate:data + typecheck + сборка в dist/
npx playwright install chromium   # один раз
npm run test:e2e       # браузерные тесты на собранной версии (desktop + mobile)
```

## Публикация (GitHub Pages)

Workflow `.github/workflows/deploy.yml` на каждый push в `main`: проверяет данные, типы, запускает unit- и браузерные тесты, собирает и публикует `dist/` в GitHub Pages. Pull request'ы только проверяются.

Один раз владелец репозитория должен включить Pages:
**Settings → Pages → Build and deployment → Source: GitHub Actions.** После этого перезапустить workflow (Actions → «CI and GitHub Pages» → Run workflow) или сделать любой push в `main`.

Сайт собирается с `base: '/eesti-b2/'`. Маршруты — в hash (`/eesti-b2/#/grammatika`), поэтому обновление страницы и прямые ссылки работают без серверной настройки. Для другого хостинга: `BASE_PATH=/ npm run build`.

## Структура

```
data/                     учебные материалы (JSON), отделены от кода
  grammatika/ sonavara/ lugemine/ kirjutamine/ kuulamine/
  taxonomy/               темы (25) и грамматические категории (17)
src/
  types/content.ts        схема упражнений (zod) — единственный источник правды
  engine/                 чистая логика: разбор пропусков, нормализация, проверка, подсчёт
  exercises/<type>/       UI шести типов упражнений + registry.tsx
  services/content/       загрузка и перекрёстная валидация данных
  services/storage/       LocalStorage: схема с версией, миграции, прогресс, статистика
  services/links/         ссылки на Sõnaveeb (только разрешённые домены)
  i18n/                   et.ts (эталон ключей), ru.ts
  pages/ layouts/ components/ hooks/ styles/ utils/
scripts/validate-data.ts  CLI-валидация данных (CI и build)
tests/unit/               Vitest
tests/e2e/                Playwright
docs/                     спецификация, схема данных, источники, QA, аудит, известные проблемы
```

Отличия от предложенной в ТЗ структуры и их причины — в [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md#отклонения-от-предложенной-структуры).

## Добавление упражнения

Создать JSON в `data/<навык>/<id>.json` по [docs/CONTENT_SCHEMA.md](docs/CONTENT_SCHEMA.md) и запустить `npm run validate:data`. Код менять не нужно.

## Лицензия

Пока не выбрана (решение владельца проекта). До выбора все права принадлежат владельцу репозитория.
