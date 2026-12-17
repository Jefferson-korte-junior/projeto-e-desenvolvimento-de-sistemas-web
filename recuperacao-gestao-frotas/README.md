# Sistema de Gerenciamento de Frotas e Logística

Projeto e Desenvolvimento de Sistemas Web. UTFPR, Câmpus Santa Helena.
Trabalho de recuperação (individual).

- **Aluno:** Jefferson Korte Jr.
- **Professor:** Wellington de Souza Ferreira

O sistema junta num lugar só o que a empresa de transporte e logística do enunciado controlava em planilhas separadas: a frota, os motoristas e as habilitações, os centros de distribuição, as rotas e entregas, os abastecimentos, as manutenções, os documentos e os relatórios. Tem uma **API em NestJS** com banco **SQLite**, login com **JWT**, cinco perfis de acesso e documentação no **Swagger UI**, e um **site em Next.js** com uma área para cada perfil e um mapa com os veículos.

```
recuperacao-gestao-frotas/
├── backend/    API (NestJS 11, TypeORM, SQLite, JWT, Swagger)
├── frontend/   site (Next.js 16, React 19, Tailwind 4, Leaflet)
└── docs/       arquitetura, roteiro de demonstração e requisições de teste
```

---

## 1. Objetivo

Atender os 13 requisitos funcionais do enunciado com um sistema que funciona de verdade: os dados ficam num banco, cada pessoa entra com a própria conta, cada perfil só faz o que é dele, e as regras (quem pode iniciar uma rota, se a entrega atrasou, quanto custou uma manutenção) são decididas no servidor, sem confiar no navegador.

## 2. Problema que o sistema resolve

| Situação do enunciado | Como o sistema resolve |
|---|---|
| Controle em sistemas e planilhas separados | Um banco e uma API só. Os relatórios saem na tela, em planilha CSV (abre no Excel) e impressos |
| Difícil acompanhar as entregas | Cada entrega tem status (pendente, concluída, atrasada ou cancelada) e o operador vê os veículos andando no mapa |
| Difícil fazer manutenção preventiva | Revisões agendadas por data ou por km, com alerta antes de vencer |
| Pouca informação para decidir | Painel com os indicadores da frota e três relatórios (operacional, financeiro e produtividade) |
| Pessoas com funções diferentes | Cinco perfis no login, e cada rota da API diz quem pode usar |
| Integração com GPS, mapas e ERP | Rotas da API com chave própria para o rastreador e para o ERP, um simulador de GPS, o mapa do OpenStreetMap e o link para o Google Maps |

## 3. Perfis de acesso

| Perfil | O que faz | Página inicial |
|---|---|---|
| Motorista | Vê a própria rota, inicia e conclui, registra as entregas e os abastecimentos, vê a CNH e os documentos dele | `/motorista` |
| Operador logístico | Cadastra entregas, planeja e distribui as rotas, acompanha o mapa e vê o relatório operacional | `/operacao` |
| Gestor de frota | Cuida de veículos, motoristas, manutenções, documentos e alertas, vê o painel e todos os relatórios, e também pode fazer o trabalho do operador | `/gestao` |
| Mecânico | Vê a fila de manutenções, começa, registra os serviços e conclui | `/oficina` |
| Administrador | Tudo o que o gestor faz, mais as contas de usuário e os centros de distribuição | `/gestao` |

Não existe cadastro aberto, porque é um sistema interno da empresa. O administrador cria as contas da equipe e o gestor cadastra o motorista junto com a conta de login dele.

## 4. Onde está cada requisito

| RF | O que foi feito | Tela | API |
|---|---|---|---|
| RF1 Autenticação | Login com e-mail e senha. O token vale 1 hora e fica num cookie httpOnly. Sem login só abre a tela de entrada | `/login` | `/auth` |
| RF2 Veículos | Cadastrar, editar, desativar e reativar. Placa única, e veículo em rota não pode ser desativado | `/gestao/veiculos` | `/veiculos` |
| RF3 Motoristas e habilitação | Cadastro junto com a conta de login. A situação da CNH (válida, vence em breve, vencida) sai da validade, e motorista com CNH vencida ou de categoria menor não entra em rota | `/gestao/motoristas` | `/motoristas` |
| RF4 Rotas | O operador escolhe o dia, o veículo, o motorista e as entregas, põe na ordem e vê as paradas no mapa. O sistema confere disponibilidade, CNH e carga e calcula o km previsto | `/operacao/rotas` | `/rotas` |
| RF5 Localização em tempo real | O rastreador manda a posição com a chave de integração. O mapa atualiza a cada 5 segundos e avisa quem está sem sinal | `/operacao` | `/rastreamento` |
| RF6 Entregas | O motorista marca "Entregue" ou "Não consegui entregar" (com o motivo). O servidor decide se foi concluída ou atrasada comparando a hora com o prazo | `/motorista` e `/operacao/entregas` | `/entregas` |
| RF7 Abastecimentos | Só com a rota em andamento. O preço do litro é calculado e o km do veículo é atualizado | `/motorista/abastecimento` | `/abastecimentos` |
| RF8 Manutenções | Preventiva (por data ou por km) e corretiva, com o fluxo agendada, em andamento e concluída | `/gestao/manutencoes` | `/manutencoes` |
| RF9 Serviços do mecânico | O mecânico lança cada serviço com peças e mão de obra, e o custo total soma sozinho. Cada veículo tem o histórico | `/oficina` | `/manutencoes/:id/servicos` |
| RF10 Alertas | CNH, seguro, licenciamento, documentos e revisões vencidos ou vencendo em 30 dias (a revisão também avisa pelo km). O número de alertas aparece no menu | `/gestao/alertas` | `/alertas` |
| RF11 Indicadores | Disponibilidade e uso da frota, entregas no prazo, km, combustível, manutenção e custo por km, com dois gráficos | `/gestao` | `/indicadores` |
| RF12 Relatórios | Operacional, financeiro e de produtividade, por período, na tela, em CSV e impressos | `/relatorios` | `/relatorios` |
| RF13 Documentos | PDF, PNG ou JPG de até 5 MB anexado ao veículo ou ao motorista, com validade opcional que entra nos alertas | páginas do veículo e do motorista | `/documentos` |

