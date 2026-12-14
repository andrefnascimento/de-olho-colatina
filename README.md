# De Olho Colatina

**A cidade cuidando da cidade.**

Site gratuito e independente para moradores de Colatina/ES registrarem demandas de manutenção urbana — buraco, iluminação, limpeza, esgoto, poda, calçada — com foto, bairro, endereço/localização e **contador de dias em aberto**. A comunidade confirma com o botão **“Eu também vi”** (e, em demandas abertas há 7 dias ou mais, responde se “ainda está assim”), o registro pergunta se a prefeitura já foi comunicada (protocolo opcional) e a solução fica registrada quando resolve.

É um **projeto piloto da comunidade**, criado e mantido por **André Nascimento**, cidadão de Colatina. Não é um site da Prefeitura e registrar aqui não substitui os canais oficiais: a proposta é organizar as demandas num lugar só, com transparência, em vez de cada reclamação se perder em grupos e redes sociais. Não somos um muro de lamentações — somos um organizador de demandas, para a cidade cuidar da cidade.

- **Site:** https://andrefnascimento.github.io/de-olho-colatina/
- **Instagram:** [@deolhocolatina](https://www.instagram.com/deolhocolatina/)

**Comunicação honesta com a prefeitura:** postar no De Olho não é protocolar. Cada demanda mostra sua situação — *Só no De Olho → Encaminhada no lote semanal → Protocolada na prefeitura → Respondida → Resolvida*. Para não gerar caos de registros soltos, o site avisa quando já existe demanda parecida (sugerindo apoiar com “Eu também vi” em vez de duplicar), prioriza pelo peso (apoios + dias em aberto) e gera um **resumo semanal** das prioritárias, agrupado por bairro/categoria, pronto para copiar e enviar em lote à Ouvidoria (resumo visível apenas para o usuário master). Urgências têm canal direto por categoria nos contatos oficiais.

**Ideias pra cidade (prévia “Em breve”):** aba de sugestões de melhoria visível no menu com exemplos de como vai ficar o ranking; propor e votar ainda não estão abertos. Código e tabelas (`ideas`, `idea_votes`) já existem para quando a fase abrir.

Transparência independente: qualquer pessoa vê as demandas, o mapa e o ranking por bairro sem login. O login (e-mail/senha ou Google) só é pedido para registrar, apoiar e confirmar — convite leve, sem obrigação: *faça seu login e ajude a ter uma cidade melhor*.

## Estado atual

Site **no ar** no GitHub Pages, estático em JavaScript puro, sem build, com **banco real no Supabase** (dados compartilhados entre moradores) e **login por e-mail/senha e Google**. Já funciona:

- **Registro em 3 passos** (foto e categoria → local → revisar), com **até 3 fotos** por demanda (primeira é a capa, comprimidas no aparelho), categoria em botões de um toque, título automático editável, detalhes opcionais, rascunho salvo no aparelho e login só na hora de publicar. Só categoria e local são obrigatórios.
- **Localização por GPS** com permissão explícita (pino arrastável para corrigir), escolha no mapa ou bairro/endereço com sugestões; a localização é a do problema, sem rastreamento.
- **Mapa** (OpenStreetMap) com pinos por tempo em aberto — azul recente, laranja 15+ dias, vermelho 30+ dias, verde resolvida —, modos pinos/agrupado/calor, ícones por categoria, tela cheia e balão com foto e botão para abrir a demanda. Gráfico de demandas por bairro e números da página inicial clicáveis com filtro.
- **Moderação com papéis** (master/moderador/morador): painel só para master/moderador, ocultar com motivo, reexibir, remover, corrigir categoria/bairro, avançar situação e histórico de ações; só o master promove/rebaixa moderador.
- **Autor com autonomia:** não apoia a própria demanda, pode cancelar um registro em andamento (apaga o rascunho) e excluir a própria demanda.
- **Páginas públicas** de [Política de Privacidade](privacidade.html) e [Termos de Serviço](termos.html).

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

O projeto atual já está ligado. Para reproduzir a configuração em outro projeto Supabase:

1. Crie uma conta gratuita em <https://supabase.com> e um projeto novo.
2. No projeto, abra **SQL Editor**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e execute. Isso cria as tabelas (`profiles`, `occurrences` — incluindo `city_status`/`forwarded_at`/`responded_at` do encaminhamento à prefeitura —, `occurrence_photos`, `supports`, `ideas`, `idea_votes`), as regras de segurança (leitura pública, escrita só autenticado, autor só mexe no seu) e o bucket de fotos. Depois execute também [`supabase/moderacao.sql`](supabase/moderacao.sql) para papéis de moderação, ocultação e histórico.
3. Em **Settings → API**, copie a **Project URL** e a **publishable/anon key** e preencha `assets/config.js`. Essa chave é pública por desenho; **nunca** coloque a `service_role`/secret key no site.
4. Para o login Google de 1 clique: em **Authentication → Providers → Google**, ative e siga as instruções para criar as credenciais no Google Cloud (gratuito), informando a URL de retorno que o Supabase mostrar. Em **Authentication → URL Configuration**, configure a Site URL e a Redirect URL com o endereço público do site.
5. Atenção: o plano gratuito do Supabase pausa o projeto após cerca de uma semana sem uso; com moradores usando toda semana isso não acontece, e dá para reativar no painel.

## Estrutura

```
index.html          página única do site
privacidade.html    política de privacidade (LGPD)
termos.html         termos de serviço
assets/style.css    cores do Espírito Santo (azul-celeste, branco, rosa)
assets/app.js       lógica do site (demandas, mapa, login, moderação)
assets/config.js    URL e chave pública do Supabase
supabase/schema.sql tabelas, RLS e bucket de fotos
supabase/moderacao.sql papéis (master/moderador), ocultação e histórico
docs/roteiro-piloto.md  roteiro de validação e piloto
LICENSE             todos os direitos reservados ao autor
```

## Pendências do piloto

- [ ] Confirmar por telefone os canais oficiais (Ouvidoria, iluminação, SANEAR) antes de divulgar em escala.
- [ ] Completar a lista de bairros reais de Colatina conforme as demandas chegarem.
- [ ] Confirmar nome definitivo, domínio `.com.br` e registro no INPI após validar a adoção.
- [ ] Abrir a aba Ideias pra cidade (propor/votar) quando o piloto de demandas estiver rodando.

Regra editorial da moderação: sem acusações a pessoas, sem rostos nem placas de veículos nas fotos.

## Roteiro

Ver [`docs/roteiro-piloto.md`](docs/roteiro-piloto.md): validar com demandas reais e moradores, medir adesão e só então apresentar a imprensa, vereadores e prefeitura.

## Autoria e licença

Criado e mantido por **André Nascimento**, cidadão de Colatina. Código público apenas para visualização e avaliação do projeto — todos os direitos reservados; ver [`LICENSE`](LICENSE).
