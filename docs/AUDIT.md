# Аудит

Журнал замечаний независимого аудитора (ChatGPT) и решений по ним.

## Формат записи
| № | Дата | Замечание | Решение (принято / отклонено / отложено) | Обоснование | Коммит |
|---|---|---|---|---|---|

## v0.1 — ожидает аудита
Замечаний пока нет.

### Что проверить в первую очередь
1. `src/engine/evaluate.ts`, `src/engine/normalize.ts` — корректность проверки и нормализации.
2. `src/exercises/drag-drop/` — DnD: `placement.ts` (инвариант) и `DragDropExercise.tsx` (pointer events, tap, клавиатура).
3. `src/services/content/validate.ts` + `src/types/content.ts` — полнота валидации.
4. `src/services/storage/` — схема, миграции, запись ошибок.
5. `data/**/*.json` — правильность эстонского и однозначность заданий.
6. `.github/workflows/deploy.yml`, `vite.config.ts` — публикация.

## Самостоятельно принятые решения, требующие внимания аудитора
- Hash-маршрутизация вместо путей (ради GitHub Pages).
- Своё DnD-решение на Pointer Events вместо библиотеки.
- Сопоставление через выпадающие списки, а не перетаскивание.
- zod в клиентском бандле (увеличивает размер; точный вклад не измерялся).
- TypeScript 7.0 (нативный компилятор) — актуальная стабильная версия на дату разработки.


## v0.1.1 — ChatGPT review candidate

Corrected joosta, locative example, numeral and object explanations, conjunction explanations and expanded sentence-order alternatives. Updated exercise versions. Excluded draft and rejected exercises from UI registry. Materials remain validated, not teacher-reviewed. Pending: independent linguistic review against EKI, storage hardening, version-aware mistakes, statistics, lazy loading, mobile drag scrolling, regression tests and cross-browser checks. No independent test execution yet. Do not merge before Claude review and CI.
