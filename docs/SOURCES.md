# Источники

Дата проверки всех сведений ниже: **2026-12-05**, если не указано иное. «Не проверено» означает, что сведения ещё нужно подтвердить по первоисточнику.

## Использование в v0.1
Все 12 демо-комплектов — **оригинальные тексты проекта** (`source.kind: "original"`). Материалы EKI, HARNO и ERR не копировались. Из внешних источников используются только **ссылки** на словарные статьи Sõnaveeb.

## EKI — Eesti Keele Instituut
| Ресурс | URL | Как используем | Статус |
|---|---|---|---|
| Sõnaveeb | https://sonaveeb.ee/ | Ссылки из объяснений на статью по лемме. Шаблон `https://sonaveeb.ee/search/unif/dlall/eki/<лемма>/1/est` проверен 2026-12-05 на слове «osastav» (страница открывается). Шаблон `…/dsall/<слово>/1` отдаёт страницу ошибки — не использовать. | Используется |
| Ekilex API | https://github.com/keeleinstituut/ekilex/wiki/Ekilex-API | Изучено: ключ выдаётся в профиле пользователя Ekilex, передаётся в заголовке `ekilex-api-key`, пути начинаются с `/api/`. Ключ привязан к пользователю. Лимиты запросов и лицензии наборов данных на странице wiki **не указаны**. | Не используется. Ключ возможен только через серверный прокси. |
| Ekilex | https://ekilex.ee/ | — | Не используется |
| ÕS 2025 | https://eki.ee/os-2025/ | Нормативная орфография — для будущей лингвистической проверки | Не проверено из среды разработки (доступ к eki.ee из неё закрыт) |
| eki.ee, keeleabi.eki.ee | https://eki.ee/ | Справочные материалы для проверки правил | Не проверено |

**Открытые вопросы по EKI:** лицензия словарных данных (какие наборы открыты и на каких условиях), допустимость кеширования ответов API, лимиты запросов. До выяснения: только ссылки и собственная проверенная словарная база с указанием источника каждой записи.

## HARNO — Haridus- ja Noorteamet
| Ресурс | URL | Сведения |
|---|---|---|
| Памятка для сдающего экзамен на уровень (2024) | https://harno.ee/sites/default/files/documents/2024-01/Teabeleht%20tasemeeksami%20sooritajale%202024_korras%20printimiseks.pdf | Письменная часть B2 — 3 ч 5 мин: письмо 80 мин, аудирование 35 мин, чтение 70 мин (в таком порядке). Устная часть начинается через 15–20 мин после письменной, ответы записываются. Экзамен сдан при ≥ 60 % от максимума; ни один навык не может быть оценён в 0 баллов. |
| Памятка для сдающего экзамен на уровень (2025) | https://harno.ee/sites/default/files/documents/2025-01/Teabeleht%20tasemeeksami%20sooritajale%202025.pdf | Проверено 2026-12-05. B2 письменная часть 3 ч 5 мин: письмо 80, аудирование ~35, чтение 70 мин, порядок: письмо → аудирование → чтение. Устная часть через 15–20 мин. Сдан при ≥ 60 % от суммы баллов; ни один навык не 0. Распределение баллов по навыкам и срок действия не указаны. |
| Демо-тесты на уровень (Juku Lab / ILIAS) | https://web.meis.ee/testest/ | Проверено 2026-12-05: структура B2 по всем четырём навыкам — см. [EXAM_FORMAT_B2.md](EXAM_FORMAT_B2.md); сравнение A2/B1/B2/C1 — [EXAM_FORMAT_LEVELS.md](EXAM_FORMAT_LEVELS.md). В демо время аудирования 40 мин (памятка 2025 — ~35 мин; официальная страница — 35–40 мин). Материалы не копировались. |
| Публичные задания EIS | https://eis.harno.ee/publicitems | Не изучено в v0.1 |
| Официальные параметры экзаменов HARNO | https://harno.ee/eesti-keele-tasemeeksamid | Проверено аудитором Claude 2026-12-05: B2 письмо 80, аудирование 35–40, чтение 70, речь ~20 мин; каждый навык 25% максимума; сдача от 60%, ни один навык не 0. B1 письмо 35 мин (демо 30). Подробные критерии письма/речи ещё не проверены. |

Сводка владельца: DOCX «Tasemeeksamite naidistestid A2-C1», 2026-12-05, использована как структурный ориентир, файл не публикуется в репозитории.

Правила: официальные материалы — методологическая основа; не копируем без разрешения; не выдаём наши задания за официальные; не утверждаем, что оценка платформы равна экзаменационной. Дисклеймер выводится в подвале каждой страницы.

## ERR — Eesti Rahvusringhääling
В v0.1 не используется. Раздел Kuulamine помечен как «в разработке», плеера и вопросов нет. Перед v0.4 нужно выяснить: условия использования материалов ERR, наличие официального встраиваемого плеера Jupiter, ссылки с временными отметками, RSS/открытые метаданные. Поиск 2026-12-05 условий встраивания на err.ee не дал однозначного ответа — **не проверено**. Каждое задание будет создаваться только после прослушивания передачи.

**v0.4 (2026-12-06).** Условия встраивания по-прежнему не проверены, поэтому приложение не встраивает плеер, а даёт ссылку на страницу передачи ERR и указывает отрывок (начало–конец). Из облачной среды разработки err.ee, jupiter.err.ee и vikerraadio.err.ee не открываются, распознавание речи там тоже недоступно, поэтому слушать передачу и сверять вопросы должен человек. Он указывается в `audio.listenedBy`, валидатор без этого не пропустит задание дальше черновика. Порядок работы описан в `data/kuulamine/README.md`.

