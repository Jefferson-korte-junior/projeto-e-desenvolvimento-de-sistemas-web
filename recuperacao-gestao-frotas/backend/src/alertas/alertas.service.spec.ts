import { Test } from '@nestjs/testing';
import { SituacaoValidade } from '../comum/tipos/situacao-validade.enum';
import { hojeLocal, somarDias } from '../comum/utils/datas';
import { DocumentosService } from '../documentos/documentos.service';
import { ManutencoesService } from '../manutencoes/manutencoes.service';
import { MotoristasService } from '../motoristas/motoristas.service';
import { VeiculosService } from '../veiculos/veiculos.service';
import { CategoriaAlerta } from './alerta';
import { AlertasService } from './alertas.service';

describe('AlertasService (RF10)', () => {
  const hoje = hojeLocal();

  const motoristas = [
    {
      id: 1,
      usuario: { nome: 'Diego Ramos' },
      cnhValidade: somarDias(hoje, 12),
    },
    {
      id: 2,
      usuario: { nome: 'Eduardo Souza' },
      cnhValidade: somarDias(hoje, -5),
    },
    {
      id: 3,
      usuario: { nome: 'Bruno Lima' },
      cnhValidade: somarDias(hoje, 700),
    },
  ];

  const veiculos = [
    {
      id: 1,
      placa: 'RHA1B23',
      seguroValidade: somarDias(hoje, 3),
      licenciamentoValidade: somarDias(hoje, 200),
    },
  ];

  const documentos = [
    {
      id: 1,
      tipo: 'LAUDO',
      descricao: 'Laudo de opacidade da fumaça',
      validade: somarDias(hoje, -2),
      veiculo: { placa: 'RHA1B23', ativo: true },
      veiculoId: 1,
      motoristaId: null,
    },
    {
      // veículo desativado: não deve aparecer
      id: 2,
      tipo: 'OUTRO',
      descricao: null,
      validade: somarDias(hoje, 10),
      veiculo: { placa: 'MKT8123', ativo: false },
      veiculoId: 8,
      motoristaId: null,
    },
  ];

  const revisoes = [
    {
      id: 5,
      descricao: 'Troca de óleo',
      dataPrevista: null,
      kmPrevisto: 154500,
      veiculoId: 1,
      veiculo: { placa: 'RHA1B23', ativo: true, kmAtual: 154000 },
    },
  ];

  let service: AlertasService;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      providers: [
        AlertasService,
        {
          provide: MotoristasService,
          useValue: { listarAtivos: () => Promise.resolve(motoristas) },
        },
        {
          provide: VeiculosService,
          useValue: { listarAtivos: () => Promise.resolve(veiculos) },
        },
        {
          provide: DocumentosService,
          useValue: { comValidade: () => Promise.resolve(documentos) },
        },
        {
          provide: ManutencoesService,
          useValue: { preventivasAgendadas: () => Promise.resolve(revisoes) },
        },
      ],
    }).compile();

    service = modulo.get(AlertasService);
  });

  it('lista os vencidos primeiro e depois o que vence mais cedo', async () => {
    const { resumo, itens } = await service.listar();

    expect(resumo).toEqual({ total: 5, vencidos: 2, venceEmBreve: 3 });
    expect(itens.map((alerta) => alerta.titulo)).toEqual([
      'CNH de Eduardo Souza',
      'Laudo de opacidade da fumaça do veículo RHA1B23',
      'Revisão do veículo RHA1B23: Troca de óleo',
      'Seguro do veículo RHA1B23',
      'CNH de Diego Ramos',
    ]);
  });

  it('o que vence daqui a mais de 30 dias não gera alerta', async () => {
    const { itens } = await service.listar();

    expect(itens.find((a) => a.titulo === 'CNH de Bruno Lima')).toBeUndefined();
    expect(
      itens.find((a) => a.categoria === CategoriaAlerta.LICENCIAMENTO),
    ).toBeUndefined();
  });

  it('documento de veículo desativado não gera alerta', async () => {
    const { itens } = await service.listar();
    expect(itens.find((a) => a.documentoId === 2)).toBeUndefined();
  });

  it('revisão avisa pelo km quando faltam 1000 km ou menos', async () => {
    const { itens } = await service.listar();
    const revisao = itens.find((a) => a.categoria === CategoriaAlerta.REVISAO)!;

    expect(revisao.situacao).toBe(SituacaoValidade.VENCE_EM_BREVE);
    expect(revisao.kmRestantes).toBe(500);
    expect(revisao.detalhe).toBe('Faltam 500 km (prevista aos 154.500 km)');
  });

  it('o texto do detalhe diz quantos dias faltam ou passaram', async () => {
    const { itens } = await service.listar();
    const eduardo = itens.find((a) => a.titulo === 'CNH de Eduardo Souza')!;
    const diego = itens.find((a) => a.titulo === 'CNH de Diego Ramos')!;

    expect(eduardo.detalhe).toMatch(
      /^Venceu há 5 dias \(\d{2}\/\d{2}\/\d{4}\)$/,
    );
    expect(diego.detalhe).toMatch(/^Vence em 12 dias \(\d{2}\/\d{2}\/\d{4}\)$/);
  });
});
