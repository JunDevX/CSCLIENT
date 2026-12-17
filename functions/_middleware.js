/*
 * Cloudflare Pages middleware — защита сайта CounterClient.
 *
 * Что делает:
 *   1. Если в настройках Pages заданы TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY и SESSION_SECRET,
 *      каждый браузерный посетитель проходит проверку Cloudflare Turnstile и получает
 *      подписанную HttpOnly-cookie на 12 часов.
 *   2. Встроенная WebView лаунчера (User-Agent начинается с "CounterClient/") проходит без
 *      челленджа, чтобы лента новостей открывалась внутри приложения.
 *   3. POST /api/verify проверяет токен Turnstile на стороне Cloudflare и выдаёт cookie.
 *
 * Если переменные окружения не заданы, защита не включается (сайт работает как обычно) —
 * включите её, добавив три переменные в настройках проекта Cloudflare Pages.
 */

const COOKIE_NAME = "cc_pass";
const COOKIE_TTL = 12 * 60 * 60;

function getCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  const parts = header.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) return part.slice(idx + 1).trim();
  }
  return null;
}

function b64url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmacHex(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return b64url(new Uint8Array(signature));
}

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function makeSession(secret) {
  const expires = Math.floor(Date.now() / 1000) + COOKIE_TTL;
  const payload = String(expires);
  const signature = await hmacHex(payload, secret);
  return payload + "." + signature;
}

async function isValidSession(token, secret) {
  if (!token || !secret) return false;
  const idx = token.indexOf(".");
  if (idx <= 0) return false;
  const payload = token.slice(0, idx);
  const signature = token.slice(idx + 1);
  const expires = Number(payload);
  if (!Number.isFinite(expires) || expires < Math.floor(Date.now() / 1000)) return false;
  const expected = await hmacHex(payload, secret);
  return timingSafeEqual(signature, expected);
}

