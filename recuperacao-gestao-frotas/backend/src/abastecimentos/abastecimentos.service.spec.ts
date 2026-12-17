import { UnprocessableEntityException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { MotoristasService } from '../motoristas/motoristas.service';
import { RotasService } from '../rotas/rotas.service';
import { VeiculosService } from '../veiculos/veiculos.service';
import { Combustivel } from './abastecimento.entity';
import { AbastecimentosRepository } from './abastecimentos.repository';
import { AbastecimentosService } from './abastecimentos.service';
import { RegistrarAbastecimentoDto } from './dto/abastecimento.dto';

describe('AbastecimentosService (RF7)', () => {
  let service: AbastecimentosService;
  let repositorio: Record<string, jest.Mock>;
  let rotasService: Record<string, jest.Mock>;
  let veiculosService: Record<string, jest.Mock>;

  const ana: UsuarioToken = {
    sub: 10,
    email: 'ana@frotas.com',
    papel: Papel.MOTORISTA,
  };

  const dto: RegistrarAbastecimentoDto = {
    combustivel: Combustivel.DIESEL,
    litros: 150,
    valorTotal: 899.4,
    kmOdometro: 154100,
    posto: 'Posto Trevo',
  };

  beforeEach(async () => {
    repositorio = {
      criar: jest.fn().mockResolvedValue({ id: 30 }),
      buscarPorId: jest.fn().mockResolvedValue({ id: 30 }),
    };
    rotasService = {
      emAndamentoDoMotorista: jest
        .fn()
        .mockResolvedValue({ id: 15, veiculoId: 1 }),
    };
    veiculosService = { registrarKm: jest.fn() };

    const modulo = await Test.createTestingModule({
      providers: [
        AbastecimentosService,
        { provide: AbastecimentosRepository, useValue: repositorio },
        { provide: RotasService, useValue: rotasService },
        { provide: VeiculosService, useValue: veiculosService },
        {
          provide: MotoristasService,
          useValue: {
            buscarPorUsuario: jest.fn().mockResolvedValue({ id: 5 }),
          },
        },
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

    service = modulo.get(AbastecimentosService);
  });

  it('grava no veículo da rota e calcula o preço por litro', async () => {
    await service.registrar(dto, ana);

    expect(veiculosService.registrarKm).toHaveBeenCalledWith(
      1,
      154100,
      expect.anything(),
    );
    expect(repositorio.criar).toHaveBeenCalledWith(
      expect.objectContaining({
        veiculoId: 1,
        motoristaId: 5,
        rotaId: 15,
        precoLitro: 5.996, // 899,40 / 150 litros
      }),
      expect.anything(),
    );
  });

  it('não registra fora de viagem', async () => {
    rotasService.emAndamentoDoMotorista.mockResolvedValue(null);

    await expect(service.registrar(dto, ana)).rejects.toThrow(
      'O abastecimento só pode ser registrado durante uma viagem (com a rota em andamento).',
    );
  });

  it('não grava nada quando o km é menor que o do veículo', async () => {
    veiculosService.registrarKm.mockRejectedValue(
      new UnprocessableEntityException(
        'O km informado (100) é menor que o km atual do veículo.',
      ),
    );

    await expect(
      service.registrar({ ...dto, kmOdometro: 100 }, ana),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(repositorio.criar).not.toHaveBeenCalled();
  });
});
