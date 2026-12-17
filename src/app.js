(function () {
  "use strict";

  const ICONS = {
    refresh:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0 0 14.3 4.3L20 15.5"/><path d="M20 20v-4.5h-4.5"/></svg>',
    sliders:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h9"/><path d="M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9" cy="17" r="2"/></svg>',
    chevron:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    user:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-3.6 3.4-5.6 7-5.6s6.3 2 7 5.6"/></svg>',
    install:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10.5"/><path d="M7.8 10.5l4.2 4.2 4.2-4.2"/><path d="M5 19.2h14"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8.5 5.4v13.2a.8.8 0 0 0 1.22.68l10.4-6.6a.8.8 0 0 0 0-1.36L9.72 4.72A.8.8 0 0 0 8.5 5.4z" fill="currentColor"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2.4" fill="currentColor"/></svg>',
    cancel:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5l11 11"/><path d="M17.5 6.5l-11 11"/></svg>',
    update:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 18.5V6"/><path d="M7.4 10.4L12 5.8l4.6 4.6"/><path d="M5 19.5h14"/></svg>',
    lock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.8" width="14" height="9.2" rx="2.2"/><path d="M8 10.8V8a4 4 0 0 1 8 0v2.8"/></svg>',
    repo:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7l-5 5 5 5"/><path d="M15 7l5 5-5 5"/></svg>',
    discord:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6.2h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6.2L8 20.8v-3.6H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z"/><path d="M8.3 11.7h.01"/><path d="M12 11.7h.01"/><path d="M15.7 11.7h.01"/></svg>',
    external:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5h5v5"/><path d="M19 5l-8.2 8.2"/><path d="M11 7.5H7.2a2 2 0 0 0-2 2V17a2 2 0 0 0 2 2H15a2 2 0 0 0 2-2v-3.6"/></svg>',
    news:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="14" rx="2.2"/><path d="M8 9.2h8"/><path d="M8 12.8h8"/><path d="M8 16.2h5"/></svg>',
    info:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6.5 6.5l11 11"/><path d="M17.5 6.5l-11 11"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.6l4.4 4.4L19 7.4"/></svg>',
  };

  const BRAND_SVG =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="cc-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d242e"/><stop offset="1" stop-color="#0c0f13"/></linearGradient>' +
    '<linearGradient id="cc-acc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#59c2ff"/><stop offset="1" stop-color="#2a66ff"/></linearGradient></defs>' +
    '<rect width="48" height="48" rx="11" fill="url(#cc-bg)"/>' +
    '<circle cx="24" cy="24" r="12.5" fill="none" stroke="url(#cc-acc)" stroke-width="4.2" stroke-linecap="round" stroke-dasharray="59 20" transform="rotate(-52 24 24)"/>' +
    '<circle cx="24" cy="24" r="3.1" fill="#e9f3ff"/>' +
    '<rect x="22.6" y="5.5" width="2.8" height="5.4" rx="1.2" fill="#59c2ff"/>' +
    '<rect x="22.6" y="37.1" width="2.8" height="5.4" rx="1.2" fill="#2a66ff"/>' +
    '<rect x="5.5" y="22.6" width="5.4" height="2.8" rx="1.2" fill="#59c2ff"/>' +
    '</svg>';

  const DEMO_BUILDS = [
    [211095, "12.03.2014", "12 марта 2014"],
    [211769, "13.03.2014", "13 марта 2014"],
    [223088, "28.03.2014", "28 марта 2014"],
    [252923, "02.05.2014", "2 мая 2014"],
    [289617, "05.06.2014", "5 июня 2014"],
    [316330, "04.07.2014", "4 июля 2014"],
    [322896, "11.07.2014", "11 июля 2014"],
    [323058, "11.07.2014", "11 июля 2014 (фикс)"],
    [334983, "24.07.2014", "24 июля 2014"],
    [368130, "29.08.2014", "29 августа 2014"],
    [419458, "23.10.2014", "23 октября 2014"],
    [441928, "13.11.2014", "13 ноября 2014"],
    [450204, "21.11.2014", "21 ноября 2014"],
    [469180, "11.12.2014", "11 декабря 2014"],
  ].map(function (row) {
    return {
      id: row[0],
      date: row[1],
      label: row[2],
      depots: [
        { id: 731, manifest: "" },
        { id: 732, manifest: "" },
      ],
      has_manifests: false,
      installed: false,
      running: false,
      installing: false,
      update_available: false,
      size_bytes: 0,
      path: "",
    };
  });

  const IS_TAURI = !!(window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.event);

  function sanitizeNickname(value) {
    return String(value || "")
      .replace(/[^A-Za-z0-9_.\-\[\]]/g, "")
      .slice(0, 32);
  }

  function makeDemoBackend() {
    const config = { nickname: "", selected_build: null, bypass_steam_require: false };
    return {
      invoke: function (cmd, args) {
        args = args || {};
        switch (cmd) {
          case "get_bootstrap":
            return Promise.resolve({
              version: "0.1.0",
              repo_url: "https://github.com/JunDevX/CSCLIENT",
              discord_url: "https://discord.gg/eA8yTy7JZ",
              site_url: "https://csclient.pages.dev",
              news_url: "https://csclient.pages.dev/news",
              config: Object.assign({}, config),
              builds: DEMO_BUILDS,
            });
          case "get_builds":
            return Promise.resolve(DEMO_BUILDS);
          case "sync_builds":
            return Promise.reject("Демо-режим: синхронизация с сайтом недоступна");
          case "set_nickname":
            config.nickname = sanitizeNickname(args.nickname);
            return Promise.resolve(config.nickname);
          case "set_selected_build":
            config.selected_build = args.buildId;
            return Promise.resolve();
          case "install_build":
            return Promise.reject("Демо-режим: установка доступна только в приложении");
          case "cancel_install":
          case "close_game":
          case "play_build":
          case "set_news_bounds":
          case "set_news_visible":
          case "set_bypass_steam_require":
            return Promise.resolve();
          case "run_update":
            return Promise.reject("Демо-режим: проверка обновлений доступна только в приложении");
          case "check_update":
            return Promise.resolve({ available: false, message: "Демо-режим" });
          case "open_external":
            window.open(args.url, "_blank", "noopener");
            return Promise.resolve();
          default:
            return Promise.resolve();
        }
      },
      listen: function () {
        return Promise.resolve(function () {});
      },
    };
  }

  const backend = IS_TAURI
    ? {
        invoke: function (cmd, args) {
          return window.__TAURI__.core.invoke(cmd, args || {});
        },
        listen: function (event, handler) {
          return window.__TAURI__.event.listen(event, handler);
        },
      }
    : makeDemoBackend();

  const invoke = backend.invoke;

  const el = {};
  const ids = [
    "brand-mark",
    "version-pill",
    "btn-check-updates",
    "btn-settings",
    "top-status",
    "top-status-text",
    "top-status-fill",
    "news-slot",
    "news-placeholder",
    "news-open-external",
    "info-title",
    "info-meta",
    "info-badge",
    "info-progress",
    "progress-fill",
    "progress-text",
    "info-notice",
    "nickname",
    "build-select",
    "build-select-btn",
    "build-select-value",
    "build-select-list",
    "action-btn",
    "action-icon",
    "action-label",
    "settings-modal",
    "settings-close",
    "opt-bypass",
    "about-version",
    "toast",
  ];
  ids.forEach(function (id) {
    el[id] = document.getElementById(id);
  });

  const state = {
    version: "0.1.0",
    repoUrl: "https://github.com/JunDevX/CSCLIENT",
    discordUrl: "https://discord.gg/eA8yTy7JZ",
    newsUrl: "https://csclient.pages.dev/news",
    builds: [],
    selectedId: null,
    config: { nickname: "", selected_build: null, bypass_steam_require: false },
    progress: {},
    notices: {},
    update: { busy: false, stage: null, kind: "info", message: "", percent: null },
    settingsOpen: false,
    selectOpen: false,
    newsFailed: false,
    toastTimer: null,
    statusTimer: null,
  };

  let newsObserver = null;
  let newsRaf = 0;

  function iconSvg(name) {
    return ICONS[name] || "";
  }

  function renderIcons(root) {
    var scope = root || document;
    var nodes = scope.querySelectorAll("[data-icon]");
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var name = node.getAttribute("data-icon");
      if (ICONS[name] && node.getAttribute("data-icon-ready") !== "1") {
        node.innerHTML = iconSvg(name);
        node.setAttribute("data-icon-ready", "1");
      }
    }
  }

  function formatBytes(bytes) {
    var b = Number(bytes || 0);
    if (b >= 1024 * 1024 * 1024) return (b / (1024 * 1024 * 1024)).toFixed(2) + " ГБ";
    if (b >= 1024 * 1024) return (b / (1024 * 1024)).toFixed(1) + " МБ";
    if (b >= 1024) return Math.round(b / 1024) + " КБ";
    return Math.round(b) + " Б";
  }

  function selectedBuild() {
    for (var i = 0; i < state.builds.length; i++) {
      if (state.builds[i].id === state.selectedId) return state.builds[i];
    }
    return null;
  }

  function actionFor(build) {
    if (!build) return { variant: "install", label: "УСТАНОВИТЬ", icon: "install", disabled: true };
    if (build.installing) return { variant: "cancel", label: "ОТМЕНА", icon: "cancel", disabled: false };
    if (build.running) return { variant: "close", label: "ЗАКРЫТЬ", icon: "stop", disabled: false };
    if (build.update_available) return { variant: "update", label: "ОБНОВИТЬ", icon: "update", disabled: false };
    if (build.installed) return { variant: "play", label: "ИГРАТЬ", icon: "play", disabled: false };
    return { variant: "install", label: "УСТАНОВИТЬ", icon: "install", disabled: false };
  }

  function badgeFor(build) {
    if (!build) return { state: "none", text: "НЕТ СБОРОК" };
    if (build.installing) return { state: "installing", text: "УСТАНОВКА" };
    if (build.running) return { state: "running", text: "ЗАПУЩЕНА" };
    if (build.update_available) return { state: "update", text: "ДОСТУПНО ОБНОВЛЕНИЕ" };
    if (build.installed) return { state: "installed", text: "УСТАНОВЛЕНА" };
    return { state: "none", text: "НЕ УСТАНОВЛЕНА" };
  }

  function setNotice(buildId, kind, text) {
    if (kind) {
      state.notices[buildId] = { kind: kind, text: text };
    } else {
      delete state.notices[buildId];
    }
  }

  function renderInfo() {
    var b = selectedBuild();
    if (!b) {
      el["info-title"].textContent = "Сборка не выбрана";
      el["info-meta"].textContent = "Список сборок пуст или ещё загружается";
      el["info-badge"].textContent = "НЕТ СБОРОК";
      el["info-badge"].setAttribute("data-state", "none");
      el["info-progress"].hidden = true;
      el["info-notice"].hidden = true;
      return;
    }

    el["info-title"].textContent = b.label + " · Build " + b.id;

    var meta = [];
    meta.push(b.date ? "Дата: " + b.date : "Дата не указана");
    var depotIds = (b.depots || []).map(function (d) { return d.id; });
    meta.push("Депо: " + (depotIds.length ? depotIds.join(", ") : "—"));
    if (!b.has_manifests) {
      meta.push("манифесты ещё не заданы");
    } else if (b.installed) {
      meta.push("занято " + formatBytes(b.size_bytes));
    }
    if (b.installed && b.path) meta.push(b.path);
    el["info-meta"].textContent = meta.join(" · ");

    var badge = badgeFor(b);
    el["info-badge"].textContent = badge.text;
    el["info-badge"].setAttribute("data-state", badge.state);

    var p = state.progress[b.id];
    var pct = p && typeof p.percent === "number" ? Math.max(0, Math.min(100, p.percent)) : null;
    var showProgress = !!(b.installing && p);
    el["info-progress"].hidden = !showProgress;
    if (showProgress) {
      if (pct === null) {
        el["progress-fill"].classList.add("is-indeterminate");
        el["progress-fill"].style.width = "";
      } else {
        el["progress-fill"].classList.remove("is-indeterminate");
        el["progress-fill"].style.width = pct + "%";
      }
      el["progress-text"].textContent = p.message || "Подготовка…";
    } else {
      el["progress-fill"].classList.remove("is-indeterminate");
    }

    var notice = state.notices[b.id];
    if (!notice && b.has_manifests && b.installed && b.update_available && !b.running && !b.installing) {
      notice = { kind: "warn", text: "Манифесты сборки изменились — нажмите ОБНОВИТЬ, чтобы переустановить её." };
    }
    if (!notice && !b.has_manifests && !b.installed && !b.installing) {
      notice = {
        kind: "info",
        text: "Манифесты этой сборки ещё не добавлены в builds.json. Кнопка УСТАНОВИТЬ станет рабочей, когда список сборок обновится на csclient.pages.dev.",
      };
    }
    el["info-notice"].hidden = !notice;
    if (notice) {
      el["info-notice"].setAttribute("data-kind", notice.kind);
      el["info-notice"].textContent = notice.text;
    }
  }

  function renderDock() {
    var b = selectedBuild();
    var act = actionFor(b);
    el["action-btn"].setAttribute("data-variant", act.variant);
    el["action-btn"].disabled = act.disabled;
    el["action-label"].textContent = act.label;
    el["action-icon"].innerHTML = iconSvg(act.icon);
  }

  function renderSelect() {
    var b = selectedBuild();
    el["build-select-value"].textContent = b ? b.label + " · " + b.id : "Нет сборок";
    var list = el["build-select-list"];
    list.innerHTML = "";
    state.builds.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "select-option";
      li.setAttribute("role", "option");
      li.setAttribute("data-id", String(item.id));
      li.setAttribute("aria-selected", item.id === state.selectedId ? "true" : "false");
      if (item.installed) li.classList.add("is-installed");

      var label = document.createElement("span");
      label.className = "opt-label";
      label.textContent = item.label;
      var id = document.createElement("span");
      id.className = "opt-id";
      id.textContent = String(item.id);
      var mark = document.createElement("span");
      mark.className = "opt-mark";
      mark.title = "Установлена";

      li.appendChild(label);
      li.appendChild(id);
      li.appendChild(mark);
      list.appendChild(li);
    });
  }

  function renderUpdateStatus() {
    var u = state.update;
    if (!u.stage) {
      el["top-status"].hidden = true;
      el["btn-check-updates"].disabled = false;
      return;
    }
    el["top-status"].hidden = false;
    el["top-status"].classList.toggle("is-error", u.kind === "error");
    el["top-status"].classList.toggle("is-ok", u.kind === "ok");
    el["top-status-text"].textContent = u.message;
    var pct = typeof u.percent === "number" ? Math.max(0, Math.min(100, u.percent)) : null;
    el["top-status-fill"].style.width = pct === null ? "35%" : pct + "%";
    el["top-status-fill"].style.opacity = pct === null ? "0.7" : "1";
    el["btn-check-updates"].disabled = !!u.busy;
  }

  function renderAll() {
    renderSelect();
    renderInfo();
    renderDock();
    renderUpdateStatus();
  }

  function pickSelected() {
    if (state.selectedId && state.builds.some(function (b) { return b.id === state.selectedId; })) {
      return state.selectedId;
    }
    var fromConfig = state.config.selected_build;
    if (fromConfig && state.builds.some(function (b) { return b.id === fromConfig; })) {
      return fromConfig;
    }
    return state.builds.length ? state.builds[0].id : null;
  }

  async function refreshBuilds() {
    try {
      var list = await invoke("get_builds");
      if (Array.isArray(list)) {
        state.builds = list;
        state.selectedId = pickSelected();
        renderAll();
      }
    } catch (_) {
      /* состояние обновится при следующем событии */
    }
  }

  function showToast(text, kind) {
    el["toast"].textContent = text;
    el["toast"].setAttribute("data-kind", kind || "info");
    el["toast"].hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el["toast"].hidden = true;
    }, 4500);
  }

  /* ── WebView новостей ─────────────────────────────────── */

  function setNewsVisible(visible) {
    if (!IS_TAURI) return;
    invoke("set_news_visible", { visible: !!visible }).catch(function () {});
  }

  function syncNewsBounds() {
    if (!IS_TAURI) return;
    if (state.newsFailed) return;
    var r = el["news-slot"].getBoundingClientRect();
    var inset = 1;
    var x = Math.round(r.left + inset);
    var y = Math.round(r.top + inset);
    var w = Math.max(0, Math.round(r.width - inset * 2));
    var h = Math.max(0, Math.round(r.height - inset * 2));
    if (w < 12 || h < 12) {
      setNewsVisible(false);
      return;
    }
    invoke("set_news_bounds", { x: x, y: y, width: w, height: h })
      .then(function () {
        if (state.settingsOpen || state.selectOpen) setNewsVisible(false);
      })
      .catch(function (err) {
        state.newsFailed = true;
        var ph = el["news-placeholder"];
        var errLine = document.createElement("div");
        errLine.className = "news-placeholder-error";
        errLine.textContent = "Не удалось встроить новости: " + String(err);
        ph.appendChild(errLine);
      });
  }

  function scheduleNewsSync() {
    if (newsRaf) cancelAnimationFrame(newsRaf);
    newsRaf = requestAnimationFrame(function () {
      newsRaf = 0;
      syncNewsBounds();
    });
  }

  function setupNewsObservers() {
    if (typeof ResizeObserver !== "undefined") {
      newsObserver = new ResizeObserver(scheduleNewsSync);
      newsObserver.observe(el["news-slot"]);
    }
    window.addEventListener("resize", scheduleNewsSync);
  }

  /* ── Dropdown выбора билда ────────────────────────────── */

  function openSelect() {
    if (state.selectOpen) return;
    state.selectOpen = true;
    el["build-select-list"].hidden = false;
    el["build-select-btn"].setAttribute("aria-expanded", "true");
    setNewsVisible(false);
    var active = el["build-select-list"].querySelector('[aria-selected="true"]');
    if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
  }

  function closeSelect() {
    if (!state.selectOpen) return;
    state.selectOpen = false;
    el["build-select-list"].hidden = true;
    el["build-select-btn"].setAttribute("aria-expanded", "false");
    if (!state.settingsOpen) setNewsVisible(true);
  }

  async function selectBuild(id) {
    state.selectedId = id;
    closeSelect();
    renderAll();
    try {
      await invoke("set_selected_build", { buildId: id });
    } catch (_) {
      /* выбор всё равно остаётся в интерфейсе */
    }
  }

  /* ── Параметры ────────────────────────────────────────── */

  function openSettings() {
    state.settingsOpen = true;
    closeSelect();
    el["settings-modal"].hidden = false;
    setNewsVisible(false);
  }

  function closeSettings() {
    state.settingsOpen = false;
    el["settings-modal"].hidden = true;
    if (!state.selectOpen) setNewsVisible(true);
  }

  /* ── Действия ─────────────────────────────────────────── */

  async function onAction() {
    var b = selectedBuild();
    if (!b) return;
    var act = actionFor(b);
    if (act.disabled) return;
    try {
      if (act.variant === "cancel") {
        await invoke("cancel_install", { buildId: b.id });
      } else if (act.variant === "close") {
        await invoke("close_game", { buildId: b.id });
      } else if (act.variant === "play") {
        var clean = await invoke("set_nickname", { nickname: el["nickname"].value });
        el["nickname"].value = clean;
        state.config.nickname = clean;
        await invoke("play_build", { buildId: b.id, nickname: clean });
      } else {
        setNotice(b.id, null);
        delete state.progress[b.id];
        renderInfo();
        await invoke("install_build", { buildId: b.id });
      }
      await refreshBuilds();
    } catch (err) {
      var msg = typeof err === "string" ? err : (err && err.message ? err.message : String(err));
      setNotice(b.id, "error", msg);
      renderInfo();
      showToast(msg, "error");
    }
  }

  async function onCheckUpdates() {
    if (state.update.busy) return;
    if (state.statusTimer) {
      clearTimeout(state.statusTimer);
      state.statusTimer = null;
    }
    state.update = { busy: true, stage: "check", kind: "info", message: "Проверка обновлений…", percent: null };
    renderUpdateStatus();
    try {
      await invoke("run_update");
    } catch (err) {
      var msg = typeof err === "string" ? err : (err && err.message ? err.message : String(err));
      state.update = { busy: false, stage: "error", kind: "error", message: msg, percent: null };
      renderUpdateStatus();
      showToast(msg, "error");
    }
  }

  function handleUpdateProgress(payload) {
    if (!payload) return;
    var u = state.update;
    if (payload.stage === "up-to-date") {
      state.update = { busy: false, stage: "done", kind: "ok", message: payload.message || "Обновлений нет", percent: 100 };
      showToast(payload.message || "Установлена последняя версия", "ok");
      state.statusTimer = setTimeout(function () {
        state.update = { busy: false, stage: null, kind: "info", message: "", percent: null };
        renderUpdateStatus();
      }, 6000);
    } else if (payload.stage === "error") {
      state.update = { busy: false, stage: "error", kind: "error", message: payload.message || "Ошибка обновления", percent: null };
      showToast(payload.message || "Ошибка обновления", "error");
    } else if (payload.stage === "install") {
      state.update = { busy: true, stage: "install", kind: "info", message: payload.message || "Запуск установщика…", percent: 100 };
    } else {
      state.update = {
        busy: true,
        stage: payload.stage || "download",
        kind: "info",
        message: payload.message || "Обновление…",
        percent: typeof payload.percent === "number" ? payload.percent : u.percent,
      };
    }
    renderUpdateStatus();
  }

  function handleInstallProgress(payload) {
    if (!payload || typeof payload.build_id !== "number") return;
    var id = payload.build_id;
    state.progress[id] = payload;
    if (payload.stage === "done") {
      setNotice(id, "ok", "Сборка установлена. Нажмите ИГРАТЬ.");
      scheduleProgressCleanup(id, "done");
    } else if (payload.stage === "error") {
      setNotice(id, "error", payload.message || "Ошибка установки");
      scheduleProgressCleanup(id, "error");
      if (id === state.selectedId) showToast(payload.message || "Ошибка установки", "error");
    } else if (payload.stage === "cancelled") {
      setNotice(id, "info", "Установка отменена.");
      scheduleProgressCleanup(id, "cancelled");
    }
    if (id === state.selectedId) renderInfo();
  }

  function scheduleProgressCleanup(id, stage) {
    setTimeout(function () {
      if (state.progress[id] && state.progress[id].stage === stage) {
        delete state.progress[id];
        if (id === state.selectedId) renderInfo();
      }
    }, 3000);
  }

  /* ── События ──────────────────────────────────────────── */

  function bindEvents() {
    el["btn-check-updates"].addEventListener("click", onCheckUpdates);
    el["btn-settings"].addEventListener("click", openSettings);
    el["settings-close"].addEventListener("click", closeSettings);
    el["settings-modal"].addEventListener("click", function (e) {
      if (e.target === el["settings-modal"]) closeSettings();
    });

    el["action-btn"].addEventListener("click", onAction);

    el["build-select-btn"].addEventListener("click", function (e) {
      e.stopPropagation();
      if (state.selectOpen) closeSelect();
      else openSelect();
    });

    el["build-select-list"].addEventListener("click", function (e) {
      var target = e.target;
      while (target && target !== el["build-select-list"] && !target.hasAttribute("data-id")) {
        target = target.parentElement;
      }
      if (target && target.hasAttribute && target.hasAttribute("data-id")) {
        selectBuild(Number(target.getAttribute("data-id")));
      }
    });

    document.addEventListener("click", function (e) {
      if (state.selectOpen && !el["build-select"].contains(e.target)) closeSelect();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (state.settingsOpen) closeSettings();
        else if (state.selectOpen) closeSelect();
      }
    });

    el["nickname"].addEventListener("input", function () {
      var input = el["nickname"];
      var clean = sanitizeNickname(input.value);
      if (clean !== input.value) {
        var pos = input.selectionStart;
        input.value = clean;
        try {
          input.setSelectionRange(pos - 1 > 0 ? pos - 1 : 0, pos - 1 > 0 ? pos - 1 : 0);
        } catch (_) {
          /* игнорируем */
        }
      }
    });

    el["nickname"].addEventListener("change", function () {
      var value = sanitizeNickname(el["nickname"].value);
      el["nickname"].value = value;
      invoke("set_nickname", { nickname: value })
        .then(function (clean) {
          state.config.nickname = clean;
          if (el["nickname"].value !== clean) el["nickname"].value = clean;
        })
        .catch(function () {});
    });

    el["news-open-external"].addEventListener("click", function () {
      var url = state.newsUrl || "https://csclient.pages.dev/news";
      invoke("open_external", { url: url }).catch(function (err) {
        showToast(String(err), "error");
      });
    });

    var linkButtons = document.querySelectorAll("[data-link]");
    for (var i = 0; i < linkButtons.length; i++) {
      linkButtons[i].addEventListener("click", function (e) {
        var kind = e.currentTarget.getAttribute("data-link");
        var url = kind === "discord" ? state.discordUrl : state.repoUrl;
        invoke("open_external", { url: url }).catch(function (err) {
          showToast(String(err), "error");
        });
      });
    }
  }

  function listenEvents() {
    backend
      .listen("install-progress", function (event) {
        handleInstallProgress(event.payload);
      })
      .catch(function () {});
    backend
      .listen("build-state-changed", function () {
        refreshBuilds();
      })
      .catch(function () {});
    backend
      .listen("update-progress", function (event) {
        handleUpdateProgress(event.payload);
      })
      .catch(function () {});
  }

  async function boot() {
    el["brand-mark"].innerHTML = BRAND_SVG;
    renderIcons(document);
    bindEvents();
    listenEvents();
    setupNewsObservers();

    try {
      var bootData = await invoke("get_bootstrap");
      state.version = bootData.version || state.version;
      state.repoUrl = bootData.repo_url || state.repoUrl;
      state.discordUrl = bootData.discord_url || state.discordUrl;
      state.newsUrl = bootData.news_url || state.newsUrl;
      state.config = bootData.config || state.config;
      state.builds = Array.isArray(bootData.builds) ? bootData.builds : [];
      state.selectedId = pickSelected();

      el["version-pill"].textContent = "v" + state.version;
      el["about-version"].textContent = state.version;
      el["nickname"].value = sanitizeNickname(state.config.nickname || "");
      el["opt-bypass"].checked = false;
    } catch (err) {
      showToast("Не удалось получить данные клиента: " + String(err), "error");
    }

    renderAll();
    syncNewsBounds();

    invoke("sync_builds")
      .then(function (list) {
        if (Array.isArray(list) && list.length) {
          state.builds = list;
          state.selectedId = pickSelected();
          renderAll();
        }
      })
      .catch(function () {
        /* офлайн — остаётся встроенный список сборок */
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
