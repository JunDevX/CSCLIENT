# CounterClient

Лаунчер для установки и запуска разных версий Counter-Strike: Global Offensive.

- **Автор:** ZAPL Team
- **Discord:** https://discord.gg/eA8yTy7JZ
- **Репозиторий и сборки:** https://github.com/JunDevX/CSCLIENT
- **Сайт и новости:** https://csclient.pages.dev · https://csclient.pages.dev/news

Ядро — Rust (Tauri 2), интерфейс — статический HTML/CSS/JS в WebView2. Сборки игры загружаются через официальный SteamCMD с серверов Steam по манифестам депо́тов 730 (`731`, `732`).

## Структура

| Путь | Что это |
| --- | --- |
| `src/` | Интерфейс лаунчера (HTML/CSS/JS, без сборщика) |
| `src-tauri/` | Rust-ядро: команды, SteamCMD, обновления, запуск игры |
| `src-tauri/builds.json` | Встроенный список сборок (fallback) |
| `site/` | Исходники сайта; публикуются в ветку `cloudflare` |
| `.github/workflows/build.yml` | Сборка Windows-установщика и релиза в GitHub Actions |
| `scripts/gen-icons.mjs` | Генератор иконок приложения (`node scripts/gen-icons.mjs`) |

## Сборка

Локально программа **не собирается** — все сборки идут в GitHub Actions (`.github/workflows/build.yml`) при пуше в `main` (изменения в `src/`, `src-tauri/` или самом workflow) либо вручную через `workflow_dispatch`.

Workflow делает:

1. `tauri build` (NSIS-установщик, currentUser);
2. собирает `dist/`: `CounterClient_<version>_x64-setup.exe`, `CounterClient_<version>_x64-portable.exe`, `SHA256SUMS.txt`;
3. создаёт (или обновляет) GitHub Release с тегом `v<version>`.

Версия берётся из `src-tauri/tauri.conf.json` (и дублируется в `src-tauri/Cargo.toml`). Чтобы выпустить обновление — поднимите версию в обоих файлах и запушьте в `main`.

## Как работает автообновление

Кнопка «Проверить обновления» (сверху справа):

- запрашивает `releases/latest` через GitHub API;
- сравнивает версию тега с версией клиента;
- если версия новее — скачивает `*-setup.exe`, сверяет SHA-256 с `SHA256SUMS.txt` (или с полем `digest` ассета), запускает установщик и закрывает клиент.

## Сборки CS:GO

Список сборок лежит в `src-tauri/builds.json` и в `site/builds.json` (сайт → ветка `cloudflare`). Клиент при запуске подтягивает `https://csclient.pages.dev/builds.json` и заменяет им встроенный список, поэтому новые билды и манифесты можно добавлять без пересборки приложения.

Формат записи:

```json
{
  "id": 211095,
  "date": "12.03.2014",
  "label": "12 марта 2014",
  "depots": [
    { "id": 731, "manifest": "" },
    { "id": 732, "manifest": "" }
  ]
}
```

`manifest` — ID манифеста депо́та со страницы https://steamdb.info/app/730/depots/ (для Windows-клиента нужны депо́ты `731` и `732` одного билда). Пока манифест пустой, кнопка «УСТАНОВИТЬ» показывает подсказку и не запускает загрузку.

Поток установки: скачивание/распаковка SteamCMD → `runscript` с `login` и `download_depot 730 <depot> <manifest>` → перенос файлов в `%APPDATA%\dev.csclient.counterclient\builds\<Build ID>` → отметка `.counterclient.json`. Вход в Steam (логин, пароль, Steam Guard) выполняется в отдельном окне SteamCMD — клиент эти данные не получает и не хранит. Запуск: `csgo.exe -steam -insecure -novid +name <никнейм>`.

## Сайт и ветка `cloudflare`

Файлы из `site/` публикуются в корень ветки `cloudflare` (Cloudflare Pages, без команды сборки, выходная директория `/`):

```
site/
  index.html          лендинг
  news/index.html     лента новостей → /news
  post.js             посты (флаги: post, update, info, help)
  builds.json         список сборок для сайта и клиента
  assets/             site.css, news.js, logo.svg, favicon.svg
  _headers            CSP и заголовки безопасности
  _routes.json        маршруты Functions
  functions/_middleware.js   защита Cloudflare Turnstile
```

### Защита Cloudflare

`functions/_middleware.js` включает Cloudflare Turnstile, если в настройках проекта Pages (Settings → Variables and Secrets, тип *Secret* для ключей) заданы:

| Переменная | Где взять |
| --- | --- |
| `TURNSTILE_SITE_KEY` | Cloudflare Dashboard → Turnstile → Add widget |
| `TURNSTILE_SECRET_KEY` | там же, секретный ключ виджета |
| `SESSION_SECRET` | любая случайная строка (32+ символа) для подписи cookie |

Как работает: браузер получает страницу-челлендж «Cloudflare Security Protect», проходит Turnstile, `POST /api/verify` проверяет токен через `siteverify` и выдаёт HttpOnly-cookie `cc_pass` на 12 часов. Запросы с `User-Agent: CounterClient/...` (встроенная WebView лаунчера) проходят без челленджа, чтобы новости открывались внутри клиента. Если переменные не заданы, middleware пропускает трафик (сайт продолжает работать).

## Параметры клиента

Окно «Параметры»: чекбокс «Обход Steam Require» — пока отключён (серый), ссылки на репозиторий и Discord внизу. Настройки хранятся в `%APPDATA%\dev.csclient.counterclient\config.json` (никнейм, выбранная сборка).

## Соглашение по коммитам

- `ci:` — workflow, сборки, релизы;
- `init:` / `feat:` / `refactor:` — код клиента;
- `docs:` — сайт, README и тексты.
