# -*- coding: utf-8 -*-
"""Atualiza o /geral (painel de controle do Ogro) e a camada de dados compartilhada `dados/`.

Uso (na raiz do repo caderno-victorpob):
    python -I geral/atualizar.py              # regera dados/*.json + geral/dados.json
    python -I geral/atualizar.py --sem-gh     # pula o GitHub (sem rede)
    python -I geral/atualizar.py --publicar   # regera e publica (fetch/pull, confere o filtro, commit só de geral/ e dados/, push no grupo)

O que roda sozinho (sem login): cards e board (gh), calendário (/calendario), verba (/verba-unidades),
mapa 2027, checagem do Muse (repo cs-ogro-steaks-muse), stories prontos (pasta do _inbox), data de cada página (git).
O que depende de coleta manual (login): vendas e horários (Databite / Cardápio Digital), reclamações (Meta Business Suite),
evolução do perfil (Insights), Meta anúncios e público (_inbox/meta-DD-MM). O script pega sempre a pasta mais nova do _inbox e marca a data da coleta.

Os JSON de `dados/` sobem CIFRADOS pelo filtro trancar (.gitattributes: *.json e dados/**). Nunca publicar sem o filtro.
"""
import csv, datetime as dt, glob, json, os, pathlib, re, subprocess, sys

AQUI = pathlib.Path(__file__).resolve().parent          # geral/
REPO = AQUI.parent                                      # caderno-victorpob/
DADOS = REPO / "dados"
SEVEN7 = REPO.parent.parent
INBOX = SEVEN7 / "_inbox"
MUSE = SEVEN7 / "repos" / "cs-ogro-steaks-muse" / "content" / "prompts-muse-ogro.md"
GH_REPO = "grupo-rob/cs-ogro-steaks"
GH_BOARD = ("1", "grupo-rob")
IGNORAR = {35, 42}  # setup da estação e issue de teste
HOJE = dt.date.today()
AGORA = dt.datetime.now().strftime("%Y-%m-%d %H:%M")
DIAS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]
AVISOS = []


def aviso(t):
    AVISOS.append(t)
    print("  ! " + t)


def run(*args, cwd=REPO, ok=False):
    r = subprocess.run(list(args), capture_output=True, text=True, encoding="utf-8", cwd=cwd)
    if r.returncode != 0 and not ok:
        raise RuntimeError(f"{' '.join(args[:3])}… falhou: {r.stderr.strip()[:300]}")
    return r.stdout


def mais_novo(padrao):
    """Arquivo mais novo (mtime) que casa com o glob, ou None."""
    xs = [pathlib.Path(p) for p in glob.glob(str(padrao))]
    return max(xs, key=lambda p: p.stat().st_mtime) if xs else None


def mtime(p):
    return dt.date.fromtimestamp(pathlib.Path(p).stat().st_mtime).isoformat()


def git_data(caminho):
    """Data (AAAA-MM-DD) do último commit que mexeu no caminho; se houver mudança local, hoje."""
    try:
        d = run("git", "log", "-1", "--format=%cs", "--", caminho).strip()
        sujo = run("git", "status", "--porcelain", "--", caminho).strip()
        return HOJE.isoformat() if sujo else (d or None)
    except Exception:
        return None


def num(s):
    s = (s or "").strip().replace(".", "").replace(",", ".") if "," in (s or "") else (s or "").strip()
    try:
        return float(s)
    except ValueError:
        return None


def js_const(html, nome):
    """Lê `const NOME = [...]`/`{...}` de uma página e devolve como objeto Python (avaliado no node)."""
    m = re.search(r"const\s+" + nome + r"\s*=\s*([\[{])", html)
    if not m:
        return None
    i = m.start(1)
    abre, fecha = m.group(1), "]" if m.group(1) == "[" else "}"
    prof, k, aspas = 0, i, None
    while k < len(html):
        c = html[k]
        if aspas:
            if c == "\\":
                k += 2
                continue
            if c == aspas:
                aspas = None
        elif c in "'\"`":
            aspas = c
        elif c == abre:
            prof += 1
        elif c == fecha:
            prof -= 1
            if prof == 0:
                break
        k += 1
    lit = html[i:k + 1]
    out = subprocess.run(["node", "-e", "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>process.stdout.write(JSON.stringify(eval('('+s+')'))))"],
                         input=lit, capture_output=True, text=True, encoding="utf-8")
    if out.returncode != 0:
        aviso(f"não consegui ler {nome}: {out.stderr.strip()[:200]}")
        return None
    return json.loads(out.stdout)


def grava(nome, obj):
    DADOS.mkdir(exist_ok=True)
    (DADOS / nome).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


# ---------------------------------------------------------------- lojas (nome canônico)
LOJAS = ["Araruama", "Barra da Tijuca", "Barra Olímpica", "Botafogo", "Copacabana", "Ilha do Governador", "Lapa", "Macaé",
         "Niterói II", "Recreio", "Região Oceânica", "São Gonçalo", "Tijuca/Grajaú", "Vista Alegre"]


def loja_de(txt):
    t = (txt or "").lower().replace(" ", "")
    for l in LOJAS:
        if t.startswith(l.lower().replace(" ", "")[:6]):
            return l
    if t.startswith("niter"):
        return "Niterói II"
    if t.startswith("ilha"):
        return "Ilha do Governador"
    if t.startswith("regi") or t.startswith("r.oc"):
        return "Região Oceânica"
    return None


