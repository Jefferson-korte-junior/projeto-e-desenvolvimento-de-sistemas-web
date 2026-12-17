# Arquitetura

Este documento é o "contrato" do sistema: como o código está dividido, quem pode fazer o quê, como os dados estão guardados e quais regras cada parte segue, com o status HTTP que a API devolve quando uma regra não é cumprida. Como rodar o projeto e os testes que foram feitos estão no [README](../README.md).

## 1. Visão geral

```mermaid
flowchart LR
  N[Navegador] -->|"/api/... com o cookie"| F["Next.js (front)<br/>porta 3000"]
  F -->|"Authorization: Bearer"| A["API NestJS<br/>porta 3001"]
  G["Rastreador GPS<br/>(simulador)"] -->|"x-chave-integracao"| A
  E[ERP da empresa] -->|"x-chave-integracao"| A
  A --> B[("SQLite<br/>dados/frotas.sqlite")]
  A --> U["pasta uploads/<br/>(documentos)"]
```

- O navegador só fala com o Next. O token fica num cookie httpOnly e o route handler `app/api/[...caminho]/route.js` repassa cada chamada para a API com o `Authorization: Bearer`.
- A API é a única que mexe no banco e na pasta dos documentos.
- O rastreador e o ERP não fazem login. Eles mandam a chave de integração no cabeçalho `x-chave-integracao`.

### 1.1 Camadas

Toda requisição passa pelo mesmo caminho dentro da API:

```
Middleware (log) → Guard do token → Guard do papel → Fila de gravação (POST, PATCH e DELETE)
  → ValidationPipe (DTO) → Controller → Service → Repository → SQLite
  → Interceptor ({ sucesso, dados }) ou Filtro de erro ({ sucesso: false, erro })
```

- O guard do token, além da assinatura e da validade, confere no banco se a conta continua ativa e com o mesmo papel do token.
- A fila de gravação (`FilaDeEscritaInterceptor`) faz as requisições que gravam rodarem uma de cada vez. O SQLite grava uma coisa por vez e o TypeORM usa uma conexão só para a API inteira, então duas transações ao mesmo tempo se misturariam, e duas requisições iguais podiam passar juntas pela mesma conferência. As consultas (GET) não entram na fila.

| Camada | Faz | Não faz |
|---|---|---|
| Controller | Recebe a requisição validada e chama o service | Regra de negócio, acesso ao banco |
| Service | Aplica as regras, abre transações, lança as exceções | Saber de HTTP, montar SQL |
| Repository | Consulta e grava (filtros, ordenação, paginação, joins) | Decidir se pode ou não pode |

Um service pode usar o service de outro módulo, mas nunca o repository dele.

### 1.2 Módulos

| Módulo | RF | Controller | Service | Repository e entidades |
|---|---|---|---|---|
| `auth` | RF1 | `auth.controller` | `AuthService` | usa o `UsuariosService` |
| `usuarios` | RF1 | `usuarios.controller` | `UsuariosService` | `UsuariosRepository`, `Usuario` |
| `centros` | | `centros.controller` | `CentrosService` | `CentrosRepository`, `Centro` |
| `veiculos` | RF2 | `veiculos.controller` | `VeiculosService` | `VeiculosRepository`, `Veiculo` |
| `motoristas` | RF3 | `motoristas.controller` | `MotoristasService` e `cnh.ts` | `MotoristasRepository`, `Motorista` |
| `rotas` | RF4 | `rotas.controller` | `RotasService` | `RotasRepository`, `Rota` |
| `rastreamento` | RF5 | `rastreamento.controller` | `RastreamentoService` | `RastreamentoRepository`, `Posicao` |
| `entregas` | RF6 | `entregas.controller` | `EntregasService` | `EntregasRepository`, `Entrega` |
| `abastecimentos` | RF7 | `abastecimentos.controller` | `AbastecimentosService` | `AbastecimentosRepository`, `Abastecimento` |
| `manutencoes` | RF8 e RF9 | `manutencoes.controller` e `veiculo-historico.controller` | `ManutencoesService` | `ManutencoesRepository`, `Manutencao` e `Servico` |
| `alertas` | RF10 | `alertas.controller` | `AlertasService` | não tem: usa os services de motoristas, veículos, documentos e manutenções |
| `relatorios` | RF11 e RF12 | `indicadores.controller` e `relatorios.controller` | `IndicadoresService` e `RelatoriosService` | `RelatoriosRepository` (só leitura, com joins) |
| `documentos` | RF13 | `documentos.controller` | `DocumentosService` e `arquivo.ts` | `DocumentosRepository`, `Documento` |
| `integracoes` | ERP | `erp.controller` | usa o `EntregasService` e o `RelatoriosService` | |
| `comum` | | | | decorators, DTOs comuns, exceções, filtro, interceptors (resposta e fila de gravação), middleware, guard da chave e funções de datas, valores e distância |

