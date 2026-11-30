# Postmortem: тестова версія не бачила бази 16 хвилин (навчальний дріл)

**Blameless (без пошуку винних)** — шукаємо, *що в системі* дозволило помилці статися і дійти до людей, а не
*хто* винен. Людина помиляється завжди; добра система ловить помилку раніше за користувача.

| | |
|---|---|
| Дата інциденту | 2026-11-27 |
| Автори | черговий розробник |
| Статус | після розбору PM (https://github.com/pavmys/therapy-scheduling/pull/80#issuecomment-7277762758) |
| Серйозність | SEV3 — «зламано лише staging», за матрицею PM: https://github.com/HryhoriiHaponiukQuitCode/therapy-scheduling-spec/blob/main/docs/operations.md (розділ 2) |
| Середовище | `staging` (навчальний дріл; прод і база проду не постраждали) |
| Issue дрілу | https://github.com/pavmys/therapy-scheduling/issues/79 (передбачення сигналу записано до поломки) |
| Стенограма розбору агентом | [docs/incidents/2026-11-27-staging-bad-supabase-url-rca.md](2026-11-27-staging-bad-supabase-url-rca.md) |

## Підсумок

Після перезбірки staging з хибною адресою бази (у змінній для гілки `staging` змінено один символ) тестова
версія 16 хвилин не могла звернутися до своєї бази. Автоматична перевірка після деплою помітила збій через 17 с
і надіслала повідомлення в Telegram-групу. Агент у режимі «лише пропонує» знайшов причину. Людина видалила хибне
перевизначення й перезібрала staging.

## Вплив (мовою користувача)

На тестовій версії 27.11 з 14:08 до ≈ 14:25 за Києвом сторінка входу відкривалась, але увійти й побачити картки
клієнтів, слоти чи розклад було неможливо: застосунок не діставався до бази. Робоча версія (прод) і працівники
практики не постраждали. Дані не втрачено й не змінено: база staging весь час працювала, до неї просто не
зверталися. PM у цей час тестову версію не відкривав: прогони приймання PM були 26.11, не 27.11 (підтвердження
PM: https://github.com/pavmys/therapy-scheduling/pull/80#issuecomment-7277762758).

## Хронологія

Час — UTC. Кожен рядок — з джерелом доказу.

| Час | Подія | Доказ |
|---|---|---|
| 12:04:21 | Норма: smoke staging зелений, `supabaseRef` …omsbe, `db` ok | https://github.com/pavmys/therapy-scheduling/actions/runs/45995563674 |
| 12:06:53 | Зміна, яка зламала: нове перевизначення `NEXT_PUBLIC_SUPABASE_URL` (Preview, гілка `staging`) з одним хибним символом у ref | подія Vercel `env-variable-add` (журнал подій акаунта, `uev_90kNwun9…`, Vercel MCP `list_user_events`); значення не наводимо |
| 12:07:36 | Redeploy staging (`dpl_8E8d91…`, `m55py7hpf`, той самий коміт `b341adf`) | стенограма, частина 2: Vercel `source: "redeploy"` |
| 12:08:32 | **T0** — деплой staging готовий (Ready) | стенограма, частина 2 (Vercel MCP) |
| 12:08:49 | **T1 — сигнал і алерт:** smoke червоний (`/api/health` 503, `db` down, `status-0`), «Алерт надіслано в Telegram» | https://github.com/pavmys/therapy-scheduling/actions/runs/45996168800 ; [знімок](../ops/ws11-drill-alert.png) |
| 12:16–12:20 | Розбір агентом у профілі «лише пропонує» | стенограма, частина 2 |
| 12:23:47 | Людина видалила хибне перевизначення | подія Vercel `env-variable-delete` (`uev_fXN9eICy…`, Vercel MCP `list_user_events`) |
| 12:24:05 | Redeploy staging з виправленням (`blo5gll4v`, коміт `b341adf`) | подія Vercel `deployment` (`uev_nCWizYM6…`, Vercel MCP `list_user_events`) |
| 12:25:03 | **T2** — smoke staging зелений, `supabaseRef` …omsbe, `db` ok | https://github.com/pavmys/therapy-scheduling/actions/runs/45998437375 |

## Виявлення

- **Сигнал:** червоний smoke job `deploy` (подія Vercel `repository_dispatch` для деплою staging) → Telegram.
- **Час до виявлення (T1 − T0):** 12:08:32 → 12:08:49 = **17 с** (передбачення в issue — ≤ 5 хв; SLO-3 PM — ≤ 15 хв).
- **Час до відновлення (T2 − T0):** 12:08:32 → 12:25:03 = **16 хв 31 с**; з них розбір агентом ≈ 4 хв.
- Без сигналу: збій помітили б лише тоді, коли хтось спробував би увійти на staging (наприклад, PM на прийманні).

## Першопричина

| Твердження | Доказ |
|---|---|
| Деплой staging звертався до неіснуючого проєкту Supabase: ref …omsbX замість …omsbe | health з журналу smoke 45996168800: `"supabaseRef":"hybpxpocqbxrkedomsbX"`, `"db":"down"`, `"reason":"status-0"` |
| Ref береться прямо зі змінної `NEXT_PUBLIC_SUPABASE_URL` | `src/lib/health.ts`, `supabaseRefFromUrl` (стенограма, частина 2, доказ 2) |
| Запит до бази не отримав жодної HTTP-відповіді (хибний хост) | `status-0` у `classifyDbProbe` = немає відповіді (стенограма, доказ 3) |
| Код не змінювався: зелений і червоний деплої — той самий коміт | обидва health: `"sha":"b341adf…"`; червоний деплой — `redeploy` |

**Тригер:** перевизначення змінної для гілки `staging` з одним хибним символом + Redeploy (змінні `NEXT_PUBLIC_`
вбудовуються під час збірки). Системна причина: ні збірка, ні деплой не перевіряють, що адреса бази веде в
очікуваний проєкт; smoke ловить наслідок («база недоступна»), але не каже, що ref не той.

## Що НЕ було причиною

| Гіпотеза | Як перевірили | Чому відкинули |
|---|---|---|
| Поганий коміт у коді | SHA зеленого (12:04) і червоного (12:08) деплоїв | однаковий `b341adf`; `git diff` порожній; міграцій немає |
| Збій платформи Vercel чи Supabase | статус-сторінки ≈ 12:18 UTC; прод-smoke | Vercel DUB1 «Operational», Supabase «fully operational»; прод-smoke на тому самому коді зелений о 12:08:42 (прогін 45996168391) |
| База staging на паузі чи впала | `reason` у health | пауза дала б `paused`, відмова бази — код SQLSTATE; `status-0` = запит не дійшов; база …omsbe відповідала о 12:04:21 і знову о 12:25:03 |
| Захист Vercel чи секрет обходу | журнал smoke | `"bypass":true`, `/` → 307, `/login` → 200 |
| Хибний publishable key | `reason` у health | хибний ключ дав би `invalid-api-key`; після видалення перевизначення URL smoke зелений без зміни ключа |

## Усунення

- **Зупинили шкоду:** людина видалила лише хибне перевизначення `NEXT_PUBLIC_SUPABASE_URL` для гілки `staging`
  (інші змінні гілки — `APP_ENV` — лишились) → staging знову бере загальне значення Preview, тобто базу staging →
  Redeploy → smoke зелений (12:25:03). Агент нічого не змінював.
- **Виправили причину:** перевірка в smoke (дія 1 нижче).

## Що спрацювало, що ні, де пощастило

- **Спрацювало:** smoke кожного деплою зловив збій за 17 с і надіслав алерт у групу, де є розробник і PM; health
  одразу показав хибний `supabaseRef`; профіль «лише пропонує» — агент читав деплої й журнали, на `filter_project_envs`
  людина відповіла «ні», відкат і зміни змінних агент лише пропонував.
- **Не спрацювало:** повідомлення smoke загальне («Supabase недоступний чи NEXT_PUBLIC_SUPABASE_URL не той?») — не
  каже прямо, що ref не той; runtime-журнали Vercel деплою порожні (`/api/health` не пише в журнал), тож без smoke
  доказу не лишилось би; хибне значення пройшло збірку без перевірки формату.
- **Пощастило:** це був staging у навчальний час, без приймання PM.

## Дії

| Дія | Власник | Перевірка, якою вона стала | Посилання |
|---|---|---|---|
| Smoke звіряє `supabaseRef` з очікуваним ref (staging і preview — `SUPABASE_STAGING_REF`, прод — `SUPABASE_PROD_REF`) і пише прямо «ref не той» | розробник | перевірка в `scripts/smoke.mjs` + тест `tests/scripts/smoke-supabase-ref.test.ts` | зроблено 2026-11-27: https://github.com/pavmys/therapy-scheduling/pull/81 ; зелений CI на `main` з новим тестом (5 тестів): https://github.com/pavmys/therapy-scheduling/actions/runs/46000346197 |
| Перевірка формату `NEXT_PUBLIC_SUPABASE_URL` під час збірки (ref — 20 малих латинських літер) | розробник | prebuild-крок; збірка падає, alias лишається на зеленому деплої | не зроблено: https://github.com/pavmys/therapy-scheduling/issues/86 |
| `/api/health` пише `reason` і `supabaseRef` у журнал при `db` ≠ ok (без секретів) | розробник | рядок у Vercel Logs | не зроблено: https://github.com/pavmys/therapy-scheduling/issues/87 |
| PM у Telegram-групі алертів (відкрите питання `operations.md`, розділ 4) | розробник і PM | алерт дрілу отримали обидва | зроблено 2026-11-27 |

## Додатки

- Червоний прогін: https://github.com/pavmys/therapy-scheduling/actions/runs/45996168800
- Норма до і після: https://github.com/pavmys/therapy-scheduling/actions/runs/45995563674 ,
  https://github.com/pavmys/therapy-scheduling/actions/runs/45998437375
- Знімок алерту: [docs/ops/ws11-drill-alert.png](../ops/ws11-drill-alert.png)
