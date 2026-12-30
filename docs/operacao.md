# Operação e fluxo de dados — Mapa Cidadão

## Fluxo observado no repositório

O Google Forms é um canal externo de entrada, não um endpoint de publicação do site. A documentação do projeto descreve cadastro e revisão manuais pela equipe. No código deste repositório, o caminho operacional presente é preparar um caso em YAML com `scripts/publicar.py` ou SQL administrativo; as Cloudflare Pages Functions consultam o D1 e as fotos publicadas são servidas por uma rota que lê o bucket privado R2.

Não foi encontrado neste repositório código de conector Forms/Sheets→D1, webhook, Worker de ingestão ou workflow que publique automaticamente respostas. Separadamente, a conta Cloudflare tem um Worker live `pinheiro-respostas-api`, mas seus settings, sem código/trigger/owner do Forms e Sheets, não comprovam o fluxo completo. Configurações externas e o destino das respostas precisam ser verificados com o responsável antes de operar sincronização.

O fluxo que o código permite verificar é:

1. Uma pessoa envia um relato pelo formulário externo ou pelos canais do projeto.
2. A equipe revisa o relato, verifica fontes e decide se há informação suficiente para publicação. O formulário não abre protocolo oficial, não cria caso no site e não publica automaticamente.
3. A equipe prepara o YAML do caso e, quando necessário, fotos, ofícios, eventos, ações e opiniões. Fotos passam por remoção de EXIF e compressão pelo script.
4. O caso é testado e gravado no D1 por ferramenta administrativa. A página pública consulta somente registros marcados `publicado=1`; fotos ficam no R2 privado e são lidas pelo endpoint de fotos.

## Banco e ambientes

O ambiente local de desenvolvimento usa o simulador D1 do Wrangler. O `wrangler.toml` local declara banco D1 `pinheiro-dados`, binding `DB`, e bucket R2 `mapa-cidadao`, binding `FOTOS`. A listagem/detalhe da API Pages consultada não expôs os bindings efetivos; não trate o arquivo local, isoladamente, como prova da configuração implantada. Esta documentação não autoriza nem executa operações remotas.

D1 é a fonte lida pelas Functions em tempo de execução. O formulário, uma eventual planilha de respostas e os arquivos YAML do repositório são etapas/fontes diferentes; não se deve presumir que estejam sincronizados. `mapa_problema_materia` foi concebida para relacionar casos a matérias legislativas, mas estava vazia na verificação agregada descrita abaixo. Dados demonstrativos não devem ser confundidos com vínculos factuais.

## Publicação revisável

O arquivo `dados/caso.exemplo.yaml` começa como `publicado: 0`. O script administrativo usa D1 local por padrão; `--dry-run` apenas mostra o SQL. Para um caso revisado, mudar o campo para `1` é uma decisão explícita. Registros filhos herdam o estado de publicação do caso, a menos que declarem a própria flag `publicado`.

A opção `--remote` grava explicitamente no D1 remoto e envia fotos ao R2 remoto. O modo local não envia fotos ao R2. Antes de usar `--remote` fora de desenvolvimento, é necessário revisar o diff/SQL, validar o código e a proveniência, confirmar a autorização e verificar a existência de backup e de restauração testada. A implementação não foi executada contra produção durante esta remediação.

O seed `sql/seed_exemplo.sql` e a limpeza `sql/limpar_exemplos.sql` destinam-se somente a um D1 local. O seed remove e recria códigos `MC-0001` a `MC-0008`; a limpeza também apaga dados por esses códigos. Não executar os arquivos em produção: os códigos podem colidir com registros reais. O seed agora deixa casos, eventos, ações e opiniões com `publicado=0`.

## Privacidade e correções

