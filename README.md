# De Olho Colatina

**A cidade cuidando da cidade.**

Site gratuito e independente para moradores de Colatina/ES registrarem demandas de manutenção urbana — buraco, iluminação, limpeza, esgoto, poda, calçada — com foto, bairro, endereço/localização e **contador de dias em aberto**. A comunidade confirma com o botão **“Eu também vi”** (e, em demandas abertas há 7 dias ou mais, responde se “ainda está assim”), o registro pergunta se a prefeitura já foi comunicada (protocolo opcional) e a solução fica registrada quando resolve.

**Comunicação honesta com a prefeitura:** postar no De Olho não é protocolar. Cada demanda mostra sua situação — *Só no De Olho → Encaminhada no lote semanal → Protocolada na prefeitura → Respondida → Resolvida*. Para não gerar caos de registros soltos, o site avisa quando já existe demanda parecida (sugerindo apoiar com “Eu também vi” em vez de duplicar), prioriza pelo peso (apoios + dias em aberto) e gera um **resumo semanal** das prioritárias, agrupado por bairro/categoria, pronto para copiar/imprimir e enviar em lote à Ouvidoria. Urgências têm canal direto por categoria nos contatos oficiais.

**Ideias pra cidade (futuro, oculto):** aba de sugestões com votação construída, mas oculta por decisão de 13/12/2026 — só abrir quando o piloto de demandas estiver rodando. Código e tabelas (`ideas`, `idea_votes`) ficam dormentes, sem apagar dados.

Transparência independente: qualquer pessoa vê as demandas, o mapa e o ranking por bairro sem login. O login (e-mail ou Google) só é pedido para registrar, apoiar e confirmar — convite leve, sem obrigação: *faça seu login e ajude a ter uma cidade melhor*.

## Estado atual

Primeira versão pública: site estático em JavaScript puro, sem build, rodando em **modo demonstração local** (dados no `localStorage` do aparelho, com 6 ocorrências marcadas EXEMPLO). A estrutura do banco compartilhado e do login Google já está pronta em `supabase/schema.sql`; falta conectar (passos abaixo).

## Como rodar local

Abra `index.html` no navegador, ou sirva a pasta:

```bash
python3 -m http.server 8000
# depois abra http://localhost:8000
```

## Como publicar no GitHub Pages (grátis)

1. No repositório, vá em **Settings → Pages**.
2. Em *Build and deployment*, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`.
3. Salve. Em alguns minutos o site estará em `https://andrefnascimento.github.io/de-olho-colatina/`.

## Como ligar o Supabase (dados compartilhados + login Google)

1. Crie uma conta gratuita em <https://supabase.com> e um projeto novo.
2. No projeto, abra **SQL Editor**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e execute. Isso cria as tabelas (`profiles`, `occurrences` — incluindo `city_status`/`forwarded_at`/`responded_at` do encaminhamento à prefeitura —, `occurrence_photos`, `supports`, `ideas`, `idea_votes`), as regras de segurança (leitura pública, escrita só autenticado, autor só mexe no seu) e o bucket de fotos.
3. Em **Settings → API**, copie a **Project URL** e a **anon public key** e preencha `assets/config.js`. A anon key é pública por desenho; **nunca** coloque a `service_role` key no site.
4. Para o login Google de 1 clique: em **Authentication → Providers → Google**, ative e siga as instruções para criar as credenciais no Google Cloud (gratuito), informando a URL de retorno que o Supabase mostrar.
5. Atenção: o plano gratuito do Supabase pausa o projeto após cerca de uma semana sem uso; com moradores usando toda semana isso não acontece, e dá para reativar no painel.

> A troca da camada de dados do modo demo para o Supabase é o próximo passo de desenvolvimento depois que o projeto Supabase existir.

## Estrutura

```
index.html          página única do site
assets/style.css    cores do Espírito Santo (azul-celeste, branco, rosa)
assets/app.js       lógica do modo demonstração local
assets/config.js    URL e anon key do Supabase (preencher)
supabase/schema.sql tabelas, RLS e bucket de fotos
supabase/moderacao.sql papéis (master/moderador), ocultação e histórico
docs/roteiro-piloto.md  roteiro de validação e piloto
```

## Pendências antes de abrir ao público

- [ ] Confirmar por telefone os canais oficiais (Ouvidoria, iluminação, SANEAR) antes de divulgar.
- [ ] Trocar/completar a lista de bairros reais de Colatina.
- [ ] Política de privacidade e termos de uso (LGPD): nome público, e-mail privado.
- [ ] Moderação: rodar `supabase/moderacao.sql` no SQL Editor e virar master (passo final do arquivo, com o e-mail do cadastro). Painel aparece só para master/moderador após login; toda ação fica no histórico. Regra editorial: sem acusações a pessoas, sem rostos nem placas de veículos nas fotos.
- [ ] Confirmar nome definitivo, domínio `.com.br` e registro no INPI.
- [ ] Conectar Supabase e ativar login Google (acima).

## Roteiro

Ver [`docs/roteiro-piloto.md`](docs/roteiro-piloto.md): testar com 5 ocorrências reais e 2–3 pessoas, piloto em 2–3 bairros com meta de 30 ocorrências reais, medir e só então apresentar a imprensa, vereadores e prefeitura.