## 2. Perfis e permissões

A permissão é conferida na API, em cada rota, pelo `@Acesso(...papeis)`. O front só esconde o que o perfil não usa.

| Recurso | Motorista | Operador | Gestor | Mecânico | Admin |
|---|---|---|---|---|---|
| Contas da equipe | | | | | cria, edita, ativa e desativa |
| Centros de distribuição | consulta | consulta | consulta | consulta | cadastra e edita |
| Veículos | | consulta | cadastra, edita, ativa e desativa | consulta | igual ao gestor |
| Motoristas e CNH | os próprios dados | consulta | cadastra, edita, ativa e desativa | | igual ao gestor |
| Rotas | as dele: inicia e conclui | planeja e cancela | planeja e cancela | | planeja e cancela |
| Entregas | as da rota dele: registra e cancela | cadastra e cancela | cadastra e cancela | | cadastra e cancela |
| Mapa e trajetos | | vê | vê | | vê |
| Abastecimentos | registra e vê os dele | | vê todos | | vê todos |
| Manutenções | | | agenda e cancela | começa, lança serviço e conclui | agenda e cancela |
| Histórico do veículo | | | vê | vê | vê |
| Alertas e indicadores | | | vê | | vê |
| Relatórios | | operacional | os três | | os três |
| Documentos | vê e baixa os dele | | anexa, vê, baixa e apaga | | igual ao gestor |
| Trocar a própria senha | sim | sim | sim | sim | sim |

No front, o `proxy.js` confere o token antes de abrir cada página e manda quem não pode para a página inicial do próprio perfil:

| Área do site | Quem abre |
|---|---|
| `/motorista` | MOTORISTA |
| `/operacao` e `/relatorios` | OPERADOR, GESTOR e ADMIN |
| `/gestao` | GESTOR e ADMIN |
| `/oficina` | MECANICO |
| `/admin` | ADMIN |
| `/senha` | qualquer perfil logado |

## 3. Modelo de dados

São 11 tabelas. Todas têm `id` e a data de criação. O diagrama dos relacionamentos está no README.

| Tabela | Campos principais | Observações |
|---|---|---|
| `usuarios` | nome, email (único), senha_hash, papel, ativo | O hash nunca sai na resposta (`select: false`) |
| `motoristas` | usuario_id, cnh_numero (único, 11 dígitos), cnh_categoria, cnh_validade, telefone | 1:1 com a conta. A situação da CNH é calculada na consulta |
| `centros_distribuicao` | nome (único), cidade, uf, endereco, latitude, longitude | De onde as rotas saem e para onde voltam |
| `veiculos` | placa (única), marca, modelo, ano, tipo, categoria_exigida, capacidade_kg, km_atual, situacao, seguro_validade, licenciamento_validade, ativo, centro_id | A categoria exigida sai do tipo (moto A, carro e van B, caminhão C, carreta E) |
| `rotas` | data, status, centro_id, veiculo_id, motorista_id, km_previsto, km_inicial, km_final, iniciada_em, concluida_em, motivo_cancelamento | índices únicos de (veiculo_id, data) e (motorista_id, data) só para as rotas PLANEJADA e EM_ANDAMENTO |
| `entregas` | codigo_externo (único, vem do ERP), destinatario, endereco, cidade, latitude, longitude, peso_kg, prazo, status, ordem, rota_id, finalizada_em, motivo_cancelamento, observacao | Sem `rota_id` quer dizer "a distribuir" |
| `posicoes` | veiculo_id, rota_id, latitude, longitude, velocidade, registrada_em | Índice em (veiculo_id, registrada_em) |
| `abastecimentos` | veiculo_id, motorista_id, rota_id, combustivel, litros, valor_total, preco_litro, km_odometro, posto | O preço do litro é calculado pelo servidor |
| `manutencoes` | veiculo_id, tipo, descricao, status, data_prevista, km_previsto, mecanico_id, iniciada_em, concluida_em, custo_total, observacao | O custo total é a soma dos serviços |
| `servicos` | manutencao_id, mecanico_id, descricao, pecas, custo_pecas, custo_mao_obra, realizado_em | Apagado junto com a manutenção (`CASCADE`) |
| `documentos` | tipo, descricao, validade, nome_original, arquivo, mimetype, tamanho, veiculo_id ou motorista_id, enviado_por_id | O arquivo fica na pasta `uploads/` com nome aleatório |

