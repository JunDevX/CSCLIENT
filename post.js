/*
 * Посты для ленты новостей CounterClient (csclient.pages.dev/news).
 *
 * Как добавить пост:
 *   1. Скопируйте любой блок ниже и вставьте его В НАЧАЛО массива (новые посты — сверху).
 *   2. Укажите уникальный id, флаг, заголовок, дату (ГГГГ-ММ-ДД) и текст в body.
 *   3. Флаги:
 *        "post"   — обычный пост
 *        "update" — обновление клиента (можно указать version)
 *        "info"   — информация о проекте
 *        "help"   — помощь и инструкции
 *   4. body — это HTML: <p>, <ul>, <li>, <strong>, <a href="...">, <h3>, <code>.
 */
window.CC_POSTS = [
  {
    id: "release-0.1",
    flag: "update",
    title: "CounterClient 0.1 — первый апдейт",
    date: "2026-12-17",
    version: "0.1",
    body: `
      <p>Вышел первый публичный выпуск <strong>CounterClient</strong> — лаунчера для установки и запуска старых сборок Counter-Strike: Global Offensive. Версия <code>0.1</code>, автор — ZAPL Team.</p>
      <h3>Что внутри</h3>
      <ul>
        <li><strong>Ядро на Rust</strong> и интерфейс на WebView2: тёмная тема, градиентные кнопки и собственный набор значков.</li>
        <li><strong>Лента новостей прямо в клиенте</strong> — эта страница открывается в главном окне лаунчера.</li>
        <li><strong>14 подтверждённых сборок 2014 года</strong> — от 12 марта (Build 211095) до 11 декабря (Build 469180).</li>
        <li><strong>Установка через официальный SteamCMD</strong>: файлы сборки загружаются с серверов Steam в отдельную папку. Вход в Steam выполняется в открывшемся окне SteamCMD — логин, пароль и код Steam Guard вводятся только там.</li>
        <li><strong>Запуск сборки</strong> с параметрами <code>-steam -insecure -novid</code> и никнеймом из нижней панели. В старых сборках VAC отключён.</li>
        <li><strong>Проверка обновлений</strong>: лаунчер смотрит последний релиз на GitHub, скачивает установщик и сверяет контрольную сумму SHA-256.</li>
        <li><strong>Параметры</strong>: пункт «Обход Steam Require» уже есть в окне настроек, но пока отключён.</li>
      </ul>
      <h3>Важно знать</h3>
      <p>Манифесты депо́тов для сборок из списка ещё не заполнены. Как только они появятся в <code>builds.json</code>, кнопка <strong>УСТАНОВИТЬ</strong> начнёт загрузку — клиент подтягивает обновлённый список с сайта при запуске.</p>
      <p>Скачать установщик можно в <a href="https://github.com/JunDevX/CSCLIENT/releases/latest">релизах на GitHub</a>, обсуждение — в <a href="https://discord.gg/eA8yTy7JZ">Discord</a>.</p>
    `,
  },
  {
    id: "how-to-install",
    flag: "help",
    title: "Как установить сборку",
    date: "2026-12-17",
    body: `
      <p>Порядок действий в клиенте:</p>
      <ul>
        <li>В нижней панели введите <strong>никнейм</strong> (только латинские буквы, цифры, <code>_ - . [ ]</code>).</li>
        <li>В списке <strong>«Выберите билд»</strong> укажите нужную сборку.</li>
        <li>Нажмите синюю кнопку <strong>УСТАНОВИТЬ</strong>.</li>
        <li>В открывшемся окне <strong>SteamCMD</strong> войдите в Steam: логин, пароль, код Steam Guard. Клиент не сохраняет и не пересылает эти данные.</li>
        <li>После загрузки кнопка станет зелёной — <strong>ИГРАТЬ</strong>. Во время установки она серая — <strong>ОТМЕНА</strong>.</li>
      </ul>
      <h3>Полезно знать</h3>
      <ul>
        <li>Сборки хранятся в <code>%APPDATA%\\dev.csclient.counterclient\\builds\\&lt;Build ID&gt;</code>.</li>
        <li>Если сборка уже установлена, но манифесты в списке изменились, кнопка станет жёлтой — <strong>ОБНОВИТЬ</strong> переустановит сборку.</li>
        <li>Когда игра запущена, кнопка красная — <strong>ЗАКРЫТЬ</strong> завершает процесс.</li>
        <li>При ошибке входа SteamCMD закройте его окно и нажмите УСТАНОВИТЬ ещё раз.</li>
      </ul>
    `,
  },
  {
    id: "about-project",
    flag: "info",
    title: "О проекте",
    date: "2026-12-17",
    body: `
      <p><strong>CounterClient</strong> — десктопный лаунчер от ZAPL Team для установки разных версий Counter-Strike: Global Offensive. Он не содержит файлов игры: сборки загружаются через официальный SteamCMD с серверов Steam по манифестам депо́тов.</p>
      <ul>
        <li>Репозиторий и сборки: <a href="https://github.com/JunDevX/CSCLIENT">github.com/JunDevX/CSCLIENT</a></li>
        <li>Сообщество: <a href="https://discord.gg/eA8yTy7JZ">discord.gg/eA8yTy7JZ</a></li>
        <li>Сайт: <a href="https://csclient.pages.dev">csclient.pages.dev</a></li>
      </ul>
    `,
  },
  {
    id: "welcome",
    flag: "post",
    title: "Добро пожаловать в новости CounterClient",
    date: "2026-12-17",
    body: `
      <p>Здесь публикуются обновления клиента, новости проекта и инструкции. Лента открывается прямо в лаунчере, а посты добавляются в один файл — <code>post.js</code> — с флагами <code>post</code>, <code>update</code>, <code>info</code> и <code>help</code>.</p>
      <p>Следите за релизами на GitHub и в Discord — ссылки внизу страницы.</p>
    `,
  },
];
