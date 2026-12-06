# Схема учебных материалов

Источник правды — `src/types/content.ts` (zod). Перекрёстные проверки — `src/services/content/validate.ts`. Проверка: `npm run validate:data` (запускается в CI и перед каждой сборкой; ошибка ломает сборку).

## Файлы
- Одно упражнение (комплект) = один файл `data/<skill>/<id>.json`.
- Имя файла = `id`, папка = `skill`. `id` в kebab-case, уникален во всём проекте.
- Справочники: `data/taxonomy/topics.json` (25 тем ТЗ + `igapaevaelu`), `data/taxonomy/grammar.json` (17 категорий ТЗ).

## Общие поля

| Поле | Тип | Описание |
|---|---|---|
| `id` | string | уникальный ID |
| `version` | int ≥ 1 | версия материала; увеличивать при изменении ответов |
| `type` | enum | `drag-drop`, `dropdown`, `fill-gaps`, `multiple-choice`, `sentence-builder`, `matching` |
| `title`, `instruction` | `{et, ru}` | название и инструкция |
| `skill` | enum | `lugemine`, `kuulamine`, `kirjutamine`, `grammatika`, `sonavara` |
| `topic` | id темы | из `topics.json` |
| `level` | enum | `B1+`, `B2`, `B2+` |
| `grammar` | id[] | категории из `grammar.json` (может быть пустым) |
| `passage` | `{title, paragraphs[]}` | необязательный текст для чтения |
| `answerPolicy.caseSensitive` | bool | учитывать регистр (по умолчанию `false`) |
| `source` | `{kind, name, url?, checkedAt?}` | `original`/`adapted`/`external`; для внешних обязательны `url` и `checkedAt` |
| `license` | `{id, note?}` | SPDX или локальный ID |
| `review` | `{status, reviewedBy?, date?, note?}` | `draft`, `validated`, `linguistic_review`, `approved`, `rejected`; для `linguistic_review` и `approved` обязателен `reviewedBy` |
| `items` | array | зависит от типа |

**Обратная связь** (у каждого пропуска, вопроса, предложения, пары): `explanation {et, ru}` — обязательно; `hint {et, ru}`, `example`, `references` — необязательно. `references`: `{ "sonaveeb": "лемма" }` (ссылка строится кодом) или `{ "label", "url" }` — только https и только разрешённые домены (`ALLOWED_LINK_HOSTS`: EKI, Sõnaveeb, Ekilex, HARNO, ERR).

## Типы

### Тексты с пропусками: `drag-drop`, `dropdown`, `fill-gaps`
```json
{ "id": "i1", "text": "Mul on kaks {{g1}} ja üks õde.",
  "gaps": [{ "id": "g1", "answers": ["venda"], "explanation": {"et": "…", "ru": "…"} }] }
```
- `answers[0]` — каноничный ответ, остальные — допустимые альтернативы.
- `drag-drop`: на уровне упражнения `distractors: string[]`; банк слов = `answers[0]` каждого пропуска + дистракторы.
- `dropdown`: у каждого пропуска `options` (≥ 2, без дублей, хотя бы один правильный).
- `fill-gaps`: необязательный `base` — исходная форма, показывается рядом с полем.

### `multiple-choice`
`{ id, prompt, options: [{id, text}], correct: "<option id>", explanation }`

### `sentence-builder`
`{ id, tokens: [...], accepted: ["порядок 1", "порядок 2"], punctuation: "." | "?" | "!", translation? }`
- Токены в нижнем регистре, кроме имён собственных; запятая — отдельный токен `","`.
- `accepted` — все допустимые порядки, слова через пробел, без финального знака; каждый должен состоять ровно из `tokens`.
- Первая буква и финальный знак добавляются автоматически.

### `matching`
`{ id, pairs: [{ id, left, right, explanation }] }` — левые и правые значения уникальны.

### `paragraph-match` (утверждение ↔ абзац, Lugemine 2)
`{ id, statements: [{ id, text, paragraph, explanation }] }` + обязательный `passage` упражнения. Абзацы — элементы `passage.paragraphs`, на экране они помечены буквами A, B, C… `paragraph` — номер абзаца с 1. Один абзац может подходить к нескольким утверждениям. Проверки: `passage` есть, абзацев не больше 26, `paragraph` существует, нет повторов `id` и текста утверждений.

### `paragraph-order` (порядок абзацев, Lugemine 4)
`{ id, fixedFirst: true, paragraphs: [{ id, text, explanation }] }` — абзацы в правильном порядке, минимум 3. При `fixedFirst` первый абзац показан как начало текста, остальные перемешаны, ученик выбирает позицию каждого. `passage` у упражнения не задаётся. Проверки: нет `passage`, нет повторов `id` и текста.

### `true-false` (верно / неверно, Kuulamine 4; пока по тексту)
`{ id, statements: [{ id, text, answer: true | false, explanation }] }` + обычно `passage`. Ответ хранится как строка `"true"` / `"false"`, на экране «Õige» / «Vale». Проверки: нет повторов `id` и текста; если утверждений 4 и больше, ответы не могут быть все одинаковыми.

