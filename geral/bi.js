/* Aba Comparativo. Dados: comparativo.json (diario da Meta Business Suite). Cores validadas em fundo #232120. */
"use strict";
window.BI = (() => {
  const MET = { views: ["Visualizações", "soma"], alcance: ["Alcance médio por dia", "media"], interacoes: ["Interações", "soma"], visitas: ["Visitas ao perfil", "soma"], cliques: ["Cliques no link", "soma"], seguidores: ["Novos seguidores", "soma"] };
  const COR = ["#4E8FD0", "#B98A2E", "#D9534F"], MES = { "2026-09": "Setembro", "2026-10": "Outubro", "2026-11": "Novembro", "2026-12": "Dezembro" };
  const n = v => v == null ? "–" : Math.round(v).toLocaleString("pt-BR");
  const c = v => v >= 1e4 ? (v / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : n(v);
  const pc = v => (v > 0 ? "+" : "") + v.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + "%";
  const dm = s => s.slice(8) + "/" + s.slice(5, 7);
  const SEM = { "Botafogo": "sem venda relevante no Databite de setembro a novembro", "Ilha do Governador": "fora do acesso atual ao Databite", "Região Oceânica": "fora do acesso atual ao Databite", "São Gonçalo": "abre em 04/12" };
  let D, S = { rede: "ig", jan: "todos", met: "views", uni: "todas" }, meses, root, tip;

  const ate = () => S.jan === "25" ? 25 : +D.dias.at(-1).slice(8);
  // mesma janela de dias nos 3 meses; se faltar o ultimo dia numa serie, encurta os 3
  const limite = k => { let l = ate(); const v = D.redes[S.rede][k]; for (const m of meses) { let u = 0; D.dias.forEach((d, i) => { if (d.startsWith(m) && v[i] != null) u = Math.max(u, +d.slice(8)); }); l = Math.min(l, u); } return l; };
  const serie = (k, m) => { const l = limite(k), o = []; D.dias.forEach((d, i) => { if (d.startsWith(m) && +d.slice(8) <= l) o.push({ d, v: D.redes[S.rede][k][i] ?? 0 }); }); return o; };
  const val = (k, m) => { const s = serie(k, m), t = s.reduce((a, x) => a + x.v, 0); return MET[k][1] === "media" ? t / s.length : t; };
  const dif = (a, b) => b ? (a / b - 1) * 100 : null;
  const pill = (a, b) => { const p = dif(a, b); if (p == null) return `<span class="bi-d neutro">${a ? "sem base (0 antes)" : "0 nos dois"}</span>`; if (b < 30) return `<span class="bi-d neutro">${a >= b ? "▲" : "▼"} ${n(Math.abs(a - b))} · base pequena</span>`; return `<span class="bi-d ${p > 0.05 ? "sobe" : p < -0.05 ? "cai" : "neutro"}">${p > 0.05 ? "▲" : p < -0.05 ? "▼" : "="} ${pc(p)}</span>`; };
  const teto = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= v); };
  const eixo = (max, W, H, L, B, T) => [0, .25, .5, .75, 1].map(f => { const y = T + (1 - f) * (H - T - B); return `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" class="bi-g"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" class="bi-t">${c(max * f)}</text>`; }).join("");
  const svg = (W, H, inner, nome) => `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${nome}">${inner}</svg>`;
  const larg = sel => Math.max(280, Math.round(root.querySelector(sel).clientWidth));

  function spark(k) { const s = serie(k, meses.at(-1)), mx = Math.max(1, ...s.map(x => x.v)); const P = s.map((x, i) => [i / (s.length - 1) * 100, 28 - x.v / mx * 24]); return `<svg class="bi-sp" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M${P.map(p => p.join(",")).join("L")}" fill="none" stroke="#D9534F" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`; }

  function kpis() {
    const [ma, mb] = [meses.at(-1), meses.at(-2)];
    root.querySelector(".bi-kpis").innerHTML = Object.keys(MET).map(k => { const a = val(k, ma), b = val(k, mb); return `<button type="button" class="bi-kpi${k === S.met ? " on" : ""}" data-met="${k}" aria-pressed="${k === S.met}"><span class="bi-l">${MET[k][0]}</span><span class="bi-v">${c(a)}</span>${pill(a, b)}<span class="bi-s">${MES[mb].toLowerCase()}: ${c(b)}</span>${spark(k)}</button>`; }).join("");
  }
  function acumulado() {
    const el = root.querySelector("#bi-acum"), W = larg("#bi-acum"), H = 290, L = 58, B = 26, T = 14, R = 92, k = S.met, media = MET[k][1] === "media";
    const ss = meses.map(m => { let t = 0; return serie(k, m).map(x => media ? x.v : (t += x.v)); });
    const N = ss[0].length, mx = teto(Math.max(...ss.flat())), X = i => L + i / (N - 1) * (W - L - R), Y = v => T + (1 - v / mx) * (H - T - B);
    let o = eixo(mx, W - R, H, L, B, T); for (let i = 0; i < N; i += W < 520 ? 8 : 4) o += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" class="bi-t">dia ${i + 1}</text>`;
    const fim = ss.map((s, j) => ({ j, y: Y(s.at(-1)) })).sort((a, b) => a.y - b.y); fim.forEach((f, i) => f.ly = i ? Math.max(f.y, fim[i - 1].ly + 15) : f.y); const exc = fim.at(-1).ly - (H - B); if (exc > 0) fim.forEach(f => f.ly -= exc);
    ss.forEach((s, j) => o += `<path d="M${s.map((v, i) => X(i) + "," + Y(v)).join("L")}" fill="none" stroke="${COR[j]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(N - 1)}" cy="${Y(s.at(-1))}" r="4.5" fill="${COR[j]}" stroke="#232120" stroke-width="2"/>`);
    fim.forEach(f => o += `<text x="${X(N - 1) + 10}" y="${f.ly + 4}" class="bi-t f">${MES[meses[f.j]].slice(0, 3)} ${c(ss[f.j].at(-1))}</text>`);
    el.innerHTML = svg(W, H, o + `<line class="bi-x" y1="${T}" y2="${H - B}" hidden/><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent" class="bi-hit"/>`, "Evolução de " + MET[k][0]);
    cruz(el, N, X, W, i => [`Dia ${i + 1}`, ...meses.map((m, j) => [COR[j], MES[m], n(ss[j][i])])]);
    root.querySelector("#bi-acum-t").textContent = media ? "Alcance por dia, mês contra mês" : MET[k][0] + " acumuladas, mês contra mês".replace("acumuladas", /seguidores|Cliques/.test(MET[k][0]) ? "acumulados" : "acumuladas");
  }
  function cruz(el, N, X, W, linhas) {
    const h = el.querySelector(".bi-hit"), x = el.querySelector(".bi-x"); let at = -1;
    const mostra = (i, cx, cy) => { at = Math.max(0, Math.min(N - 1, i)); x.removeAttribute("hidden"); x.setAttribute("x1", X(at)); x.setAttribute("x2", X(at)); dica(linhas(at), cx, cy); };
    h.addEventListener("pointermove", e => { const r = el.querySelector("svg").getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; mostra(Math.round((px - X(0)) / (X(N - 1) - X(0)) * (N - 1)), e.clientX, e.clientY); });
    h.addEventListener("pointerleave", () => { x.setAttribute("hidden", ""); tip.hidden = true; });
    const s = el.querySelector("svg"); s.setAttribute("tabindex", "0");
    s.onkeydown = e => { const p = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!p) return; e.preventDefault(); const r = s.getBoundingClientRect(); const i = Math.max(0, Math.min(N - 1, at + p)); mostra(i, r.left + X(i) / W * r.width, r.top + 60); };
    s.onblur = () => { x.setAttribute("hidden", ""); tip.hidden = true; };
  }
  function dica([tit, ...ls], cx, cy) {
    tip.replaceChildren(); const t = document.createElement("div"); t.className = "bi-tt"; t.textContent = tit; tip.append(t);
    ls.forEach(([cor, nome, v]) => { const l = document.createElement("div"), i = document.createElement("i"), b = document.createElement("b"), s = document.createElement("span"); i.style.background = cor; b.textContent = v; s.textContent = nome; l.append(i, b, s); tip.append(l); });
    tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, cx + 14)) + "px"; tip.style.top = Math.max(8, cy - tip.offsetHeight - 10) + "px";
  }
  function barras(id, itens, H = 290, nome, fv = n) { // itens: [rotulo, valor, cor, titulo]
    const el = root.querySelector(id), W = larg(id), L = 52, B = 26, T = 24, mx = nome ? 125 : teto(Math.max(...itens.map(x => x[1]))), passo = (W - L) / itens.length, bw = Math.min(24, passo - 4);
    let o = eixo(mx, W, H, L, B, T);
    const top = Math.max(...itens.map(x => x[1]));
    itens.forEach(([r, v, cor, t], i) => { const x = L + i * passo + (passo - bw) / 2, h = v / mx * (H - T - B), y = H - B - h, q = Math.min(4, h); o += `<path class="bi-bar" d="M${x},${H - B}V${y + q}Q${x},${y} ${x + q},${y}H${x + bw - q}Q${x + bw},${y} ${x + bw},${y + q}V${H - B}Z" fill="${cor}"/>${itens.length <= 3 || v === top ? `<text x="${x + bw / 2}" y="${y - 7}" text-anchor="middle" class="bi-t f">${nome ? fv(v) : c(v)}</text>` : ""}<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle" class="bi-t">${r}</text><rect class="bi-h" tabindex="0" data-i="${i}" x="${L + i * passo}" y="${T}" width="${passo}" height="${H - T - B}" fill="transparent" aria-label="${t}: ${fv(v)}"/>`; });
    el.innerHTML = svg(W, H, o, "Barras");
    el.querySelectorAll(".bi-h").forEach(h => { const it = itens[h.dataset.i], m = (x, y) => dica([it[3], [it[2], nome || MET[S.met][0], fv(it[1])]], x, y); h.onpointermove = e => m(e.clientX, e.clientY); h.onpointerleave = h.onblur = () => tip.hidden = true; h.onfocus = () => { const r = h.getBoundingClientRect(); m(r.left, r.top + 40); }; });
  }
  function diario() {
    const el = root.querySelector("#bi-dia"), W = larg("#bi-dia"), H = 250, L = 58, B = 26, T = 26, k = S.met, v = D.redes[S.rede][k];
    const pts = D.dias.map((d, i) => ({ d, v: v[i] })).filter(x => x.v != null && (S.jan !== "25" || x.d < D.anuncios_desde)), N = pts.length, mx = teto(Math.max(...pts.map(x => x.v))), X = i => L + i / (N - 1) * (W - L - 8), Y = a => T + (1 - a / mx) * (H - T - B);
    let o = eixo(mx, W, H, L, B, T); meses.forEach(m => { const i = pts.findIndex(x => x.d.startsWith(m)); if (i >= 0) o += `<text x="${X(i)}" y="${H - 6}" class="bi-t">${MES[m].slice(0, 3)}</text>`; });
    const a = pts.findIndex(x => x.d === D.anuncios_desde); if (a > 0) o += `<rect x="${X(a)}" y="${T}" width="${W - 8 - X(a)}" height="${H - T - B}" fill="#fff" opacity=".06"/><text x="${W - 8}" y="${T - 9}" text-anchor="end" class="bi-t f">com anúncios, desde ${dm(D.anuncios_desde)}</text>`;
    const p = pts.map((x, i) => X(i) + "," + Y(x.v)).join("L"); o += `<path d="M${p}L${X(N - 1)},${H - B}L${X(0)},${H - B}Z" fill="#D9534F" opacity=".1"/><path d="M${p}" fill="none" stroke="#D9534F" stroke-width="2" stroke-linejoin="round"/>`;
    el.innerHTML = svg(W, H, o + `<line class="bi-x" y1="${T}" y2="${H - B}" hidden/><rect x="${L}" y="${T}" width="${W - L - 8}" height="${H - T - B}" fill="transparent" class="bi-hit"/>`, "Dia a dia de " + MET[k][0]);
    cruz(el, N, X, W, i => [dm(pts[i].d), ["#D9534F", k === "alcance" ? "Alcance no dia" : MET[k][0], n(pts[i].v)]]);
  }
  function semana() {
    const R = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], s = R.map(() => [0, 0]); D.dias.forEach((d, i) => { const v = D.redes[S.rede][S.met][i]; if (v == null || d >= D.anuncios_desde) return; const w = new Date(d + "T12:00:00").getDay(); s[w][0] += v; s[w][1]++; });
    barras("#bi-sem", [1, 2, 3, 4, 5, 6, 0].map(w => [R[w], s[w][0] / s[w][1], "#B98A2E", "Média de " + R[w]]), 250);
  }
  function matriz() {
    const ks = Object.keys(MET);
    root.querySelector("#bi-mat").innerHTML = `<thead><tr><th>Indicador</th>${meses.map(m => `<th class="n">${MES[m]}</th>`).join("")}<th>Out × Set</th><th>Nov × Out</th></tr></thead><tbody>` + ks.map(k => { const v = meses.map(m => val(k, m)), mx = Math.max(1, ...v); return `<tr><td><b>${MET[k][0]}</b><div class="sub">dias 1 a ${limite(k)}</div></td>${v.map((x, j) => `<td class="n"><div class="bi-db"><span style="width:${x / mx * 100}%;background:${COR[j]}"></span></div>${n(x)}</td>`).join("")}<td>${pill(v[1], v[0])}</td><td>${pill(v[2], v[1])}</td></tr>`; }).join("") + "</tbody>";
  }
  function vendas() {
    const V = D.vendas[S.jan === "25" ? "25" : "todos"], el = root.querySelector("#bi-ven");
    root.querySelector("#bi-vper").textContent = S.jan === "25" ? "3 semanas cheias, antes dos anúncios: 02 a 22/11 × 05 a 25/10 × 07 a 27/09." : "4 semanas cheias, com Black e anúncios: 02 a 29/11 × 05/10 a 01/11 × 07/09 a 04/10.";
    const T = S.uni === "todas", U = D.unidades[S.jan === "25" ? "25" : "todos"], vazia = SEM[S.uni], itens = vazia ? {} : T ? V : { "Faturamento da unidade": U[S.uni] };
    root.querySelector("#bi-vt").textContent = T ? "total de todas as unidades (10 medidas)" : S.uni;
    el.innerHTML = Object.entries(itens).map(([k, v], q) => `<div><span class="bi-l">${k} · novembro × outubro</span><span class="bi-v">${pc((v[2] / v[1] - 1) * 100)}</span><span class="bi-s">contra setembro: ${pc(v[2] - 100)}</span><div class="bi-c" id="bi-v${q}"></div></div>`).join("") + (T ? "" : vazia ? `<div><span class="bi-l">Vendas da unidade</span><span class="bi-v vazio">sem medição</span><span class="bi-s">${vazia[0].toUpperCase() + vazia.slice(1)}.</span></div>` : `<div><span class="bi-l">Pedidos e ticket médio</span><span class="bi-v vazio">só no total</span><span class="bi-s">O ERP não separa esses dois por unidade dentro do Ogro.</span></div>`);
    Object.entries(itens).forEach(([k, v], q) => barras("#bi-v" + q, meses.map((m, j) => [MES[m].slice(0, 3), v[j], COR[j], MES[m]]), 190, k + " (índice)", x => x.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })));
    unidades(U, D.unidades_soma[S.jan === "25" ? "25" : "todos"]);
  }
  function unidades(U, tot) {
    const L = [["Soma das unidades", (tot[2] / tot[1] - 1) * 100], ...Object.entries(U).map(([k, v]) => [k, (v[2] / v[1] - 1) * 100]).sort((a, b) => b[1] - a[1])];
    const el = root.querySelector("#bi-uni"), W = larg("#bi-uni"), h = 30, F = Object.keys(SEM), H = (L.length + F.length) * h + 10, LB = 124, mx = Math.max(...L.map(x => x[1]), 0), mn = Math.min(...L.map(x => x[1]), 0), m = 56, X = v => LB + m + (v - mn) / (mx - mn) * (W - LB - 2 * m);
    let o = `<line x1="${X(0)}" x2="${X(0)}" y1="0" y2="${H}" class="bi-g"/>`;
    L.forEach(([k, v], i) => { const y = i * h + 8, x = Math.min(X(0), X(v)), w = Math.max(1, Math.abs(X(v) - X(0))), q = Math.min(4, w), up = v >= 0, sel = (!i ? "todas" : k) === S.uni; o += `<text x="0" y="${y + 13}" class="bi-t${sel || !i ? " f" : ""}">${k}</text><path class="bi-bar" d="${up ? `M${x},${y}H${x + w - q}Q${x + w},${y} ${x + w},${y + q}V${y + 18 - q}Q${x + w},${y + 18} ${x + w - q},${y + 18}H${x}Z` : `M${x + w},${y}H${x + q}Q${x},${y} ${x},${y + q}V${y + 18 - q}Q${x},${y + 18} ${x + q},${y + 18}H${x + w}Z`}" fill="${!i ? "#C8C0B8" : up ? "#4CC38A" : "#FF6B5E"}"/><text x="${up ? x + w + 6 : x - 6}" y="${y + 13}" text-anchor="${up ? "start" : "end"}" class="bi-t f">${pc(v)}</text>`; });
    F.forEach((k, i) => { const y = (L.length + i) * h + 21; o += `<text x="0" y="${y}" class="bi-t${k === S.uni ? " f" : ""}">${k}</text><text x="${X(0) + 8}" y="${y}" class="bi-t">sem medição</text>`; });
    el.innerHTML = svg(W, H, o, "Faturamento por unidade, novembro contra outubro");
    root.querySelector("#bi-umat").innerHTML = `<thead><tr><th>Unidade</th>${meses.map(m => `<th class="n">${MES[m].slice(0, 3)}</th>`).join("")}<th>Nov × Out</th><th>Nov × Set</th></tr></thead><tbody>` + [["Soma das unidades", tot], ...L.slice(1).map(([k]) => [k, U[k]])].map(([k, v]) => `<tr><td><b>${k}</b></td>${v.map(x => `<td class="n">${x.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td>`).join("")}<td>${pill(v[2], v[1])}</td><td>${pill(v[2], v[0])}</td></tr>`).join("") + Object.entries(SEM).map(([k, t]) => `<tr><td><b>${k}</b></td><td colspan="5"><span class="pill muted">sem medição</span><div class="sub">${t}</div></td></tr>`).join("") + `</tbody>`;
  }
  function leitura() {
    const [a, b] = [meses.at(-1), meses.at(-2)], k = S.met, va = val(k, a), vb = val(k, b), p = dif(va, vb), rn = S.rede === "ig" ? "Instagram" : "Facebook";
    const l = [];
    l.push(p == null || vb < 30 ? `${MET[k][0]} no ${rn}: ${n(vb)} em outubro e ${n(va)} em novembro. A base é pequena demais para porcentagem.` : `${MET[k][0]} no ${rn}: ${n(vb)} em outubro e ${n(va)} em novembro, nos mesmos dias (1 a ${limite(k)}). ${Math.abs(p) < .05 ? "Estável" : p > 0 ? "Alta" : "Queda"} de ${pc(Math.abs(p)).replace("+", "")}.`);
    const v = D.redes[S.rede][k]; let t = 0, ads = 0; D.dias.forEach((d, i) => { if (!d.startsWith(a) || v[i] == null) return; t += v[i]; if (d >= D.anuncios_desde) ads += v[i]; });
    if (t && k !== "alcance") l.push(`${Math.round(ads / t * 100)}% do total de novembro veio de ${dm(D.anuncios_desde)} em diante, com anúncios no ar. Esses dias somam pago e orgânico: não dá para chamar tudo de crescimento da marca.`);
    let im = 0; D.dias.forEach((d, i) => { if (d < D.anuncios_desde && v[i] > v[im]) im = i; });
    if (v[im] >= 10) l.push(`Melhor dia antes dos anúncios: ${dm(D.dias[im])}, com ${n(v[im])}.`);
    root.querySelector("#bi-lei").innerHTML = l.map(x => `<li>${x}</li>`).join("");
  }
  function pinta() {
    root.querySelectorAll("[data-s]").forEach(b => { const on = S[b.dataset.s] === b.dataset.v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    kpis(); if (!root.clientWidth) return;
    acumulado(); barras("#bi-mes", meses.map((m, j) => [MES[m].slice(0, 3), val(S.met, m), COR[j], MES[m]])); diario(); semana(); matriz(); vendas(); leitura();
    root.querySelectorAll(".bi-met").forEach(e => e.textContent = MET[S.met][0]);
  }
  function inicia(el, dados) {
    D = dados; root = el; meses = [...new Set(D.dias.map(d => d.slice(0, 7)))];
    const sl = (s, v, t) => `<button type="button" class="chip" data-s="${s}" data-v="${v}">${t}</button>`, leg = meses.map((m, j) => `<span><i style="background:${COR[j]}"></i>${MES[m]}</span>`).join("");
    const b = D.base, fb = b.facebook, ig = b.instagram, f0 = Object.values(fb), i0 = Object.values(ig);
    root.innerHTML = `
    <div class="bi-slicer"><div class="chips"><span class="lbl2">Rede</span>${sl("rede", "ig", "Instagram")}${sl("rede", "fb", "Facebook")}</div><div class="chips"><span class="lbl2">Dias comparados</span>${sl("jan", "25", "1 a 25 · antes dos anúncios")}${sl("jan", "todos", "1 a " + D.dias.at(-1).slice(8) + " · com anúncios")}</div></div>
    <p class="note">Novembro contra os mesmos dias de outubro. Clique num indicador para mudar todos os gráficos.</p>
    <div class="bi-kpis"></div>
    <div class="bi-row"><div class="card"><div class="card-h"><h3 id="bi-acum-t"></h3><div class="legend">${leg}</div></div><div class="bi-c" id="bi-acum"></div></div><div class="card"><h3><span class="bi-met"></span> por mês</h3><div class="bi-c" id="bi-mes"></div></div></div>
    <div class="bi-row"><div class="card"><h3>Dia a dia</h3><div class="bi-c" id="bi-dia"></div></div><div class="card"><h3>Média por dia da semana</h3><div class="bi-c" id="bi-sem"></div><p class="note">1º/09 a 25/11, sem os dias com anúncio.</p></div></div>
    <div class="bi-row"><div class="card"><h3>Mês contra mês</h3><div class="tw"><table id="bi-mat"></table></div></div><div class="card"><h3>Leitura</h3><ul class="norte" id="bi-lei"></ul><h3>Total de seguidores</h3><div class="bi-tot"><div><span class="bi-l">Instagram</span><span class="bi-v">~${c(i0.at(-1))}</span><span class="bi-s">${n(i0[0])} em 29/09. O perfil mostra o total arredondado.</span></div><div><span class="bi-l">Facebook</span><span class="bi-v">${n(f0.at(-1))}</span><span class="bi-s">${n(f0[0])} em 29/09 (+${n(f0.at(-1) - f0[0])})</span></div></div></div></div>
    <div class="card"><div class="card-h"><h3>Vendas · <span id="bi-vt"></span></h3><span class="k-sub">Índice: setembro = 100. Não muda com o filtro de rede.</span></div><div class="chips"><span class="lbl2">Unidade</span>${sl("uni", "todas", "Todas as unidades")}${[...Object.keys(D.unidades["25"]), ...Object.keys(SEM)].sort((a, b) => a.localeCompare(b, "pt")).map(u => sl("uni", u, u)).join("")}</div><p class="note" id="bi-vper"></p><div class="bi-ven" id="bi-ven"></div><p class="note">Sempre de segunda a domingo, com a mesma quantidade de cada dia da semana. O dia 30/11 é segunda e já abre a semana seguinte, por isso não entra aqui; na visão do ano ele entra. Fonte: ERP Databite, operação Ogro Steaks, lido em 01/12 e conferido em 07/12 (sem mudança): 10 unidades com venda, só pedidos do Ogro (as cozinhas também vendem outras marcas). Soma todos os canais e não separa o Cardápio Digital. São Gonçalo fica de fora até abrir. Valores em reais não aparecem porque a página é aberta.</p></div>
    <div class="bi-row bi-u"><div class="card"><h3>Faturamento por unidade · novembro × outubro</h3><div class="bi-c" id="bi-uni"></div></div><div class="card"><h3>Índice por unidade · setembro = 100</h3><div class="tw"><table id="bi-umat"></table></div></div></div>
    <p class="note">Por unidade, o faturamento é o da lista "Performance por loja" do ERP, só da operação Ogro. A soma das unidades fica de 3% a 7% abaixo do faturamento deduzido do ERP: use para ver tendência. Por isso "Soma das unidades" não é igual ao faturamento bruto do total, que conta antes dos descontos. Índice não mostra o tamanho da unidade, só a evolução dela. São 10 unidades medidas e 4 sem medição, que não entram na soma.</p>
    <p class="note">Fonte: Meta Business Suite, leitura de ${D.lido_em.split("-").reverse().join("/")}, 1º/09 a ${dm(D.dias.at(-1))}. Alcance é média diária, porque a mesma pessoa pode ser alcançada em vários dias. No Facebook, a Meta chama essa métrica de "Visualizadores". Novos seguidores não desconta quem deixou de seguir. TikTok ainda sem leitura.</p>`;
    tip = document.createElement("div"); tip.className = "bi-tip"; tip.hidden = true; tip.setAttribute("role", "status"); document.body.append(tip);
    root.addEventListener("click", e => { const s = e.target.closest("[data-s]"), k = e.target.closest("[data-met]"); if (s) S[s.dataset.s] = s.dataset.v; else if (k) S.met = k.dataset.met; else return; const f = k && k.dataset.met; pinta(); if (f) root.querySelector(`[data-met=${f}]`).focus({ preventScroll: true }); });
    let w = 0; new ResizeObserver(() => { if (root.clientWidth && root.clientWidth !== w) { w = root.clientWidth; pinta(); } }).observe(root); pinta();
  }
  return { inicia };
})();
