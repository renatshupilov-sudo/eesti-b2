# v0.2: первый модуль грамматики

Три небольших урока: запятая, безличный залог, управление pidama/võima. ET/RU, оригинальные примеры, ссылки на EKI и существующие упражнения. Новый комплект из шести пропусков pidama/võima. Уроки раскрываются стандартным details/summary; прогресс практики использует существующий движок. Схема уроков отдельная от упражнений, с проверкой HTTPS-источников; тест проверяет ID таксономии и ссылки на упражнения.

Источники: EKI Teatmik «Koma», «Umbisikuline tegumood ja poolt-tarind», «Tekstisidusus». 2026-12-05: использованы индексированные выдержки EKI; полный текст страниц не проверен. Формулировки и примеры оригинальные, не копирование упражнений. Статус предварительный, человеческая лингвистическая проверка не проводилась. Claude должен проверить соответствие правил источникам, переводы, доступность и тесты. Словарь, карточки и прочие темы — отдельные PR; версия релиза пока не изменена.

ChatGPT не запускал тесты локально. CI и аудит Claude обязательны перед merge.

Audit follow-up: all lessons carry prototype status, content-check date and unverified source status; UI shows preliminary notice. Build validates taxonomy IDs, duplicate lessons/practice links and published exercise availability. Only one new exercise set; other lessons link existing sets. Estonian terminology remains ma-/da-tegevusnimi, Russian ma-/da-инфинитив; taxonomy ID is stable technical identifier, not displayed terminology. Exact EKI terminology/source confirmation remains pending; no claim of verification. Removed unsupported particle aga rule, replaced broad text-cohesion reference with dictionary lookup candidates. No local test run.

2026-12-05 follow-up: full HTML chapter SÜ 12 (Eesti keele käsiraamat 2007, Öeldis, ahelverbid, point 3) independently inspected. It explicitly supports the modal verb forms and Estonian terminology. Source linked in lesson and all six gap explanations. This verifies the grammatical construction, not human editorial approval. Other lessons retain unverified source status.
