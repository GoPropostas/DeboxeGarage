// Carrega as informações do painel na página inicial
(async () => {
  try {
    const c = await (await fetch("/api/config")).json();
    const atual = +c.meta_atual || 0, alvo = +c.meta_alvo || 1;
    const fmt = n => n.toLocaleString("pt-BR");
    document.getElementById("meta-atual").textContent = fmt(atual);
    document.getElementById("meta-alvo").textContent = fmt(alvo);
    const pct = Math.min(100, Math.round(atual / alvo * 100));
    const barra = document.getElementById("meta-barra");
    barra.setAttribute("aria-valuenow", pct);
    barra.firstElementChild.style.width = pct + "%";

    if (c.destaque_titulo) document.getElementById("destaque-titulo").textContent = c.destaque_titulo;
    if (c.destaque_imagem) {
      const img = new Image();
      img.src = c.destaque_imagem; img.alt = c.destaque_titulo || "Carro em destaque"; img.className = "foto-destaque";
      img.onload = () => document.getElementById("destaque-svg").replaceWith(img);
    }

    const redes = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", whatsapp: "WhatsApp" };
    const lista = document.getElementById("redes-lista");
    const ativos = Object.keys(redes).filter(k => c[k]);
    if (ativos.length) {
      lista.innerHTML = "";
      for (const k of ativos) {
        const a = document.createElement("a");
        a.className = "rede"; a.href = c[k]; a.target = "_blank"; a.rel = "noopener"; a.textContent = redes[k];
        lista.appendChild(a);
      }
    }
  } catch (e) { /* se falhar, a página continua com os valores padrão */ }
})();
