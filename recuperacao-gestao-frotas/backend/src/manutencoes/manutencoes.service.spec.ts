import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { IndisponivelExcecao } from '../comum/excecoes/indisponivel.excecao';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { hojeLocal, somarDias } from '../comum/utils/datas';
import { SituacaoVeiculo } from '../veiculos/veiculo.enums';
import { VeiculosService } from '../veiculos/veiculos.service';
import { StatusManutencao, TipoManutencao } from './manutencao.enums';
import { ManutencoesRepository } from './manutencoes.repository';
import { ManutencoesService } from './manutencoes.service';

describe('ManutencoesService (RF8 e RF9)', () => {
  let service: ManutencoesService;
  let repositorio: Record<string, jest.Mock>;
  let veiculosService: Record<string, jest.Mock>;

  const marcos: UsuarioToken = {
    sub: 4,
    email: 'mecanico@frotas.com',
    papel: Papel.MECANICO,
  };
  const veiculo = {
    id: 1,
    placa: 'RHA1B23',
    kmAtual: 150000,
    situacao: SituacaoVeiculo.DISPONIVEL,
  };

  function manutencao(
    status: StatusManutencao,
    situacaoVeiculo = SituacaoVeiculo.DISPONIVEL,
  ) {
    return {
      id: 9,
      status,
      tipo: TipoManutencao.PREVENTIVA,
      descricao: 'Revisão dos 150 mil km',
      veiculoId: 1,
      veiculo: { ...veiculo, situacao: situacaoVeiculo },
      observacao: null,
    };
  }

  beforeEach(async () => {
    repositorio = {
      buscarPorId: jest.fn(),
      criar: jest.fn().mockResolvedValue({ id: 9 }),
      atualizar: jest.fn(),
      contarServicos: jest.fn().mockResolvedValue(1),
    };
    veiculosService = {
      buscar: jest.fn().mockResolvedValue(veiculo),
      mudarSituacao: jest.fn(),
    };

    const modulo = await Test.createTestingModule({
      providers: [
        ManutencoesService,
        { provide: ManutencoesRepository, useValue: repositorio },
        { provide: VeiculosService, useValue: veiculosService },
        {
          provide: DataSource,
          useValue: {
            transaction: jest.fn((trabalho: (m: object) => unknown) =>
              trabalho({}),
            ),
          },
        },
      ],
    }).compile();

    service = modulo.get(ManutencoesService);
  });

  describe('criar', () => {
    it('preventiva sem data e sem km é recusada', async () => {
      await expect(
        service.criar({
          veiculoId: 1,
          tipo: TipoManutencao.PREVENTIVA,
          descricao: 'Revisão',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('km previsto precisa ser maior que o km atual', async () => {
      await expect(
        service.criar({
          veiculoId: 1,
          tipo: TipoManutencao.PREVENTIVA,
          descricao: 'Revisão',
          kmPrevisto: 149000,
        }),
      ).rejects.toThrow(
        'O km previsto precisa ser maior que o km atual do veículo RHA1B23 (150000).',
      );
    });

    it('corretiva entra AGENDADA mesmo sem previsão', async () => {
      repositorio.buscarPorId.mockResolvedValue(
        manutencao(StatusManutencao.AGENDADA),
      );

      await service.criar({
        veiculoId: 1,
        tipo: TipoManutencao.CORRETIVA,
        descricao: 'Barulho no freio',
      });

      expect(repositorio.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          status: StatusManutencao.AGENDADA,
          custoTotal: 0,
        }),
      );
    });
  });

  describe('iniciar', () => {
    it('veículo vai para EM_MANUTENCAO e o mecânico fica registrado', async () => {
      repositorio.buscarPorId.mockResolvedValue(
        manutencao(StatusManutencao.AGENDADA),
      );

      await service.iniciar(9, marcos);

      expect(repositorio.atualizar).toHaveBeenCalledWith(
        9,
        expect.objectContaining({
          status: StatusManutencao.EM_ANDAMENTO,
          mecanicoId: 4,
        }),
        expect.anything(),
      );
      expect(veiculosService.mudarSituacao).toHaveBeenCalledWith(
        1,
        SituacaoVeiculo.EM_MANUTENCAO,
        expect.anything(),
      );
    });

    it('não começa com o veículo em rota', async () => {
      repositorio.buscarPorId.mockResolvedValue(
        manutencao(StatusManutencao.AGENDADA, SituacaoVeiculo.EM_ROTA),
      );

      await expect(service.iniciar(9, marcos)).rejects.toThrow(
        'O veículo RHA1B23 está em rota. Espere ele voltar para começar a manutenção.',
      );
    });

    it('não começa com o veículo já em outra manutenção (409)', async () => {
      repositorio.buscarPorId.mockResolvedValue(
        manutencao(StatusManutencao.AGENDADA, SituacaoVeiculo.EM_MANUTENCAO),
      );

      await expect(service.iniciar(9, marcos)).rejects.toThrow(
        IndisponivelExcecao,
      );
    });
  });

  describe('concluir', () => {
    it('não conclui sem nenhum serviço lançado', async () => {
      repositorio.buscarPorId.mockResolvedValue(
        manutencao(StatusManutencao.EM_ANDAMENTO),
      );
      repositorio.contarServicos.mockResolvedValue(0);

      await expect(service.concluir(9, {})).rejects.toThrow(
        'Lance pelo menos um serviço antes de concluir a manutenção.',
      );
    });

    it('libera o veículo e já agenda a próxima revisão', async () => {
      repositorio.buscarPorId.mockResolvedValue(
        manutencao(StatusManutencao.EM_ANDAMENTO),
      );
      const daquiSeisMeses = somarDias(hojeLocal(), 180);

      await service.concluir(9, {
        proximaData: daquiSeisMeses,
        proximoKm: 170000,
      });

      expect(veiculosService.mudarSituacao).toHaveBeenCalledWith(
        1,
        SituacaoVeiculo.DISPONIVEL,
        expect.anything(),
      );
      expect(repositorio.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: TipoManutencao.PREVENTIVA,
          status: StatusManutencao.AGENDADA,
          descricao: 'Revisão dos 150 mil km',
          dataPrevista: daquiSeisMeses,
          kmPrevisto: 170000,
        }),
        expect.anything(),
      );
    });

    it('não conclui o que nem começou', async () => {
      repositorio.buscarPorId.mockResolvedValue(
        manutencao(StatusManutencao.AGENDADA),
      );

      await expect(service.concluir(9, {})).rejects.toThrow(
        'A manutenção 9 está AGENDADA. Só manutenção EM_ANDAMENTO pode ser concluída.',
      );
    });
  });
});