Valores fixos (enums):

| Campo | Valores |
|---|---|
| `usuarios.papel` | MOTORISTA, OPERADOR, GESTOR, MECANICO, ADMIN |
| `veiculos.tipo` | MOTO, CARRO, VAN, CAMINHAO, CARRETA |
| `veiculos.situacao` | DISPONIVEL, EM_ROTA, EM_MANUTENCAO |
| `rotas.status` | PLANEJADA, EM_ANDAMENTO, CONCLUIDA, CANCELADA |
| `entregas.status` | PENDENTE, CONCLUIDA, ATRASADA, CANCELADA |
| `manutencoes.tipo` | PREVENTIVA, CORRETIVA |
| `manutencoes.status` | AGENDADA, EM_ANDAMENTO, CONCLUIDA, CANCELADA |
| `abastecimentos.combustivel` | DIESEL, GASOLINA, ETANOL |
| `documentos.tipo` | CNH, CRLV, APOLICE_SEGURO, LAUDO, NOTA_FISCAL, OUTRO |
| situação da CNH e dos alertas (calculada) | VALIDA, VENCE_EM_BREVE, VENCIDA |

## 4. Fluxos de status

Toda mudança de status que não segue o fluxo responde **422 `TRANSICAO_INVALIDA`**.

### Rota

```mermaid
stateDiagram-v2
  [*] --> PLANEJADA : operador planeja
  PLANEJADA --> EM_ANDAMENTO : motorista inicia no dia da rota
  PLANEJADA --> CANCELADA : operador cancela com motivo
  EM_ANDAMENTO --> CONCLUIDA : motorista conclui sem entrega pendente
```

Ao cancelar, as entregas da rota voltam para a fila (a distribuir).

### Entrega

```mermaid
stateDiagram-v2
  [*] --> PENDENTE : operador ou ERP cadastra
  PENDENTE --> CONCLUIDA : motorista registra dentro do prazo
  PENDENTE --> ATRASADA : motorista registra depois do prazo
  PENDENTE --> CANCELADA : cancelada com motivo
```

Quem escolhe entre CONCLUIDA e ATRASADA é o servidor. Uma entrega pendente com o prazo vencido continua PENDENTE, mas aparece marcada como "em atraso" nas listas.

### Manutenção

```mermaid
stateDiagram-v2
  [*] --> AGENDADA : gestor agenda
  AGENDADA --> EM_ANDAMENTO : mecânico começa
  AGENDADA --> CANCELADA : gestor cancela
  EM_ANDAMENTO --> CONCLUIDA : mecânico conclui com pelo menos um serviço
```

### Situação do veículo

```mermaid
stateDiagram-v2
  DISPONIVEL --> EM_ROTA : rota iniciada
  EM_ROTA --> DISPONIVEL : rota concluída
  DISPONIVEL --> EM_MANUTENCAO : manutenção começa
  EM_MANUTENCAO --> DISPONIVEL : manutenção concluída
```

A situação só muda por esses quatro caminhos. Ninguém escolhe a situação na mão.

## 5. Regras de negócio

As regras estão numeradas no comentário do topo de cada service (R1, R2...). A tabela mostra o que a API responde quando a regra não é cumprida.

### Autenticação e contas (RF1)

