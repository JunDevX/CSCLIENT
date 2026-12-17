(function () {
  "use strict";

  var FLAGS = {
    post: { label: "Пост", className: "flag-post" },
    update: { label: "Обновление", className: "flag-update" },
    info: { label: "Инфо", className: "flag-info" },
    help: { label: "Помощь", className: "flag-help" },
  };

  var MONTHS = [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря",
  ];

  function formatDate(value) {
    if (typeof value !== "string") return "";
    var parts = value.split("-");
    if (parts.length !== 3) return value;
    var y = Number(parts[0]);
    var m = Number(parts[1]);
    var d = Number(parts[2]);
    if (!y || !m || !d || m < 1 || m > 12) return value;
    return d + " " + MONTHS[m - 1] + " " + y;
  }

  function normalizeFlag(flag) {
    return Object.prototype.hasOwnProperty.call(FLAGS, flag) ? flag : "post";
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var rawPosts = Array.isArray(window.CC_POSTS) ? window.CC_POSTS.slice() : [];
  var posts = rawPosts
    .filter(function (p) { return p && typeof p === "object"; })
    .map(function (p, index) {
      return {
        id: String(p.id || "post-" + index),
        flag: normalizeFlag(p.flag),
        title: String(p.title || "Без заголовка"),
        date: String(p.date || ""),
        version: p.version ? String(p.version) : "",
        body: typeof p.body === "string" ? p.body : "",
        order: index,
      };
    })
    .sort(function (a, b) {
      if (a.date === b.date) return a.order - b.order;
      return a.date < b.date ? 1 : -1;
    });

  var listEl = document.getElementById("post-list");
  var emptyEl = document.getElementById("post-empty");
  var chips = document.querySelectorAll(".chip[data-filter]");
  var currentFilter = "all";

  function renderPosts() {
    if (!listEl) return;
    listEl.innerHTML = "";
    var visible = posts.filter(function (p) {
      return currentFilter === "all" || p.flag === currentFilter;
    });
    if (emptyEl) emptyEl.hidden = visible.length > 0;

    visible.forEach(function (post) {
      var flag = FLAGS[post.flag];
      var card = document.createElement("article");
      card.className = "post-card " + flag.className;
      card.id = "post-" + post.id;

      var head = document.createElement("header");
      head.className = "post-head";

      var badge = document.createElement("span");
      badge.className = "post-flag " + flag.className;
      badge.textContent = flag.label;

      var date = document.createElement("time");
      date.className = "post-date";
      date.setAttribute("datetime", post.date);
      date.textContent = formatDate(post.date);

      head.appendChild(badge);
      if (post.version) {
        var ver = document.createElement("span");
        ver.className = "post-version";
        ver.textContent = "v" + post.version;
        head.appendChild(ver);
      }
      head.appendChild(date);

      var title = document.createElement("h2");
      title.className = "post-title";
      title.textContent = post.title;

      var body = document.createElement("div");
      body.className = "post-body";
      body.innerHTML = post.body;

      card.appendChild(head);
      card.appendChild(title);
      card.appendChild(body);
      listEl.appendChild(card);
    });
  }

  function bindChips() {
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () {
        currentFilter = chip.getAttribute("data-filter") || "all";
        Array.prototype.forEach.call(chips, function (c) {
          var active = c === chip;
          c.classList.toggle("is-active", active);
          c.setAttribute("aria-selected", active ? "true" : "false");
        });
        renderPosts();
      });
    });
  }

  function loadBuilds() {
    var body = document.getElementById("builds-body");
    var updated = document.getElementById("builds-updated");
    if (!body || !window.fetch) return;
    fetch("/builds.json", { headers: { Accept: "application/json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        var builds = Array.isArray(data.builds) ? data.builds : [];
        body.innerHTML = "";
        if (!builds.length) {
          body.innerHTML = '<tr><td colspan="5" class="builds-loading">Список сборок пуст.</td></tr>';
          return;
        }
        builds.forEach(function (b) {
          var tr = document.createElement("tr");

          var tdDate = document.createElement("td");
          tdDate.textContent = b.label || b.date || "";

          var tdId = document.createElement("td");
          tdId.className = "mono";
          tdId.textContent = String(b.id);

          var tdDepots = document.createElement("td");
          tdDepots.className = "mono";
          tdDepots.textContent = (b.depots || []).map(function (d) { return d.id; }).join(", ") || "—";

          var tdManifests = document.createElement("td");
          var ready = (b.depots || []).length > 0 && (b.depots || []).every(function (d) {
            return d.manifest && /^[0-9]+$/.test(String(d.manifest).trim());
          });
          var state = document.createElement("span");
          state.className = "manifest-state " + (ready ? "is-ready" : "is-pending");
          state.textContent = ready ? "готовы" : "ожидаются";
          tdManifests.appendChild(state);

          var tdLink = document.createElement("td");
          var link = document.createElement("a");
          link.href = "https://steamdb.info/patchnotes/" + encodeURIComponent(String(b.id)) + "/";
          link.rel = "noopener noreferrer";
          link.target = "_blank";
          link.textContent = "Открыть";
          tdLink.appendChild(link);

          tr.appendChild(tdDate);
          tr.appendChild(tdId);
          tr.appendChild(tdDepots);
          tr.appendChild(tdManifests);
          tr.appendChild(tdLink);
          body.appendChild(tr);
        });
        if (updated && data.updated) updated.textContent = "обновлено " + formatDate(data.updated);
      })
      .catch(function () {
        body.innerHTML = '<tr><td colspan="5" class="builds-loading">Не удалось загрузить builds.json.</td></tr>';
      });
  }

  renderPosts();
  bindChips();
  loadBuilds();
})();
