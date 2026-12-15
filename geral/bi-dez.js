/* Aba Comparativo · 1a semana de dezembro (01 a 06/12, ter a dom). Dados: comparativo.json > dez.
   Compara sempre os mesmos dias da semana: 24 a 29/11 (semana anterior) e 03 a 08/11 (um mes antes, sem anuncios).
   Redes em numero; vendas so em %, nunca em reais. */
"use strict";
window.BIDEZ = (() => {
  const MET = { views: "Visualizações", alcance: "Alcance médio por dia", interacoes: "Interações", visitas: "Visitas ao perfil", cliques: "Cliques no link", seguidores: "Novos seguidores" };
  const DS = ["ter", "qua", "qui", "sex", "sáb", "dom"], DZ = ["01/12", "02/12", "03/12", "04/12", "05/12", "06/12"];
  const CMP = { sem: ["24 a 29/11", "semana anterior: anúncios desde 26/11 e Black no dia 27"], mes: ["3 a 8/11", "mesmos dias um mês antes, sem anúncios"], nov: ["Média de novembro", "novembro completo, pela média por dia"] };
  const COR = { mes: "#8A8F98", sem: "#B98A2E", dez: "#D9534F" };
  const DIAS = { sem: ["24", "25", "26", "27", "28", "29"], mes: ["3", "4", "5", "6", "7", "8"] };
  const n = v => v == null ? "–" : Math.round(v).toLocaleString("pt-BR"), c = v => v >= 1e4 ? (v / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : n(v), d1 = v => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pc = v => (v > 0 ? "+" : "") + d1(v) + "%";
  const teto = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 4, 5, 10].map(x => x * p).find(x => x >= v); };
  let A, root, tip, S = { rede: "ig", met: "views", cmp: "sem" };
  const som = a => a.reduce((x, y) => x + y, 0);
  // serie da rede escolhida; "ambas" soma Instagram + Facebook dia a dia
  const ser = (k, j) => { const f = r => A.redes[r][k][j]; if (S.rede !== "ambas") return f(S.rede); const a = f("ig"), b = f("fb"); return a.map((x, i) => x == null || b[i] == null ? null : x + b[i]); };
  const nov = (k, q) => S.rede === "ambas" ? A.redes.ig[k][q] + A.redes.fb[k][q] : A.redes[S.rede][k][q];
  // valor de dezembro e da comparacao, so nos dias que dezembro ja tem leitura
  function par(k, cmp) {
    const d = ser(k, "dez"), ok = d.map(x => x != null), u = ok.filter(Boolean).length, al = k === "alcance";
    const a = som(d.filter((x, i) => ok[i]));
    if (cmp === "nov") { const m = nov(k, "novmed"); return { a: al ? a / u : a, b: al ? m : m * u, u, base: al ? m : m * u }; }
    const b = som(ser(k, cmp).filter((x, i) => ok[i]));
    return { a: al ? a / u : a, b: al ? b / u : b, u, base: b };
  }
  const pill = (a, b, base) => { if (b == null || !b || base < 30) return '<span class="bi-d neutro">base pequena</span>'; const p = (a / b - 1) * 100; return `<span class="bi-d ${p > .05 ? "sobe" : p < -.05 ? "cai" : "neutro"}">${p > .05 ? "▲" : p < -.05 ? "▼" : "="} ${pc(p)}</span>`; };
  const pv = p => p == null ? '<span class="bi-d neutro">sem base</span>' : `<span class="bi-d ${p > .05 ? "sobe" : p < -.05 ? "cai" : "neutro"}">${p > .05 ? "▲" : p < -.05 ? "▼" : "="} ${pc(p)}</span>`;
  const larg = s => Math.max(270, Math.round(root.querySelector(s).clientWidth));
  const barra = (x, y, w, h, cor, op = 1) => { const q = Math.min(3, w / 2, h); return h <= 0 ? "" : `<path class="bi-bar" d="M${x},${y + h}V${y + q}Q${x},${y} ${x + q},${y}H${x + w - q}Q${x + w},${y} ${x + w},${y + q}V${y + h}Z" fill="${cor}" opacity="${op}"/>`; };
  function dica(ls, cx, cy) { tip.replaceChildren(); ls.forEach(([b, s], i) => { const l = document.createElement("div"), t = document.createElement(i ? "b" : "span"); t.textContent = b; l.append(t); if (s) { const x = document.createElement("span"); x.textContent = s; l.append(x); } tip.append(l); }); tip.hidden = false; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, cx + 14)) + "px"; tip.style.top = Math.max(8, cy - tip.offsetHeight - 10) + "px"; }
  const liga = (el, sel, f) => el.querySelectorAll(sel).forEach(h => { const m = (x, y) => dica(f(+h.dataset.i), x, y); h.onpointermove = e => m(e.clientX, e.clientY); h.onpointerleave = h.onblur = () => tip.hidden = true; h.onfocus = () => { const r = h.getBoundingClientRect(); m(r.left, r.top + 40); }; });
  // barras agrupadas por dia da semana: um mes antes, semana anterior, dezembro
  function grupos(id, series, nome) {
    const el = root.querySelector(id), W = larg(id), H = 280, L = 50, B = 40, T = 22, ks = Object.keys(series), mx = teto(Math.max(1, ...ks.flatMap(k => series[k].map(x => x || 0)))), ps = (W - L) / 6, bw = Math.min(18, (ps - 10) / ks.length), Y = v => T + (1 - v / mx) * (H - T - B); let s = "";
    [0, .25, .5, .75, 1].forEach(k => s += `<line x1="${L}" x2="${W}" y1="${Y(mx * k)}" y2="${Y(mx * k)}" class="bi-g"/><text x="${L - 7}" y="${Y(mx * k) + 4}" text-anchor="end" class="bi-t">${c(mx * k)}</text>`);
    for (let i = 0; i < 6; i++) {
      const x0 = L + i * ps + (ps - bw * ks.length - 2 * (ks.length - 1)) / 2;
      ks.forEach((k, q) => { const v = series[k][i], x = x0 + q * (bw + 2); s += v == null ? `<text x="${x + bw / 2}" y="${Y(0) - 6}" text-anchor="middle" class="bi-t">–</text>` : barra(x, Y(v), bw, Y(0) - Y(v), COR[k], k === "dez" ? 1 : .75); });
      const v = series.dez[i]; if (v != null) s += `<text x="${x0 + (ks.length - 1) * (bw + 2) + bw / 2}" y="${Y(v) - 6}" text-anchor="middle" class="bi-t f">${c(v)}</text>`;
      s += `<text x="${L + i * ps + ps / 2}" y="${H - 22}" text-anchor="middle" class="bi-t f">${DS[i]}</text><text x="${L + i * ps + ps / 2}" y="${H - 6}" text-anchor="middle" class="bi-t">${DZ[i].slice(0, 2)}/12</text><rect class="bd-h" data-i="${i}" tabindex="0" x="${L + i * ps}" y="${T}" width="${ps}" height="${H - T}" fill="transparent" aria-label="${DS[i]} ${DZ[i]}: ${n(v)}"/>`;
    }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${nome}">${s}</svg>`;
    liga(el, ".bd-h", i => [[DS[i] + ", " + DZ[i]], [n(series.dez[i]), nome + " em dezembro"], ...(series.sem ? [[n(series.sem[i]), DS[i] + " " + DIAS.sem[i] + "/11"]] : []), ...(series.mes ? [[n(series.mes[i]), DS[i] + " " + DIAS.mes[i] + "/11"]] : [])]);
  }
  // semana a semana, seg a dom: cinza = sem anuncio, dourado = 23 a 29/11 (anuncios desde 26/11 e Black), vermelho = 30/11 a 06/12
  function semanas(id, k) {
    const Q = A.semanas, al = k === "alcance", nd = r => Q.dias[r][k], f = r => Q.redes[r][k];
    const v = (S.rede === "ambas" ? f("ig").map((x, i) => x + f("fb")[i]) : f(S.rede)).map((x, i) => al ? x / 7 : x);
    const parc = (S.rede === "ambas" ? nd("ig").map((x, i) => Math.min(x, nd("fb")[i])) : nd(S.rede));
    const dm = d => d.slice(8) + "/" + d.slice(5, 7), fim = d => { const t = new Date(d + "T12:00:00"); t.setDate(t.getDate() + 6); return t.toISOString().slice(0, 10); };
    const el = root.querySelector(id), W = larg(id), H = 280, L = 50, B = 40, T = 22, N = v.length, mx = teto(Math.max(...v)), ps = (W - L) / N, bw = Math.min(30, ps - 6), Y = x => T + (1 - x / mx) * (H - T - B); let o = "";
    [0, .25, .5, .75, 1].forEach(q => o += `<line x1="${L}" x2="${W}" y1="${Y(mx * q)}" y2="${Y(mx * q)}" class="bi-g"/><text x="${L - 7}" y="${Y(mx * q) + 4}" text-anchor="end" class="bi-t">${c(mx * q)}</text>`);
    v.forEach((x, i) => { const X = L + i * ps + (ps - bw) / 2, ult = i === N - 1, cor = ult ? COR.dez : i === N - 2 ? COR.sem : COR.mes, d = Q.ini[i];
      o += barra(X, Y(x), bw, Y(0) - Y(x), cor, ult ? 1 : .8) + (i >= N - 3 || x === Math.max(...v) ? `<text x="${ult && W < 560 ? X + bw : X + bw / 2}" y="${Y(x) - 6}" text-anchor="${ult && W < 560 ? "end" : "middle"}" class="bi-t f">${c(x)}${parc[i] < 7 ? "*" : ""}</text>` : "");
      if (W >= 560 || (N - 1 - i) % 3 === 0) o += `<text x="${ult && W < 560 ? X + bw : X + bw / 2}" y="${H - 22}" text-anchor="${ult && W < 560 ? "end" : "middle"}" class="bi-t${ult ? " f" : ""}">${dm(d)}</text>`;
      o += `<rect class="bd-w" data-i="${i}" tabindex="0" x="${L + i * ps}" y="${T}" width="${ps}" height="${H - T}" fill="transparent" aria-label="semana de ${dm(d)}: ${c(x)}"/>`; });
    o += `<text x="${L}" y="${H - 4}" class="bi-t">início da semana (segunda)</text>`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${MET[k]} semana a semana">${o}</svg>`;
    liga(el, ".bd-w", i => [["Semana de " + dm(Q.ini[i]) + " a " + dm(fim(Q.ini[i]))], [n(v[i]), MET[k] + (al ? "" : " na semana")], ...(parc[i] < 7 ? [["só " + parc[i] + " dias", "a Meta ainda não liberou o último"]] : []), ...(i && parc[i] === 7 ? [[pc((v[i] / v[i - 1] - 1) * 100), "contra a semana anterior"]] : [])]);
    const u = N - 1, p = v[u - 1] && parc[u] === 7 ? (v[u] / v[u - 1] - 1) * 100 : null;
    root.querySelector("#bd-wo").textContent = `Semana de 30/11 a 06/12: ${c(v[u])}${parc[u] < 7 ? " (só " + parc[u] + " dias)" : ""}${p == null ? " — a comparação com a semana anterior sai quando a Meta liberar o último dia" : ", " + pc(p) + " contra a semana da Black (23 a 29/11)"}. Antes dos anúncios, a média das semanas era de ${c(v.slice(0, N - 2).reduce((a, b) => a + b, 0) / (N - 2))}.`;
  }
  function redes() {
    const R = S.rede === "ambas" ? "Instagram + Facebook" : S.rede === "ig" ? "Instagram" : "Facebook", [cn, cd] = CMP[S.cmp];
    root.querySelector("#bd-per").innerHTML = `<b>${R} · 01 a 06/12 × ${cn}</b> (${cd}). O número grande é o total de dezembro; a seta compara com os mesmos dias da semana.`;
    root.querySelector(".bd-kpis").innerHTML = Object.keys(MET).map(k => { const { a, b, u, base } = par(k, S.cmp), al = k === "alcance"; return `<button type="button" class="bi-kpi${k === S.met ? " on" : ""}" data-k="met" data-v="${k}" aria-pressed="${k === S.met}"><span class="bi-l">${MET[k]}${u < 6 ? ` · até ${DZ[u - 1]}` : ""}</span><span class="bi-v">${c(a)}</span>${pill(a, b, base)}<span class="bi-s">${S.cmp === "nov" ? (al ? "média de novembro: " : "ritmo de novembro: ") : cn + ": "}${c(b)}</span></button>`; }).join("");
    const k = S.met;
    root.querySelector("#bd-t1").textContent = MET[k] + " · semana a semana";
    semanas("#bd-col", k);
    root.querySelector("#bd-mat").innerHTML = `<thead><tr><th>Período</th>${Object.values(MET).map(x => `<th class="n">${x}</th>`).join("")}</tr></thead><tbody>` +
      [["01 a 06/12", "dez"], ["24 a 29/11", "sem"], ["3 a 8/11", "mes"]].map(([t, j]) => `<tr${j === "dez" ? ' class="ba-sel"' : ""}><td>${t}</td>${Object.keys(MET).map(z => { const v = ser(z, j).filter(x => x != null); return `<td class="n">${n(z === "alcance" ? som(v) / v.length : som(v))}</td>`; }).join("")}</tr>`).join("") +
      `<tr><td>Novembro completo<div class="sub">30 dias</div></td>${Object.keys(MET).map(z => `<td class="n">${n(z === "alcance" ? nov(z, "novmed") : nov(z, "nov"))}</td>`).join("")}</tr></tbody>`;
  }
  function vendas() {
    const V = A.vendas, j = S.cmp, [cn] = CMP[j];
    root.querySelector("#bd-ven").innerHTML = Object.entries(V).map(([k, v]) => `<div><span class="bi-l">${k}${/Ticket/.test(k) ? "" : " por dia"} · 01 a 06/12 × ${cn}</span><span class="bi-v">${pc(v[j])}</span><span class="bi-s">${Object.keys(CMP).filter(x => x !== j).map(x => `× ${CMP[x][0].toLowerCase()}: ${pc(v[x])}`).join(" · ")}</span></div>`).join("");
    const cor = p => p == null ? "" : `background:rgba(${p >= 0 ? "76,195,138" : "255,107,94"},${Math.min(.5, Math.abs(p) / 60 * .5).toFixed(2)})`;
    const cel = p => `<td class="n" style="${cor(p)}">${p == null ? "–" : pc(p)}</td>`;
    const lin = (nome, v, b) => `<tr><td>${b ? `<b>${nome}</b>` : nome}</td>${Object.keys(CMP).map(x => cel(v[x])).join("")}</tr>`;
    root.querySelector("#bd-heat").innerHTML = `<thead><tr><th>Unidade</th>${Object.values(CMP).map(([t]) => `<th class="n">× ${t}</th>`).join("")}</tr></thead><tbody>` + lin("Soma das unidades", A.soma, 1) + Object.keys(A.unidades).sort((a, b) => a.localeCompare(b, "pt")).map(u => lin(u, A.unidades[u])).join("") + ["Botafogo", "Ilha do Governador", "Região Oceânica", "São Gonçalo"].map(u => `<tr><td>${u}</td><td colspan="3"><span class="k-sub">${u === "São Gonçalo" ? "abriu em 04/12 · fora deste total (ver a aba SG)" : "sem medição"}</span></td></tr>`).join("") + "</tbody>";
  }
  function site() {
    const X = A.site, t = j => X[j].pedido.map((v, i) => v + X[j].cta[i]);
    const bloco = (k, a, b) => `<div><span class="bi-l">${k} · 01 a 06/12</span><span class="bi-v">${n(a)}</span>${pill(a, b, b)}<span class="bi-s">24 a 29/11: ${n(b)}</span></div>`;
    root.querySelector("#bd-site-k").innerHTML = bloco("Total de cliques no site", som(t("dez")), som(t("sem"))) + bloco("Cliques para pedir", som(X.dez.pedido), som(X.sem.pedido)) + bloco("Cliques em botões da LP de SG", som(X.dez.cta), som(X.sem.cta));
    grupos("#bd-site-d", { sem: t("sem"), dez: t("dez") }, "cliques no site");
    const top = t("dez").indexOf(Math.max(...t("dez")));
    root.querySelector("#bd-site-o").textContent = `O pico foi ${DS[top]}, ${DZ[top]}, com ${n(t("dez")[top])} cliques, ${n(X.dez.pedido[top])} deles para pedir: o dia da inauguração de SG.`;
  }
  function resumo() {
    const V = A.vendas, q = (k, r) => { const o = S.rede; S.rede = r; const x = par(k, "sem"); S.rede = o; return x; }, p = x => pc((x.a / x.b - 1) * 100);
    const iv = q("views", "ig"), is = q("seguidores", "ig"), sv = q("visitas", "ambas");
    root.querySelector("#bd-res").innerHTML = [
      `<b>Vendas:</b> ${pc(V.Pedidos.sem)} de pedidos por dia sobre a semana da Black (24 a 29/11), ${pc(V.Pedidos.mes)} sobre os mesmos dias de novembro sem anúncio e ${pc(V.Pedidos.nov)} sobre a média de novembro. Ticket médio ${pc(V["Ticket médio"].sem)} contra a semana anterior e ${pc(V["Ticket médio"].nov)} contra novembro.`,
      `<b>Instagram:</b> ${c(iv.a)} visualizações (${p(iv)} sobre 24 a 29/11) e ${n(is.a)} novos seguidores até 05/12 (${p(is)} sobre os mesmos dias da semana anterior).`,
      `<b>Visitas ao perfil, Instagram + Facebook:</b> ${n(sv.a)} (${p(sv)}). O Facebook entregou menos alcance que na semana da Black, mas trouxe mais visitas e interações.`,
      `<b>Site:</b> ${n(som(A.site.dez.pedido) + som(A.site.dez.cta))} cliques, ${pc(((som(A.site.dez.pedido) + som(A.site.dez.cta)) / (som(A.site.sem.pedido) + som(A.site.sem.cta)) - 1) * 100)} sobre a semana anterior, puxados pela inauguração de SG.`
    ].map(x => `<li>${x}</li>`).join("");
  }
  function pinta() {
    root.querySelectorAll("[data-k]").forEach(b => { const on = String(S[b.dataset.k]) === b.dataset.v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    root.querySelector("#bd-leg").innerHTML = [["mes", "sem anúncios"], ["sem", "23 a 29/11 · Black"], ["dez", "30/11 a 06/12"]].map(([k, t]) => `<span><i style="background:${COR[k]}"></i>${t}</span>`).join("");
    if (!root.clientWidth) return; resumo(); redes(); vendas(); site();
  }
  function inicia(el, dados) {
    A = dados; root = el; const sl = (k, v, t) => `<button type="button" class="chip" data-k="${k}" data-v="${v}">${t}</button>`;
    root.innerHTML = `<div class="card"><div class="card-h"><h3>1ª semana de dezembro · 01 a 06/12 (ter a dom)</h3><span class="k-sub">lido em ${A.lido_em.split("-").reverse().join("/")}</span></div><ul class="bd-res" id="bd-res"></ul></div>
    <div class="bi-slicer"><div class="chips"><span class="lbl2">Rede</span>${sl("rede", "ig", "Instagram")}${sl("rede", "fb", "Facebook")}${sl("rede", "ambas", "Instagram + Facebook")}</div><div class="chips"><span class="lbl2">Comparar com</span>${sl("cmp", "sem", "24 a 29/11 · semana anterior")}${sl("cmp", "mes", "3 a 8/11 · sem anúncios")}${sl("cmp", "nov", "média de novembro")}</div></div>
    <p class="note" id="bd-per"></p><div class="bi-kpis bd-kpis"></div>
    <div class="card"><div class="card-h"><h3 id="bd-t1"></h3><div class="legend" id="bd-leg"></div></div><div class="bi-c" id="bd-col"></div><p class="note" id="bd-wo"></p><p class="note">Semanas cheias, de segunda a domingo, desde 31/08: todas têm os mesmos sete dias, então a comparação é justa. Alcance é a média por dia da semana. * = semana com dia ainda sem leitura.</p></div>
    <div class="card"><h3>Redes · a semana contra as anteriores</h3><div class="tw"><table id="bd-mat"></table></div></div>
    <div class="card"><div class="card-h"><h3>Vendas · total das 10 unidades medidas</h3><span class="k-sub">variação em %, sem valores em reais</span></div><div class="bi-ven" id="bd-ven"></div><div class="tw"><table id="bd-heat"></table></div><p class="note">Faturamento por unidade, pela média por dia. A lista por loja do ERP é outra base que o total: leia como tendência.</p></div>
    <div class="card"><div class="card-h"><h3>Cliques no site · ogrosteaks.com.br</h3><span class="k-sub">Google Analytics · contra 24 a 29/11</span></div><div class="bi-ven" id="bd-site-k"></div><div class="bi-c" id="bd-site-d"></div><p class="note" id="bd-site-o"></p></div>
    <p class="note">Sempre os mesmos dias da semana (terça a domingo), para não comparar fim de semana com dia útil. A semana de 24 a 29/11 teve anúncios a partir de 26/11 e a Black no dia 27; a de 3 a 8/11 não teve anúncio; de 01 a 06/12 todos os dias tiveram anúncio. Redes: Meta Business Suite; "novos seguidores" do Instagram em 06/12 a Meta ainda não liberou, então essa comparação vai até 05/12 nos dois lados. Vendas: ERP Databite, operação Ogro Steaks, todos os canais; São Gonçalo é outra operação no ERP e não entra aqui. Site: cliques para pedir + botões da LP de SG, sem contar quem recusou os cookies.</p>`;
    tip = document.createElement("div"); tip.className = "bi-tip"; tip.hidden = true; document.body.append(tip);
    root.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (!b) return; S[b.dataset.k] = b.dataset.v; tip.hidden = true; pinta(); });
    let w = 0; new ResizeObserver(() => { if (root.clientWidth && root.clientWidth !== w) { w = root.clientWidth; pinta(); } }).observe(root); pinta();
  }
  return { inicia };
})();