# ---------------------------------------------------------------- 1. demandas (GitHub)
def demandas(usar_gh):
    destino = AQUI / "dados.json"
    if not usar_gh:
        return json.loads(destino.read_text(encoding="utf-8-sig")) if destino.exists() else {"demandas": [], "gerado_em": None}

    def gh(*a):
        return json.loads(run("gh", *a))

    def frente(t):
        t = t.lower()
        regras = [
            ("Cardápio Digital", ["cardápio digital", "databite"]),
            ("Mídia e tracking", ["meta ads", "meta ·", "tracking", "tráfego pago", "pixel", "ga4", "verba"]),
            ("Lançamento SG", ["são gonçalo", " sg "]),
            ("Conteúdo", ["calendário", "pauta", "quadros", "rotina social", "reels", "gravação", "conteúdo", "destaques", "estratégia", "plano", "resumo do dia", "alinhamento"]),
            ("Black Friday", ["black"]),
            ("Parcerias e comunidade", ["influenc", "parceiros", "comunidade"]),
            ("Marca e franquia", ["bárbara", "curso", "kit", "protocolo", "brand", "atendimento"]),
        ]
        for nome, chaves in regras:
            if any(c in t for c in chaves):
                return nome
        return "Base e operação"

    try:
        issues = gh("issue", "list", "-R", GH_REPO, "--state", "all", "--limit", "400",
                    "--json", "number,title,state,assignees,createdAt,updatedAt,closedAt")
    except Exception as e:
        aviso(f"GitHub fora: {e}. Mantive o dados.json anterior.")
        return json.loads(destino.read_text(encoding="utf-8-sig"))
    st = {}
    try:
        board = gh("project", "item-list", GH_BOARD[0], "--owner", GH_BOARD[1], "--limit", "800", "--format", "json")
        for x in board.get("items", []):
            if "cs-ogro-steaks" in str(x.get("repository", "")):
                st[x.get("content", {}).get("number")] = (x.get("status"), x.get("priority"))
    except Exception as e:
        aviso(f"board sem leitura ({e}); situação vem só do estado da issue")
    out = []
    for i in issues:
        n = i["number"]
        if n in IGNORAR:
            continue
        status, prio = st.get(n, (None, None))
        no_board = n in st
        if i["state"] == "CLOSED" or status == "Done":
            sit = "Concluída"
        elif not no_board:
            sit = "Fora do board"
        else:
            sit = {"In progress": "Em andamento", "In review": "Em revisão", "Ready": "Pronta pra começar",
                   "Backlog": "Backlog", "Attention": "Atenção"}.get(status, status or "No board, sem status")
        upd = dt.date.fromisoformat(i["updatedAt"][:10])
        out.append({
            "n": n, "titulo": "Card de " + frente(" " + i["title"] + " ").lower(),  # nunca publicar o título real
            "estado": i["state"].lower(), "situacao": sit, "status_board": status, "prioridade": prio, "no_board": no_board,
            "frente": frente(" " + i["title"] + " "), "donos": [a["login"] for a in i["assignees"]],
            "criada": i["createdAt"][:10], "atualizada": i["updatedAt"][:10], "dias_sem_mov": (HOJE - upd).days,
        })
    out.sort(key=lambda d: (d["estado"] != "open", -d["n"]))
    dados = {"gerado_em": AGORA, "repo": GH_REPO, "demandas": out}
    destino.write_text(json.dumps(dados, ensure_ascii=False, indent=1), encoding="utf-8")
    return dados


# ---------------------------------------------------------------- 2. vendas por loja (Databite, manual)
def vendas(horarios):
    src = mais_novo(INBOX / "unidades-*" / "vendas_databite.csv")
    if not src:
        aviso("sem vendas_databite.csv no _inbox")
        return None
    linhas = list(csv.DictReader(open(src, encoding="utf-8-sig"), delimiter=";"))
    # dezembro é parcial: o fim vem do período dos pedidos lidos junto (horarios), senão da data do arquivo - 1
    ate = None
    for h in horarios or []:
        m = re.search(r"–(\d\d)/(\d\d)", h.get("db_periodo", ""))
        if m:
            ate = dt.date(HOJE.year if int(m.group(2)) <= HOJE.month else HOJE.year - 1, int(m.group(2)), int(m.group(1)))
            break
    if not ate:
        ate = dt.date.fromisoformat(mtime(src)) - dt.timedelta(days=1)
    lojas = {}
    for r in linhas:
        l = loja_de(r["loja"]) or r["loja"]
        canais = dict((c.rsplit(" ", 1)[0], int(c.rsplit(" ", 1)[1])) for c in r["canais_concluidos"].split("|")
                      if re.search(r" \d+$", c.strip()))
        lojas.setdefault(l, {})[r["mes"]] = {
            "pedidos": int(r["pedidos_encontrados"]), "concluidos": int(r["concluidos"]), "cancel_pct": num(r["cancelados_pct"]),
            "bruto": num(r["bruto"]), "ticket": num(r["tm_bruto"]), "liquido": num(r["liquido"]), "canais": canais}
    mes_atual, mes_ant = ate.strftime("%Y-%m"), (ate.replace(day=1) - dt.timedelta(days=1)).strftime("%Y-%m")
    dias_ant = (ate.replace(day=1) - dt.timedelta(days=1)).day
    resumo, tot = [], {"atual": 0, "ant": 0, "cd": 0, "conc": 0}
    for l, meses in sorted(lojas.items()):
        a, b = meses.get(mes_atual), meses.get(mes_ant)
        # loja nova (mês anterior com menos de 60 pedidos, ex.: SG inaugurada em 04/12) não tem ritmo comparável
        ritmo = (a["concluidos"] / ate.day) / (b["concluidos"] / dias_ant) * 100 - 100 if a and b and b["concluidos"] >= 60 else None
        cd = sum(v for k, v in (a or {}).get("canais", {}).items() if "cardapio" in k.lower())
        resumo.append({"loja": l, "dia_atual": round(a["concluidos"] / ate.day, 1) if a else None,
                       "dia_ant": round(b["concluidos"] / dias_ant, 1) if b else None,
                       "ritmo_pct": round(ritmo, 1) if ritmo is not None else None,
                       "ticket": a["ticket"] if a else None, "cancel_pct": a["cancel_pct"] if a else None,
                       "cd_pct": round(cd / a["concluidos"] * 100, 1) if a and a["concluidos"] else None})
        if a:
            tot["atual"] += a["concluidos"]; tot["cd"] += cd
        if b:
            tot["ant"] += b["concluidos"]
    out = {"gerado_em": AGORA, "fonte": f"Databite PDV › Relatórios ({src.parent.name}/{src.name})", "tipo": "manual",
           "coleta": mtime(src), "mes_atual": mes_atual, "mes_atual_ate": ate.isoformat(), "mes_anterior": mes_ant,
           "total": {"pedidos_mes_atual": tot["atual"], "pedidos_mes_anterior": tot["ant"],
                     "dia_atual": round(tot["atual"] / ate.day, 1), "dia_anterior": round(tot["ant"] / dias_ant, 1),
                     "ritmo_pct": round((tot["atual"] / ate.day) / (tot["ant"] / dias_ant) * 100 - 100, 1) if tot["ant"] else None,
                     "cd_pct": round(tot["cd"] / tot["atual"] * 100, 1) if tot["atual"] else None},
           "resumo": resumo, "lojas": lojas}
    grava("vendas_lojas.json", out)
    return out


# ---------------------------------------------------------------- 3. horários (Cardápio Digital + pedidos Databite, manual)
def horarios():
    src = mais_novo(INBOX / "unidades-*" / "horarios_lojas.json")
    if not src:
        aviso("sem horarios_lojas.json no _inbox")
        return None, None
    xs = json.loads(src.read_text(encoding="utf-8-sig"))
    for x in xs:
        x["loja"] = loja_de(x["loja"]) or x["loja"]
        f = len(x.get("cd_fechado") or [])
        x["alerta_painel"] = f"CD fechado {f} dia{'s' if f > 1 else ''}: corrigir o cadastro antes de investir" if f else ""
    out = {"gerado_em": AGORA, "fonte": f"cadastro do Cardápio Digital + pedidos por dia no Databite ({src.parent.name})",
           "tipo": "manual", "coleta": mtime(src),
           "nota": "Os dias fechados existem só no cadastro do Cardápio Digital. Pelo iFood e pelo 99 as lojas vendem todo dia.",
           "lojas": xs}
    grava("horarios_lojas.json", out)
    return out, xs