Além dos 13 RFs, o enunciado pede integração com GPS, mapas e ERP (seção 5.5) e segurança, disponibilidade e capacidade de expansão (seções 5.4 e 5.8).

## 5. Solução, por partes

### 5.1 Arquitetura em camadas (Controller → Service → Repository → Banco)

Cada assunto tem a própria pasta em `backend/src`, com módulo, controller, service, repository, entidade e DTOs.

| Quem sabe sobre... | Controller | Service | Repository |
|---|---|---|---|
| HTTP (rota, parâmetros, corpo, status) | sim | não | não |
| Regras de negócio | não | sim | não |
| Como os dados são guardados | não | não | sim |

- **Controller fino:** recebe a requisição já validada pelo DTO e chama o service.
- **Service:** aplica as regras, que estão numeradas (R1, R2...) no comentário do topo de cada service, e lança as exceções do Nest. Um service pede coisas para outro service, mas não mexe no repository dos outros módulos. Por exemplo, as rotas usam o `VeiculosService` para mudar a situação do veículo. (O repository dos relatórios lê várias tabelas com join, para não cair no N+1, mas nenhum service injeta o repository de outro módulo.)
- **Repository:** só consulta e grava. Filtros, ordenação e paginação são feitos no banco.
- **Transação:** quando uma operação mexe em mais de uma tabela, ou grava tudo ou não grava nada. Isso vale para cadastrar e editar o motorista junto com a conta, planejar, iniciar, concluir e cancelar rota, registrar abastecimento, começar, lançar serviço e concluir manutenção e importar os pedidos do ERP.
- **Uma gravação por vez:** o SQLite grava uma coisa de cada vez e o TypeORM usa uma conexão só para a API inteira. Por isso as requisições que gravam (POST, PATCH e DELETE) passam por uma fila, o `FilaDeEscritaInterceptor`, e rodam uma depois da outra. Se dois operadores põem o mesmo veículo em rotas do mesmo dia, ou o motorista clica duas vezes em "Entregue", a segunda requisição já encontra o que a primeira gravou e recebe o erro certo. As consultas (GET) não entram na fila.
- **Injeção de dependência** pelo construtor em todos os pontos.

Os detalhes de cada módulo, as regras e os fluxos de status estão em [`docs/arquitetura.md`](docs/arquitetura.md).

### 5.2 Banco de dados (SQLite + TypeORM)

- O arquivo fica em `backend/dados/frotas.sqlite` (muda pelo `DB_PATH`) e a pasta é criada sozinha. Os dados continuam lá depois de reiniciar a API.
- Em desenvolvimento o `synchronize` cria as tabelas a partir das entidades. Em produção (`NODE_ENV=production`) ele fica desligado, e as migrations de `src/database/migrations` rodam sozinhas quando a API sobe. A `Inicial` cria as tabelas e a `RotaAbertaUnica` cria os índices únicos das rotas.
- A regra "um veículo e um motorista só podem estar em uma rota aberta por dia" também está no banco, em dois índices únicos parciais (só valem para as rotas PLANEJADA e EM_ANDAMENTO). O `RotasService` avisa antes, com a mensagem certa, e o banco é a segunda trava. Se algo passar pelo service, a gravação é recusada e a API responde 409.
- Dinheiro é gravado em `decimal(10,2)`, com um transformador que devolve `number`.
- Veículo, motorista e conta não são excluídos, só desativados. Assim o histórico de rotas, gastos e serviços continua inteiro.
- Alertas, indicadores e relatórios não têm tabela. São calculados na hora da consulta, então nunca ficam desatualizados.

#### Relacionamentos

```mermaid
erDiagram
  USUARIOS ||--o| MOTORISTAS : "conta de login (FK usuario_id)"
  CENTROS_DISTRIBUICAO ||--o{ VEICULOS : "fica em (FK centro_id)"
  CENTROS_DISTRIBUICAO ||--o{ ROTAS : "sai de (FK centro_id)"
  VEICULOS ||--o{ ROTAS : "faz (FK veiculo_id)"
  MOTORISTAS ||--o{ ROTAS : "dirige (FK motorista_id)"
  ROTAS |o--o{ ENTREGAS : "leva (FK rota_id, vazia = a distribuir)"
  VEICULOS ||--o{ POSICOES : "manda (FK veiculo_id)"
  VEICULOS ||--o{ ABASTECIMENTOS : "recebe"
  MOTORISTAS ||--o{ ABASTECIMENTOS : "registra"
  ROTAS ||--o{ ABASTECIMENTOS : "durante"
  VEICULOS ||--o{ MANUTENCOES : "passa por"
  USUARIOS |o--o{ MANUTENCOES : "mecânico responsável"
  MANUTENCOES ||--o{ SERVICOS : "tem (FK manutencao_id)"
  USUARIOS ||--o{ SERVICOS : "mecânico que fez"
  VEICULOS |o--o{ DOCUMENTOS : "anexos (FK veiculo_id)"
  MOTORISTAS |o--o{ DOCUMENTOS : "anexos (FK motorista_id)"
  USUARIOS ||--o{ DOCUMENTOS : "enviou"
```

| Relação | Tipo | Como foi feita |
|---|---|---|
| Conta → Motorista | 1:1 | `@OneToOne` em `Motorista` com `@JoinColumn({ name: 'usuario_id' })`. Nome, e-mail, senha e "ativo" ficam na conta, e a CNH fica no motorista |
| Centro → Veículos | 1:N | `@ManyToOne` em `Veiculo` (`centro_id`) |
| Rota → Veículo, Motorista e Centro | N:1 | três `@ManyToOne` em `Rota` |
| Rota → Entregas | 1:N | `@OneToMany` em `Rota` e `@ManyToOne` em `Entrega` com `rota_id` anulável (`onDelete: 'SET NULL'`). Entrega sem rota é uma entrega "a distribuir" |
| Veículo → Posições | 1:N | `@ManyToOne` em `Posicao`, com índice em (veículo, horário) para achar a última posição rápido. A posição também guarda o id da rota em andamento |
| Abastecimento → Veículo, Motorista e Rota | N:1 | três `@ManyToOne` obrigatórios |
| Manutenção → Serviços | 1:N | `@OneToMany` em `Manutencao` e `@ManyToOne` em `Servico` com `onDelete: 'CASCADE'` |
| Documento → Veículo **ou** Motorista | N:1 | duas FKs anuláveis (`veiculo_id` e `motorista_id`), e o service garante que só uma vem preenchida |

