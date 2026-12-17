# Roteiro de demonstração

Passo a passo para apresentar o sistema em uns 10 a 12 minutos, passando pelos 13 requisitos. Cada passo diz o que fazer na tela e o que vale a pena falar. Os nomes e placas são os dos dados de demonstração criados pelo `npm run seed`.

## Antes de começar

1. Rode o seed **no dia da apresentação**. As datas dos dados são contadas a partir do dia em que ele roda (rota de hoje, alertas vencendo etc.).

   ```bash
   cd backend
   npm run seed
   ```

2. Deixe três terminais abertos:

   | Terminal | Comando | Para quê |
   |---|---|---|
   | 1 | `cd backend` e `npm run start:dev` | API em http://localhost:3001 |
   | 2 | `cd backend` e `npm run simular-gps` | veículos andando no mapa |
   | 3 | `cd frontend` e `npm run dev` | site em http://localhost:3000 |

3. No navegador, deixe abertas as abas http://localhost:3000 e http://localhost:3001/docs.
4. Tenha um PDF pequeno à mão (até 5 MB) para o upload de documento.
5. A senha de todas as contas é a do `SENHA_DEMO` (`frota2026`). Em modo de desenvolvimento a tela de login mostra as contas de teste e preenche o e-mail com um clique.

## Roteiro

### 1. Login (RF1), 1 minuto

| Fazer | Mostrar e falar |
|---|---|
| Entrar com `gestor@frotas.com` e uma senha errada | Aparece "E-mail ou senha inválidos.". A mensagem é a mesma exista ou não o e-mail |
| Entrar com `paulo@frotas.com` e a senha certa | "Esta conta está desativada. Fale com o administrador." (403) |
| Entrar com `gestor@frotas.com` e a senha certa | Cada perfil cai na sua página inicial. O token fica num cookie httpOnly e vale 1 hora |

### 2. Painel do gestor (RF11), 1 minuto

| Fazer | Mostrar e falar |
|---|---|
| Olhar os 8 cartões | Disponibilidade e uso da frota, entregas no prazo, pendentes, km, combustível, manutenção e custo por km. Tudo é calculado na hora pela API |
| Passar o mouse nas barras e abrir "Ver os números em tabela" | Entregas por dia (no prazo, atrasadas e canceladas) e custo por veículo (combustível e manutenção) |
| Mudar as datas "De" e "Até" | Os números mudam para o período |

### 3. Alertas (RF10), 30 segundos

| Fazer | Mostrar e falar |
|---|---|
| Mostrar o número vermelho do lado de "Alertas" no menu e abrir a página | Com o seed recém-criado são 8: 4 vencidos e 4 vencendo. Tem CNH (a do Eduardo venceu), licenciamento e seguro dos veículos, laudos anexados com validade e revisões. Os vencidos vêm primeiro. A revisão também avisa pelo km (quando faltam 1000 km ou menos) |
| Clicar em "Abrir veículo" num alerta | Leva direto para o cadastro que precisa de atenção |

### 4. Veículos e documentos (RF2 e RF13), 1 minuto e meio

| Fazer | Mostrar e falar |
|---|---|
| Abrir "Veículos" | Lista com busca e filtros por tipo, situação e cadastro (ativos ou desativados) |
| Abrir o RHA1B23 (está em rota) e clicar em "Desativar" | A API recusa: veículo em rota não pode ser desativado (422) |
| Clicar em "Novo veículo" e usar a placa `RHA1B23` | "Já existe um veículo com a placa RHA1B23." (409) |
| No RHA1B23, em "Documentos", clicar em "Anexar documento", escolher o tipo CRLV, uma validade e o PDF | O documento aparece na lista e dá para baixar. A API confere o tipo do arquivo pelos primeiros bytes, não pelo nome |
| Mostrar o "Histórico de manutenção" do veículo | Manutenções e serviços já feitos (RF9) |

### 5. Motoristas (RF3), 30 segundos

| Fazer | Mostrar e falar |
|---|---|
| Abrir "Motoristas" e filtrar pela CNH vencida | Eduardo Nunes aparece com a CNH vencida. A situação (válida, vence em breve, vencida) é calculada pela validade |
| Abrir o motorista | Dados da CNH, últimas rotas e documentos. O motorista é cadastrado junto com a conta de login dele |

### 6. Operador: mapa, entregas e rotas (RF5, RF6 e RF4), 2 minutos

Sair e entrar com `operador@frotas.com`.

| Fazer | Mostrar e falar |
|---|---|
| Página "Mapa" | O RHA1B23 da Ana está andando (o simulador manda a posição a cada 3 segundos e o mapa busca a cada 5). As cores mostram em rota, disponível, em manutenção e sem sinal |
| Clicar no RHA1B23 na tabela | O mapa mostra o trajeto do dia e as paradas (amarelo pendente, cinza já registrada) |
| "Entregas", "Nova entrega", digitar uma cidade da lista (ex.: Toledo) | A latitude e a longitude são preenchidas pela cidade. O prazo precisa ser no futuro |
| "Rotas", "Planejar rota", escolher o dia de hoje e o veículo RHB2C34 | Só aparecem veículos e motoristas livres no dia. Eduardo aparece bloqueado por causa da CNH vencida |
| Escolher o Diego, marcar duas ou três entregas e usar "subir" e "descer" | As paradas aparecem no mapa na ordem, e o peso total é comparado com a capacidade do veículo |
| "Salvar rota" | A rota fica PLANEJADA e a API calcula o km previsto (centro, paradas e volta) |