| Regra | Se não cumprir |
|---|---|
| E-mail ou senha errados dão sempre a mesma mensagem, "E-mail ou senha inválidos." | 401 |
| Conta desativada não entra (conferido depois da senha) | 403 |
| No máximo 5 tentativas de login por minuto para o mesmo e-mail e IP | 429 |
| Sem token, ou com token vencido ou adulterado | 401 |
| Conta desativada ou com o papel trocado depois do login (o guard confere a conta em toda requisição) | 401 |
| Perfil sem permissão para a rota | 403 |
| Trocar a senha exige a senha atual certa (422 e não 401, porque o 401 o front entende como sessão vencida) | 422 |
| E-mail de conta não se repete | 409 |
| O admin não cria conta de motorista pela tela de contas (o motorista é cadastrado com a CNH) | 422 |
| O admin não desativa a própria conta nem tira o próprio acesso de administrador | 422 |
| O papel de motorista não troca (desativa e cria outra conta) | 422 |

### Veículos (RF2)

| Regra | Se não cumprir |
|---|---|
| R1. A placa não se repete | 409 |
| A placa precisa estar no formato antigo (ABC1234) ou Mercosul (ABC1D23) | 400 |
| R2. A categoria de CNH exigida sai do tipo do veículo, quem cadastra não escolhe | |
| R3. O centro de distribuição precisa existir | 404 |
| R4. O km só muda pelas rotas e abastecimentos e nunca diminui | 422 |
| R5. Veículo em rota não pode ser desativado | 422 |
| R6. Não existe exclusão. Desativar guarda o histórico | |

### Motoristas e habilitação (RF3)

| Regra | Se não cumprir |
|---|---|
| R1. O motorista é cadastrado junto com a conta, numa transação só | nada fica gravado |
| R2. O número da CNH não se repete | 409 |
| R3. A situação da CNH (válida, vence em breve, vencida) é calculada pela validade em toda consulta. "Vence em breve" é nos próximos 30 dias | |
| R4. Para entrar numa rota a CNH precisa valer no dia da rota e ter categoria que sirva para o veículo (A, B, C, D, E, com as combinações AB, AC, AD e AE) | 422 `CNH_INVALIDA` |
| R5. Desativar o motorista desativa a conta, e ele não consegue mais entrar | |

### Rotas (RF4)

| Regra | Se não cumprir |
|---|---|
| R1. Só dá para planejar rota para hoje ou para frente | 422 |
| R2. O veículo precisa estar ativo e fora de manutenção | 422 |
| R3. O motorista precisa estar ativo, com a CNH valendo no dia e da categoria certa | 422 ou 422 `CNH_INVALIDA` |
| R4. Veículo e motorista não ficam em duas rotas abertas no mesmo dia. O banco também garante, com os índices únicos da tabela `rotas` | 409 `INDISPONIVEL` |
| R5. Cada entrega precisa estar pendente e fora de outra rota | 422 |
| R6. A carga das entregas não pode passar da capacidade do veículo | 422 |
| R7. O km previsto é a soma das distâncias: centro, entregas na ordem e volta ao centro | |
| R8. Só a rota PLANEJADA pode ser cancelada, e as entregas voltam para a fila | 422 `TRANSICAO_INVALIDA` |
| R9. Só o motorista da rota inicia e conclui. Iniciar só no dia da rota, com o veículo livre e sem outra rota dele em andamento. Ao iniciar o veículo fica EM_ROTA e ao concluir volta a DISPONIVEL com o km novo | 404 (rota de outro), 422, 409 `INDISPONIVEL` |
| R10. Só conclui quando não sobra entrega pendente | 422 |
| R11. O motorista só enxerga as rotas dele | 404 |

### Localização em tempo real (RF5)

| Regra | Se não cumprir |
|---|---|
| R1. O rastreador se identifica pela placa e pela chave de integração | 401 (chave), 404 (placa), 422 (veículo desativado) |
| R2. Cada posição fica ligada à rota em andamento do veículo, se tiver | |
| R3. Veículo em rota que fica 2 minutos sem mandar posição aparece como "sem sinal" no mapa | |

### Entregas (RF6)

| Regra | Se não cumprir |
|---|---|
| R1. Toda entrega nasce PENDENTE e com o prazo no futuro | 422 |
| R2. Só o motorista da rota registra a entrega, e com a rota em andamento | 422 `TRANSICAO_INVALIDA` |
| R3. O servidor decide entre CONCLUIDA e ATRASADA comparando a hora do registro com o prazo | |
| R4. Só entrega PENDENTE pode ser registrada ou cancelada | 422 `TRANSICAO_INVALIDA` |
| R5. Cancelar exige motivo. O motorista só cancela as da rota dele em andamento. O operador e o gestor cancelam qualquer uma pendente | 400 (sem motivo) |
| R6. O motorista só enxerga as entregas das rotas dele | 404 |