Não inserir nome, telefone, endereço residencial exato ou outro dado pessoal que não seja necessário e tenha base para publicação. Separar o relato recebido de fatos confirmados e manter a fonte, data e contexto de cada afirmação. Revisar o conteúdo das fotos antes de enviar; o script remove metadados EXIF, mas isso não substitui a revisão visual de rostos, placas, documentos e outras informações identificáveis.

Se um caso precisar de correção, registrar a fonte e o motivo na rotina editorial do projeto, preparar uma alteração revisável e testar primeiro em ambiente local. Não usar o script de publicação como mecanismo de sincronização automática do formulário.

## Verificações antes de afirmar integração Forms→D1

O responsável pelo formulário deve confirmar para onde as respostas são enviadas, quem tem acesso à planilha, retenção e finalidade dos dados. Em seguida, identificar se há Apps Script, Worker, webhook, serviço de automação ou job externo; verificar conta/owner, escopos, retries, deduplicação por identificador e logs sem dados pessoais; e testar o caminho com ambiente/tabela não produtivos. Até essa verificação, a documentação pública deve descrever intake externo com revisão manual, não automação.

## Reconciliação de dados e infraestrutura (30/12/2026)

Uma inspeção Cloudflare somente leitura confirmou que `pinheiro-dados` está em `production` e tem 54 tabelas no catálogo. As consultas de schema e agregados reportaram `changed_db=false` e `rows_written=0`; os agregados não retornaram IDs, textos ou registros individuais. O endpoint resumido de listagem retornou `num_tables=0`, em conflito com o detalhe e o catálogo. No live há 10 tabelas `mapa_*`, enquanto `sql/schema.sql` versiona 7; `mapa_comentarios`, `mapa_correcoes` e `mapa_planilha_publicacoes` não aparecem no arquivo local, e há diferenças de defaults, nulabilidade, checks e FKs. Não executar esse schema em produção nem remover objetos até localizar a origem e testar uma migração em ambiente não produtivo.

O Worker live `pinheiro-respostas-api` possui binding D1 `MAPA_DB` para o mesmo banco e um binding secreto `INTAKE_TOKEN` (o valor não foi lido). O catálogo contém `mapa_planilha_publicacoes`, com `source_id`, código único e origem `form`/`manual`. A contagem agregada dessa tabela foi 0; as tabelas de vínculo `mapa_eventos` e `mapa_problema_materia` também tinham 0 linhas. Isso não prova que o Worker esteja inativo nem exclui outras integrações fora deste repositório. A busca por grupos duplicados na chave natural de `materia` (`tipo`, `origem`, `numero`, `ano`) retornou 0; nenhuma comparação de duplicidade entre `autores` e `vereador` foi feita.

Os buckets R2 `mapa-cidadao` e `pinheiro-dados` existem em `Standard`, localização `ENAM`; ambos têm apenas a regra para abortar multipart incompleto após sete dias. A primeira página agregada de `mapa-cidadao` retornou 1 objeto e 657 bytes, sem total autoritativo. A primeira página de `pinheiro-dados` retornou 1.000 objetos e 311.166.255 bytes e foi truncada, portanto há mais objetos e a paginação completa está pendente. Não foram retornadas chaves nem corpos. Não houve leitura de detalhes individuais de D1, fotos ou PDFs. A configuração efetiva de bindings Pages não ficou exposta na API consultada.

O relatório central, com ownership, fontes, drift e pendências, está em `docs/dados-e-infraestrutura-compartilhada.md` no repositório do Portal. Nenhuma alteração em D1/R2, backup, restauração ou limpeza foi feita.

## Build e verificações automatizadas

O `static/robots.txt` anuncia os dois sitemaps sob o domínio canônico `mapa-cidadao.tecnocivismo.com.br`. A regressão `node --test tests/security.test.cjs` protege esse host; os testes Python cobrem o publicador. O workflow `.github/workflows/quality.yml` compila com Hugo Extended e executa as suítes Node e Python em pushes e pull requests. Build e testes não acessam nem gravam em D1/R2.