### 5.3 API REST, DTOs e respostas padronizadas

- Todo corpo e toda query passam por um DTO com `class-validator`. O `ValidationPipe` global usa `whitelist`, `forbidNonWhitelisted` e `transform`, então campo a mais responde 400.
- Sucesso sai sempre como `{ "sucesso": true, "dados": ... }` (interceptor global).
- Erro sai sempre no mesmo formato (filtro global). Erro de validação traz também `detalhes`, com a lista do que corrigir:

```json
{
  "sucesso": false,
  "erro": {
    "status": 422,
    "mensagem": "A CNH de Eduardo Nunes vale até 11/12/2026, antes do dia da rota (16/12/2026).",
    "codigo": "CNH_INVALIDA"
  },
  "caminho": "/rotas",
  "timestamp": "2026-12-16T21:00:00.000Z"
}
```

- Listas paginadas recebem `?pagina=1&limite=10` (no máximo 50) e devolvem `{ itens, meta: { total, pagina, limite, paginas } }`.
- Exceções próprias para regra de negócio: `HabilitacaoInvalidaExcecao` (422 `CNH_INVALIDA`), `IndisponivelExcecao` (409 `INDISPONIVEL`) e `TransicaoInvalidaExcecao` (422 `TRANSICAO_INVALIDA`).
- Status usados: 200, 201, 204, 400, 401, 403, 404, 409, 413 (arquivo grande), 422, 429 (muitas tentativas de login) e 503 (banco fora do ar, na `/saude`).
- Um middleware escreve cada requisição no terminal (`POST /rotas 201 - 15ms`), sem mostrar corpo, token ou chave.

### 5.4 Autenticação e segurança

- Senha guardada com bcrypt (custo 10) e nunca devolvida na resposta (`select: false`).
- Login errado responde sempre "E-mail ou senha inválidos." (401), exista ou não o e-mail. O tempo da resposta também é parecido nos dois casos, para ninguém descobrir quais e-mails existem.
- Conta desativada responde 403, mas só depois de conferir a senha.
- No máximo 5 tentativas de login por minuto para o mesmo e-mail e IP (429).
- Token JWT com validade de 1 hora e só o necessário dentro: id, e-mail e papel.
- A cada requisição o guard também confere a conta no banco. Conta desativada perde o acesso na hora (401), mesmo com o token ainda valendo, e quem teve o perfil trocado pelo administrador precisa entrar de novo.
- Guard global: toda rota exige token, menos as marcadas com `@AcessoPublico()` (login e `/saude`). O `@Acesso(...papeis)` diz quem pode usar cada rota, e os outros perfis recebem 403.
- Recurso de outra pessoa responde 404. O motorista que pede a rota ou a entrega de outro motorista não fica sabendo que ela existe.
- `helmet` nos cabeçalhos e CORS liberado só para o endereço do front.
- A API confere o `.env` quando sobe. Segredo curto, validade do token sem unidade ou, em produção, o segredo e as chaves de demonstração do `.env.example` fazem a API parar com uma mensagem clara.
- Documentos: o tipo do arquivo é conferido pelos primeiros bytes, e não pelo nome, e o arquivo é salvo com um nome aleatório.
- No front o token fica num cookie httpOnly (o JavaScript da página não consegue ler), e o `proxy.js` do Next confere a assinatura do token antes de abrir a área de cada perfil. Quem tenta abrir a área de outro perfil volta para a própria página inicial.
- O cookie do token sai com `Secure` quando o site está em HTTPS, também atrás de um proxy como o Nginx (a rota de login olha o cabeçalho `x-forwarded-proto`).

### 5.5 Integrações: GPS, mapas e ERP

Não existe um rastreador nem um ERP de verdade para ligar, então as integrações foram feitas do jeito que a empresa ligaria os dela:

- **GPS:** o rastreador de cada veículo chama `POST /rastreamento/posicoes` com a placa e a posição, mandando a `CHAVE_RASTREADOR` no cabeçalho `x-chave-integracao`. O script `npm run simular-gps` faz o papel desses rastreadores: a cada 3 segundos manda uma posição de cada veículo em rota, andando em direção à próxima entrega pendente. Quando chega no endereço ele espera o motorista registrar a entrega para seguir.
- **Mapas:** o mapa do site usa Leaflet com o OpenStreetMap, que é grátis e não precisa de chave. Em cada parada pendente o motorista tem o link "Abrir no Google Maps", que já abre o caminho até o endereço (no celular abre o aplicativo).
- **ERP:** com a `CHAVE_ERP`, o ERP manda pedidos que viram entregas a distribuir (`POST /integracoes/erp/entregas`, e o mesmo pedido não entra duas vezes) e busca os custos da frota no período para a contabilidade (`GET /integracoes/erp/custos`).

### 5.6 Alertas, indicadores e relatórios

- **Alertas (RF10):** CNH dos motoristas, seguro e licenciamento dos veículos, documentos com validade e revisões preventivas. Aparecem os vencidos e os que vencem em até 30 dias, e a revisão também avisa quando faltam 1000 km ou menos. Veículo e motorista desativados não geram alerta.
- **Indicadores (RF11):** a situação atual da frota (ativos, disponíveis, em rota, em manutenção, disponibilidade e uso) e o que aconteceu no período (entregas no prazo, km rodados, combustível, manutenção e custo por km). Porcentagem sem base para calcular (0 de 0) aparece como "-", e não como 0%.
- **Relatórios (RF12):** todos saem no mesmo formato (seções com colunas, linhas e totais). Assim uma tabela só no front mostra qualquer relatório, e uma função só monta o CSV. O CSV usa ponto e vírgula entre as colunas, vírgula nos decimais e o BOM no começo, para o Excel em português abrir com os acentos certos. O período padrão são os últimos 30 dias e o máximo é 1 ano.

| Relatório | Quem vê | O que mostra |
|---|---|---|
| Operacional | operador, gestor e admin | cada rota do período com as entregas por status, a % no prazo e o km previsto e rodado |
| Financeiro | gestor e admin | gastos de cada veículo: combustível, manutenção preventiva e corretiva, total e custo por km |
| Produtividade | gestor e admin | rotas, km e entregas de cada motorista, e manutenções e serviços de cada mecânico |