### Abastecimentos (RF7)

| Regra | Se não cumprir |
|---|---|
| R1. Só o motorista registra, e só durante uma viagem (rota em andamento) | 422 |
| R2. O veículo é o da rota. O motorista não escolhe | |
| R3. O odômetro não pode ser menor que o km atual do veículo, e o km do veículo é atualizado na mesma transação | 422 |
| R4. O preço por litro é calculado pelo servidor | |
| R5. O motorista só vê os abastecimentos dele | |

### Manutenções e serviços (RF8 e RF9)

| Regra | Se não cumprir |
|---|---|
| R1. Preventiva precisa de data prevista ou de km previsto (vence pelo que chegar primeiro) | 400 |
| R2. A data prevista não pode ser no passado, e o km previsto precisa ser maior que o km atual do veículo | 422 |
| R3. Fluxo AGENDADA, EM_ANDAMENTO e CONCLUIDA. Só a AGENDADA pode ser cancelada | 422 `TRANSICAO_INVALIDA` |
| R4. O mecânico começa: o veículo não pode estar em rota nem em outra manutenção. Enquanto isso ele fica EM_MANUTENCAO e não entra em rota nenhuma | 422 (em rota), 409 `INDISPONIVEL` |
| R5. Serviço só entra com a manutenção em andamento. O custo total é a soma de peças e mão de obra | 422 `TRANSICAO_INVALIDA` |
| R6. Só conclui com pelo menos um serviço lançado, e o veículo volta para DISPONIVEL | 422 |
| R7. Ao concluir dá para já agendar a próxima preventiva, com as mesmas regras de R2 | 422 |

### Alertas (RF10)

| Regra |
|---|
| R1. Avisa o que já venceu e o que vence nos próximos 30 dias: CNH, seguro e licenciamento dos veículos e documentos com validade |
| R2. Revisão preventiva agendada avisa pela data ou quando faltam 1000 km ou menos, o que vier primeiro |
| R3. Veículo e motorista desativados não geram alerta |
| R4. Os vencidos aparecem primeiro, depois os que vencem mais cedo |

Os alertas são calculados na hora da consulta, então nunca ficam desatualizados.

### Indicadores e relatórios (RF11 e RF12)

| Regra | Se não cumprir |
|---|---|
| Sem datas, o período são os últimos 30 dias, contando hoje | |
| A data final precisa ser igual ou depois da inicial | 422 |
| O período pode ter no máximo 1 ano | 422 |
| O período vale pela data em que as coisas terminaram (rota concluída, entrega finalizada, manutenção concluída). No operacional vale o dia da rota | |
| Porcentagem sem base para calcular (0 de 0) volta `null`, e a tela mostra "-" | |
| `?formato=csv` devolve o arquivo com BOM, ponto e vírgula entre as colunas e vírgula nos decimais | |

### Documentos (RF13)

| Regra | Se não cumprir |
|---|---|
| R1. Só PDF, PNG ou JPG de até 5 MB. O tipo é conferido pelos primeiros bytes do arquivo, e não pelo nome | 400, 413 |
| R2. O documento é de um veículo ou de um motorista, só um dos dois | 400 |
| R3. CNH só vai no motorista. CRLV e apólice de seguro só no veículo | 400 |
| R4. O arquivo é salvo com um nome aleatório e o nome original fica só no banco | |
| R5. O motorista só vê e baixa os documentos dele | 404 |
| R6. Documento com validade entra nos alertas | |

### Integração com o ERP

| Regra | Se não cumprir |
|---|---|
| Só com a `CHAVE_ERP` no cabeçalho `x-chave-integracao` | 401 |
| No máximo 100 pedidos por envio | 400 |
| O mesmo pedido não aparece duas vezes no mesmo envio | 400 |
| Pedido que já foi importado antes não entra de novo | 409 |
| Cada pedido segue as regras de uma entrega nova (prazo no futuro) | 422 |
| Ou entram todos os pedidos do envio ou não entra nenhum (transação) | |

## 6. Formato das respostas

**Sucesso**

```json
{ "sucesso": true, "dados": { "id": 18, "status": "PLANEJADA" } }
```