### 7. Motorista na estrada (RF4, RF6 e RF7), 2 minutos

Sair e entrar com `fernanda@frotas.com` (rota planejada para hoje).

| Fazer | Mostrar e falar |
|---|---|
| Em "Próximas rotas", clicar em "Iniciar rota", informar o km do painel e "Confirmar saída" | A rota fica em andamento e o veículo RHD6G78 passa para EM_ROTA. O simulador já começa a mandar a posição dele |
| Mostrar o "Abrir no Google Maps" de uma parada | Abre o caminho até o endereço (integração com mapas) |
| Na primeira parada, clicar em "Entregue" e depois "Confirmar entrega" | O servidor compara a hora com o prazo e grava Concluída ou Atrasada. A motorista não escolhe |
| Na segunda, clicar em "Não consegui entregar" e escrever o motivo | A entrega fica Cancelada, com o motivo |
| Ir em "Abastecimento" e registrar litros, valor e um km **menor** que o do veículo | A API recusa: o km não pode ser menor que o atual do veículo (422) |
| Registrar de novo com o km certo | A mensagem mostra os litros e o preço do litro (por exemplo "100,50 litros a R$ 6,200 o litro"). O preço é calculado pela API e o km do veículo é atualizado |
| Voltar em "Minha rota" | O "Concluir rota" só aparece quando todas as paradas foram registradas |

### 8. Mecânico (RF8 e RF9), 1 minuto

Sair e entrar com `mecanico@frotas.com`.

| Fazer | Mostrar e falar |
|---|---|
| A fila da oficina | Manutenções em andamento, agendadas e concluídas por último |
| Abrir a corretiva do RHC4E56 (em andamento) e registrar um serviço com peças, custo das peças e mão de obra | O custo total da manutenção soma sozinho |
| "Concluir manutenção", com a próxima revisão por data ou km | O veículo volta a ficar disponível e a próxima preventiva já fica agendada |

(Se der tempo: com o gestor, em "Manutenções", "Agendar" uma preventiva sem data e sem km mostra que a preventiva precisa de um dos dois.)

### 9. Relatórios (RF12), 1 minuto

Sair e entrar com `gestor@frotas.com`.

| Fazer | Mostrar e falar |
|---|---|
| "Relatórios", nas três abas | Operacional (rotas e entregas), financeiro (custos por veículo) e produtividade (motoristas e mecânicos), com a linha de total |
| "Baixar planilha (CSV)" | Abre no Excel com os acentos e os decimais certos |
| "Imprimir" | A folha sai deitada, só com as tabelas. Dá para salvar em PDF |
| Colocar um período maior que 1 ano | "O período pode ter no máximo 1 ano." (422) |

### 10. Administrador, 30 segundos

Sair e entrar com `admin@frotas.com`.

| Fazer | Mostrar e falar |
|---|---|
| "Usuários", "Nova conta" | O admin cria as contas da equipe e escolhe o papel. Motorista é cadastrado pelo gestor, junto com a CNH |
| Tentar desativar a própria conta | "Você não pode desativar a sua própria conta." |
| "Centros" | Centros de distribuição com a cidade e as coordenadas, que são usadas no mapa e no cálculo do km das rotas |

### 11. API, Swagger e integrações (GPS e ERP), 1 minuto

| Fazer | Mostrar e falar |
|---|---|
| Abrir http://localhost:3001/docs | Todas as rotas, com os perfis escritos no título de cada uma |
| Fazer o login no Swagger, colar o token no "Authorize" e chamar `GET /veiculos` | Resposta no formato `{ sucesso, dados }`, paginada |
| Chamar `POST /veiculos` com o token do operador | 403: a permissão é conferida na API, não só escondendo o botão |
| Mostrar `POST /rastreamento/posicoes` e `POST /integracoes/erp/entregas` | O rastreador e o ERP usam a chave de integração no lugar do login. As requisições prontas estão em `docs/requisicoes.http` |

## Perguntas que podem aparecer

| Pergunta | Resposta curta |
|---|---|
| Onde ficam as regras de negócio? | Nos services, numeradas no comentário do topo de cada um (R1, R2...). O controller só recebe e repassa |
| Como o mapa é "em tempo real"? | O rastreador manda a posição para a API e o mapa pergunta as posições a cada 5 segundos. Não é WebSocket |
| E se dois operadores puserem o mesmo veículo no mesmo dia? | A segunda rota é recusada com 409 `INDISPONIVEL`. Mesmo clicando no mesmo instante: as gravações rodam uma de cada vez (fila de gravação) e o banco ainda tem um índice único que recusa o veículo ou o motorista repetido no dia |
| E se o administrador desativar alguém que está logado? | A pessoa perde o acesso na hora. O guard confere a conta no banco em toda requisição, e a próxima chamada já volta 401 e leva para o login |
| Quem decide se a entrega atrasou? | O servidor, comparando a hora do registro com o prazo |
| Por que SQLite? | Roda sem instalar banco nem Docker. Para muita gente usando ao mesmo tempo, troca para o PostgreSQL na configuração do TypeORM e reescreve as consultas que filtram por dia, que usam uma função do SQLite |
| Como fica a senha? | Com hash bcrypt, e o hash nunca sai na resposta |
| E se alguém mexer no cookie? | O token é assinado. O `proxy.js` e a API conferem a assinatura, e um token mexido é recusado |
| O que acontece se uma parte da operação falhar? | As operações que mexem em mais de uma tabela usam transação: grava tudo ou nada |
