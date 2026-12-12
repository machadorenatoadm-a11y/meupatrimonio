# Meu Patrimônio — Base v4 preparada para plataforma

Esta versão preserva a aplicação web v3 (cadastro/login e simulador de investimentos com IOF/IR) e acrescenta uma arquitetura de banco de dados para evoluir com segurança para uma plataforma multiusuário e comercial.

## O que foi preparado nesta versão

- Perfis vinculados ao Supabase Auth, criados automaticamente no cadastro.
- Investimentos com status e data de atualização.
- Tabela de movimentações para registrar aplicação, aporte, resgate parcial, resgate total e ajustes sem apagar o histórico.
- Cadastro de instituições e tipos de investimento.
- Planos Gratuito, Plus e Premium (preços iniciais de R$ 0, R$ 9,90 e R$ 19,90/mês; valores editáveis no banco).
- Estrutura de assinaturas e pagamentos, pronta para integração posterior com Mercado Pago.
- Notificações por usuário.
- RLS ativada e políticas de isolamento por usuário.
- Operações comerciais protegidas: o navegador não pode alterar planos, assinaturas ou pagamentos.

## Importante: o que ainda não está ativo

Esta é uma preparação de arquitetura e banco. O app atual ainda usa o cadastro simples de investimentos e não apresenta telas para movimentações, resgates, assinaturas ou administração. Essas telas e as Edge Functions de pagamento serão implementadas nas próximas etapas. Não configure pagamentos reais antes da implementação e validação dos webhooks.

## Próximo passo — criar o projeto Supabase

1. Entre em https://supabase.com/ e crie um projeto chamado `meu-patrimonio`.
2. Guarde a senha do banco em local seguro. Não a envie no chat.
3. No painel do projeto, abra **SQL Editor → New query**.
5. Confira em **Table Editor** se existem: `profiles`, `investments`, `transactions`, `institutions`, `investment_types`, `plans`, `subscriptions`, `payments` e `notifications`.
6. Em **Project Settings → API**, copie a Project URL e a chave pública `anon`/`publishable`.
7. Não copie nem compartilhe a chave `service_role`/`secret`.

## Conectar o site

No arquivo `app.js`, substitua:

- `COLE_AQUI_SUA_SUPABASE_URL` pela Project URL.
- `COLE_AQUI_SUA_CHAVE_PUBLICA` pela chave pública `anon`/`publishable`.

Depois, publique a pasta em hospedagem HTTPS (Netlify, Vercel ou Cloudflare Pages) e configure no Supabase **Authentication → URL Configuration** com a URL pública do site e os redirects autorizados.

## Teste inicial obrigatório

- Criar duas contas de teste diferentes.
- Cadastrar um investimento na conta A e outro na conta B.
- Confirmar que A não enxerga os dados de B e vice-versa.
- Criar uma movimentação de teste na tabela `transactions` e confirmar que o usuário só enxerga movimentações próprias.
- Testar confirmação de e-mail e recuperação de senha antes de abrir o cadastro ao público.

## Segurança e operação

- Nunca coloque `service_role`/secret key em `app.js` ou em qualquer arquivo entregue ao navegador.
- Planos, assinaturas e pagamentos devem ser atualizados exclusivamente por backend/Edge Functions, após validação de eventos do provedor de pagamento.
- A coluna `profiles.is_admin` não deve ser liberada para alteração pelo usuário. Atribua administradores apenas por operação controlada no painel SQL, depois de confirmar a identidade.
- Configure backups e monitore uso/custos do projeto.
- Antes de migrar uma base existente, faça backup e teste em projeto separado. O script cria tabelas ausentes e acrescenta colunas, mas não substitui uma estratégia formal de migração de produção.

## Regras dos cálculos

A aplicação mantida nesta versão calcula juros compostos pela taxa anual efetiva e estima IOF/IR conforme as regras documentadas na versão anterior. O resultado é estimativo e deve ser conferido com as regras específicas do produto e da instituição.

## Versão 5 — edição e visual renovado
Esta versão inclui botão **Editar** na lista de investimentos. Ao clicar, os dados são carregados no formulário; ao salvar, a linha existente é atualizada no Supabase (não é criado um investimento duplicado). O botão **Cancelar edição** descarta as alterações ainda não salvas. O layout também recebeu uma atualização visual e ajustes para telas menores.

**Importante:** esta atualização altera somente os arquivos do site. Não apague nem recrie o projeto Supabase e não execute novamente o SQL por causa desta versão. Os investimentos já cadastrados permanecem no banco. Antes de abrir, confira se a URL e a chave pública do seu projeto continuam preenchidas no início do `app.js`.

## Versão 6 — calendário e distribuição por instituição

Esta versão acrescenta duas telas alimentadas diretamente pelos investimentos já cadastrados:

- **Calendário de resgates:** organiza os vencimentos por mês e ano, apresenta o valor líquido estimado (com as regras de tributação já utilizadas pelo simulador) e permite selecionar um mês para ver os investimentos que compõem o total.
- **Distribuição por banco e corretora:** agrupa os investimentos pelo campo `institution` já existente, mostrando quantidade, valor aplicado, resgate líquido estimado e participação percentual.

**Não é necessário executar nenhum SQL nem criar tabelas novas no Supabase.** As duas telas usam os campos já existentes na tabela `investments` e respeitam o usuário autenticado, pois carregam os dados pela consulta já protegida por RLS.

Observação: o calendário considera a data cadastrada em `maturity_date`. Investimentos sem vencimento cadastrado não podem ser projetados nessa grade. Os valores são estimativas calculadas pela taxa e tributação informadas no cadastro.


## Versão 9 — histórico inicial de movimentações
Esta versão adiciona uma tela de histórico por usuário. O sistema registra automaticamente novas aplicações e permite consultar as aplicações que já existiam, depois da migração SQL.

Antes de usar, execute uma vez o arquivo `supabase/historico_v9.sql` no SQL Editor do mesmo projeto Supabase. O script concede somente SELECT/INSERT na tabela `transactions` para usuários autenticados e importa as aplicações existentes sem duplicá-las. As políticas RLS de isolamento por usuário continuam sendo aplicadas.

Nesta etapa, o histórico é de consulta e registra aplicações. Aportes e resgates manuais serão implementados depois, junto com a atualização do saldo e validações, para não mostrar um histórico que não corresponda ao valor atual da carteira.


## V10 — carteira ativa e investimentos resgatados
1. Execute `supabase/resgatados_v10.sql` no SQL Editor do Supabase.
2. Configure no `app.js` a mesma Project URL e chave pública já utilizadas na V9.
3. Abra `index.html` com Live Server.
4. Vencimentos passados aparecem como “Aguardando resgate”. Use “Confirmar resgate” somente depois de receber o dinheiro e informe o valor efetivamente creditado.
5. Após confirmação, o investimento sai da carteira ativa e fica na tabela “Investimentos resgatados”; a movimentação também fica no histórico.

A V10 não apaga registros existentes. Faça uma cópia da pasta V9 antes de substituir a versão em uso.