### `sentence-bank` (предложения в пропуски, Lugemine 4 по harno.ee)
`{ id, paragraphs: ["текст с {{g1}}", …], sentences: [{ id, text }], gaps: [{ id, answer: "<id предложения>", explanation }] }`. Банк показывается в порядке файла с буквами A, B, C…, поэтому автор перемешивает его сам. `passage` не задаётся. Проверки: в банке хотя бы одно лишнее предложение и не больше 26; каждый ответ есть в банке и используется один раз; маркеры `{{…}}` совпадают с `gaps` и не повторяются; банк не может идти в порядке пропусков.

### Аудирование (`skill: "kuulamine"`, v0.4)
Любой тип вопросов (обычно `multiple-choice`, `fill-gaps`, `true-false`) плюс поле `audio`:
`{ provider: "err", url, programme, aired: "YYYY-MM-DD", start: "mm:ss", end: "mm:ss", listenedBy, listenedAt }`.
- Приложение только даёт ссылку на страницу ERR (новое окно) и называет отрывок; плеер не встраивается, пока не проверены условия ERR.
- `url` — только домены ERR; `end` позже `start`.
- `source.kind: "external"` с `url` и `checkedAt` — передача ERR.
- **Статус выше `draft` требует `listenedBy` и `listenedAt`**: человек, который прослушал отрывок и сверил вопросы с ним. Без прослушивания задание остаётся черновиком и на сайте не показывается.
- `passage` (расшифровка) запрещён: он выдал бы ответы.
- Поле `audio` у других навыков запрещено.

### Письменные задания (`data/writing/tasks.json`, v0.6)
Это не упражнения движка, а отдельный список:
`{ id, kind, title, topic, level, situation, points: [...], data?, targetWords, minutes, status: "prototype", note }`.
- `kind` — одно из `poolametlik-kiri`, `mitteametlik-kiri`, `kokkuvote-arvamus`, `arutlev-tekst`.
- `targetWords`: 140 для писем и 180 для остальных (по harno.ee).
- `data` — таблица `{ title, unit, series, rows: [{ label, values }], note }`; она есть только у `kokkuvote-arvamus`, и число значений в строке равно числу серий.
- Черновики хранятся в `eesti-b2:writing:v1`: нечитаемые данные не перезаписываются, удалить их можно только явной кнопкой.

## Правила нормализации ответов
Прощаются: пробелы по краям и повторные пробелы, разные Unicode-формы (õ как o + тильда), регистр — если `caseSensitive: false`. **Не прощаются:** окончания, буквы, диакритика (o ≠ õ), пунктуация.

## Автоматические проверки
Обязательные поля и типы; уникальность ID упражнений, элементов, пропусков, вариантов; маркеры `{{…}}` в тексте совпадают с объявленными пропусками; у dropdown есть правильный вариант и нет дублей; банк drag-drop без дублей, дистрактор не может быть правильным ответом; `correct` в multiple-choice существует; порядки sentence-builder используют ровно заданные токены; темы и категории существуют; статусы `linguistic_review`/`approved` требуют `reviewedBy`; внешние источники требуют `url` и `checkedAt`; ссылки только https на разрешённые домены; имя файла и папка соответствуют `id` и `skill`.

## Публикация
Упражнения со статусом `draft` и `rejected` не показываются на сайте. В `npm run dev` они видны с красной пометкой, чтобы автор мог их пройти.

## Как добавить упражнение
1. Скопировать похожий файл, изменить `id` и имя файла.
2. Заполнить поля, поставить `review.status: "draft"`.
3. `npm run validate:data`, затем пройти упражнение в `npm run dev`.
4. После автоматической проверки и самопроверки — `validated`. `linguistic_review` — только после реальной проверки человеком, с `reviewedBy` и `date`.


## ENG-001: авторская классификация свободного ответа

Поле `classification` **необязательно** и разрешено только для пропусков `fill-gaps` и элементов `sentence-builder`. Уже существующие материалы без поля продолжают проверяться по прежним правилам: ответ или совпадает с `answers`/`accepted`, или считается неверным.

При наличии поля перечислите формы, которые автор **точно** считает неверными для конкретной учебной цели:

```json
{
  "answers": ["Tallinnas", "Tallinna linnas"],
  "classification": { "knownIncorrect": ["Tallinn", "Tallinna"] }
}
```

- **correct**: совпало с `answers` (включая явно внесённые допустимые альтернативы) или `accepted` для `sentence-builder`;
- **incorrect**: совпало с `classification.knownIncorrect`;
- **unverified**: непустой ответ не совпал ни с тем ни с другим. Автоматически **не принимать** его за правильный и **не объявлять** грамматической ошибкой;
- **unanswered**: пустой ответ.

Список `knownIncorrect` должен содержать минимум одну строку, не пересекаться с принимаемыми вариантами и не иметь дублей после нормализации. Для `sentence-builder` все указанные формы используют ровно заданные токены; нарушение учебной цели (например, V2) автор маркирует явно. Сравнение сохраняет падежи, окончания и диакритику. Неизвестные ответы не добавляются в `Minu vead`, не исправляют прошлую ошибку и не участвуют в проценте автоматически оценённых результатов. Эта функция **не является ИИ-оценкой**: новые допустимые варианты добавляет и подтверждает автор материала.

Если `classification` отсутствует, прежнее поведение сохранено для совместимости. Поле не используется в заданиях с выбором вариантов.