# ---------------------------------------------------------------- 4. reclamações (Meta Business Suite, manual)
def reclamacoes():
    src = mais_novo(INBOX / "reclamacoes-*" / "*.csv")
    if not src:
        aviso("sem CSV de reclamações no _inbox")
        return None
    rows = list(csv.DictReader(open(src, encoding="utf-8-sig"), delimiter=";"))
    casos = []
    for r in rows:
        u = loja_de(r["unidade"])
        st = (r.get("status") or "").lower()
        aberto = not (st.startswith("respondido") or st.startswith("compensad") or st.startswith("resolvido"))
        m = re.match(r"\s*(\d+)\s+(pessoas|casos)", r.get("resumo_sem_dado_pessoal", ""))
        dias = num(r.get("dias_em_aberto_ate_18-12") or r.get("dias_em_aberto") or "")
        casos.append({"id": r["id"], "data": r["data_relato"], "unidade": u, "unidade_txt": r["unidade"], "canal": r["canal"],
                      "tipo": r["tipo_problema"], "canal_pedido": r.get("canal_do_pedido"), "status": r["status"], "aberto": aberto,
                      "sem_resposta_loja": (r.get("falta_resposta_da_unidade") or "").startswith("sim"),
                      "pessoas": int(m.group(1)) if m else 1, "dias_aberto": dias, "dono": r.get("dono_da_cobranca")})
    rel = mais_novo(src.parent / "relatorio-*.md")
    per = re.search(r"Período:\s*(\d\d/\d\d) a (\d\d/\d\d)", rel.read_text(encoding="utf-8-sig")) if rel else None
    semanas = 3.0
    if per:
        a, b = [dt.datetime.strptime(x + f"/{HOJE.year}", "%d/%m/%Y").date() for x in per.groups()]
        semanas = max(1.0, ((b - a).days + 1) / 7)
    por = {}
    for c in casos:
        k = c["unidade"] or "Não informada"
        p = por.setdefault(k, {"unidade": k, "casos": 0, "pessoas": 0, "abertos": 0, "sem_resposta": 0, "mais_antigo_dias": 0})
        p["casos"] += 1; p["pessoas"] += c["pessoas"]; p["abertos"] += c["aberto"]; p["sem_resposta"] += c["sem_resposta_loja"]
        p["mais_antigo_dias"] = max(p["mais_antigo_dias"], int(c["dias_aberto"] or 0) if c["aberto"] else 0)
    sem = [c for c in casos if not c["unidade"]]
    out = {"gerado_em": AGORA, "fonte": f"direct + comentários IG/FB ({src.parent.name}/{src.name})", "tipo": "manual",
           "coleta": mtime(src), "periodo": "–".join(per.groups()) if per else None,
           "total": {"casos": len(casos), "pessoas": sum(c["pessoas"] for c in casos), "abertos": sum(c["aberto"] for c in casos),
                     "casos_semana": round(len(casos) / semanas, 1), "sem_unidade": len(sem),
                     "sem_unidade_pct": round(len(sem) / len(casos) * 100) if casos else 0,
                     "mais_antigo_aberto_dias": max([int(c["dias_aberto"] or 0) for c in casos if c["aberto"]] or [0])},
           "por_unidade": sorted(por.values(), key=lambda x: (-x["abertos"], -x["casos"])), "casos": casos}
    grava("reclamacoes.json", out)
    return out


# ---------------------------------------------------------------- 5. evolução do perfil (Insights, manual)
def perfil():
    src = mais_novo(INBOX / "evolucao-perfil-*" / "dados.json")
    if not src:
        aviso("sem evolucao-perfil-*/dados.json no _inbox")
        return None
    j = json.loads(src.read_text(encoding="utf-8-sig"))
    cortes = j.get("cortes", [])
    completos = [c for c in cortes if c.get("dias", 0) >= 14] or cortes
    ult, ant = completos[-1], (completos[-2] if len(completos) > 1 else None)

    def resumo(c):
        if not c:
            return None
        v = c["ig_views"] + c["fb_views"]
        fm = c.get("formato", {})
        melhor = max(fm.items(), key=lambda kv: kv[1].get("media_views", 0))[0] if fm else None
        seg = max(fm.items(), key=lambda kv: kv[1].get("seguidores", 0))[0] if fm else None
        return {"corte": c["nome"], "dias": c["dias"], "views": v, "views_dia": round(v / c["dias"]),
                "alcance": c["ig_alcance"] + c["fb_alcance"], "alcance_dia": round((c["ig_alcance"] + c["fb_alcance"]) / c["dias"]),
                "seguidores_novos": c["ig_seguidores"] + c["fb_seguidores"], "pct_nao_seguidor": c.get("pct_nao_seguidor"),
                "engajamento_pct": round(c["ig_interacoes"] / c["ig_views"] * 100, 2) if c["ig_views"] else None,
                "melhor_formato_views": melhor, "melhor_formato_seguidores": seg,
                "formato": {k: {kk: x.get(kk) for kk in ("n", "media_views", "mediana_views", "media_inter", "seguidores")} for k, x in fm.items()},
                "pedidos_dia": c.get("pedidos_dia"), "ticket": c.get("ticket")}
    seg = j.get("seguidores_total", [])
    diario = j.get("diario", [])
    out = {"gerado_em": AGORA, "fonte": f"Meta Business Suite › Insights + Databite ({src.parent.name})", "tipo": "manual",
           "coleta": diario[-1]["d"] if diario else mtime(src),
           "seguidores": [{"data": s[0], "ig": s[1], "fb": s[2]} for s in seg],
           "ultimo": resumo(ult), "anterior": resumo(ant), "cortes": [resumo(c) for c in cortes],
           "vendas_semana": j.get("vendas_semana", []), "top_posts": j.get("top_posts", [])[:5]}
    grava("perfil.json", out)
    return out