## Источники для правил, исправленных в v0.1.1 (проверено 2026-12-05)

Статус: **проверено** — правило найдено в источнике EKI и совпадает с формулировкой в упражнении; **частично** — источник подтверждает только часть утверждения; **не проверено** — первоисточник не открылся или не содержит этого правила.

| Правило (где используется) | Источник EKI | Статус |
|---|---|---|
| Запятая перед aga, kuid, ent, vaid, в том числе в простом предложении («Oled väike, aga tubli.») — `sidesonad-keeleope` g2 | [EKI teatmik: Koma](https://teatmik.eki.ee/teatmik/koma/), раздел «Rind- ja koondlause» (сост. M. Raadik, A. Mund); [Eesti keele õigekirja põhireeglid](https://eki.ee/wp-content/uploads/2025/08/Eesti-keele-oigekirja-pohireeglid.pdf) (EKI 2025), с. 25: «Tüdruk on väike, aga tunneb juba tähti.» | проверено |
| Придаточное отделяется запятой; в середине главного — с обеих сторон (et, sest, kui, mille) — `korvallaused-koma` | EKI teatmik: Koma, раздел «Kõrvallause»: «eraldatakse komaga mõlemalt poolt» | проверено |
| Полное дополнение возможно только в утвердительном предложении; при отрицании партитив; исключение «mitte … vaid» — `tais-ja-osasihitis` g3 | [EKI teatmik: Osasihitis ja täissihitis](https://teatmik.eki.ee/teatmik/osasihitis-ja-taissihitis/) (сост. T. Leemets, 2021) | проверено |
| Глаголы чувств (armastama, kartma) — партитивные глаголы — g5 | там же: «Tüüpilised sellised tegusõnad on tundeverbid» | проверено (формулировка «нет результата» опирается на условие результативности из того же источника) |
| Полное дополнение = генитив или номинатив; условия результативности и целостности — g1, g4 | там же | частично: номинатив в повелительном наклонении («Loe raamat läbi!») на странице не описан |
| Безличный залог: -takse/-dakse, -ti/-di, ei + -ta/-da, ei + -tud/-dud — `umbisikuline-tegumood` | [EKI: Eesti keele grammatika tabelid](https://arhiiv.eki.ee/dict/psv/grammatikatabelid.pdf), с. 13 | проверено |
| hakkama + ma-инфинитив — `ma-ja-da-tegevusnimi` q1 | там же, с. 11 («hakkan õppima») | проверено; управление minema, jääma, meeldima, unustama, vaja — **не проверено** |
| Глагол на втором месте (V2), инверсия после обстоятельства — `sonajarg-v2` | [Eesti keele käsiraamat](https://eki.ee/wp-content/uploads/2024/05/eestikeelekasiraamat_2020.pdf) (Erelt, Erelt, Ross; EKI 2020), раздел «Verb teisel kohal (V2-järg)», с. 472 | **не проверено**: раздел найден по оглавлению, текст PDF дальше с. 60 не прочитан. Утверждение о разговорном «Eile ma käisin» — тоже **не проверено** |
| Числительное в номинативе + существительное в партитиве ед. ч.; согласование в других падежах — `osastav-arvsona-jarel` | EKK 2020, с. 126–127 (по оглавлению); [EKI teatmik: Arvsõnade käänamine](https://teatmik.eki.ee/teatmik/arvsonade-kaanamine/) описывает только склонение самих числительных | **не проверено** |
| sest не начинает предложение; kuna в начале — `korvallaused-koma` s1, `sidesonad-keeleope` g1 | — | **не проверено** (в «Koma» и «Lause» не найдено) |
| Narva: в иллативе Narva ~ Narvasse — `kohakaanded` g2 | Sõnaveeb | **не проверено** (статья не открылась) |
| Управление: huvituma, rääkima, nõus olema, kartma, osalema, abielluma — `tegusonade-rektsioon` | Sõnaveeb (ссылки в упражнении) | **не проверено** вручную по каждой статье |
| essee: генитив = номинатив | Sõnaveeb | **не проверено** |

Вывод: опора на EKI подтверждена для запятой, дополнения и безличного залога. Порядок слов, числительные, sest/kuna, управление и Narva нужно сверить с первоисточниками до статуса `linguistic_review`.

## Разрешённые домены для ссылок
`ALLOWED_LINK_HOSTS` в `src/types/content.ts`: sonaveeb.ee, eki.ee (+ www, keeleabi, teatmik, arhiiv), ekilex.ee, harno.ee (+ www, eis), err.ee (+ www, jupiter, novaator, vikerraadio, etv). Ссылки на другие домены валидатор отклоняет.

## v0.2 — grammar lessons (prototype)

Review date 2026-12-05 refers to the content review, not successful source verification. All three lessons remain prototypes pending human review; the modal-verb rule is independently source-verified below, other source checks remain pending.

| Lesson | Reference | Status |
|---|---|---|
| Commas | https://teatmik.eki.ee/teatmik/koma/ | Previously documented support for subordinate clauses and adversative conjunctions; full page not independently rechecked in this round. Removed particle aga claim. |
| Impersonal voice | https://teatmik.eki.ee/teatmik/umbisikuline-tegumood-ja-poolt-tarind/ | Reference candidate; exact page and wording not independently verified. |
| pidama / võima | [Eesti keele käsiraamat (2007), SÜ 12, Öeldis, ahelverbid, point 3](https://arhiiv.eki.ee/books/ekk09/index.php?id=364&p=5&p1=2) | Verified 2026-12-05: modal pidama takes the ma-form and võima the da-form; source uses ma-tegevusnimi and da-tegevusnimi. Human review of original examples pending. |
