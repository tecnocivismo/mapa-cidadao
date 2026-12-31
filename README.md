<div align="center">

<img src="static/favicon.svg" alt="Mapa Cidadão Pinheiro" width="96" height="96">

# Mapa Cidadão Pinheiro

**Mapa colaborativo dos problemas urbanos de Pinheiro (MA): cada caso com foto, localização, ofícios e ações da prefeitura, e opiniões de moradores.**

[**Ver o site**](https://mapa-cidadao.tecnocivismo.com.br) · [Prefeitura](https://mapa-cidadao.tecnocivismo.com.br/prefeitura/) · [Como funciona](https://mapa-cidadao.tecnocivismo.com.br/como-funciona/)

</div>

---

O site é somente leitura. O [Google Forms](https://forms.gle/cgoQh2tKFUuDSM2L8) é o canal externo de relato: a equipe revisa e publica os casos por `scripts/publicar.py` ou SQL. Não há envio de relatos, comentários nem sincronização automática Forms → banco.

## Páginas

- `/` painel com contadores, filtros, lista, mapa, bairros e CSV
- `/prefeitura/` ofícios enviados, ações e opiniões de moradores
- `/como-funciona/` texto fixo
- `/caso/MC-0001/` ficha do caso, servida por Function com `og:title`, `og:description` e `og:image`

## API (somente GET)

| Rota | Conteúdo |
|---|---|
| `/api/mapa/problemas` | até 200 casos publicados, com `tem_oficio`, capa e ações |
| `/api/mapa/problemas/MC-0001` | ficha completa: fotos, eventos, ofícios, ações e opiniões |
| `/api/mapa/prefeitura` | ofícios, ações e opiniões |
| `/api/mapa/fotos/:id` | proxy da foto no R2 (bucket privado, só de caso publicado) |

Todas leem o D1 com `publicado = 1` e limite de 200 linhas.

## Rodar e testar

```bash
mise x hugo@0.170.1 -- hugo server
npx wrangler pages dev public --d1 DB --r2 FOTOS
node --test tests/security.test.cjs
python3 -m unittest discover -s tests -p 'test_*.py' -v
hugo --destination /tmp/mapa-cidadao-public
```

## Cadastrar um caso

1. Copie `dados/caso.exemplo.yaml` para `dados/casos/MC-0009.yaml`; o modelo começa com `publicado: 0`.
2. Revise texto, localização, fontes e fotos; publique apenas após a revisão.
3. Rode `python3 scripts/publicar.py dados/casos/MC-0009.yaml`. Sem opção, usa o D1 local; `--dry-run` mostra o SQL; `--remote` grava em produção (D1 e R2) e só com autorização.

O seed `sql/seed_exemplo.sql` é só para o banco local.

## Deploy

Cloudflare Pages, projeto `pinheiro-ma` (`mapa-cidadao.tecnocivismo.com.br`): build `hugo --minify`, saída `public`, `HUGO_VERSION=0.170.1`. Bindings `DB` (D1 `pinheiro-dados`) e `FOTOS` (R2 `mapa-cidadao`) no `wrangler.toml`.

Operação, fluxo de dados e limitações: [docs/operacao.md](docs/operacao.md).