### 5.7 Front-end (Next.js)

- Cada perfil tem a sua pasta de telas (`app/motorista`, `app/operacao`, `app/gestao`, `app/oficina` e `app/admin`) e o menu muda conforme o papel de quem entrou.
- O navegador nunca fala direto com a API. Ele chama `/api/...` no próprio Next, e o route handler `app/api/[...caminho]` coloca o token do cookie e repassa para a API.
- `lib/api.js` faz todas as chamadas e mostra a mensagem de erro que veio da API. Se o token venceu (401), limpa o cookie e volta para o login.
- Formulários com React Hook Form e Zod. As regras de verdade continuam na API, o front só ajuda a preencher certo.
- O mapa (Leaflet) é carregado só no navegador (`dynamic` com `ssr: false`) e busca as posições a cada 5 segundos com `setInterval` dentro do `useEffect`, limpando o intervalo quando a tela fecha.
- Os gráficos do painel são feitos com `div` e Tailwind, sem biblioteca de gráficos, e cada um tem o "Ver os números em tabela".
- O relatório tem o botão "Imprimir", que abre a impressão do navegador (dá para salvar em PDF). Na folha saem só o título e as tabelas.

### 5.8 Disponibilidade e capacidade de expansão

O enunciado pede segurança (seção 5.4), disponibilidade e capacidade de expansão conforme a empresa cresce. O que o sistema já faz para isso:

**Disponibilidade**
- `GET /saude` é público e testa a API e o banco (`SELECT 1`). Se o banco não responder, devolve 503. É o endereço que um monitor ou um balanceador de carga consultaria.
- A API confere o `.env` quando sobe. Configuração errada para tudo na hora, e não no meio do expediente.
- O que mexe em mais de uma tabela roda numa transação. Se alguma coisa falhar no meio, nada fica pela metade.
- As gravações rodam uma de cada vez (seção 5.1), então duas pessoas mexendo na mesma coisa ao mesmo tempo não deixam o banco num estado errado.
- O filtro global de erros responde qualquer erro no formato padrão. Uma requisição com problema não derruba a API.
- No mapa, o veículo em rota que passa mais de 2 minutos sem mandar posição fica vermelho, para o operador perceber um rastreador parado.

**Capacidade de expansão**
- Cada parte do sistema é um módulo do NestJS (são 14). Uma função nova entra como um módulo novo, registrado no `app.module.ts`, sem mexer nos outros.
- As tabelas mudam por migrations com versão, então dá para evoluir o banco de produção sem perder os dados.
- As listas são filtradas e paginadas no banco (no máximo 50 por página), e as posições do GPS, a tabela que mais cresce, têm índice por veículo e horário.
- A API não guarda sessão (o JWT diz quem é a pessoa), então dá para rodar mais de uma cópia dela atrás de um balanceador de carga. Para isso o banco e os documentos precisam ficar num lugar só para todas as cópias (PostgreSQL e um armazenamento de arquivos), que estão nos próximos passos.
- Um rastreador novo entra só mandando as posições para `POST /rastreamento/posicoes` com a chave. O ERP usa duas rotas próprias, então trocar de ERP não mexe no resto do sistema.

Hoje tudo roda num servidor só, com SQLite. O que falta para crescer de verdade está em "Limitações identificadas".

## 6. Juntando tudo: o caminho de uma entrega

| Passo | Quem | O que acontece |
|---|---|---|
| 1 | ERP ou operador | A entrega entra como PENDENTE e sem rota (a distribuir) |
| 2 | Operador | Planeja a rota do dia. O `POST /rotas` confere o veículo (ativo e fora de manutenção), a CNH do motorista (valendo no dia e da categoria certa), se os dois estão livres no dia, se as entregas ainda estão na fila e se a carga cabe. Calcula o km previsto (centro, paradas e volta) e a rota fica PLANEJADA |
| 3 | Motorista | Entra no sistema e inicia a rota com o km do painel. Numa transação a rota vira EM_ANDAMENTO e o veículo EM_ROTA |
| 4 | Rastreador | Manda a posição a cada poucos segundos e o operador vê o veículo andando no mapa |
| 5 | Motorista | Abastece no caminho e registra litros, valor e km. O preço do litro é calculado e o km do veículo é atualizado |
| 6 | Motorista | Em cada parada marca "Entregue". O servidor compara a hora com o prazo e grava CONCLUIDA ou ATRASADA. Se não deu para entregar, cancela com o motivo |
| 7 | Motorista | Sem entrega pendente, conclui a rota com o km de chegada e o veículo volta a DISPONIVEL |
| 8 | Gestor | A rota e os gastos aparecem no painel, nos relatórios e no CSV |

## 7. Checklist e armadilhas evitadas

**Feito sempre**
- [x] Validar na entrada (DTO + `ValidationPipe`), conferir antes de mudar e gravar tudo ou nada (transação)
- [x] Conferir e gravar sem outra requisição no meio (fila de gravação), com a regra mais importante também no banco (índice único)
- [x] Status HTTP certos: 201 ao criar, 204 ao apagar, 400, 401, 403, 404, 409 e 422, nunca 200 com erro
- [x] Filtrar, ordenar e paginar no banco, com limite máximo
- [x] Segredos no `.env`, fora do Git
- [x] Testar o erro tanto quanto o sucesso

**Armadilhas evitadas**
- **Deixar o navegador decidir:** o motorista não escolhe se a entrega atrasou, nem o veículo do abastecimento, nem o preço do litro. Quem decide é o servidor.
- **Esconder botão como "proteção":** toda regra vale na API, e um perfil errado recebe 403 mesmo chamando a API direto.
- **Esquecer de proteger rota nova:** o guard é global e só o `@AcessoPublico()` abre uma rota.
- **Devolver o hash da senha:** `select: false`, e a conta é sempre buscada de novo sem o hash.
- **Apagar o que tem histórico:** veículo, motorista e conta são desativados, nunca excluídos.
- **Arquivo disfarçado:** um programa renomeado para `.pdf` é recusado, porque o tipo é conferido pelo conteúdo.
- **Fórmula escondida no CSV:** texto que começa com `=`, `+`, `-` ou `@` (ou com tab ou quebra de linha na frente) ganha um apóstrofo, para o Excel não rodar como fórmula.
- **Duplo clique e corrida:** duas requisições iguais ao mesmo tempo podiam passar juntas pela conferência antes de gravar. As gravações rodam uma de cada vez, e o banco ainda recusa o mesmo veículo ou motorista em duas rotas abertas no dia.
- **Conta desativada com o token valendo:** o guard confere a conta em toda requisição, então desativar corta o acesso na hora.
- **`synchronize` em produção:** fica desligado lá, e quem cria as tabelas é a migration.
- **Token no `localStorage`:** ele fica num cookie httpOnly.