# ---------------------------------------------------------------- 5b. Meta: anúncios + público (coleta manual, _inbox/meta-DD-MM)
def meta(perf):
    pastas = [p for p in INBOX.glob("meta-*") if re.fullmatch(r"meta-\d\d-\d\d", p.name) and (p / "campanhas.csv").exists()]
    if not pastas:
        aviso("sem _inbox/meta-DD-MM/campanhas.csv")
        return None

    def data_pasta(p):
        d, m = int(p.name[5:7]), int(p.name[8:10])
        x = dt.date(HOJE.year, m, d)
        return x if x <= HOJE else dt.date(HOJE.year - 1, m, d)
    pasta = max(pastas, key=data_pasta)
    ler = lambda n: list(csv.DictReader(open(pasta / n, encoding="utf-8"))) if (pasta / n).exists() else []
    f = lambda s: float(s) if s not in (None, "") else None
    per = (ler("periodo.csv") or [{}])[0]

    camps, total = [], None
    for r in ler("campanhas.csv"):
        x = {"id": r["id"], "nome": r["nome"], "status": r["status"], "orcamento": r["orcamento"] or None, "tipo_resultado": r["tipo_resultado"] or None}
        for k in ("gasto", "impressoes", "alcance", "frequencia", "resultados", "custo_resultado", "cpm", "cliques_link", "cpc_link", "ctr_link"):
            x[k] = f(r[k])
        (camps.append(x) if r["id"] != "TOTAL" else None)
        if r["id"] == "TOTAL":
            total = x

    def soma(linhas, chave, campos):
        out = {}
        for r in linhas:
            o = out.setdefault(r[chave], {c: 0.0 for c in campos})
            for c in campos:
                o[c] += f(r.get(c)) or 0
        return out
    idade = soma(ler("idade.csv"), "faixa", ("gasto", "impressoes", "cliques_link"))
    idade.pop("sem categoria", None)
    for v in idade.values():
        v["ctr_link"] = round(v["cliques_link"] / v["impressoes"] * 100, 2) if v["impressoes"] else None
    genero = soma(ler("genero.csv"), "genero", ("gasto", "resultados", "alcance"))
    plataforma = soma(ler("plataforma.csv"), "plataforma", ("gasto", "resultados", "alcance"))
    disp = ler("dispositivo.csv")
    dispositivo = soma(disp, "dispositivo", ("gasto", "resultados", "alcance"))
    sistema = soma(disp, "sistema", ("gasto", "resultados", "alcance"))
    for grupo in (idade, genero, plataforma, dispositivo, sistema):
        for v in grupo.values():
            for k in v:
                v[k] = round(v[k], 2)

    a, i = sistema.get("Android", {}), sistema.get("iOS", {})
    pct = lambda x, y: round(x / (x + y) * 100, 1) if (x or 0) + (y or 0) else None
    aparelho = None
    if a and i:
        and_alc, ios_alc = pct(a["alcance"], i["alcance"]), pct(i["alcance"], a["alcance"])
        maioria = "Android" if and_alc > 50 else "iPhone"
        aparelho = {"android_alcance_pct": and_alc, "ios_alcance_pct": ios_alc,
                    "android_gasto_pct": pct(a["gasto"], i["gasto"]), "ios_gasto_pct": pct(i["gasto"], a["gasto"]),
                    "android_resultados_pct": pct(a["resultados"], i["resultados"]),
                    "maioria": maioria,
                    "regra": "D23 fica com a tela de iPhone até ter dado; com dado, as próximas peças seguem a maioria.",
                    "decisao": (f"O dado já existe (anúncios de {br(per.get('inicio'))} a {br(per.get('fim'))}): {maioria} é a maioria, "
                                f"{max(and_alc, ios_alc):.0f}% do alcance contra {min(and_alc, ios_alc):.0f}%. "
                                f"Pela regra, as próximas peças usam tela de {maioria}. Trocar ou não o D23 é decisão do Victor.").replace(".0%", "%")}

    # público orgânico (Business Suite › Insights › Público)
    org = {}
    for r in ler("publico_organico.csv"):
        o = org.setdefault(r["rede"], {"seguidores": int(r["seguidores"]), "idade": {}, "cidades": []})
        o["idade"][r["faixa"]] = {"mulheres": f(r["mulheres_pct"]), "homens": f(r["homens_pct"])}
    for r in ler("cidades_organico.csv"):
        org.setdefault(r["rede"], {"idade": {}, "cidades": []})["cidades"].append({"cidade": r["cidade"], "pct": f(r["pct"])})
    for o in org.values():
        mu = sum(x["mulheres"] or 0 for x in o["idade"].values())
        ho = sum(x["homens"] or 0 for x in o["idade"].values())
        o["mulheres_pct"] = round(mu / (mu + ho) * 100, 1) if mu + ho else None
        o["faixa_top"] = max(o["idade"].items(), key=lambda kv: (kv[1]["mulheres"] or 0) + (kv[1]["homens"] or 0))[0] if o["idade"] else None
    u = (perf or {}).get("ultimo") or {}
    alcance_org = {k: u.get(k) for k in ("corte", "alcance", "alcance_dia", "views", "views_dia", "pct_nao_seguidor", "engajamento_pct",
                                           "melhor_formato_views", "melhor_formato_seguidores", "formato")} if u else None

    out = {"gerado_em": AGORA, "fonte": f"Gerenciador de Anúncios (CA7) + Business Suite › Insights › Público ({pasta.name})",
           "tipo": "manual", "coleta": per.get("coleta") or data_pasta(pasta).isoformat(),
           "periodo": {"inicio": per.get("inicio"), "fim": per.get("fim")}, "conta": per.get("conta"),
           "total": total, "campanhas": camps,
           "quebras": {"idade": idade, "genero": genero, "plataforma": plataforma, "dispositivo": dispositivo, "sistema": sistema},
           "aparelho": aparelho, "organico": org, "organico_alcance": alcance_org,
           "lacunas": ["bairro não existe no Insights do Meta (só cidade)", "idade/gênero do orgânico é dos seguidores, não de quem viu"]}
    grava("meta.json", out)
    return out


# ---------------------------------------------------------------- 5c. cupons do Cardápio Digital (Databite, manual)
CUP = None


def cupons():
    """Copia o resultado dos cupons (_inbox/cupons-DD-MM/cupons.json, gerado por analise.py + monta.py) para dados/cupons.json.
    O Databite pede login: a coleta é manual (painel Cupons das 14 lojas + Relatórios › Pedidos concluídos). Só agregado, sem dado pessoal."""
    global CUP
    src = mais_novo(INBOX / "cupons-*" / "cupons.json")
    if not src:
        aviso("sem _inbox/cupons-DD-MM/cupons.json")
        return None
    CUP = json.loads(src.read_text(encoding="utf-8"))
    CUP["fonte"] = CUP.get("fonte", "") + f" ({src.parent.name})"
    CUP["gerado_em"] = AGORA
    grava("cupons.json", CUP)
    return CUP


