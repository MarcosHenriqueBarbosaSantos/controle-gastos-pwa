#!/usr/bin/env python3
"""Mede o gasto de tokens da conversa principal e de cada agente. Não usa IA: rodar isto não gasta nada.
Uso: python3 scripts/gasto-agentes.py [dias]   (padrão: 7)
O peso é aproximado: 1 token novo = 1,25; 1 de saída = 5; 1 relido da memória = 0,1. Serve para comparar, não é a cobrança."""
import json, glob, os, sys
from datetime import datetime, timedelta, timezone
dias = float(sys.argv[1]) if len(sys.argv) > 1 else 7
desde = (datetime.now(timezone.utc) - timedelta(days=dias)).isoformat()
linhas = []
for p in glob.glob(os.path.expanduser("~/.claude/projects/**/*.jsonl"), recursive=True):
    usos, modelo, pedido = {}, "", ""
    for l in open(p, encoding="utf8", errors="ignore"):
        try: d = json.loads(l)
        except ValueError: continue
        g = d.get("message")
        if not isinstance(g, dict): continue
        if d.get("type") == "user" and not pedido:
            c = g.get("content"); pedido = (c if isinstance(c, str) else " ".join(x.get("text", "") for x in c or [] if isinstance(x, dict))).replace("\n", " ")[:60]
        if g.get("usage") and d.get("timestamp", "") >= desde: usos[g.get("id")] = g["usage"]; modelo = g.get("model", modelo)
    if not usos: continue
    s = lambda k: sum(u.get(k) or 0 for u in usos.values())
    peso = s("output_tokens") * 5 + (s("input_tokens") + s("cache_creation_input_tokens")) * 1.25 + s("cache_read_input_tokens") * 0.1
    linhas.append((peso, "agente" if "subagents" in p else "conversa", modelo, len(usos), pedido if "subagents" in p else ""))
total = sum(x[0] for x in linhas) or 1
for tipo in ("conversa", "agente"):
    t = [x for x in linhas if x[1] == tipo]; print(f"{tipo}: {len(t)}, {100 * sum(x[0] for x in t) / total:.0f}% do gasto")
print("\nOs 10 agentes que mais gastaram:")
for x in sorted((x for x in linhas if x[1] == "agente"), reverse=True)[:10]: print(f"{100 * x[0] / total:5.1f}%  {x[2]}  {x[3]} passos  {x[4]}")
