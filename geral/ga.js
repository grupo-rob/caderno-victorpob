/* Aba Site e cardápio (GA4). Dados: ga.json (leitura do GA4 de 04/12, página pública: vendas só em %).
   Barras de uma série = #B98A2E; segunda série = #4E8FD0 (validadas no fundo #232120, dataviz validate_palette). */
"use strict";
window.GA = (() => {
  const C1 = "#B98A2E", C2 = "#4E8FD0";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const n = v => v == null ? "–" : (+v).toLocaleString("pt-BR");
  const p = v => (+v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
  let D, root, tip;

  const CSS = `
  .ga { display: grid; gap: 16px; }
  .ga-top { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; justify-content: space-between; }
  .ga-per { font: 800 11px var(--sans); text-transform: uppercase; letter-spacing: .08em; color: var(--muted); }
  .ga-per b { color: var(--kraft); }
  .ga-kpis { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
  .ga-kpi { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; display: grid; gap: 4px; position: relative; overflow: hidden; }
  .ga-kpi::before { content: ""; position: absolute; inset: 0 auto 0 0; width: 4px; background: var(--barra); }
  .ga-kpi .k { font-size: 30px; }
  .ga-ins { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); }
  .ga-in { background: linear-gradient(160deg, rgba(178,34,34,.22), rgba(35,33,32,1) 60%); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; display: grid; gap: 6px; }
  .ga-in b { font: 400 19px/1.1 var(--display); text-transform: uppercase; color: var(--kraft); letter-spacing: .01em; }
  .ga-in span { font-size: 13px; color: #E6E1DC; }
  .ga-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); }
  .ga-p { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 18px; display: grid; gap: 14px; align-content: start; min-width: 0; }
  .ga-p.wide { grid-column: 1 / -1; }
  .ga-ph { display: flex; gap: 10px; justify-content: space-between; align-items: center; flex-wrap: wrap; }
  .ga-ph h3 { font-size: 13px; }
  .ga-ph .k-sub { margin-top: 2px; }
  .ga-why { border-left: 3px solid var(--kraft); padding: 8px 12px; background: rgba(196,164,108,.07); border-radius: 0 8px 8px 0; font-size: 13px; color: #ECE7E1; }
  .ga-why::before { content: "O que percebi · "; font: 900 11px var(--sans); letter-spacing: .08em; text-transform: uppercase; color: var(--kraft); }
  .ga-bars { display: grid; gap: 5px; }
  .ga-row { display: grid; grid-template-columns: minmax(110px, 38%) 1fr; gap: 10px; align-items: center; font-size: 12.5px; padding: 2px 0; border-radius: 6px; }
  .ga-row:hover { background: rgba(255,255,255,.04); }
  .ga-row .lb { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #E9E4DF; }
  .ga-track { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .ga-bar { height: 14px; border-radius: 0 4px 4px 0; min-width: 2px; transition: width .5s cubic-bezier(.2,.7,.2,1); }
  .ga-val { font: 800 12px var(--sans); font-variant-numeric: tabular-nums; color: var(--fg); white-space: nowrap; }
  .ga-row.top .lb { color: var(--kraft); font-weight: 800; }
  .ga-ref { position: relative; }
  .ga-fun { display: grid; gap: 8px; }
  .ga-fs { display: grid; grid-template-columns: 150px 1fr; gap: 12px; align-items: center; }
  .ga-fs .lb { font: 800 12px var(--sans); text-transform: uppercase; letter-spacing: .05em; }
  .ga-fb { height: 34px; border-radius: 0 6px 6px 0; background: ${C1}; display: flex; align-items: center; padding-left: 10px; font: 400 18px var(--display); color: #1A1A1A; min-width: 150px; white-space: nowrap; }
  .ga-drop { padding-left: 162px; font-size: 11.5px; color: var(--muted); margin: -2px 0 2px; }
  .ga-drop b { color: var(--bad); }
  .ga-drop b.ok { color: var(--ok); }
  .ga-tab { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  .ga-tab th { text-align: left; }
  .ga-tab td, .ga-tab th { padding: 7px 6px; } .ga-tab th { white-space: normal; line-height: 1.25; vertical-align: bottom; } .ga-tab td:first-child { min-width: 96px; } .ga-tab td { border-bottom: 1px solid var(--line); vertical-align: middle; }
  .ga-mini { display: flex; align-items: center; gap: 6px; }
  .ga-mini i { display: block; height: 10px; border-radius: 0 3px 3px 0; }
  .ga-split { display: flex; height: 26px; border-radius: 6px; overflow: hidden; gap: 2px; }
  .ga-split span { display: flex; align-items: center; padding: 0 8px; font: 800 11px var(--sans); color: #1A1A1A; white-space: nowrap; }
  .ga-med { display: grid; gap: 8px; }
  .ga-med div { display: grid; grid-template-columns: 22px 1fr; gap: 8px; font-size: 12.5px; }
  .ga-med i { font-style: normal; font-weight: 900; text-align: center; }
  .ga-med .ok i { color: var(--ok); } .ga-med .warn i { color: var(--warn); } .ga-med .info i { color: var(--muted); }
  .ga-med small { display: block; color: var(--muted); }
  .ga-tip { position: fixed; z-index: 50; pointer-events: none; background: #111; border: 1px solid var(--kraft); color: #fff; padding: 7px 10px; border-radius: 8px; font: 600 12px/1.35 var(--sans); max-width: 260px; opacity: 0; transition: opacity .12s; box-shadow: 0 6px 20px rgba(0,0,0,.5); }
  .ga-tip b { color: var(--kraft); }
  .ga [hidden] { display: none !important; }
  @media (max-width: 560px) { .ga-fs { grid-template-columns: 1fr; gap: 4px; } .ga-drop { padding-left: 0; } .ga-row { grid-template-columns: minmax(96px, 42%) 1fr; } }
  @media (prefers-reduced-motion: reduce) { .ga-bar { transition: none; } }`;

  /* barras horizontais de uma série; fmt: "n" ou "pct"; ref = linha de média opcional */
  function bars(rows, { fmt = "n", cor = C1, tipf, ref } = {}) {
    const max = Math.max(...rows.map(r => r[1]), ref || 0) || 1;
    const f = fmt === "pct" ? p : n;
    return `<div class="ga-bars" role="list">${rows.map((r, i) => {
      const w = (r[1] / max * 100).toFixed(1);
      const t = tipf ? tipf(r) : `<b>${esc(r[0])}</b><br>${f(r[1])}`;
      return `<div class="ga-row${i === 0 ? " top" : ""}" role="listitem" data-tip="${esc(t)}" tabindex="0"><span class="lb">${esc(r[0])}</span><span class="ga-track"><span class="ga-bar" style="width:${w}%;background:${cor}"></span><span class="ga-val">${f(r[1])}</span></span></div>`;
    }).join("")}</div>`;
  }
  const chips = (grp, opts, on) => `<div class="chips" data-grp="${grp}">${opts.map(([k, l]) => `<button type="button" class="chip${k === on ? " on" : ""}" data-k="${k}" aria-pressed="${k === on}">${esc(l)}</button>`).join("")}</div>`;
  const panel = (grupo, titulo, sub, corpo, why, extra = "", wide = false) =>
    `<article class="ga-p${wide ? " wide" : ""}" data-grupo="${grupo}"><div class="ga-ph"><div><h3>${esc(titulo)}</h3>${sub ? `<div class="k-sub">${sub}</div>` : ""}</div>${extra}</div>${corpo}${why ? `<p class="ga-why">${esc(why)}</p>` : ""}</article>`;

  function kpis() {
    return `<div class="ga-kpis">${D.kpis.map(k => `<div class="ga-kpi"><span class="k-label">${esc(k.lbl)}</span><span class="k${k.k === "conv" || k.k === "leads" ? " ac" : ""}">${k.fmt === "pct" ? p(k.v) : n(k.v)}</span><span class="k-sub">${esc(k.sub)}</span></div>`).join("")}</div>`;
  }
  function insights() {
    return `<div class="ga-ins">${D.destaques.map(([t, x]) => `<div class="ga-in"><b>${esc(t)}</b><span>${esc(x)}</span></div>`).join("")}</div>`;
  }
  function funil() {
    const E = D.funil.etapas;
    const corpo = `<div class="ga-fun">${E.map((e, i) => {
      const drop = i ? Math.round((1 - e[2] / E[i - 1][2]) * 100) : null;
      const val = e[1] == null ? p(e[2]) : `${n(e[1])} · ${p(e[2])}`;
      return `${i ? `<div class="ga-drop">${drop > 50 ? `<b>−${drop}%</b>` : `<b class="ok">−${drop}%</b>`} na passagem</div>` : ""}
      <div class="ga-fs" data-tip="${esc(`<b>${e[0]}</b><br>${e[1] == null ? "" : n(e[1]) + " pessoas · "}${p(e[2])} de quem viu um produto`)}" tabindex="0"><span class="lb">${esc(e[0])}</span><span class="ga-fb" style="width:${Math.max(e[2], 12)}%">${val}</span></div>`;
    }).join("")}</div>`;
    return panel("cardapio", "Funil de compra do Cardápio Digital", "pessoas · % de quem viu um produto (28 dias)", corpo, D.funil.txt, "", true);
  }

  const BMET = { vistos: ["Vistos no cardápio", "n"], carrinho: ["No carrinho", "n"], vendidos_pct: ["% das unidades vendidas", "pct"], site: ["Cliques no site", "n"] };
  function burgers(m = "vistos") {
    const [l, f] = BMET[m];
    const extra = chips("bmet", Object.entries(BMET).map(([k, v]) => [k, v[0]]), m);
    return panel("cardapio site", "O que o público mais procurou", `${esc(l)}${m === "site" ? " · botão “quero este” do site" : " · Cardápio Digital"}`, `<div data-slot="bur">${bars(D.burgers[m], { fmt: f })}</div>`, D.burgers.txt, extra);
  }
  const OMET = { posicao: "Onde foi clicado", destino: "Para qual loja" };
  function botoes(m = "posicao") {
    return panel("site", "Botões de “Peça agora”", "cliques que levaram ao Cardápio Digital", `<div data-slot="bot">${bars(D.botoes[m])}</div>`, D.botoes.txt, chips("omet", Object.entries(OMET), m));
  }
  function lojas() {
    const L = D.lojas.conv, media = 6.9;
    const corpo = bars(L, { fmt: "pct", tipf: r => `<b>${esc(r[0])}</b><br>${p(r[1])} das visualizações viraram compra<br>${n(r[2])} produtos vistos${r[1] < media ? "<br>abaixo da média da rede (6,9%)" : ""}` }) + `<p class="k-sub">${esc(D.lojas.nota)} Média da rede: 6,9%.</p>`;
    return panel("cardapio", "Conversão por loja", "% das visualizações de produto que viraram compra", corpo, D.lojas.txt);
  }
  function sg() {
    const F = D.sg.funil, base = F[0][1];
    const jorn = bars(F, { tipf: r => `<b>${esc(r[0])}</b><br>${n(r[1])} pessoas · ${p(r[1] / base * 100)} de quem entrou` });
    const corpo = `<div class="ga-grid" style="gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))">
      <div><div class="k-label" style="margin-bottom:8px">Jornada (pessoas)</div>${jorn}</div>
      <div><div class="k-label" style="margin-bottom:8px">Botões mais clicados</div>${bars(D.sg.cta.slice(0, 8))}</div>
      <div><div class="k-label" style="margin-bottom:8px">Bairros consultados no checador</div>${bars(D.sg.bairros, { tipf: r => `<b>${esc(r[0])}</b><br>${n(r[1])} consultas${r[0] === "Fora da área" ? " · 33% do total" : ""}` })}</div>
    </div>`;
    return panel("sg", "LP de São Gonçalo", "inauguração · cadastro com cupom e checador de bairro", corpo, D.sg.txt, "", true);
  }
  function canais() {
    const L = D.canais.linhas, mx = [1, 2, 3].map(i => Math.max(...L.map(r => r[i])));
    const mini = (v, i, cor, txt) => `<span class="ga-mini"><i style="width:${Math.max(v / mx[i - 1] * 56, 2)}px;background:${cor}"></i>${txt}</span>`;
    const corpo = `<div class="tw"><table class="ga-tab"><thead><tr><th>Canal</th><th>Visitas</th><th>Eventos principais</th><th>% das compras</th></tr></thead><tbody>${L.map(r =>
      `<tr data-tip="${esc(`<b>${r[0]}</b><br>${n(r[1])} visitas · ${n(r[2])} eventos principais (cadastro ou compra)<br>${p(r[3])} das compras do cardápio`)}"><td>${esc(r[0])}</td><td>${mini(r[1], 1, C1, n(r[1]))}</td><td>${mini(r[2], 2, C1, n(r[2]))}</td><td>${mini(r[3], 3, C2, p(r[3]))}</td></tr>`).join("")}</tbody></table></div>
      <p class="k-sub">Cada coluna tem a própria escala. Evento principal = cadastro na LP ou compra.</p>`;
    return panel("canais", "De onde vem quem cadastra e quem compra", "por canal de chegada", corpo, D.canais.txt);
  }
  function publico() {
    const corpo = `${bars(D.publico.cidades)}<div><div class="k-label" style="margin:6px 0 8px">Dispositivo</div><div class="ga-split" data-tip="<b>Celular 95,5%</b> · computador 4,6%"><span style="flex:95.5;background:${C1}">Celular 95,5%</span><span style="flex:4.6;background:${C2}"></span></div><div class="k-sub" style="margin-top:4px">Computador 4,6%</div></div>`;
    return panel("canais", "Quem é o público", "pessoas por cidade", corpo, D.publico.txt);
  }
  function medicao() {
    const ic = { ok: "✓", warn: "!", info: "i" };
    return panel("canais cardapio site sg", "Qualidade da medição", "o que já foi corrigido e o que falta", `<div class="ga-med">${D.medicao.map(([s, t, x]) => `<div class="${s}"><i aria-label="${s === "ok" ? "resolvido" : s === "warn" ? "pendente" : "limite"}">${ic[s]}</i><span>${esc(t)}<small>${esc(x)}</small></span></div>`).join("")}</div>`, "");
  }

  function render() {
    const VIS = [["tudo", "Tudo"], ["cardapio", "Cardápio"], ["site", "Site"], ["sg", "LP São Gonçalo"], ["canais", "Canais e público"]];
    root.innerHTML = `<div class="ga">
      <div class="ga-top"><div class="chips" data-grp="vis"><span class="lbl2">Visão</span>${VIS.map(([k, l], i) => `<button type="button" class="chip${i ? "" : " on"}" data-k="${k}" aria-pressed="${!i}">${l}</button>`).join("")}</div>
      <span class="ga-per">GA4 · <b>${esc(D.periodo)}</b> · lido em ${esc(D.lido_em)}</span></div>
      ${kpis()}
      ${insights()}
      <div class="ga-grid">${funil()}${burgers()}${botoes()}${lojas()}${canais()}${sg()}${publico()}${medicao()}</div>
      <p class="note">${esc(D.nota)} Explorações completas no GA4: “Raio-X Ogro” e “Funil Ogro · cardápio digital”.</p>
    </div>`;
  }

  function trocaChip(grpEl, b) {
    grpEl.querySelectorAll(".chip").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
  }
  function eventos() {
    root.addEventListener("click", e => {
      const b = e.target.closest(".chip"); if (!b) return;
      const g = b.closest("[data-grp]"), k = b.dataset.k; trocaChip(g, b);
      if (g.dataset.grp === "vis") root.querySelectorAll("[data-grupo]").forEach(a => a.hidden = k !== "tudo" && !a.dataset.grupo.split(" ").includes(k));
      if (g.dataset.grp === "bmet") { const a = g.closest(".ga-p"); a.querySelector("[data-slot=bur]").innerHTML = bars(D.burgers[k], { fmt: BMET[k][1] }); a.querySelector(".k-sub").textContent = BMET[k][0] + (k === "site" ? " · botão “quero este” do site" : " · Cardápio Digital"); }
      if (g.dataset.grp === "omet") g.closest(".ga-p").querySelector("[data-slot=bot]").innerHTML = bars(D.botoes[k]);
    });
    const show = (el, x, y) => { tip.innerHTML = el.dataset.tip; tip.style.opacity = 1; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(x + 14, innerWidth - w - 8) + "px"; tip.style.top = Math.max(8, y - h - 12) + "px"; };
    root.addEventListener("mousemove", e => { const el = e.target.closest("[data-tip]"); if (el) show(el, e.clientX, e.clientY); else tip.style.opacity = 0; });
    root.addEventListener("mouseleave", () => tip.style.opacity = 0);
    root.addEventListener("focusin", e => { const el = e.target.closest("[data-tip]"); if (el) { const r = el.getBoundingClientRect(); show(el, r.left + 40, r.top); } });
    root.addEventListener("focusout", () => tip.style.opacity = 0);
  }

  function inicia(el) {
    root = el;
    if (!document.getElementById("ga-css")) { const s = document.createElement("style"); s.id = "ga-css"; s.textContent = CSS; document.head.appendChild(s); }
    tip = document.createElement("div"); tip.className = "ga-tip"; tip.setAttribute("role", "tooltip"); document.body.appendChild(tip);
    fetch("ga.json?v=1", { cache: "no-cache" }).then(r => r.json()).then(j => { D = j; render(); eventos(); })
      .catch(() => { root.innerHTML = '<p class="err">O ga.json não carregou.</p>'; });
  }
  return { inicia };
})();
