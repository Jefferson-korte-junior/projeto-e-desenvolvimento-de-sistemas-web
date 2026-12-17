import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { rmSync } from 'node:fs';
import { dirname } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hojeLocal, somarDias } from '../src/comum/utils/datas';
import { configurarAplicacao } from '../src/configurar-aplicacao';
import { popularBanco } from '../src/seed/popular-banco';

// Teste de integração: sobe a API inteira com um banco temporário, coloca
// os dados de demonstração (os mesmos do npm run seed) e testa os 13
// requisitos pelo HTTP, do jeito que o front-end usa.
// Os testes rodam em ordem e um aproveita o que o anterior fez.

const CONTAS = {
  admin: 'admin@frotas.com',
  gestor: 'gestor@frotas.com',
  operador: 'operador@frotas.com',
  mecanico: 'mecanico@frotas.com',
  ana: 'ana@frotas.com',
  bruno: 'bruno@frotas.com',
  fernanda: 'fernanda@frotas.com',
};
type Quem = keyof typeof CONTAS;

// um PDF bem pequeno, só para o teste do upload
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n',
);

describe('Gestão de frotas (e2e)', () => {
  let app: INestApplication;
  const tokens = {} as Record<Quem, string>;
  const hoje = hojeLocal();
  const senha = process.env.SENHA_DEMO!;

  // valores que um teste descobre e os próximos usam
  const ids: Record<string, number> = {};

  function servidor() {
    return request(app.getHttpServer());
  }

  function entrar(email: string, senhaUsada = senha) {
    return servidor().post('/auth/login').send({ email, senha: senhaUsada });
  }

  // requisições com o token de quem está logado
  function como(quem: Quem) {
    const auth = { Authorization: `Bearer ${tokens[quem]}` };
    return {
      get: (url: string) => servidor().get(url).set(auth),
      post: (url: string, corpo?: object) =>
        servidor().post(url).set(auth).send(corpo),
      patch: (url: string, corpo?: object) =>
        servidor().patch(url).set(auth).send(corpo),
      delete: (url: string) => servidor().delete(url).set(auth),
      upload: (url: string) => servidor().post(url).set(auth),
    };
  }

  async function veiculo(placa: string) {
    const resposta = await como('gestor').get(`/veiculos?busca=${placa}`);
    return resposta.body.dados.itens[0];
  }

  async function motorista(nome: string) {
    const resposta = await como('gestor').get(
      `/motoristas?busca=${encodeURIComponent(nome)}`,
    );
    return resposta.body.dados.itens[0];
  }

  async function entregaADistribuir(cidade: string) {
    const resposta = await como('operador').get(
      '/entregas?aDistribuir=true&limite=50',
    );
    return resposta.body.dados.itens.find((e: any) => e.cidade === cidade);
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    app.useLogger(false); // sem o log de cada requisição no meio dos testes
    configurarAplicacao(app);
    await app.init();

    await popularBanco(app.get(DataSource), {
      senha,
      pastaUploads: process.env.UPLOADS_PATH!,
    });

    for (const [quem, email] of Object.entries(CONTAS)) {
      const resposta = await entrar(email);
      tokens[quem as Quem] = resposta.body.dados.token;
    }
  });

  afterAll(async () => {
    await app.close();
    rmSync(dirname(process.env.DB_PATH!), { recursive: true, force: true });
  });

  it('a API está no ar', async () => {
    const resposta = await servidor().get('/saude');
    expect(resposta.status).toBe(200);
  });

  describe('RF1: autenticação', () => {
    it('motorista entra com e-mail e senha e recebe o token', async () => {
      const resposta = await entrar('ana@frotas.com');

      expect(resposta.status).toBe(200);
      expect(resposta.body.sucesso).toBe(true);
      expect(typeof resposta.body.dados.token).toBe('string');
      expect(resposta.body.dados.usuario).toMatchObject({
        nome: 'Ana Souza',
        papel: 'MOTORISTA',
      });
      expect(resposta.body.dados.usuario).not.toHaveProperty('senhaHash');
    });

    it('senha errada responde 401', async () => {
      const resposta = await entrar('ana@frotas.com', 'senha-errada');

      expect(resposta.status).toBe(401);
      expect(resposta.body).toMatchObject({
        sucesso: false,
        erro: { status: 401, mensagem: 'E-mail ou senha inválidos.' },
      });
    });

    it('conta desativada responde 403', async () => {
      const resposta = await entrar('paulo@frotas.com');
      expect(resposta.status).toBe(403);
    });

    it('conta desativada perde o acesso na hora, mesmo com o token valendo (401)', async () => {
      const criada = await como('admin').post('/usuarios', {
        nome: 'Conta Temporária',
        email: 'temporaria@frotas.com',
        senha: 'SenhaForte2026',
        papel: 'OPERADOR',
      });
      expect(criada.status).toBe(201);
      const login = await entrar('temporaria@frotas.com', 'SenhaForte2026');
      const auth = { Authorization: `Bearer ${login.body.dados.token}` };
      expect((await servidor().get('/auth/eu').set(auth)).status).toBe(200);

      await como('admin').patch(`/usuarios/${criada.body.dados.id}`, {
        ativo: false,
      });

      const depois = await servidor().get('/auth/eu').set(auth);
      expect(depois.status).toBe(401);
      expect(depois.body.erro.mensagem).toBe(
        'Esta conta foi desativada. Fale com o administrador.',
      );
    });

    it('quem muda de perfil precisa entrar de novo (401)', async () => {
      const criada = await como('admin').post('/usuarios', {
        nome: 'Conta Promovida',
        email: 'promovida@frotas.com',
        senha: 'SenhaForte2026',
        papel: 'OPERADOR',
      });
      const login = await entrar('promovida@frotas.com', 'SenhaForte2026');
      const auth = { Authorization: `Bearer ${login.body.dados.token}` };

      await como('admin').patch(`/usuarios/${criada.body.dados.id}`, {
        papel: 'GESTOR',
      });

      const comTokenVelho = await servidor().get('/rotas').set(auth);
      expect(comTokenVelho.status).toBe(401);
      expect(comTokenVelho.body.erro.mensagem).toBe(
        'O seu perfil de acesso mudou. Entre de novo.',
      );

      const novoLogin = await entrar('promovida@frotas.com', 'SenhaForte2026');
      expect(novoLogin.body.dados.usuario.papel).toBe('GESTOR');
    });

    it('sem token não passa (401)', async () => {
      const resposta = await servidor().get('/rotas/minhas');
      expect(resposta.status).toBe(401);
    });

    it('cada perfil só abre o que é dele (403)', async () => {
      const resposta = await como('ana').get('/indicadores');
      expect(resposta.status).toBe(403);
    });

    it('depois de 5 tentativas no mesmo minuto bloqueia (429)', async () => {
      for (let i = 0; i < 5; i++) {
        const tentativa = await entrar('chute@frotas.com', 'qualquer-coisa');
        expect(tentativa.status).toBe(401);
      }
      const resposta = await entrar('chute@frotas.com', 'qualquer-coisa');
      expect(resposta.status).toBe(429);
    });
  });

  describe('RF2: veículos', () => {
    it('gestor cadastra e a categoria de CNH vem do tipo do veículo', async () => {
      const centroId = (await veiculo('RHA1B23')).centroId;
      const resposta = await como('gestor').post('/veiculos', {
        placa: 'tst1a23', // vira maiúscula sozinha
        marca: 'Iveco',
        modelo: 'Daily',
        ano: 2024,
        tipo: 'VAN',
        capacidadeKg: 1800,
        centroId,
      });

      expect(resposta.status).toBe(201);
      expect(resposta.body.dados).toMatchObject({
        placa: 'TST1A23',
        categoriaExigida: 'B',
        situacao: 'DISPONIVEL',
        ativo: true,
        kmAtual: 0,
      });
      ids.veiculoNovo = resposta.body.dados.id;
    });

    it('placa repetida responde 409', async () => {
      const resposta = await como('gestor').post('/veiculos', {
        placa: 'TST1A23',
        marca: 'Iveco',
        modelo: 'Daily',
        ano: 2024,
        tipo: 'VAN',
        centroId: 1,
      });

      expect(resposta.status).toBe(409);
      expect(resposta.body.erro.mensagem).toBe(
        'Já existe um veículo com a placa TST1A23.',
      );
    });

    it('dados errados respondem 400 com a lista do que corrigir', async () => {
      const resposta = await como('gestor').post('/veiculos', {
        placa: 'ABC-1234',
        ano: 1900,
        tipo: 'BICICLETA',
      });

      expect(resposta.status).toBe(400);
      expect(resposta.body.erro.mensagem).toBe('Dados inválidos.');
      expect(resposta.body.erro.detalhes.length).toBeGreaterThan(2);
    });

    it('gestor edita e desativa o veículo', async () => {
      const resposta = await como('gestor').patch(
        `/veiculos/${ids.veiculoNovo}`,
        {
          modelo: 'Daily 35-150',
          ativo: false,
        },
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados).toMatchObject({
        modelo: 'Daily 35-150',
        ativo: false,
      });
    });

    it('não desativa veículo que está em rota (422)', async () => {
      const emRota = await veiculo('RHA1B23');
      const resposta = await como('gestor').patch(`/veiculos/${emRota.id}`, {
        ativo: false,
      });

      expect(resposta.status).toBe(422);
    });

    it('operador não cadastra veículo (403)', async () => {
      const resposta = await como('operador').post('/veiculos', {});
      expect(resposta.status).toBe(403);
    });
  });

  describe('RF3: motoristas e habilitações', () => {
    it('filtra quem está com a CNH vencida', async () => {
      const resposta = await como('gestor').get(
        '/motoristas?situacaoCnh=VENCIDA',
      );
      const nomes = resposta.body.dados.itens.map((m: any) => m.usuario.nome);

      expect(nomes).toEqual(['Eduardo Nunes']);
      expect(resposta.body.dados.itens[0].diasParaVencer).toBe(-5);
    });

    it('cadastra o motorista já com o login dele', async () => {
      const resposta = await como('gestor').post('/motoristas', {
        nome: 'Gabriel Teste',
        email: 'Gabriel@Frotas.com',
        senha: 'senha-do-gabriel',
        cnhNumero: '50000000066',
        cnhCategoria: 'd',
        cnhValidade: somarDias(hoje, 500),
      });

      expect(resposta.status).toBe(201);
      expect(resposta.body.dados.cnhCategoria).toBe('D');
      expect(resposta.body.dados.usuario.email).toBe('gabriel@frotas.com');

      const login = await entrar('gabriel@frotas.com', 'senha-do-gabriel');
      expect(login.status).toBe(200);
      expect(login.body.dados.usuario.papel).toBe('MOTORISTA');
    });

    it('CNH repetida responde 409', async () => {
      const resposta = await como('gestor').post('/motoristas', {
        nome: 'Outro Teste',
        email: 'outro@frotas.com',
        senha: 'senha-do-outro',
        cnhNumero: '50000000066',
        cnhCategoria: 'B',
        cnhValidade: somarDias(hoje, 500),
      });
      expect(resposta.status).toBe(409);
    });

    it('não põe motorista com CNH de categoria menor no veículo (422 CNH_INVALIDA)', async () => {
      const diego = await motorista('Diego'); // CNH C
      const carreta = await veiculo('BRA3D45'); // exige E

      const resposta = await como('operador').post('/rotas', {
        data: somarDias(hoje, 2),
        centroId: carreta.centroId,
        veiculoId: carreta.id,
        motoristaId: diego.id,
        entregaIds: [1],
      });

      expect(resposta.status).toBe(422);
      expect(resposta.body.erro).toMatchObject({
        codigo: 'CNH_INVALIDA',
        mensagem:
          'A CNH de Diego Ramos é categoria C e o veículo BRA3D45 exige categoria E.',
      });
    });

    it('nem motorista com a CNH vencida', async () => {
      const eduardo = await motorista('Eduardo');
      const van = await veiculo('AWX5167');

      const resposta = await como('operador').post('/rotas', {
        data: hoje,
        centroId: van.centroId,
        veiculoId: van.id,
        motoristaId: eduardo.id,
        entregaIds: [1],
      });

      expect(resposta.status).toBe(422);
      expect(resposta.body.erro.codigo).toBe('CNH_INVALIDA');
      expect(resposta.body.erro.mensagem).toContain('antes do dia da rota');
    });
  });

  describe('RF4: planejamento e distribuição de rotas', () => {
    it('mostra quem está livre no dia', async () => {
      const resposta = await como('operador').get(
        `/rotas/disponiveis?data=${hoje}`,
      );
      const placas = resposta.body.dados.veiculos.map((v: any) => v.placa);
      const nomes = resposta.body.dados.motoristas.map(
        (m: any) => m.usuario.nome,
      );

      expect(placas).toContain('RHB2C34');
      expect(placas).not.toContain('RHA1B23'); // em rota
      expect(placas).not.toContain('RHC4E56'); // em manutenção
      expect(nomes).toContain('Bruno Lima');
      expect(nomes).not.toContain('Ana Souza'); // já tem rota hoje
      expect(nomes).not.toContain('Eduardo Nunes'); // CNH vencida
    });

    it('operador planeja a rota com as entregas a distribuir', async () => {
      const bruno = await motorista('Bruno');
      const caminhao = await veiculo('RHB2C34');
      const toledo = await entregaADistribuir('Toledo');
      const marechal = await entregaADistribuir('Marechal Cândido Rondon');
      ids.entregaToledo = toledo.id;
      ids.entregaMarechal = marechal.id;

      const resposta = await como('operador').post('/rotas', {
        descricao: 'Rota do teste',
        data: hoje,
        centroId: caminhao.centroId,
        veiculoId: caminhao.id,
        motoristaId: bruno.id,
        entregaIds: [toledo.id, marechal.id],
      });

      expect(resposta.status).toBe(201);
      expect(resposta.body.dados.status).toBe('PLANEJADA');
      expect(resposta.body.dados.kmPrevisto).toBeGreaterThan(0);
      expect(
        resposta.body.dados.entregas.map((e: any) => [e.id, e.ordem]),
      ).toEqual([
        [toledo.id, 1],
        [marechal.id, 2],
      ]);
      ids.rotaBruno = resposta.body.dados.id;
      ids.veiculoBruno = caminhao.id;
      ids.kmBruno = caminhao.kmAtual;
    });

    it('o mesmo veículo não fica em duas rotas no mesmo dia (409 INDISPONIVEL)', async () => {
      const diego = await motorista('Diego');
      const cascavel = await entregaADistribuir('Cascavel');

      const resposta = await como('operador').post('/rotas', {
        data: hoje,
        centroId: 1,
        veiculoId: ids.veiculoBruno,
        motoristaId: diego.id,
        entregaIds: [cascavel.id],
      });

      expect(resposta.status).toBe(409);
      expect(resposta.body.erro.codigo).toBe('INDISPONIVEL');
    });

    it('entrega que já está numa rota não entra em outra (422)', async () => {
      const diego = await motorista('Diego');
      const van = await veiculo('AWX5167');

      const resposta = await como('operador').post('/rotas', {
        data: hoje,
        centroId: van.centroId,
        veiculoId: van.id,
        motoristaId: diego.id,
        entregaIds: [ids.entregaToledo],
      });

      expect(resposta.status).toBe(422);
      expect(resposta.body.erro.mensagem).toBe(
        `A entrega ${ids.entregaToledo} já está na rota ${ids.rotaBruno}.`,
      );
    });

    it('a carga não pode passar da capacidade do veículo (422)', async () => {
      const fernanda = await motorista('Fernanda'); // CNH AB
      const moto = await veiculo('RHE7H89'); // leva 20 kg
      const cascavel = await entregaADistribuir('Cascavel'); // 40 kg

      const resposta = await como('operador').post('/rotas', {
        data: somarDias(hoje, 2),
        centroId: moto.centroId,
        veiculoId: moto.id,
        motoristaId: fernanda.id,
        entregaIds: [cascavel.id],
      });

      expect(resposta.status).toBe(422);
      expect(resposta.body.erro.mensagem).toContain('passa da capacidade');
    });

    it('outro motorista não mexe na rota (404)', async () => {
      const resposta = await como('ana').patch(
        `/rotas/${ids.rotaBruno}/iniciar`,
        {
          kmInicial: ids.kmBruno,
        },
      );
      expect(resposta.status).toBe(404);
    });

    it('o motorista inicia a rota e o veículo fica EM_ROTA', async () => {
      const resposta = await como('bruno').patch(
        `/rotas/${ids.rotaBruno}/iniciar`,
        {
          kmInicial: ids.kmBruno + 3,
        },
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados.status).toBe('EM_ANDAMENTO');

      const caminhao = await veiculo('RHB2C34');
      expect(caminhao.situacao).toBe('EM_ROTA');
      expect(caminhao.kmAtual).toBe(ids.kmBruno + 3);
    });

    it('não conclui com entrega pendente (422)', async () => {
      const resposta = await como('bruno').patch(
        `/rotas/${ids.rotaBruno}/concluir`,
        {
          kmFinal: ids.kmBruno + 100,
        },
      );
      expect(resposta.status).toBe(422);
    });

    it('cancelar uma rota planejada devolve as entregas para a fila', async () => {
      const planejadas = await como('operador').get(
        `/rotas?status=PLANEJADA&data=${hoje}`,
      );
      const daFernanda = planejadas.body.dados.itens.find(
        (r: any) => r.motorista.usuario.nome === 'Fernanda Dias',
      );

      const resposta = await como('operador').patch(
        `/rotas/${daFernanda.id}/cancelar`,
        {
          motivo: 'Fiorino com pneu furado',
        },
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados.status).toBe('CANCELADA');
      expect(resposta.body.dados.entregas).toEqual([]);
    });
  });

  describe('RF5: localização em tempo real', () => {
    const chave = () => ({
      'x-chave-integracao': process.env.CHAVE_RASTREADOR!,
    });

    it('o rastreador manda a posição com a chave de integração', async () => {
      const resposta = await servidor()
        .post('/rastreamento/posicoes')
        .set(chave())
        .send({
          placa: 'RHB2C34',
          latitude: -24.95,
          longitude: -53.46,
          velocidade: 62,
        });

      expect(resposta.status).toBe(201);
      expect(resposta.body.dados.rotaId).toBe(ids.rotaBruno);
    });

    it('sem a chave a posição é recusada (401)', async () => {
      const resposta = await servidor()
        .post('/rastreamento/posicoes')
        .send({ placa: 'RHB2C34', latitude: -24.95, longitude: -53.46 });
      expect(resposta.status).toBe(401);
    });

    it('o operador vê os veículos no mapa com a rota de cada um', async () => {
      const resposta = await como('operador').get('/rastreamento/atual');
      const caminhao = resposta.body.dados.find(
        (v: any) => v.placa === 'RHB2C34',
      );

      expect(caminhao.posicao).toMatchObject({
        latitude: -24.95,
        longitude: -53.46,
        velocidade: 62,
      });
      expect(caminhao.rota).toMatchObject({
        id: ids.rotaBruno,
        motorista: 'Bruno Lima',
      });
      expect(caminhao.semSinal).toBe(false);
    });

    it('mostra o caminho que o veículo fez no dia', async () => {
      const rha = await veiculo('RHA1B23');
      const resposta = await como('operador').get(
        `/rastreamento/veiculos/${rha.id}?data=${hoje}`,
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados.pontos.length).toBeGreaterThan(10);
    });
  });

  describe('RF6: entregas concluídas, atrasadas e canceladas', () => {
    it('a motorista registra a entrega dentro do prazo e ela fica CONCLUIDA', async () => {
      const minhas = await como('ana').get('/rotas/minhas?status=EM_ANDAMENTO');
      ids.rotaAna = minhas.body.dados.itens[0].id;

      const rota = await como('ana').get(`/rotas/${ids.rotaAna}`);
      const pendentes = rota.body.dados.entregas.filter(
        (e: any) => e.status === 'PENDENTE',
      );
      expect(pendentes).toHaveLength(2);
      [ids.entrega1, ids.entrega2] = pendentes.map((e: any) => e.id);

      const resposta = await como('ana').patch(
        `/entregas/${ids.entrega1}/registrar`,
        {
          observacao: 'Recebido pelo porteiro',
        },
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados.status).toBe('CONCLUIDA');
      expect(resposta.body.dados.finalizadaEm).toBeTruthy();
    });

    it('não registra de novo uma entrega finalizada (422 TRANSICAO_INVALIDA)', async () => {
      const resposta = await como('ana').patch(
        `/entregas/${ids.entrega1}/registrar`,
        {},
      );
      expect(resposta.status).toBe(422);
      expect(resposta.body.erro.codigo).toBe('TRANSICAO_INVALIDA');
    });

    it('entrega da rota de outro motorista responde 404', async () => {
      const resposta = await como('ana').patch(
        `/entregas/${ids.entregaToledo}/registrar`,
        {},
      );
      expect(resposta.status).toBe(404);
    });

    it('cancelar precisa de motivo', async () => {
      const resposta = await como('ana').patch(
        `/entregas/${ids.entrega2}/cancelar`,
        {},
      );
      expect(resposta.status).toBe(400);
    });

    it('a motorista cancela com o motivo', async () => {
      const resposta = await como('ana').patch(
        `/entregas/${ids.entrega2}/cancelar`,
        {
          motivo: 'Estabelecimento fechado',
        },
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados).toMatchObject({
        status: 'CANCELADA',
        motivoCancelamento: 'Estabelecimento fechado',
      });
    });

    it('lista as entregas por situação', async () => {
      const atrasadas = await como('operador').get('/entregas?status=ATRASADA');
      const status = atrasadas.body.dados.itens.map((e: any) => e.status);

      expect(status.length).toBeGreaterThan(0);
      expect(new Set(status)).toEqual(new Set(['ATRASADA']));
    });

    it('com tudo registrado a rota é concluída e o veículo fica livre', async () => {
      const rha = await veiculo('RHA1B23');
      const resposta = await como('ana').patch(
        `/rotas/${ids.rotaAna}/concluir`,
        {
          kmFinal: rha.kmAtual + 40,
        },
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados.status).toBe('CONCLUIDA');

      const depois = await veiculo('RHA1B23');
      expect(depois).toMatchObject({
        situacao: 'DISPONIVEL',
        kmAtual: rha.kmAtual + 40,
      });
    });
  });

  describe('RF7: abastecimentos durante a viagem', () => {
    it('o motorista registra e o preço do litro é calculado', async () => {
      const resposta = await como('bruno').post('/abastecimentos', {
        combustivel: 'DIESEL',
        litros: 150,
        valorTotal: 899.4,
        kmOdometro: ids.kmBruno + 50,
        posto: 'Posto Trevo',
      });

      expect(resposta.status).toBe(201);
      expect(resposta.body.dados).toMatchObject({
        precoLitro: 5.996,
        litros: 150,
      });
      expect(resposta.body.dados.veiculo.placa).toBe('RHB2C34');
    });

    it('km menor que o do veículo é recusado (422)', async () => {
      const resposta = await como('bruno').post('/abastecimentos', {
        combustivel: 'DIESEL',
        litros: 10,
        valorTotal: 60,
        kmOdometro: ids.kmBruno,
      });
      expect(resposta.status).toBe(422);
    });

    it('fora de viagem não registra (422)', async () => {
      const resposta = await como('ana').post('/abastecimentos', {
        combustivel: 'DIESEL',
        litros: 10,
        valorTotal: 60,
        kmOdometro: 999999,
      });

      expect(resposta.status).toBe(422);
      expect(resposta.body.erro.mensagem).toContain('durante uma viagem');
    });

    it('o motorista só vê os abastecimentos dele', async () => {
      const resposta = await como('bruno').get('/abastecimentos?limite=50');
      const motoristas = resposta.body.dados.itens.map(
        (a: any) => a.motorista.usuario.nome,
      );
      expect(new Set(motoristas)).toEqual(new Set(['Bruno Lima']));
    });
  });

  describe('RF8 e RF9: manutenções e serviços', () => {
    it('preventiva precisa de data ou km (400)', async () => {
      const van = await veiculo('AWX5167');
      const resposta = await como('gestor').post('/manutencoes', {
        veiculoId: van.id,
        tipo: 'PREVENTIVA',
        descricao: 'Revisão',
      });
      expect(resposta.status).toBe(400);
    });

    it('o gestor agenda uma corretiva', async () => {
      const van = await veiculo('AWX5167');
      ids.van = van.id;
      ids.kmVan = van.kmAtual;

      const resposta = await como('gestor').post('/manutencoes', {
        veiculoId: van.id,
        tipo: 'CORRETIVA',
        descricao: 'Troca da embreagem',
      });

      expect(resposta.status).toBe(201);
      expect(resposta.body.dados.status).toBe('AGENDADA');
      ids.manutencao = resposta.body.dados.id;
    });

    it('o mecânico inicia e o veículo sai da lista de disponíveis', async () => {
      const resposta = await como('mecanico').patch(
        `/manutencoes/${ids.manutencao}/iniciar`,
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados).toMatchObject({
        status: 'EM_ANDAMENTO',
        mecanico: { nome: 'Marcos Pereira' },
      });

      const livres = await como('operador').get(
        `/rotas/disponiveis?data=${hoje}`,
      );
      expect(livres.body.dados.veiculos.map((v: any) => v.placa)).not.toContain(
        'AWX5167',
      );
    });

    it('não conclui sem nenhum serviço lançado (422)', async () => {
      const resposta = await como('mecanico').patch(
        `/manutencoes/${ids.manutencao}/concluir`,
        {},
      );
      expect(resposta.status).toBe(422);
    });

    it('o mecânico registra os serviços e o custo soma sozinho', async () => {
      await como('mecanico').post(`/manutencoes/${ids.manutencao}/servicos`, {
        descricao: 'Troca do kit de embreagem',
        pecas: 'Kit de embreagem',
        custoPecas: 1250.5,
        custoMaoObra: 300,
      });
      const resposta = await como('mecanico').post(
        `/manutencoes/${ids.manutencao}/servicos`,
        {
          descricao: 'Regulagem do pedal',
          custoPecas: 0,
          custoMaoObra: 80,
        },
      );

      expect(resposta.status).toBe(201);
      expect(resposta.body.dados.custoTotal).toBe(1630.5);
      expect(resposta.body.dados.servicos).toHaveLength(2);
    });

    it('motorista não lança serviço (403)', async () => {
      const resposta = await como('ana').post(
        `/manutencoes/${ids.manutencao}/servicos`,
        {},
      );
      expect(resposta.status).toBe(403);
    });

    it('ao concluir o veículo volta e a próxima preventiva já fica agendada', async () => {
      const resposta = await como('mecanico').patch(
        `/manutencoes/${ids.manutencao}/concluir`,
        {
          observacao: 'Embreagem nova',
          proximoKm: ids.kmVan + 10000,
        },
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados.status).toBe('CONCLUIDA');
      expect((await veiculo('AWX5167')).situacao).toBe('DISPONIVEL');

      const agendadas = await como('gestor').get(
        `/manutencoes?veiculoId=${ids.van}&status=AGENDADA`,
      );
      expect(agendadas.body.dados.itens).toContainEqual(
        expect.objectContaining({
          tipo: 'PREVENTIVA',
          kmPrevisto: ids.kmVan + 10000,
        }),
      );
    });

    it('o histórico do veículo mostra tudo o que foi feito nele', async () => {
      const resposta = await como('gestor').get(
        `/veiculos/${ids.van}/historico`,
      );

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados.totalGasto).toBeGreaterThanOrEqual(1630.5);
      expect(resposta.body.dados.quantidadeServicos).toBeGreaterThanOrEqual(2);
    });
  });

  describe('RF10: alertas de vencimento', () => {
    it('o gestor vê CNH, seguro, licenciamento, documentos e revisões', async () => {
      const resposta = await como('gestor').get('/alertas');
      const { resumo, itens } = resposta.body.dados;
      const situacaoDe = (titulo: string) =>
        itens.find((a: any) => a.titulo === titulo)?.situacao;

      expect(resumo.total).toBe(itens.length);
      expect(situacaoDe('CNH de Eduardo Nunes')).toBe('VENCIDA');
      expect(situacaoDe('CNH de Diego Ramos')).toBe('VENCE_EM_BREVE');
      expect(situacaoDe('Seguro do veículo RHB2C34')).toBe('VENCE_EM_BREVE');
      expect(situacaoDe('Licenciamento do veículo RHC4E56')).toBe('VENCIDA');
      expect(
        situacaoDe('Laudo de opacidade da fumaça do veículo RHA1B23'),
      ).toBe('VENCIDA');

      // vencidos primeiro
      const primeiroAviso = itens.findIndex(
        (a: any) => a.situacao === 'VENCE_EM_BREVE',
      );
      expect(
        itens
          .slice(primeiroAviso)
          .every((a: any) => a.situacao === 'VENCE_EM_BREVE'),
      ).toBe(true);

      // veículo desativado não gera alerta
      expect(itens.some((a: any) => a.titulo.includes('MKT8123'))).toBe(false);
    });

    it('operador não vê os alertas (403)', async () => {
      const resposta = await como('operador').get('/alertas');
      expect(resposta.status).toBe(403);
    });
  });

  describe('RF11: indicadores de desempenho', () => {
    it('o gestor vê os números da frota', async () => {
      const resposta = await como('gestor').get('/indicadores');
      const dados = resposta.body.dados;

      expect(resposta.status).toBe(200);
      expect(dados.frota.ativos).toBe(7);
      expect(dados.frota.emRota).toBe(1); // só o caminhão do Bruno
      expect(dados).toHaveProperty('entregas');
      expect(dados).toHaveProperty('combustivel');
      expect(dados).toHaveProperty('custos');
      expect(dados.graficos.entregasPorDia.length).toBeGreaterThan(0);
    });
  });

  describe('RF12: relatórios', () => {
    it.each(['operacional', 'financeiro', 'produtividade'])(
      'relatório %s em JSON',
      async (nome) => {
        const resposta = await como('gestor').get(`/relatorios/${nome}`);

        expect(resposta.status).toBe(200);
        expect(resposta.body.dados.secoes.length).toBeGreaterThan(0);
      },
    );

    it('relatório em CSV para abrir no Excel', async () => {
      const resposta = await como('gestor')
        .get(
          `/relatorios/financeiro?de=${somarDias(hoje, -30)}&ate=${hoje}&formato=csv`,
        )
        .buffer(true)
        .parse((res, pronto) => {
          const partes: Buffer[] = [];
          res.on('data', (parte: Buffer) => partes.push(parte));
          res.on('end', () => pronto(null, Buffer.concat(partes)));
        });

      expect(resposta.status).toBe(200);
      expect(resposta.headers['content-type']).toBe('text/csv; charset=utf-8');
      expect(resposta.headers['content-disposition']).toContain(
        'relatorio-financeiro-',
      );

      const csv = (resposta.body as Buffer).toString('utf8');
      expect(csv.startsWith('\uFEFFRelatório financeiro')).toBe(true);
      expect(csv).toContain(';');
    });

    it('período maior que um ano é recusado (422)', async () => {
      const resposta = await como('gestor').get(
        `/relatorios/operacional?de=${somarDias(hoje, -400)}&ate=${hoje}`,
      );
      expect(resposta.status).toBe(422);
    });

    it('o operador vê o operacional, mas não o financeiro', async () => {
      expect(
        (await como('operador').get('/relatorios/operacional')).status,
      ).toBe(200);
      expect(
        (await como('operador').get('/relatorios/financeiro')).status,
      ).toBe(403);
    });
  });

  describe('RF13: documentos anexados', () => {
    it('o gestor anexa um PDF ao veículo', async () => {
      const van = await veiculo('AWX5167');
      const resposta = await como('gestor')
        .upload('/documentos')
        .field('tipo', 'LAUDO')
        .field('descricao', 'Laudo de inspeção veicular')
        .field('validade', somarDias(hoje, 90))
        .field('veiculoId', String(van.id))
        .attach('arquivo', PDF, {
          filename: 'laudo-técnico.pdf',
          contentType: 'application/pdf',
        });

      expect(resposta.status).toBe(201);
      expect(resposta.body.dados).toMatchObject({
        tipo: 'LAUDO',
        nomeOriginal: 'laudo-técnico.pdf',
        mimetype: 'application/pdf',
        tamanho: PDF.length,
      });
      ids.documento = resposta.body.dados.id;
    });

    it('o arquivo baixado é igual ao enviado', async () => {
      const resposta = await como('gestor')
        .get(`/documentos/${ids.documento}/arquivo`)
        .buffer(true)
        .parse((res, pronto) => {
          const partes: Buffer[] = [];
          res.on('data', (parte: Buffer) => partes.push(parte));
          res.on('end', () => pronto(null, Buffer.concat(partes)));
        });

      expect(resposta.status).toBe(200);
      expect(resposta.headers['content-type']).toBe('application/pdf');
      expect(Buffer.compare(resposta.body as Buffer, PDF)).toBe(0);
    });

    it('recusa arquivo que não é PDF nem imagem, mesmo com o nome .pdf (400)', async () => {
      const resposta = await como('gestor')
        .upload('/documentos')
        .field('tipo', 'OUTRO')
        .field('veiculoId', String(ids.van))
        .attach('arquivo', Buffer.from('MZ programa'), 'nota.pdf');

      expect(resposta.status).toBe(400);
    });

    it('o documento é do veículo ou do motorista, nunca dos dois (400)', async () => {
      const ana = await motorista('Ana');
      const resposta = await como('gestor')
        .upload('/documentos')
        .field('tipo', 'OUTRO')
        .field('veiculoId', String(ids.van))
        .field('motoristaId', String(ana.id))
        .attach('arquivo', PDF, 'teste.pdf');

      expect(resposta.status).toBe(400);
    });

    it('o motorista não baixa documento de veículo (404)', async () => {
      const resposta = await como('ana').get(
        `/documentos/${ids.documento}/arquivo`,
      );
      expect(resposta.status).toBe(404);
    });

    it('o motorista só vê os documentos dele', async () => {
      const resposta = await como('ana').get('/documentos');
      const itens = resposta.body.dados.itens;

      expect(itens.length).toBeGreaterThan(0);
      expect(
        itens.every((d: any) => d.motorista?.usuario.nome === 'Ana Souza'),
      ).toBe(true);
    });

    it('o gestor apaga o documento (204)', async () => {
      const resposta = await como('gestor').delete(
        `/documentos/${ids.documento}`,
      );
      expect(resposta.status).toBe(204);

      const depois = await como('gestor').get(
        `/documentos/${ids.documento}/arquivo`,
      );
      expect(depois.status).toBe(404);
    });
  });

  describe('Integração com o ERP', () => {
    const chave = () => ({ 'x-chave-integracao': process.env.CHAVE_ERP! });
    const pedido = (codigo: string) => ({
      codigo,
      destinatario: 'Supermercado Oeste',
      endereco: 'Av. Brasil, 500',
      cidade: 'Cascavel',
      latitude: -24.95,
      longitude: -53.45,
      pesoKg: 350,
      prazo: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    });

    it('os pedidos do ERP viram entregas a distribuir', async () => {
      const resposta = await servidor()
        .post('/integracoes/erp/entregas')
        .set(chave())
        .send({ pedidos: [pedido('PED-TESTE-1'), pedido('PED-TESTE-2')] });

      expect(resposta.status).toBe(201);
      expect(resposta.body.dados.importadas).toBe(2);

      const fila = await como('operador').get(
        '/entregas?aDistribuir=true&busca=Supermercado Oeste',
      );
      expect(fila.body.dados.itens).toHaveLength(2);
    });

    it('o mesmo pedido não é importado duas vezes (409)', async () => {
      const resposta = await servidor()
        .post('/integracoes/erp/entregas')
        .set(chave())
        .send({ pedidos: [pedido('PED-TESTE-1')] });
      expect(resposta.status).toBe(409);
    });

    it('chave errada é recusada (401)', async () => {
      const resposta = await servidor()
        .post('/integracoes/erp/entregas')
        .set({ 'x-chave-integracao': 'chave-errada' })
        .send({ pedidos: [pedido('PED-TESTE-3')] });
      expect(resposta.status).toBe(401);
    });

    it('o ERP consulta os custos do período', async () => {
      const resposta = await servidor()
        .get('/integracoes/erp/custos')
        .set(chave());

      expect(resposta.status).toBe(200);
      expect(resposta.body.dados.titulo).toBe('Relatório financeiro');
    });
  });

  // Duas requisições iguais chegando juntas: duplo clique, duas abas abertas
  // ou dois operadores salvando no mesmo instante. Só a primeira pode valer.
  describe('Duas ações ao mesmo tempo', () => {
    async function novaEntrega(destinatario: string) {
      const resposta = await como('operador').post('/entregas', {
        destinatario,
        endereco: 'Rua das Flores, 10',
        cidade: 'Cascavel',
        latitude: -24.9555,
        longitude: -53.4552,
        pesoKg: 100,
        prazo: `${somarDias(hoje, 6)}T17:00`,
      });
      expect(resposta.status).toBe(201);
      return resposta.body.dados.id as number;
    }

    async function rotasDoDia(data: string) {
      const resposta = await como('operador').get(`/rotas?data=${data}`);
      return resposta.body.dados.itens;
    }

    // os status das duas respostas, do menor para o maior
    function statusDe(...respostas: { status: number }[]) {
      return respostas.map((r) => r.status).sort();
    }

    it('a mesma entrega pedida em duas rotas: só uma rota é criada', async () => {
      const dia = somarDias(hoje, 3);
      const entregaId = await novaEntrega('Disputa de entrega');
      const van = await veiculo('AWX5167');
      const carro = await veiculo('RHD6G78');
      const fernanda = await motorista('Fernanda');
      const diego = await motorista('Diego');

      const [a, b] = await Promise.all([
        como('operador').post('/rotas', {
          data: dia,
          centroId: van.centroId,
          veiculoId: van.id,
          motoristaId: fernanda.id,
          entregaIds: [entregaId],
        }),
        como('operador').post('/rotas', {
          data: dia,
          centroId: carro.centroId,
          veiculoId: carro.id,
          motoristaId: diego.id,
          entregaIds: [entregaId],
        }),
      ]);

      const [primeiro, segundo] = statusDe(a, b);
      expect(primeiro).toBe(201);
      expect([409, 422]).toContain(segundo);
      // a rota que perdeu não fica gravada sem entrega
      expect(await rotasDoDia(dia)).toHaveLength(1);
    });

    it('o mesmo veículo pedido em duas rotas no mesmo dia: só uma é criada (409)', async () => {
      const dia = somarDias(hoje, 4);
      const primeira = await novaEntrega('Veículo disputado 1');
      const segunda = await novaEntrega('Veículo disputado 2');
      const van = await veiculo('AWX5167');
      const fernanda = await motorista('Fernanda');
      const diego = await motorista('Diego');

      const [a, b] = await Promise.all([
        como('operador').post('/rotas', {
          data: dia,
          centroId: van.centroId,
          veiculoId: van.id,
          motoristaId: fernanda.id,
          entregaIds: [primeira],
        }),
        como('operador').post('/rotas', {
          data: dia,
          centroId: van.centroId,
          veiculoId: van.id,
          motoristaId: diego.id,
          entregaIds: [segunda],
        }),
      ]);

      expect(statusDe(a, b)).toEqual([201, 409]);
      expect(await rotasDoDia(dia)).toHaveLength(1);
    });

    it('a mesma rota iniciada duas vezes: só uma vale', async () => {
      const carro = await veiculo('RHD6G78');
      const fernanda = await motorista('Fernanda');
      ids.paradaA = await novaEntrega('Parada A');
      ids.paradaB = await novaEntrega('Parada B');
      const planejada = await como('operador').post('/rotas', {
        data: hoje,
        centroId: carro.centroId,
        veiculoId: carro.id,
        motoristaId: fernanda.id,
        entregaIds: [ids.paradaA, ids.paradaB],
      });
      expect(planejada.status).toBe(201);

      const url = `/rotas/${planejada.body.dados.id}/iniciar`;
      const [a, b] = await Promise.all([
        como('fernanda').patch(url, { kmInicial: carro.kmAtual + 1 }),
        como('fernanda').patch(url, { kmInicial: carro.kmAtual + 2 }),
      ]);

      const [primeiro, segundo] = statusDe(a, b);
      expect(primeiro).toBe(200);
      expect([409, 422]).toContain(segundo);
      const depois = await veiculo('RHD6G78');
      expect(depois.situacao).toBe('EM_ROTA');
      // o km gravado é o da chamada que valeu
      const kmQueValeu =
        a.status === 200 ? carro.kmAtual + 1 : carro.kmAtual + 2;
      expect(depois.kmAtual).toBe(kmQueValeu);
    });

    it('a mesma entrega confirmada duas vezes: só uma vale', async () => {
      const url = `/entregas/${ids.paradaA}/registrar`;
      const [a, b] = await Promise.all([
        como('fernanda').patch(url, { observacao: 'primeira' }),
        como('fernanda').patch(url, { observacao: 'segunda' }),
      ]);

      expect(statusDe(a, b)).toEqual([200, 422]);
      const valeu = a.status === 200 ? a : b;
      const entrega = await como('operador').get(`/entregas/${ids.paradaA}`);
      expect(entrega.body.dados.observacao).toBe(valeu.body.dados.observacao);
    });

    it('confirmar e cancelar a mesma entrega juntos: só um vale', async () => {
      const [a, b] = await Promise.all([
        como('fernanda').patch(`/entregas/${ids.paradaB}/registrar`, {}),
        como('fernanda').patch(`/entregas/${ids.paradaB}/cancelar`, {
          motivo: 'Cliente ausente',
        }),
      ]);

      expect(statusDe(a, b)).toEqual([200, 422]);
      const valeu = a.status === 200 ? a : b;
      const entrega = await como('operador').get(`/entregas/${ids.paradaB}`);
      expect(entrega.body.dados.status).toBe(valeu.body.dados.status);
    });

    it('a mesma manutenção iniciada duas vezes: só uma vale', async () => {
      const carreta = await veiculo('BRA3D45');
      const lista = await como('gestor').get(
        `/manutencoes?veiculoId=${carreta.id}&status=AGENDADA`,
      );
      const url = `/manutencoes/${lista.body.dados.itens[0].id}/iniciar`;

      const [a, b] = await Promise.all([
        como('mecanico').patch(url),
        como('mecanico').patch(url),
      ]);

      const [primeiro, segundo] = statusDe(a, b);
      expect(primeiro).toBe(200);
      expect([409, 422]).toContain(segundo);
      expect((await veiculo('BRA3D45')).situacao).toBe('EM_MANUTENCAO');
    });

    it('se algo passar pelo service, o próprio banco recusa a rota repetida', async () => {
      const banco = app.get(DataSource);
      const abertas = "status IN ('PLANEJADA', 'EM_ANDAMENTO')";
      // uma rota aberta, e um motorista e um veículo livres no dia dela
      const [rota] = await banco.query(
        `SELECT * FROM rotas WHERE ${abertas} ORDER BY data DESC LIMIT 1`,
      );
      const [motoristaLivre] = await banco.query(
        `SELECT id FROM motoristas WHERE id NOT IN
          (SELECT motorista_id FROM rotas WHERE data = ? AND ${abertas})`,
        [rota.data],
      );
      const [veiculoLivre] = await banco.query(
        `SELECT id FROM veiculos WHERE id NOT IN
          (SELECT veiculo_id FROM rotas WHERE data = ? AND ${abertas})`,
        [rota.data],
      );

      // grava direto no banco, sem passar pela API
      const gravar = (veiculoId: number, motoristaId: number, status: string) =>
        banco.query(
          `INSERT INTO rotas (data, status, centro_id, veiculo_id, motorista_id, km_previsto)
           VALUES (?, ?, ?, ?, ?, 0)`,
          [rota.data, status, rota.centro_id, veiculoId, motoristaId],
        );

      await expect(
        gravar(rota.veiculo_id, motoristaLivre.id, 'PLANEJADA'),
      ).rejects.toThrow(
        'UNIQUE constraint failed: rotas.veiculo_id, rotas.data',
      );
      await expect(
        gravar(veiculoLivre.id, rota.motorista_id, 'PLANEJADA'),
      ).rejects.toThrow(
        'UNIQUE constraint failed: rotas.motorista_id, rotas.data',
      );

      // rota cancelada não conta: essa o banco aceita (e depois apago)
      await gravar(rota.veiculo_id, rota.motorista_id, 'CANCELADA');
      await banco.query(
        'DELETE FROM rotas WHERE id = (SELECT max(id) FROM rotas)',
      );
    });
  });
});