**Lista paginada** (`?pagina=1&limite=10`, no máximo 50 por página)

```json
{
  "sucesso": true,
  "dados": {
    "itens": [],
    "meta": { "total": 45, "pagina": 1, "limite": 10, "paginas": 5 }
  }
}
```

**Erro**

```json
{
  "sucesso": false,
  "erro": {
    "status": 400,
    "mensagem": "Dados inválidos.",
    "detalhes": ["placa deve estar no formato ABC1234 ou ABC1D23"]
  },
  "caminho": "/veiculos",
  "timestamp": "2026-12-16T21:00:00.000Z"
}
```

O `codigo` aparece quando o erro é uma das exceções próprias:

| Código | Status | Quando |
|---|---|---|
| `CNH_INVALIDA` | 422 | CNH vencida no dia da rota ou de categoria que não serve para o veículo |
| `INDISPONIVEL` | 409 | veículo ou motorista ocupado (outra rota no dia, outra manutenção, outra rota em andamento) |
| `TRANSICAO_INVALIDA` | 422 | mudança de status fora do fluxo |

## 7. Integrações

| Integração | Chamada | Corpo |
|---|---|---|
| Rastreador GPS | `POST /rastreamento/posicoes` | `{ "placa": "RHA1B23", "latitude": -25.09, "longitude": -54.24, "velocidade": 60 }` |
| Simulador | `GET /rastreamento/simulador/rotas` | para cada rota em andamento diz onde o veículo está e para onde ele vai agora (a próxima entrega pendente ou, sem nenhuma, o centro) |
| ERP (pedidos) | `POST /integracoes/erp/entregas` | `{ "pedidos": [{ "codigo": "PED-1001", "destinatario": "...", "endereco": "...", "cidade": "...", "latitude": -25.0, "longitude": -54.0, "pesoKg": 120, "prazo": "2026-12-20T18:00:00.000Z" }] }` |
| ERP (custos) | `GET /integracoes/erp/custos?de=2026-12-01&ate=2026-12-16` | devolve o relatório financeiro do período |

As três usam o cabeçalho `x-chave-integracao` (a `CHAVE_RASTREADOR` ou a `CHAVE_ERP` do `.env`).

## 8. Front-end

| Pasta | O que tem |
|---|---|
| `app/login`, `app/senha` | entrar e trocar a senha |
| `app/motorista` | minha rota (paradas, entregue e não entregue, iniciar e concluir), abastecimento e meus dados (CNH e documentos) |
| `app/operacao` | mapa da frota, entregas, lista de rotas, planejar rota e detalhe da rota |
| `app/gestao` | painel, alertas, veículos, motoristas, manutenções e abastecimentos |
| `app/oficina` | fila do mecânico e a página de cada manutenção |
| `app/admin` | contas da equipe e centros de distribuição |
| `app/relatorios` | os três relatórios, com CSV e impressão |
| `app/api` | login e sair (cookie httpOnly) e o repasse de todas as chamadas para a API |
| `components` | barra de cima, mapa, gráficos, tabela de relatório, formulários de veículo, motorista e motivo, documentos, paginação e avisos |
| `lib` | `api.js` (chamadas), `useRequisicao.js` (carregar dados na tela), `sessao.js` (conferir o token), `perfis.js` (menus e áreas), formatos, validações, cidades e regras da CNH |
| `proxy.js` | confere o token antes de abrir as páginas e manda cada perfil para a área dele |

Como a sessão funciona:

1. A tela de login manda e-mail e senha para `/api/auth/login` (no próprio Next).
2. O Next chama `POST /auth/login` na API e guarda o token num cookie httpOnly (`frotas_token`), com `sameSite: lax`, `secure` quando o site está em https (também atrás de um proxy, pelo cabeçalho `x-forwarded-proto`) e a mesma validade do token.
3. Em cada página o `proxy.js` confere a assinatura e a validade do token com o mesmo `JWT_SECRET` da API. Sem token vai para o login. Na área de outro perfil vai para a página inicial do próprio perfil.
4. Cada chamada da tela vai para `/api/...`, e o Next repassa para a API com o token. Se a API responder 401 (token vencido, conta desativada ou perfil trocado), o front apaga o cookie e volta para o login.
5. "Sair" apaga o cookie.