## 8. Conclusão

**O controller traduz, o service decide, o repository guarda, e quem diz se a entrega atrasou é o servidor, nunca o navegador.**

---

## Tecnologias

| Parte | Tecnologias |
|---|---|
| Back-end | NestJS 11, TypeScript, TypeORM 0.3, SQLite (better-sqlite3), JWT, bcrypt, class-validator, Swagger, helmet e throttler |
| Front-end | Next.js 16, React 19, JavaScript (JSX), Tailwind CSS 4, React Hook Form, Zod e Leaflet |
| Testes | Jest 30 e Supertest |
| Mapa | OpenStreetMap (sem chave) |

## Estrutura do projeto

```
backend/
├── src/
│   ├── auth/            login, guards do token e do papel, limite de tentativas
│   ├── usuarios/        contas da equipe
│   ├── centros/         centros de distribuição
│   ├── veiculos/        RF2
│   ├── motoristas/      RF3 (a conferência da CNH fica em cnh.ts)
│   ├── rotas/           RF4
│   ├── rastreamento/    RF5 (posições do GPS)
│   ├── entregas/        RF6
│   ├── abastecimentos/  RF7
│   ├── manutencoes/     RF8 e RF9 (manutenções, serviços e histórico do veículo)
│   ├── alertas/         RF10
│   ├── relatorios/      RF11 (indicadores) e RF12
│   ├── documentos/      RF13 (upload)
│   ├── integracoes/     ERP
│   ├── comum/           decorators, DTOs comuns, exceções, filtro, interceptors e middleware
│   ├── database/        opções do banco, data source e migrations
│   ├── seed/            dados de demonstração e criar-admin
│   └── simulador/       simulador de GPS
├── test/                testes de integração (e2e)
├── dados/               banco SQLite (criado sozinho, fora do Git)
└── uploads/             arquivos anexados (fora do Git)

frontend/
├── app/                 uma pasta por perfil, mais login, senha, relatórios e api/
├── components/          barra de cima, mapa, gráficos, formulários, documentos...
├── lib/                 chamadas da API, sessão, perfis, formatos e validações
└── proxy.js             confere o token antes de abrir as páginas
```

## Configuração (variáveis de ambiente)

`backend/.env` (copiado do `backend/.env.example`):

| Variável | Para que serve | No `.env.example` |
|---|---|---|
| `PORT` | porta da API | `3001` |
| `NODE_ENV` | `development` ou `production` | `development` |
| `DB_PATH` | arquivo do SQLite | `./dados/frotas.sqlite` |
| `UPLOADS_PATH` | pasta dos documentos anexados | `./uploads` |
| `JWT_SECRET` | segredo que assina o token, com 32 caracteres ou mais. O front precisa do mesmo valor | valor de demonstração |
| `JWT_EXPIRES_IN` | validade do token, sempre com a unidade | `1h` |
| `SENHA_DEMO` | senha das contas criadas pelo seed | `frota2026` |
| `CHAVE_RASTREADOR` | chave do rastreador GPS | valor de demonstração |
| `CHAVE_ERP` | chave do ERP | valor de demonstração |
| `FRONTEND_URL` | origem liberada no CORS | `http://localhost:3000` |
| `SWAGGER_ENABLED` | liga o Swagger em produção | comentada |
| `ADMIN_NOME`, `ADMIN_EMAIL` e `ADMIN_SENHA` | primeira conta de administrador num banco de produção (`npm run criar-admin`) | comentadas |

`frontend/.env.local` (copiado do `frontend/.env.example`):

| Variável | Para que serve |
|---|---|
| `API_URL` | endereço da API (`http://localhost:3001`) |
| `JWT_SECRET` | o **mesmo** valor do `backend/.env` |

Os valores de demonstração servem para rodar na máquina. Em produção é preciso trocar o `JWT_SECRET` e as duas chaves, porque a API não sobe com os valores de demonstração.

## Como executar

Requisito: Node.js 20 ou mais novo (testado com o Node 20.20). Não precisa instalar banco nem Docker.

```bash
# 1) back-end
cd backend
npm install
cp .env.example .env      # os valores de demonstração já servem para rodar
npm run seed              # cria o banco com os dados de demonstração
npm run start:dev         # API em http://localhost:3001 (Swagger em /docs)

# 2) simulador de GPS, em outro terminal (para ver os veículos andando no mapa)
cd backend
npm run simular-gps

# 3) front-end, em outro terminal
cd frontend
npm install
cp .env.example .env.local
npm run dev               # site em http://localhost:3000
```

Se a porta 3000 já estiver ocupada, rode o front em outra porta com `npm run dev -- -p 3002`. O navegador fala com a API pelo servidor do Next, então trocar a porta do front não precisa mexer no CORS.

O seed apaga o banco e cria de novo toda vez que roda, com as datas contadas a partir do dia de hoje. Assim sempre tem uma rota em andamento no dia, uma rota pronta para começar e alertas vencendo. Ele cria 3 centros, 8 veículos (1 desativado), 11 contas (5 motoristas), 17 rotas, 45 entregas (6 a distribuir), 14 abastecimentos, 9 manutenções com 5 serviços, 7 documentos e o trajeto da rota em andamento. Com `NODE_ENV=production` o seed se recusa a rodar.

Outros comandos do back-end:

| Comando | O que faz |
|---|---|
| `npm run build` e `npm run start:prod` | compila e roda o build |
| `npm test` | testes unitários |
| `npm run test:e2e` | testes de integração (sobem a API com um banco temporário, sem tocar no banco de desenvolvimento) |
| `npm run lint` | ESLint + Prettier (com `--fix`, já arruma a formatação) |
| `npm run criar-admin` | cria a primeira conta de administrador num banco de produção (roda depois do build) |
| `npm run migration:gerar -- src/database/migrations/Nome` | gera uma migration a partir das entidades (ver o comentário em `src/database/data-source.ts`) |

**Produção:** com `NODE_ENV=production` o `synchronize` desliga e a migration cria as tabelas, o Swagger fica desligado (a não ser com `SWAGGER_ENABLED=true`) e a API não sobe com o segredo e as chaves de demonstração. Como o seed não roda, a primeira conta vem do `npm run criar-admin`. No front: `npm run build` e `npm start`.

## Contas de demonstração

Todas com a senha do `SENHA_DEMO` (no `.env.example` é `frota2026`).

| E-mail | Perfil | O que dá para mostrar |
|---|---|---|
| `gestor@frotas.com` | Gestor (Roberto Alves) | painel, alertas, veículos, motoristas, manutenções e relatórios |
| `operador@frotas.com` | Operador (Juliana Prado) | mapa, entregas e planejamento de rotas |
| `ana@frotas.com` | Motorista | rota em andamento hoje, com o veículo RHA1B23 |
| `fernanda@frotas.com` | Motorista | rota planejada para hoje, pronta para iniciar (RHD6G78) |
| `bruno@frotas.com` | Motorista | rota planejada para amanhã (BRA3D45) |
| `mecanico@frotas.com` | Mecânico (Marcos Pereira) | fila da oficina e uma manutenção em andamento |
| `admin@frotas.com` | Administrador (Carla Mendes) | contas da equipe e centros de distribuição |
| `paulo@frotas.com` | Operador desativado | o aviso de conta desativada no login |

Também existem `diego@frotas.com`, `eduardo@frotas.com` (motorista com a CNH vencida) e `sergio@frotas.com` (mecânico). Em modo de desenvolvimento a tela de login mostra essa lista e preenche o e-mail com um clique.

O passo a passo para apresentar o sistema está em [`docs/roteiro-demonstracao.md`](docs/roteiro-demonstracao.md).

## Swagger UI: como usar

1. Com a API rodando, abra **http://localhost:3001/docs**.
2. Em **Autenticação → POST /auth/login**, clique em **Try it out**, mande `{ "email": "gestor@frotas.com", "senha": "frota2026" }` e clique em **Execute**.
3. Copie o valor de `dados.token` da resposta.
4. Clique em **Authorize** (cadeado no topo), cole só o token no campo do **bearer** (o Swagger coloca o "Bearer" sozinho) e confirme.
5. O título de cada rota diz os perfis que podem usar. Com o token do gestor, as rotas do motorista respondem 403.
6. As rotas do rastreador e do ERP usam o outro campo do **Authorize**, o `chave-integracao`, com a `CHAVE_RASTREADOR` ou a `CHAVE_ERP` do `.env`.

Também dá para testar pelo VS Code com a extensão REST Client, usando o arquivo [`docs/requisicoes.http`](docs/requisicoes.http).

## Endpoints

Legenda: toda rota com token responde 401 sem token, com token inválido ou vencido, ou quando a conta foi desativada ou mudou de perfil depois do login, e 403 para o perfil que não pode usar. Dados inválidos respondem 400. Toda rota pode responder 500 numa falha inesperada. As rotas de integração usam a chave no lugar do token e respondem 401 com a chave errada.

