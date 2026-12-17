import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { CentrosService } from '../centros/centros.service';
import { HabilitacaoInvalidaExcecao } from '../comum/excecoes/habilitacao-invalida.excecao';
import { IndisponivelExcecao } from '../comum/excecoes/indisponivel.excecao';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { formatarData, hojeLocal, somarDias } from '../comum/utils/datas';
import { EntregasService } from '../entregas/entregas.service';
import { MotoristasService } from '../motoristas/motoristas.service';
import { SituacaoVeiculo } from '../veiculos/veiculo.enums';
import { VeiculosService } from '../veiculos/veiculos.service';
import { CriarRotaDto } from './dto/rota.dto';
import { StatusRota } from './rota.enums';
import { RotasRepository } from './rotas.repository';
import { RotasService } from './rotas.service';

describe('RotasService (RF4)', () => {
  let service: RotasService;
  let rotasRepository: Record<string, jest.Mock>;
  let entregasService: Record<string, jest.Mock>;
  let veiculosService: Record<string, jest.Mock>;
  let motoristasService: Record<string, jest.Mock>;

  const hoje = hojeLocal();

  // centro na linha do equador para a conta do km ficar fácil
  const centro = { id: 1, nome: 'CD Teste', latitude: 0, longitude: 0 };

  let veiculo: Record<string, unknown>;
  let motorista: Record<string, unknown>;

  // duas entregas no mesmo meridiano: 0,1 e 0,2 grau ao norte do centro
  const entregas = [
    { id: 11, latitude: 0.1, longitude: 0, pesoKg: 300 },
    { id: 12, latitude: 0.2, longitude: 0, pesoKg: 200 },
  ];

  const dto: CriarRotaDto = {
    data: hoje,
    centroId: 1,
    veiculoId: 2,
    motoristaId: 3,
    entregaIds: [11, 12],
  };

  beforeEach(async () => {
    veiculo = {
      id: 2,
      placa: 'BRA3D45',
      ativo: true,
      situacao: SituacaoVeiculo.DISPONIVEL,
      categoriaExigida: 'C',
      capacidadeKg: 1000,
      kmAtual: 1000,
    };
    motorista = {
      id: 3,
      usuarioId: 20,
      usuario: { nome: 'Bruno Lima', ativo: true },
      cnhCategoria: 'E',
      cnhValidade: somarDias(hoje, 365),
    };

    rotasRepository = {
      abertasNoDia: jest.fn().mockResolvedValue([]),
      criar: jest.fn().mockResolvedValue({ id: 7 }),
      buscarPorId: jest.fn(),
      atualizar: jest.fn(),
      emAndamentoDoMotorista: jest.fn().mockResolvedValue(null),
    };
    entregasService = {
      buscarParaRota: jest.fn().mockResolvedValue(entregas),
      vincularARota: jest.fn(),
      listarDaRota: jest.fn().mockResolvedValue([]),
      contarPendentes: jest.fn().mockResolvedValue(0),
    };
    veiculosService = {
      buscar: jest.fn(() => Promise.resolve(veiculo)),
      registrarKm: jest.fn(),
      mudarSituacao: jest.fn(),
    };
    motoristasService = {
      buscar: jest.fn(() => Promise.resolve(motorista)),
    };

    const modulo = await Test.createTestingModule({
      providers: [
        RotasService,
        { provide: RotasRepository, useValue: rotasRepository },
        { provide: EntregasService, useValue: entregasService },
        { provide: VeiculosService, useValue: veiculosService },
        { provide: MotoristasService, useValue: motoristasService },
        {
          provide: CentrosService,
          useValue: { buscar: jest.fn().mockResolvedValue(centro) },
        },
        {
          provide: DataSource,
          // a "transação" só roda o que recebe, passando um manager de mentira
          useValue: {
            transaction: jest.fn((trabalho: (m: object) => unknown) =>
              trabalho({}),
            ),
          },
        },
      ],
    }).compile();

    service = modulo.get(RotasService);
  });

  describe('planejar', () => {
    it('cria a rota PLANEJADA com o km previsto de ida e volta', async () => {
      rotasRepository.buscarPorId.mockResolvedValue({ id: 7 });

      await service.planejar(dto);

      // 0,2 grau de latitude dá uns 22,24 km, ida e volta 44,5 km
      expect(rotasRepository.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          status: StatusRota.PLANEJADA,
          kmPrevisto: 44.5,
        }),
        expect.anything(),
      );
      expect(entregasService.vincularARota).toHaveBeenCalledWith(
        7,
        [11, 12],
        expect.anything(),
      );
    });

    it('R1: recusa dia que já passou', async () => {
      await expect(
        service.planejar({ ...dto, data: somarDias(hoje, -1) }),
      ).rejects.toThrow(
        'A rota não pode ser planejada para um dia que já passou.',
      );
    });

    it('R2: recusa veículo em manutenção', async () => {
      veiculo.situacao = SituacaoVeiculo.EM_MANUTENCAO;
      await expect(service.planejar(dto)).rejects.toThrow(
        'O veículo BRA3D45 está em manutenção.',
      );
    });

    it('R3: recusa motorista com CNH de categoria menor', async () => {
      motorista.cnhCategoria = 'B';
      await expect(service.planejar(dto)).rejects.toThrow(
        HabilitacaoInvalidaExcecao,
      );
    });

    it('R3: recusa CNH que vence antes do dia da rota', async () => {
      motorista.cnhValidade = somarDias(hoje, 2);
      await expect(
        service.planejar({ ...dto, data: somarDias(hoje, 5) }),
      ).rejects.toThrow(HabilitacaoInvalidaExcecao);
    });

    it('R4: recusa veículo que já está em outra rota no mesmo dia (409)', async () => {
      rotasRepository.abertasNoDia.mockResolvedValue([
        { id: 4, veiculoId: 2, motoristaId: 99 },
      ]);

      const promessa = service.planejar(dto);
      await expect(promessa).rejects.toThrow(IndisponivelExcecao);
      await expect(promessa).rejects.toThrow(
        `O veículo BRA3D45 já está na rota 4 do dia ${formatarData(hoje)}.`,
      );
    });

    it('R6: recusa carga maior que a capacidade do veículo', async () => {
      veiculo.capacidadeKg = 400;
      await expect(service.planejar(dto)).rejects.toThrow(
        'A carga das entregas (500 kg) passa da capacidade do veículo BRA3D45 (400 kg).',
      );
      expect(rotasRepository.criar).not.toHaveBeenCalled();
    });
  });

  describe('iniciar e concluir', () => {
    const bruno: UsuarioToken = {
      sub: 20,
      email: 'bruno@frotas.com',
      papel: Papel.MOTORISTA,
    };

    function rota(status: StatusRota, data = hoje) {
      return {
        id: 7,
        status,
        data,
        veiculo,
        veiculoId: 2,
        motorista,
        motoristaId: 3,
      };
    }

    it('R9: outro motorista não mexe na rota (404)', async () => {
      rotasRepository.buscarPorId.mockResolvedValue(rota(StatusRota.PLANEJADA));
      const ana = { ...bruno, sub: 21 };

      await expect(
        service.iniciar(7, { kmInicial: 1000 }, ana),
      ).rejects.toThrow(NotFoundException);
    });

    it('R9: ao iniciar o veículo fica EM_ROTA e o km é registrado', async () => {
      rotasRepository.buscarPorId.mockResolvedValue(rota(StatusRota.PLANEJADA));

      await service.iniciar(7, { kmInicial: 1050 }, bruno);

      expect(veiculosService.registrarKm).toHaveBeenCalledWith(
        2,
        1050,
        expect.anything(),
      );
      expect(veiculosService.mudarSituacao).toHaveBeenCalledWith(
        2,
        SituacaoVeiculo.EM_ROTA,
        expect.anything(),
      );
    });

    it('não começa rota de outro dia', async () => {
      const amanha = somarDias(hoje, 1);
      rotasRepository.buscarPorId.mockResolvedValue(
        rota(StatusRota.PLANEJADA, amanha),
      );

      await expect(
        service.iniciar(7, { kmInicial: 1000 }, bruno),
      ).rejects.toThrow(
        `Esta rota é do dia ${formatarData(amanha)} e só pode começar nesse dia.`,
      );
    });

    it('R10: não conclui com entrega pendente', async () => {
      rotasRepository.buscarPorId.mockResolvedValue(
        rota(StatusRota.EM_ANDAMENTO),
      );
      entregasService.contarPendentes.mockResolvedValue(2);

      await expect(
        service.concluir(7, { kmFinal: 1200 }, bruno),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(veiculosService.mudarSituacao).not.toHaveBeenCalled();
    });

    it('R8: só cancela rota PLANEJADA', async () => {
      rotasRepository.buscarPorId.mockResolvedValue(
        rota(StatusRota.EM_ANDAMENTO),
      );

      await expect(service.cancelar(7, 'Chuva forte')).rejects.toThrow(
        'A rota 7 está EM_ANDAMENTO. Só rota PLANEJADA pode ser cancelada.',
      );
    });
  });
});
