// DEBOXE GARAGE — Worker principal (Etapa 2: banco + painel)
const SEC = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};
const sec = (res) => { const r = new Response(res.body, res); for (const [k, v] of Object.entries(SEC)) r.headers.set(k, v); return r; };
const json = (d, s = 200, h = {}) => sec(new Response(JSON.stringify(d), {
  status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...h } }));

const KEYS = ["meta_atual","meta_alvo","destaque_titulo","destaque_imagem","tiktok","instagram","youtube","whatsapp"];
const URL_KEYS = ["destaque_imagem","tiktok","instagram","youtube","whatsapp"];

async function sha(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function cookie(req, name) {
  const m = (req.headers.get("Cookie") || "").match(new RegExp("(?:^|; )" + name + "=([^;]+)"));
  return m ? m[1] : null;
}
async function getConfig(env) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const c = {}; for (const r of results) if (KEYS.includes(r.key)) c[r.key] = r.value; return c;
}
async function isAdmin(req, env) {
  const t = cookie(req, "dg_sess"); if (!t) return false;
  const row = await env.DB.prepare("SELECT expires_at FROM sessions WHERE token = ?").bind(await sha(t)).first();
  return !!row && row.expires_at > Date.now();
}

async function login(req, env) {
  const ip = req.headers.get("CF-Connecting-IP") || "desconhecido";
  const now = Date.now();
  const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND at > ?").bind(ip, now - 15 * 60e3).first();
  if (n >= 5) return json({ erro: "Muitas tentativas. Espere 15 minutos." }, 429);
  if (!env.ADMIN_PASSWORD) return json({ erro: "A senha do painel ainda não foi cadastrada no Cloudflare." }, 500);
  let body; try { body = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const ok = (await sha(String(body.senha || ""))) === (await sha(env.ADMIN_PASSWORD));
  if (!ok) {
    await env.DB.prepare("INSERT INTO login_attempts (ip, at) VALUES (?, ?)").bind(ip, now).run();
    return json({ erro: "Senha incorreta." }, 401);
  }
  const token = crypto.randomUUID() + crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    env.DB.prepare("DELETE FROM login_attempts WHERE ip = ? OR at < ?").bind(ip, now - 864e5),
    env.DB.prepare("INSERT INTO sessions (token, expires_at) VALUES (?, ?)").bind(await sha(token), now + 7 * 864e5),
  ]);
  return json({ ok: true }, 200, { "Set-Cookie": `dg_sess=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800` });
}

async function logout(req, env) {
  const t = cookie(req, "dg_sess");
  if (t) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(await sha(t)).run();
  return json({ ok: true }, 200, { "Set-Cookie": "dg_sess=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0" });
}

async function saveConfig(req, env) {
  let b; try { b = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const stmts = [];
  for (const k of KEYS) {
    if (!(k in b)) continue;
    let v = String(b[k] ?? "").trim();
    if (k === "meta_atual" || k === "meta_alvo") {
      if (!/^\d{1,9}$/.test(v)) return json({ erro: "A meta precisa ser um número inteiro." }, 400);
    } else if (URL_KEYS.includes(k)) {
      if (v && !/^https:\/\/[^\s<>"]+$/.test(v)) return json({ erro: `O link de ${k} precisa começar com https://` }, 400);
    } else if (v.length > 80) return json({ erro: "O título pode ter no máximo 80 letras." }, 400);
    stmts.push(env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, v));
  }
  if (stmts.length) await env.DB.batch(stmts);
  return json({ ok: true, config: await getConfig(env) });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url); const p = url.pathname; const m = req.method;
    try {
      if (p === "/api/status") return json({ site: "DEBOXE GARAGE", status: "online", loja: "desativada", etapa: 2 });
      if (p === "/api/config" && m === "GET") return json(await getConfig(env));

      if (p.startsWith("/api/admin/")) {
        // Protege contra pedidos enviados de outros sites
        if (m !== "GET" && !(req.headers.get("Content-Type") || "").includes("application/json"))
          return json({ erro: "Pedido inválido." }, 400);
        if (p === "/api/admin/login" && m === "POST") return login(req, env);
        if (p === "/api/admin/logout" && m === "POST") return logout(req, env);
        if (!(await isAdmin(req, env))) return json({ erro: "Faça login." }, 401);
        if (p === "/api/admin/config" && m === "GET") return json(await getConfig(env));
        if (p === "/api/admin/config" && m === "PUT") return saveConfig(req, env);
      }
      if (p.startsWith("/api/")) return json({ erro: "Rota não encontrada." }, 404);
      return sec(await env.ASSETS.fetch(req));
    } catch (e) {
      console.error(e);
      return json({ erro: "Erro no servidor. Confira se o banco de dados foi criado." }, 500);
    }
  },
};