# ---------------------------------------------------------------- 6. verba das unidades (página /verba-unidades)
def verba():
    p = REPO / "verba-unidades" / "index.html"
    if not p.exists():
        return None
    h = p.read_text(encoding="utf-8-sig")
    lojas, dias, nomes, hor = js_const(h, "LOJAS"), js_const(h, "DIAS"), js_const(h, "OPTN"), js_const(h, "HOR")
    if not lojas or not dias:
        aviso("não li LOJAS/DIAS da /verba-unidades")
        return None
    ops = {}
    for k, d in dias.items():
        dia = sum(l.get(k, 0) for l in lojas)
        ops[k] = {"nome": (nomes or {}).get(k, k), "dias": d, "por_dia": dia, "total": dia * d}
    out = {"gerado_em": AGORA, "fonte": "constantes LOJAS/DIAS/OPTN/HOR da página /verba-unidades", "tipo": "auto",
           "coleta": git_data("verba-unidades"),
           "lojas": [{"loja": loja_de(l["n"]) or l["n"], "id": l["id"], "meta_nov_pct": l.get("nov"), "buraco_nov": l.get("gap"),
                      "ticket": l.get("t"), "por_dia": {k: l.get(k) for k in dias},
                      "dias_abertos_cd": (hor or {}).get(l["id"], {}).get("d")} for l in lojas],
           "opcoes": ops, "buraco_total": sum(l.get("gap", 0) for l in lojas)}
    grava("verba.json", out)
    return out


# ---------------------------------------------------------------- 7. calendário (/calendario + dezembro-26 + janeiro-27)
def calendario():
    p = REPO / "calendario" / "index.html"
    h = p.read_text(encoding="utf-8-sig")
    m = re.search(r"^const D = (\{.*\});?\s*$", h, re.M)
    if not m:
        aviso("não achei `const D` no /calendario")
        return None
    D = json.loads(m.group(1).rstrip(";"))
    itens = [i for i in D["itens"] if i.get("st") != "fora"]
    hoje, fim7 = HOJE.isoformat(), (HOJE + dt.timedelta(days=6)).isoformat()

    def conta(xs):
        return {"total": len(xs), "prontos": sum(i["st"] == "ok" for i in xs), "pendentes": sum(i["st"] != "ok" for i in xs),
                "publicados": sum(bool(i.get("pub")) for i in xs)}
    prox = sorted([i for i in itens if hoje <= i["d"] <= fim7], key=lambda i: (i["d"], i.get("h") or ""))
    out = {"gerado_em": AGORA, "fonte": "const D do /calendario (gerado a partir do caderno)", "tipo": "auto",
           "coleta": git_data("calendario"), "calendario_gerado": D.get("gerado"),
           "geral": conta(itens), "dez": conta([i for i in itens if i["d"].startswith("2026-12")]),
           "jan": conta([i for i in itens if i["d"].startswith("2027-01")]),
           "futuro": conta([i for i in itens if i["d"] >= hoje]),
           "prox7": {**conta(prox), "itens": [{k: i.get(k) for k in ("id", "d", "h", "fmt", "t", "st", "q")} for i in prox]},
           "janelas_jan": {"fechadas": sum(1 for j in D.get("janJ", []) if j.get("f")), "propostas": sum(1 for j in D.get("janJ", []) if not j.get("f")),
                           "itens": D.get("janJ", [])}}
    grava("calendario.json", out)
    return out


# ---------------------------------------------------------------- 8. mapa 2027
def mapa():
    p = REPO / "mapa-2027" / "index.html"
    if not p.exists():
        return None
    h = p.read_text(encoding="utf-8-sig")
    meses, aniv, geek, ideias = js_const(h, "MESES") or [], js_const(h, "ANIV") or [], js_const(h, "GEEK") or [], js_const(h, "IDEIAS") or []
    return {"meses": len(meses), "datas": sum(len(m.get("d", [])) for m in meses), "geek": len(geek), "ideias": len(ideias),
            "aniv_total": len(aniv), "aniv_confirmados": sum(1 for a in aniv if a[0] and a[0] != "?"), "coleta": git_data("mapa-2027")}


# ---------------------------------------------------------------- 9. Muse (checagem antes de postar)
def muse(cal):
    if not MUSE.exists():
        aviso("prompts-muse-ogro.md não encontrado")
        return None
    t = MUSE.read_text(encoding="utf-8-sig")
    sec = re.search(r"^## \d+\. Resultado da checagem[^\n]*\n(.*?)(?=^## |\Z)", t, re.M | re.S)
    linhas = []
    if sec:
        for l in sec.group(1).splitlines():
            cs = [c.strip() for c in l.strip().strip("|").split("|")]
            if len(cs) >= 5 and cs[3].startswith("🧭 Muse"):
                pid = cs[1].split("·")[0].strip()
                aj = "**" in cs[4] or "sugiro" in cs[4].lower()
                linhas.append({"data": cs[0], "id": pid, "peca": cs[1], "formato": cs[2], "ajuste": aj,
                               "em_producao": "em produção" in cs[4].lower()})
    titulo = re.search(r"^## \d+\. Resultado da checagem · ([^\n]*)", t, re.M)
    rs = re.search(r"Resumo:\s*(\d+) peças sem ajuste,\s*(\d+) com ajuste", sec.group(1)) if sec else None
    ids = {l["id"] for l in linhas}
    sem = [i["id"] for i in (cal or {}).get("prox7", {}).get("itens", []) if i["id"] not in ids]
    data = None
    try:
        data = run("git", "log", "-1", "--format=%cs", "--", "content/prompts-muse-ogro.md", cwd=MUSE.parent.parent).strip()
    except Exception:
        data = mtime(MUSE)
    out = {"gerado_em": AGORA, "fonte": "cs-ogro-steaks › content/prompts-muse-ogro.md (seção Resultado da checagem)", "tipo": "auto",
           "coleta": data, "rodada": titulo.group(1) if titulo else None, "checadas": len(linhas),
           # o resumo escrito na própria checagem manda; sem ele, conta pela tabela
           "sem_ajuste": int(rs.group(1)) if rs else sum(not l["ajuste"] for l in linhas),
           "com_ajuste": int(rs.group(2)) if rs else sum(l["ajuste"] for l in linhas),
           "em_producao": sum(l["em_producao"] for l in linhas), "prox7_sem_checagem": sem, "pecas": linhas}
    grava("muse.json", out)
    return out


# ---------------------------------------------------------------- 10. stories prontos (pasta do _inbox) + desempenho (perfil)
def stories(perf):
    base = INBOX / "stories-por-dia-dez-26"
    dias = {}
    if base.exists():
        for d in base.iterdir():
            m = re.match(r"(\d\d)-(\d\d)", d.name)
            if d.is_dir() and m:
                ano = HOJE.year if int(m.group(2)) >= HOJE.month - 1 else HOJE.year + 1
                iso = dt.date(ano, int(m.group(2)), int(m.group(1))).isoformat()
                dias[iso] = sum(1 for f in d.iterdir() if f.suffix.lower() in (".mp4", ".mov"))
    prox = [(HOJE + dt.timedelta(days=i)).isoformat() for i in range(7)]
    ult = (perf or {}).get("ultimo") or {}
    st = (ult.get("formato") or {}).get("Story", {})
    out = {"gerado_em": AGORA, "fonte": "_inbox/stories-por-dia-dez-26 (vídeos prontos por dia) + Insights (desempenho)", "tipo": "auto",
           "coleta": HOJE.isoformat() if base.exists() else None,  # a pasta é lida a cada rodada; o alerta é dia sem story
           "prox7": [{"d": d, "prontos": dias.get(d, 0)} for d in prox],
           "prox7_prontos": sum(dias.get(d, 0) for d in prox), "prox7_dias_sem": sum(1 for d in prox if not dias.get(d)),
           "ultimo_dia_pronto": max(dias) if dias else None,
           "desempenho": {"corte": ult.get("corte"), "publicados": st.get("n"), "media_views": st.get("media_views"),
                          "seguidores": st.get("seguidores")}}
    grava("stories.json", out)
    return out


