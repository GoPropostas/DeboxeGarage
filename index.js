// DEBOXE GARAGE — Worker principal
// Etapa 1: entrega o site (pasta public) e uma rota de verificação.
// As próximas etapas vão adicionar banco de dados, painel, loja e Pix aqui.

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function withSecurity(response) {
  const r = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) r.headers.set(k, v);
  return r;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Rota simples para confirmar que o servidor está funcionando
    if (url.pathname === "/api/status") {
      return withSecurity(Response.json({
        site: "DEBOXE GARAGE",
        status: "online",
        loja: "desativada",
        etapa: 1,
      }));
    }

    // Qualquer outra rota de API ainda não existe
    if (url.pathname.startsWith("/api/")) {
      return withSecurity(Response.json({ erro: "Rota não encontrada" }, { status: 404 }));
    }

    // Páginas e imagens do site
    const res = await env.ASSETS.fetch(request);
    return withSecurity(res);
  },
};