function withHeaders(response, extra) {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("X-CC-Protect", "active");
  if (extra) {
    for (const key of Object.keys(extra)) headers.set(key, extra[key]);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function jsonResponse(data, status, extraHeaders) {
  const headers = new Headers(extraHeaders || {});
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(JSON.stringify(data), { status, headers });
}

async function handleVerify(request, env) {
  if (request.method !== "POST") {
    return jsonResponse({ ok: false, error: "method_not_allowed" }, 405);
  }
  const secretKey = env.TURNSTILE_SECRET_KEY || "";
  const sessionSecret = env.SESSION_SECRET || "";
  if (!secretKey || !sessionSecret) {
    return jsonResponse({ ok: false, error: "protection_not_configured" }, 503);
  }
  let token = "";
  try {
    const body = await request.json();
    token = typeof body.token === "string" ? body.token : "";
  } catch (_) {
    return jsonResponse({ ok: false, error: "bad_request" }, 400);
  }
  if (!token || token.length > 4096) {
    return jsonResponse({ ok: false, error: "missing_token" }, 400);
  }
  const form = new FormData();
  form.append("secret", secretKey);
  form.append("response", token);
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) form.append("remoteip", ip);
  let verdict = null;
  try {
    const resp = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    verdict = await resp.json();
  } catch (_) {
    return jsonResponse({ ok: false, error: "verify_unreachable" }, 502);
  }
  if (!verdict || verdict.success !== true) {
    return jsonResponse({ ok: false, error: "verification_failed" }, 403);
  }
  const session = await makeSession(sessionSecret);
  const cookie = COOKIE_NAME + "=" + session + "; Path=/; Max-Age=" + COOKIE_TTL + "; HttpOnly; Secure; SameSite=Lax";
  return jsonResponse({ ok: true }, 200, { "Set-Cookie": cookie });
}

function challengeResponse(siteKey, request) {
  const safeKey = String(siteKey).replace(/[^A-Za-z0-9_-]/g, "");
  const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="dark">
<title>Проверка безопасности — CounterClient</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
    padding: 24px; font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
    color: #e7eaef;
    background: radial-gradient(900px 500px at 15% -10%, rgba(48,92,160,.28), transparent 62%), #0b0d10;
  }
  .card {
    width: min(460px, 100%); padding: 28px 26px 24px; border-radius: 16px;
    border: 1px solid #2c3440; background: linear-gradient(180deg, #181e26 0%, #101419 100%);
    box-shadow: 0 34px 90px rgba(0,0,0,.6); text-align: center;
  }
  .mark { width: 46px; height: 46px; margin: 0 auto 14px; border-radius: 12px; display: flex; align-items: center; justify-content: center;
    background: linear-gradient(180deg, #5cb9ff, #2f74ff); color: #fff; font-weight: 800; font-size: 20px;
    box-shadow: 0 10px 24px rgba(47,116,255,.32); }
  h1 { margin: 0 0 6px; font-size: 19px; font-weight: 700; letter-spacing: .01em; }
  p { margin: 0 0 18px; color: #8c95a3; font-size: 13.5px; line-height: 1.5; }
  #ts { display: flex; justify-content: center; min-height: 66px; }
  .status { margin-top: 12px; font-size: 12.5px; color: #8c95a3; min-height: 18px; }
  .status.is-error { color: #ff9c9c; }
  .foot { margin-top: 18px; font-size: 11.5px; color: #667181; }
  code { font-family: Consolas, ui-monospace, monospace; font-size: .92em; color: #cfe6ff; }
</style>
</head>
<body>
  <main class="card">
    <div class="mark" aria-hidden="true">C</div>
    <h1>Cloudflare Security Protect</h1>
    <p>Подтвердите, что вы не робот, чтобы открыть сайт CounterClient. Проверка занимает пару секунд и нужна один раз.</p>
    <div id="ts"></div>
    <div class="status" id="status">Загрузка проверки Cloudflare…</div>
    <div class="foot">Защищено Cloudflare Turnstile · <code>csclient.pages.dev</code></div>
  </main>
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>
  <script>
    (function () {
      var statusEl = document.getElementById("status");
      var widgetId = null;
      function setStatus(text, isError) {
        statusEl.textContent = text;
        statusEl.className = "status" + (isError ? " is-error" : "");
      }
      function submitToken(token) {
        setStatus("Проверяем ответ…");
        fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: token })
        }).then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        }).then(function (data) {
          if (data && data.ok) {
            setStatus("Готово, открываем сайт…");
            location.reload();
          } else {
            throw new Error("verification_failed");
          }
        }).catch(function () {
          setStatus("Проверка не пройдена. Попробуйте ещё раз.", true);
          if (window.turnstile && widgetId !== null) {
            try { window.turnstile.reset(widgetId); } catch (e) {}
          }
        });
      }
      function mount() {
        if (!window.turnstile) {
          setTimeout(mount, 250);
          return;
        }
        widgetId = window.turnstile.render("#ts", {
          sitekey: "${safeKey}",
          theme: "dark",
          language: "ru",
          callback: submitToken,
          "error-callback": function () { setStatus("Ошибка проверки Cloudflare. Обновите страницу.", true); },
          "expired-callback": function () { setStatus("Проверка устарела, пройдите её снова.", true); }
        });
        setStatus("Пройдите проверку Cloudflare");
      }
      if (document.readyState === "complete") mount();
      else window.addEventListener("load", mount);
    })();
  </script>
</body>
</html>`;
  return new Response(html, {
    status: 403,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "X-CC-Protect": "challenge",
      "Content-Security-Policy":
        "default-src 'none'; script-src 'unsafe-inline' https://challenges.cloudflare.com; style-src 'unsafe-inline'; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  if (url.pathname === "/api/verify") {
    return handleVerify(request, env);
  }

  const siteKey = env.TURNSTILE_SITE_KEY || "";
  const secretKey = env.TURNSTILE_SECRET_KEY || "";
  const sessionSecret = env.SESSION_SECRET || "";
  const configured = Boolean(siteKey && secretKey && sessionSecret);

  if (!configured) {
    return withHeaders(await next(), { "X-CC-Protect": "unconfigured" });
  }

  const userAgent = request.headers.get("User-Agent") || "";
  if (userAgent.startsWith("CounterClient/")) {
    return withHeaders(await next());
  }

  if (request.method === "GET" || request.method === "HEAD") {
    const token = getCookie(request, COOKIE_NAME);
    if (await isValidSession(token, sessionSecret)) {
      return withHeaders(await next());
    }
  }

  return challengeResponse(siteKey, request);
}