# ---------------------------------------------------------------- 11. páginas do caderno
TITULOS = {"calendario": "Calendário de aprovações", "dezembro-26": "Dezembro 26 · Natal de Ogro", "janeiro-27": "Janeiro 27",
           "mapa-2027": "Mapa 2027", "verba-unidades": "Verba das unidades", "unidades": "Unidades", "geral": "Geral (este painel)",
           "sg": "Captação · Inauguração SG", "takes": "Takes com a galera", "cardapio-digital": "Cardápio Digital · protótipo",
           "databite-angular": "Databite Angular", "captacao-ogro-24-11": "Captação 24/11", "olv-texas": "Øliver's Texas (senha própria)",
           "evolucao-perfil": "Evolução do perfil"}


def paginas():
    out = []
    for d in sorted(REPO.iterdir()):
        if d.is_dir() and (d / "index.html").exists() and not d.name.startswith("."):
            out.append({"pasta": d.name, "titulo": TITULOS.get(d.name, d.name), "url": f"../{d.name}/", "atualizada": git_data(d.name)})
    return out


# ---------------------------------------------------------------- controle (o que o /geral lê)
def br(iso):
    return f"{iso[8:10]}/{iso[5:7]}" if iso else "—"


def controle(dem, ven, hor_obj, hor, rec, perf, verb, cal, mp, mu, sto, pags, met=None):
    existe = {p["pasta"]: p for p in pags}
    pag = lambda k: existe.get(k)
    cards = []

    def card(id_, titulo, links, coleta, tipo, numeros, nota="", alerta=""):
        cards.append({"id": id_, "titulo": titulo, "links": [l for l in links if l], "coleta": coleta, "tipo": tipo,
                      "numeros": numeros, "nota": nota, "alerta": alerta})

    lk = lambda k, rot=None: {"t": rot or TITULOS.get(k, k), "u": f"../{k}/", "atualizada": pag(k)["atualizada"]} if pag(k) else None
    # unidades
    if ven:
        t = ven["total"]
        fechadas = [h for h in (hor or []) if h.get("cd_fechado")]
        card("unidades", "Unidades · vendas e horário", [lk("unidades") or {"t": "Unidades (em produção)", "u": None}],
             ven["coleta"], "manual",
             [[f"{t['dia_atual']:.0f}".replace(".", ","), f"pedidos/dia em {ven['mes_atual'][5:]}/{ven['mes_atual'][2:4]} (até {br(ven['mes_atual_ate'])})"],
              [f"{t['ritmo_pct']:+.0f}%".replace("+", "+ ").replace("-", "− "), f"ritmo contra {ven['mes_anterior'][5:]}/{ven['mes_anterior'][2:4]} ({t['dia_anterior']:.0f}/dia)"],
              [str(len(fechadas)), "lojas com o Cardápio Digital fechado em algum dia"]],
             f"Cardápio Digital = {t['cd_pct']}% dos pedidos do mês; o resto é iFood, 99 e Mundo Rão.".replace(".", ",", 1) if t.get("cd_pct") is not None else "",
             ("CD fechado: " + ", ".join(f"{h['loja']} {len(h['cd_fechado'])} dia{'s' if len(h['cd_fechado']) > 1 else ''}" for h in sorted(fechadas, key=lambda h: -len(h['cd_fechado'])))
              + ". Corrigir o cadastro antes de investir.") if fechadas else "")
    # verba
    if verb:
        o = verb["opcoes"]
        em_risco = [l["loja"] for l in verb["lojas"] if (l.get("dias_abertos_cd") or 7) < 7]
        card("verba", "Verba das unidades", [lk("verba-unidades")], verb["coleta"], "auto",
             [[str(len(verb["lojas"])), "lojas em atenção"],
              [f"R$ {o['A']['total']:,.0f}".replace(",", "."), f"opção A em {o['A']['dias']} dias (a menor)"],
              [f"R$ {verb['buraco_total']:,.0f}".replace(",", "."), "abaixo da meta em novembro (soma das lojas)"]],
             "Opções: " + " · ".join(f"{k} {v['nome']} R$ {v['total']:,.0f} em {v['dias']} dias".replace(",", ".") for k, v in o.items()) + ". Decisão na #82. Verba só nos dias em que a loja abre.",
             (f"CD fechado em parte da semana: {', '.join(em_risco)}. Corrigir o cadastro antes de investir." if em_risco else ""))
    # perfil
    if perf and perf.get("ultimo"):
        u, a = perf["ultimo"], perf.get("anterior") or {}
        s = perf["seguidores"][-1] if perf["seguidores"] else None
        var = lambda x, y: f" ({(x / y - 1) * 100:+.0f}%)".replace("+", "+ ").replace("-", "− ") if x and y else ""
        card("perfil", "Evolução do perfil", [lk("evolucao-perfil") or {"t": "Comparativo no /geral", "u": "#comparativo"}],
             perf["coleta"], "manual",
             [[f"{s['ig']:,}".replace(",", ".") if s else "—", f"seguidores no IG em {br(s['data']) if s else '—'}"],
              [f"{u['alcance_dia']:,}".replace(",", "."), f"alcance/dia FB+IG · {u['corte']}{var(u['alcance_dia'], a.get('alcance_dia'))}"],
              [f"{u['pct_nao_seguidor']:.0f}%", "das views vêm de quem não segue"]],
             f"Engajamento {str(u['engajamento_pct']).replace('.', ',')}% (interações ÷ views no IG). Melhor formato em views: {u['melhor_formato_views']}; o que mais traz seguidor: {u['melhor_formato_seguidores']}.")
    # Meta (anúncios + público)
    if met and met.get("total"):
        t, ap = met["total"], met.get("aparelho") or {}
        ativas = [c["id"] for c in met["campanhas"] if c["status"].startswith("Ativ")]
        card("meta", "Meta · público e anúncios", [{"t": "Aba Meta no /geral", "u": "#meta"}], met["coleta"], "manual",
             [[f"R$ {t['gasto']:,.0f}".replace(",", "."), f"investidos de {br(met['periodo']['inicio'])} a {br(met['periodo']['fim'])} · CPM R$ {t['cpm']:.2f}".replace(".", ",")],
              [f"{ap.get('android_alcance_pct', 0):.0f}%" if ap else "—", "do alcance dos anúncios em Android"],
              [str(len(ativas)), "campanhas ativas · " + (", ".join(ativas) or "nenhuma")]],
             f"CTR do link {str(t['ctr_link']).replace('.', ',')}% · " + f"{t['cliques_link']:,.0f} cliques no link · {t['alcance']:,.0f} contas alcançadas.".replace(",", "."),
             (ap.get("decisao") if ap else ""))
    # calendário
    if cal:
        f, p7 = cal["futuro"], cal["prox7"]
        card("calendario", "Calendário · dezembro e janeiro",
             [lk("calendario", "Calendário"), lk("dezembro-26", "Dezembro 26"), lk("janeiro-27", "Janeiro 27")], cal["coleta"], "auto",
             [[f"{p7['prontos']}/{p7['total']}", "posts prontos nos próximos 7 dias"],
              [f"{f['prontos']}/{f['total']}", "posts prontos daqui pra frente"],
              [f"{cal['janelas_jan']['fechadas']}/{cal['janelas_jan']['fechadas'] + cal['janelas_jan']['propostas']}", "janelas de janeiro fechadas"]],
             "Próximos: " + " · ".join(f"{br(i['d'])} {i['id']}{' ✓' if i['st'] == 'ok' else ''}" for i in p7["itens"][:8]),
             f"{p7['pendentes']} post(s) dos próximos 7 dias ainda em produção" if p7["pendentes"] else "")
    # reclamações
    if rec:
        t = rec["total"]
        card("reclamacoes", "Reclamações (direct e comentários)", [lk("unidades", "Por unidade em /unidades") or {"t": "São Gonçalo no /geral", "u": "#sg"}],
             rec["coleta"], "manual",
             [[str(t["casos_semana"]).replace(".", ","), f"casos por semana ({rec['periodo'] or '—'})"],
              [str(t["abertos"]), f"em aberto · o mais antigo há {t['mais_antigo_aberto_dias']} dias"],
              [f"{t['sem_unidade_pct']}%", "sem unidade identificada"]],
             f"{t['pessoas']} pessoas em {t['casos']} casos. Mais casos abertos: " + ", ".join(f"{p['unidade']} {p['abertos']}" for p in rec["por_unidade"][:3]) + ".")
    # Muse
    if mu:
        card("muse", "Muse · checagem antes de postar", [{"t": "Prompts e checagem (GitHub)", "u": f"https://github.com/{GH_REPO}/blob/main/content/prompts-muse-ogro.md"}],
             mu["coleta"], "auto",
             [[str(mu["checadas"]), "peças checadas · " + re.sub(r"^peças de |\s*\(.*\)$", "", mu["rodada"] or "—")],
              [str(mu["com_ajuste"]), "com ajuste sugerido"],
              [str(len(mu["prox7_sem_checagem"])), "posts dos próximos 7 dias sem checagem"]],
             (f"Sem checagem: {', '.join(mu['prox7_sem_checagem'])}." if mu["prox7_sem_checagem"] else "Todos os posts dos próximos 7 dias têm a linha 🧭."),
             f"{mu['em_producao']} peça(s) checada(s) ainda em produção" if mu["em_producao"] else "")
    # stories
    if sto:
        d = sto["desempenho"]
        card("stories", "Stories", [lk("calendario", "Calendário")], sto["coleta"], "auto",
             [[str(sto["prox7_prontos"]), "stories prontos para os próximos 7 dias"],
              [str(sto["prox7_dias_sem"]), "dias sem story pronto"],
              [str(d.get("media_views") or "—"), f"views médias por story ({d.get('corte') or '—'})"]],
             f"Pronto até {br(sto['ultimo_dia_pronto'])}. Plano de stories e enquetes no Muse (seção 5).",
             "faltam stories para algum dia da semana" if sto["prox7_dias_sem"] else "")
    # mapa
    if mp:
        card("mapa", "Mapa 2027", [lk("mapa-2027")], mp["coleta"], "auto",
             [[str(mp["datas"]), f"datas em {mp['meses']} meses"], [str(mp["ideias"]), "ideias de peça"],
              [f"{mp['aniv_confirmados']}/{mp['aniv_total']}", "aniversários de loja com data"]],
             "Gravação com Jimmy e Bárbara só no fim de janeiro.",
             f"{mp['aniv_total'] - mp['aniv_confirmados']} aniversários de loja sem data" if mp["aniv_confirmados"] < mp["aniv_total"] else "")
    # cupons
    if CUP:
        pc = CUP["periodos"].get("dez") or {}
        top = sorted(CUP["cupons"], key=lambda c: -c["per"]["dez"]["usos"])[0]
        sem_uso = sum(1 for c in CUP["cupons"] if c["per"]["dez"]["v"] == "sem-uso")
        card("cupons", "Cupons · Cardápio Digital", [{"t": "Aba Cupons", "u": "#cupons"}], CUP["coleta"], "manual",
             [[str(pc.get("cupom_pedidos", 0)), f"pedidos com cupom em dez (até {br(pc.get('fim'))})"],
              [f"{pc.get('pct_cd_cupom', 0):.0f}%", "dos pedidos do Cardápio Digital usaram cupom"],
              [str(sem_uso), "cupons ativos sem nenhum uso em dez"]],
             f"Mais usado em dez: {top['codigo']} ({top['per']['dez']['usos']}).",
             "")
    # demandas
    abertas = [x for x in dem.get("demandas", []) if x["estado"] == "open"]
    card("demandas", "Cards no GitHub", [{"t": "Aba Demandas", "u": "#demandas"}, {"t": "Board", "u": "https://github.com/orgs/grupo-rob/projects/1"}],
         (dem.get("gerado_em") or "")[:10] or None, "auto",
         [[str(len(abertas)), "cards abertos"], [str(sum(x["situacao"] == "Fora do board" for x in abertas)), "fora do board"],
          [str(sum(x["dias_sem_mov"] > 7 for x in abertas)), "parados há mais de 7 dias"]], "")

    # tabela por loja (une vendas + horário + reclamação + verba)
    vmap = {r["loja"]: r for r in (ven or {}).get("resumo", [])}
    hmap = {h["loja"]: h for h in hor or []}
    rmap = {r["unidade"]: r for r in (rec or {}).get("por_unidade", [])}
    bmap = {l["loja"]: l for l in (verb or {}).get("lojas", [])}
    lojas = []
    for l in LOJAS:
        v, h, r, b = vmap.get(l, {}), hmap.get(l, {}), rmap.get(l, {}), bmap.get(l)
        if b:
            vered = ("corrigir o cadastro antes de investir", "warn") if h.get("cd_fechado") else ("pode investir", "ok")
        else:
            vered = ("fora da verba", "muted")
        lojas.append({"loja": l, "dia": v.get("dia_atual"), "ritmo": v.get("ritmo_pct"), "ticket": v.get("ticket"), "cancel": v.get("cancel_pct"),
                      "cd_dias": h.get("cd_dias"), "cd_fechado": h.get("cd_fechado") or [], "pct_pedido_em_dia_fechado": h.get("pct_em_dia_cd_fechado"),
                      "alerta": h.get("alerta_painel", ""), "rec_casos": r.get("casos", 0), "rec_abertos": r.get("abertos", 0),
                      "rec_antigo": r.get("mais_antigo_dias", 0), "verba_dia": b["por_dia"] if b else None, "meta_nov": b["meta_nov_pct"] if b else None,
                      "veredito": vered})

    fontes = [
        {"f": "Cards e board (GitHub)", "tipo": "auto", "coleta": (dem.get("gerado_em") or "")[:10] or None, "como": "atualizar.py (gh)"},
        {"f": "Calendário (/calendario)", "tipo": "auto", "coleta": (cal or {}).get("coleta"), "como": "lido da página; ela é regerada pelo gerar_pagina.py"},
        {"f": "Verba (/verba-unidades)", "tipo": "auto", "coleta": (verb or {}).get("coleta"), "como": "lido das constantes da página"},
        {"f": "Muse (checagem)", "tipo": "auto", "coleta": (mu or {}).get("coleta"), "como": "repo cs-ogro-steaks-muse"},
        {"f": "Stories prontos", "tipo": "auto", "coleta": (sto or {}).get("coleta"), "como": "_inbox/stories-por-dia-dez-26"},
        {"f": "Vendas por loja (Databite)", "tipo": "manual", "coleta": (ven or {}).get("coleta"),
         "como": "Databite › Relatórios por loja e mês → _inbox/unidades-DD-MM/vendas_databite.csv"},
        {"f": "Horário das lojas (Cardápio Digital + Databite)", "tipo": "manual", "coleta": (hor_obj or {}).get("coleta"),
         "como": "site /unidades + pedidos por dia → _inbox/unidades-DD-MM/horarios_lojas.json"},
        {"f": "Reclamações (direct e comentários)", "tipo": "manual", "coleta": (rec or {}).get("coleta"),
         "como": "Business Suite › caixa de entrada e comentários → _inbox/reclamacoes-unidades/*.csv"},
        {"f": "Perfil IG + FB (Insights)", "tipo": "manual", "coleta": (perf or {}).get("coleta"),
         "como": "Insights › Resultados/Conteúdo → _inbox/evolucao-perfil-DD-MM/dados.json"},
        {"f": "Meta · anúncios e público", "tipo": "manual", "coleta": (met or {}).get("coleta"),
         "como": "Gerenciador de Anúncios + Insights › Público (Claude in Chrome, só leitura) → _inbox/meta-DD-MM/*.csv"},
        {"f": "Cupons (Databite)", "tipo": "manual", "coleta": (CUP or {}).get("coleta"),
         "como": "Databite › Cardápio Digital › Cupons + Relatórios › Pedidos concluídos → _inbox/cupons-DD-MM/ (analise.py + monta.py)"},
        {"f": "Comparativo mês a mês (Meta + ERP)", "tipo": "manual", "coleta": git_data("geral/comparativo.json"), "como": "scripts de _inbox/workspace-geral (ver memória)"},
        {"f": "Site (GA4)", "tipo": "manual", "coleta": git_data("geral/ga.json"), "como": "ga*.cjs → pub_ga.py"},
    ]
    out = {"gerado_em": AGORA, "cards": cards, "lojas": lojas, "fontes": fontes, "paginas": pags,
           "mes": {"atual": (ven or {}).get("mes_atual"), "ate": (ven or {}).get("mes_atual_ate"), "anterior": (ven or {}).get("mes_anterior")},
           "avisos": AVISOS}
    grava("controle.json", out)
    return out