| Método | Rota | Quem usa | Sucesso | Erros esperados |
|---|---|---|---|---|
| GET | `/saude` | Público | 200 | 503 (banco fora do ar) |
| POST | `/auth/login` | Público | 200 + token | 401, 403 (conta desativada), 429 |
| GET | `/auth/eu` | Logado | 200 | |
| PATCH | `/auth/senha` | Logado | 204 | 422 (senha atual errada) |
| GET | `/usuarios` | ADMIN | 200 paginado | |
| POST | `/usuarios` | ADMIN | 201 | 409 (e-mail), 422 (motorista é cadastrado pelo gestor) |
| PATCH | `/usuarios/:id` | ADMIN | 200 | 404, 422 (a própria conta, papel de motorista) |
| GET | `/centros` | Logado | 200 | |
| GET | `/centros/:id` | Logado | 200 | 404 |
| POST | `/centros` | ADMIN | 201 | 409 (nome) |
| PATCH | `/centros/:id` | ADMIN | 200 | 404, 409 |
| GET | `/veiculos` | OPERADOR, GESTOR, MECANICO, ADMIN | 200 paginado | |
| GET | `/veiculos/:id` | OPERADOR, GESTOR, MECANICO, ADMIN | 200 | 404 |
| POST | `/veiculos` | GESTOR, ADMIN | 201 | 404 (centro), 409 (placa) |
| PATCH | `/veiculos/:id` | GESTOR, ADMIN | 200 | 404, 409, 422 (desativar em rota) |
| GET | `/veiculos/:id/historico` | GESTOR, MECANICO, ADMIN | 200 | 404 |
| GET | `/motoristas` | OPERADOR, GESTOR, ADMIN | 200 paginado | |
| GET | `/motoristas/eu` | MOTORISTA | 200 | |
| GET | `/motoristas/:id` | OPERADOR, GESTOR, ADMIN | 200 | 404 |
| POST | `/motoristas` | GESTOR, ADMIN | 201 | 409 (e-mail ou CNH) |
| PATCH | `/motoristas/:id` | GESTOR, ADMIN | 200 | 404, 409 |
| GET | `/rotas` | OPERADOR, GESTOR, ADMIN | 200 paginado | |
| GET | `/rotas/minhas` | MOTORISTA | 200 paginado | |
| GET | `/rotas/disponiveis` | OPERADOR, GESTOR, ADMIN | 200 | |
| GET | `/rotas/:id` | MOTORISTA (só as dele), OPERADOR, GESTOR, ADMIN | 200 | 404 (inclusive rota de outro motorista) |
| POST | `/rotas` | OPERADOR, GESTOR, ADMIN | 201 | 404, 409 `INDISPONIVEL`, 422 (dia, entregas, carga), 422 `CNH_INVALIDA` |
| PATCH | `/rotas/:id/iniciar` | MOTORISTA | 200 | 404, 409 `INDISPONIVEL`, 422 (outro dia, km), 422 `CNH_INVALIDA`, 422 `TRANSICAO_INVALIDA` |
| PATCH | `/rotas/:id/concluir` | MOTORISTA | 200 | 404, 422 (entrega pendente, km), 422 `TRANSICAO_INVALIDA` |
| PATCH | `/rotas/:id/cancelar` | OPERADOR, GESTOR, ADMIN | 200 | 404, 422 `TRANSICAO_INVALIDA` |
| GET | `/entregas` | OPERADOR, GESTOR, ADMIN | 200 paginado | |
| GET | `/entregas/:id` | MOTORISTA (só as dele), OPERADOR, GESTOR, ADMIN | 200 | 404 |
| POST | `/entregas` | OPERADOR, GESTOR, ADMIN | 201 | 422 (prazo no passado) |
| PATCH | `/entregas/:id/registrar` | MOTORISTA | 200 | 404, 422 `TRANSICAO_INVALIDA` |
| PATCH | `/entregas/:id/cancelar` | MOTORISTA, OPERADOR, GESTOR, ADMIN | 200 | 404, 422 `TRANSICAO_INVALIDA` |
| POST | `/rastreamento/posicoes` | chave do rastreador | 201 | 404 (placa), 422 (veículo desativado) |
| GET | `/rastreamento/simulador/rotas` | chave do rastreador | 200 | |
| GET | `/rastreamento/atual` | OPERADOR, GESTOR, ADMIN | 200 | |
| GET | `/rastreamento/veiculos/:id` | OPERADOR, GESTOR, ADMIN | 200 | 404 |
| POST | `/abastecimentos` | MOTORISTA | 201 | 422 (fora de viagem, km menor) |
| GET | `/abastecimentos` | MOTORISTA (só os dele), GESTOR, ADMIN | 200 paginado | |
| GET | `/manutencoes` | GESTOR, MECANICO, ADMIN | 200 paginado | |
| GET | `/manutencoes/:id` | GESTOR, MECANICO, ADMIN | 200 | 404 |
| POST | `/manutencoes` | GESTOR, ADMIN | 201 | 404 (veículo), 422 (data ou km) |
| PATCH | `/manutencoes/:id/iniciar` | MECANICO | 200 | 404, 409 `INDISPONIVEL`, 422 `TRANSICAO_INVALIDA` |
| POST | `/manutencoes/:id/servicos` | MECANICO | 201 | 404, 422 `TRANSICAO_INVALIDA` |
| PATCH | `/manutencoes/:id/concluir` | MECANICO | 200 | 404, 422 (sem serviço), 422 `TRANSICAO_INVALIDA` |
| PATCH | `/manutencoes/:id/cancelar` | GESTOR, ADMIN | 200 | 404, 422 `TRANSICAO_INVALIDA` |
| GET | `/alertas` | GESTOR, ADMIN | 200 | |
| GET | `/indicadores` | GESTOR, ADMIN | 200 | 422 (período) |
| GET | `/relatorios/operacional` | OPERADOR, GESTOR, ADMIN | 200 ou CSV | 422 (período) |
| GET | `/relatorios/financeiro` | GESTOR, ADMIN | 200 ou CSV | 422 (período) |
| GET | `/relatorios/produtividade` | GESTOR, ADMIN | 200 ou CSV | 422 (período) |
| POST | `/documentos` | GESTOR, ADMIN | 201 | 400 (tipo do arquivo, dono), 404, 413 |
| GET | `/documentos` | MOTORISTA (só os dele), GESTOR, ADMIN | 200 paginado | |
| GET | `/documentos/:id/arquivo` | MOTORISTA (só os dele), GESTOR, ADMIN | 200 (o arquivo) | 404 |
| DELETE | `/documentos/:id` | GESTOR, ADMIN | 204 | 404 |
| POST | `/integracoes/erp/entregas` | chave do ERP | 201 | 409 (pedido repetido), 422 (prazo) |
| GET | `/integracoes/erp/custos` | chave do ERP | 200 | 422 (período) |

## Testes executados

Executados em 16/12/2026 e 17/12/2026. Todos passaram.

| Suíte | Ferramenta | Resultado |
|---|---|---|
| Testes unitários (rotas, entregas, abastecimentos, manutenções, alertas, login, CNH, arquivos, CSV, fila de gravação e funções de apoio) | Jest, com as dependências falsas (`jest.fn()`) | **85/85** |
| Testes de integração da API (os 13 RFs, a integração com o ERP e duas ações ao mesmo tempo) | Jest + Supertest, banco SQLite temporário | **79/79** |
| Uso no navegador com os 5 perfis, seguindo o roteiro de demonstração (inclui os erros mostrados na tela) | Chrome | todos os fluxos funcionaram |
| Build do back-end e do front-end | `nest build` e `next build` | sem erros |
| Lint do back-end | ESLint + Prettier | sem erros |
| Requisições de `docs/requisicoes.http`, em ordem, logo depois do seed | arquivo `.http` (formato do REST Client) | **84/84** com o status esperado |
| Instalação do zero, numa pasta nova sem `node_modules` nem `.env`, seguindo só a seção "Como executar" | npm e Chrome | testes, build, simulador e login dos perfis funcionando |
| Modo produção (`NODE_ENV=production`) com um banco novo | `node dist/main`, `npm run criar-admin`, `next build` e `next start` | as duas migrations criaram as tabelas e os índices, Swagger desligado (404), segredo de demonstração e seed recusados, primeira conta criada e login pelo front |
| Migrations pela linha de comando do TypeORM | `migration:run`, `migration:revert` e `schema:log` | sobem, voltam e sobem de novo, e o banco fica igual às entidades (nada a sincronizar) |
| Rotas `/api` do front com o `next start` | curl | cookie com `Secure` atrás de proxy HTTPS, caminho com `..` resolvido pelo Next antes de chegar na API, e 502 com mensagem clara quando a API devolve algo que não é JSON |

Alguns cenários dos testes de integração (`backend/test/frotas.e2e-spec.ts`):

