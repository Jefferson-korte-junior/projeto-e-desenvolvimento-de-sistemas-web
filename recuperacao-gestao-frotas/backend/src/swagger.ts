import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const CAMINHO_DOCS = 'docs';

const DESCRICAO = `
API do **Sistema de Gerenciamento de Frotas e Logística**
(NestJS + TypeORM + SQLite).

### Como testar por aqui
1. Abra **Autenticação → POST /auth/login**, clique em **Try it out** e envie
   \`{ "email": "gestor@frotas.com", "senha": "..." }\`. A senha das contas de
   demonstração é a do SENHA_DEMO no .env (conta criada pelo \`npm run seed\`).
2. Copie o valor de \`dados.token\` da resposta.
3. Clique em **Authorize** (cadeado lá em cima), cole **só o token** no campo
   bearer e confirme. O token vale 1 hora.
4. As rotas do rastreador GPS e do ERP não usam login: preencha o campo
   **chave-integracao** do Authorize com a chave do .env.

### Quem pode usar cada rota
O resumo de cada rota mostra os perfis entre colchetes. Ex.: **[GESTOR, ADMIN]**.
Sem token: **401**. Token de um perfil que não está na lista: **403**.

Contas do seed: admin@, gestor@, operador@ e mecanico@frotas.com, mais os
motoristas ana@, bruno@, diego@, eduardo@ e fernanda@frotas.com.

### Formato das respostas
Sucesso: \`{ "sucesso": true, "dados": ... }\`.
Erro: \`{ "sucesso": false, "erro": { "status", "mensagem" }, "caminho", "timestamp" }\`.
Listas paginadas: \`{ "itens": [...], "meta": { "total", "pagina", "limite", "paginas" } }\`.
`;

// Em desenvolvimento a documentação fica ligada. Em produção ela só liga
// com SWAGGER_ENABLED=true.
export function swaggerHabilitado(config: ConfigService): boolean {
  const opcao = config.get<string>('SWAGGER_ENABLED');
  if (opcao === 'true') return true;
  if (opcao === 'false') return false;
  return config.get<string>('NODE_ENV') !== 'production';
}

export function configurarSwagger(app: INestApplication): void {
  const configuracao = new DocumentBuilder()
    .setTitle('Frotas e Logística API')
    .setDescription(DESCRICAO)
    .setVersion('1.0.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description:
        'Cole aqui só o token de POST /auth/login (sem a palavra Bearer).',
    })
    .addApiKey(
      {
        type: 'apiKey',
        in: 'header',
        name: 'x-chave-integracao',
        description: 'Chave do rastreador GPS ou do ERP (está no .env).',
      },
      'chave-integracao',
    )
    .addTag('Autenticação', 'Login e troca de senha (RF1)')
    .addTag('Usuários', 'Contas da equipe (administração)')
    .addTag('Centros de distribuição', 'De onde as rotas saem')
    .addTag('Veículos', 'Frota (RF2)')
    .addTag('Motoristas', 'Motoristas e CNH (RF3)')
    .addTag('Entregas', 'Entregas concluídas, atrasadas e canceladas (RF6)')
    .addTag('Rotas', 'Planejamento e distribuição (RF4)')
    .addTag('Rastreamento', 'Posição dos veículos em tempo real (RF5)')
    .addTag('Abastecimentos', 'Abastecimentos durante as viagens (RF7)')
    .addTag('Manutenções', 'Preventivas, corretivas e serviços (RF8 e RF9)')
    .addTag('Documentos', 'Documentos anexados (RF13)')
    .addTag('Alertas', 'Vencimentos de documentos, seguros e revisões (RF10)')
    .addTag('Indicadores', 'Painel do gestor (RF11)')
    .addTag('Relatórios', 'Operacional, financeiro e produtividade (RF12)')
    .addTag('Integração ERP', 'Rotas usadas pelo ERP da empresa')
    .addTag('Saúde', 'Para monitorar se a API está no ar')
    .build();

  const documento = SwaggerModule.createDocument(app, configuracao);

  SwaggerModule.setup(CAMINHO_DOCS, app, documento, {
    customSiteTitle: 'Frotas e Logística API',
    swaggerOptions: {
      persistAuthorization: true, // não perde o token ao recarregar
      docExpansion: 'none', // grupos fechados, abre só o que interessa
      displayRequestDuration: true,
      filter: true,
    },
  });
}