# ---------------------------------------------------------------- publicar
def publicar():
    print("\n== publicar")
    if "trancar.mjs clean" not in run("git", "config", "--get", "filter.trancar.clean", ok=True):
        sys.exit("PARADO: filtro trancar não está instalado neste clone (node .trancar/trancar.mjs instalar <senha>). Nada foi publicado.")
    run("git", "fetch", "grupo", "main")
    atras = run("git", "rev-list", "--count", "HEAD..grupo/main").strip()
    if atras != "0":
        print(f"  main está {atras} commit(s) atrás: pull --rebase --autostash")
        run("git", "pull", "--rebase", "--autostash", "grupo", "main")
    run("git", "add", "--", "geral", "dados", ".gitattributes")
    if not run("git", "diff", "--cached", "--name-only").strip():
        print("  nada mudou; sem commit")
        return
    # confere que o que vai subir está cifrado
    for f in run("git", "diff", "--cached", "--name-only").split():
        if re.search(r"\.(json|js|html|md)$", f) and (f.startswith("dados/") or f.startswith("geral/")):
            blob = run("git", "show", ":" + f)
            if not (blob.startswith("CADERNO-TRANCADO1:") or blob.startswith("<!-- caderno-trancado v1 -->")):
                sys.exit(f"PARADO: {f} iria aberto. Nada foi publicado (git reset para desfazer o add).")
    email = run("git", "log", "-1", "--author=Victorpob", "--format=%ae").strip()  # o mesmo dos commits anteriores
    if not email:
        sys.exit("PARADO: não achei o e-mail dos commits do Victorpob. Nada foi publicado.")
    msg = (f"Geral: painel de controle atualizado em {AGORA[8:10]}/{AGORA[5:7]} {AGORA[11:]} (dados/*.json) "
           "(grupo-rob/cs-ogro-steaks#84, #58)\n\nGerado por geral/atualizar.py --publicar.\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>")
    run("git", "-c", "user.name=Victorpob", "-c", f"user.email={email}", "commit", "-m", msg)
    run("git", "push", "grupo", "HEAD:main")
    print("  publicado:", run("git", "log", "-1", "--format=%h %s").strip())


def main():
    args = set(sys.argv[1:])
    print(f"atualizar.py · {AGORA}")
    dem = demandas("--sem-gh" not in args)
    hor_obj, hor = horarios()
    ven = vendas(hor)
    rec = reclamacoes()
    perf = perfil()
    verb = verba()
    cal = calendario()
    mp = mapa()
    mu = muse(cal)
    sto = stories(perf)
    met = meta(perf)
    cupons()
    pags = paginas()
    c = controle(dem, ven, hor_obj, hor, rec, perf, verb, cal, mp, mu, sto, pags, met)
    print(f"  dados/: {len(list(DADOS.glob('*.json')))} arquivos · {len(c['cards'])} cartões · {len(c['lojas'])} lojas · "
          f"{len(dem.get('demandas', []))} demandas · {len(AVISOS)} aviso(s)")
    if "--publicar" in args:
        publicar()


if __name__ == "__main__":
    main()