| Requisição | Cenário | Esperado | Obtido |
|---|---|---|---|
| POST /auth/login | E-mail e senha certos | 200 + JWT | 200 |
| POST /auth/login | Senha errada | 401 | 401, "E-mail ou senha inválidos." |
| POST /auth/login | Conta desativada | 403 | 403 |
| POST /auth/login | 6ª tentativa no mesmo minuto | 429 | 429 |
| GET /auth/eu | Conta desativada depois do login, com o token ainda valendo | 401 | 401 |
| GET /auth/eu | Perfil trocado pelo administrador | 401 | 401 |
| GET /veiculos | Sem token | 401 | 401 |
| POST /veiculos | Operador | 403 | 403 |
| POST /veiculos | Placa repetida | 409 | 409 |
| PATCH /veiculos/:id | Desativar veículo em rota | 422 | 422 |
| POST /motoristas | CNH repetida | 409 | 409 |
| POST /rotas | Motorista com CNH de categoria menor | 422 | 422 `CNH_INVALIDA` |
| POST /rotas | Veículo já em rota no mesmo dia | 409 | 409 `INDISPONIVEL` |
| POST /rotas | Carga maior que a capacidade | 422 | 422 |
| PATCH /rotas/:id/iniciar | Outro motorista | 404 | 404 |
| PATCH /rotas/:id/concluir | Com entrega pendente | 422 | 422 |
| POST /rastreamento/posicoes | Sem a chave | 401 | 401 |
| PATCH /entregas/:id/registrar | Dentro do prazo | 200 CONCLUIDA | 200 CONCLUIDA |
| PATCH /entregas/:id/registrar | Entrega já finalizada | 422 | 422 `TRANSICAO_INVALIDA` |
| POST /abastecimentos | Km menor que o do veículo | 422 | 422 |
| POST /abastecimentos | Fora de viagem | 422 | 422 |
| PATCH /manutencoes/:id/concluir | Sem nenhum serviço | 422 | 422 |
| POST /manutencoes/:id/servicos | Motorista | 403 | 403 |
| GET /alertas | Operador | 403 | 403 |
| GET /relatorios/financeiro | Operador | 403 | 403 |
| GET /relatorios/operacional | Período maior que 1 ano | 422 | 422 |
| POST /documentos | Arquivo que não é PDF nem imagem, com nome `.pdf` | 400 | 400 |
| GET /documentos/:id/arquivo | Motorista pedindo documento de veículo | 404 | 404 |
| POST /integracoes/erp/entregas | Mesmo pedido de novo | 409 | 409 |
| POST /rotas, duas ao mesmo tempo | Mesmo veículo no mesmo dia | 201 e 409 | 201 e 409 |
| PATCH /entregas/:id/registrar, duas ao mesmo tempo | Duplo clique em "Entregue" | 200 e 422 | 200 e 422 |

Também verificados:

- **Regras:** o servidor decide entre CONCLUIDA e ATRASADA, cancelar rota planejada devolve as entregas para a fila, a manutenção concluída libera o veículo e já agenda a próxima revisão, o custo da manutenção soma sozinho e o arquivo baixado é igual ao enviado.
- **CSV:** começa com o BOM, usa ponto e vírgula e vírgula nos decimais, não deixa texto virar fórmula (nem com um tab na frente) e põe entre aspas o texto que tem ponto e vírgula ou aspas.
- **Fila de gravação:** duas gravações que chegam juntas rodam uma depois da outra, um erro na primeira não trava a fila e as consultas não esperam (teste unitário).
- **Banco:** gravando direto no banco, sem passar pela API, o índice único recusa o mesmo veículo ou o mesmo motorista em duas rotas abertas no dia, e aceita quando a rota repetida está cancelada.
- **No navegador:** login de cada perfil caindo na página certa, área de outro perfil redirecionando para a página inicial, mapa com os veículos e o trajeto, planejamento de rota com as paradas no mapa, registro de entregas e abastecimento pela motorista, fluxo completo do mecânico, upload e download de documento, relatórios com CSV e impressão, contas e centros do administrador.

## Limitações identificadas

- **GPS e ERP:** as rotas da API são reais e protegidas por chave, mas não existe um aparelho de GPS nem um ERP ligados. As posições vêm do simulador, que anda mais rápido que um caminhão (250 m a cada 3 segundos) para dar para ver no mapa durante a apresentação.
- **Mapa:** precisa de internet para carregar o desenho do OpenStreetMap.
- **"Tempo real":** o mapa pergunta as posições a cada 5 segundos. Não é WebSocket.
- **Km previsto:** é a soma das distâncias em linha reta entre os pontos (fórmula de Haversine). Pelas estradas a distância é um pouco maior.
- **Sessão:** não tem refresh token, então depois de 1 hora é preciso entrar de novo.
- **Banco:** o SQLite aguenta a demonstração. Para muita gente usando ao mesmo tempo o próximo passo seria o PostgreSQL. A troca é na configuração do TypeORM, mais as consultas que filtram por dia (relatórios, abastecimentos e trajeto), que usam a função `date(..., 'localtime')` do SQLite e precisam ser reescritas.
- **Uma gravação por vez:** a maioria das requisições da fila leva poucos milissegundos. As que conferem ou calculam o hash da senha (login, cadastro de conta e troca de senha) levam uns 65 ms. Para uma empresa a fila não pesa. Mas o upload de um documento (até 5 MB) segura a fila enquanto o arquivo chega, e a fila só vale dentro de uma cópia da API. Com várias cópias e PostgreSQL, as conferências passariam a usar trava no próprio banco, como já acontece com o veículo e o motorista do dia.
- **Arquivos:** os documentos ficam numa pasta do servidor (`uploads/`), e o backup dessa pasta é manual.
- **Busca:** a busca sem diferenciar maiúsculas do SQLite só funciona para letras sem acento.
- **Datas:** os dias dos relatórios e do painel seguem o fuso horário do servidor.
- **Lint do front:** o front-end não tem ESLint configurado (o Next 16 tirou o `next lint`). Ele foi conferido pelo build e pelo uso no navegador.

## Próximos passos

- WebSocket no mapa, no lugar da consulta a cada 5 segundos.
- Refresh token, para não precisar entrar de novo a cada hora.
- Km previsto pelas estradas, com um serviço de rotas (por exemplo o OSRM).
- PostgreSQL e os documentos num armazenamento na nuvem.
- Aviso dos alertas por e-mail.
- Testes de componentes no front.
