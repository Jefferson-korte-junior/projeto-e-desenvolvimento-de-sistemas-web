import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { TransicaoInvalidaExcecao } from '../comum/excecoes/transicao-invalida.excecao';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { StatusRota } from '../rotas/rota.enums';
import { Entrega } from './entrega.entity';
import { StatusEntrega } from './entrega.enums';
import { EntregasRepository } from './entregas.repository';
import { EntregasService, PedidoImportado } from './entregas.service';

describe('EntregasService (RF6)', () => {
  let service: EntregasService;
  let repositorio: Record<string, jest.Mock>;

  const ana: UsuarioToken = {
    sub: 10,
    email: 'ana@frotas.com',
    papel: Papel.MOTORISTA,
  };
  const umaHora = 60 * 60 * 1000;

  // entrega pendente na rota da Ana
  function entrega(prazo: Date, statusRota = StatusRota.EM_ANDAMENTO) {
    return {
      id: 1,
      status: StatusEntrega.PENDENTE,
      prazo,
      rota: { status: statusRota, motorista: { usuarioId: ana.sub } },
    } as Entrega;
  }

  beforeEach(async () => {
    repositorio = {
      buscarComRota: jest.fn(),
      buscarPorId: jest.fn().mockResolvedValue({ id: 1 }),
      buscarPorCodigos: jest.fn().mockResolvedValue([]),
      atualizar: jest.fn(),
      criar: jest.fn(),
    };

    const modulo = await Test.createTestingModule({
      providers: [
        EntregasService,
        { provide: EntregasRepository, useValue: repositorio },
        { provide: DataSource, useValue: {} },
      ],
    }).compile();

    service = modulo.get(EntregasService);
  });

  describe('registrar', () => {
    it('fica CONCLUIDA quando o motorista registra dentro do prazo', async () => {
      repositorio.buscarComRota.mockResolvedValue(
        entrega(new Date(Date.now() + umaHora)),
      );

      await service.registrar(1, {}, ana);

      expect(repositorio.atualizar).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ status: StatusEntrega.CONCLUIDA }),
      );
    });

    it('fica ATRASADA quando o prazo já passou (o servidor decide)', async () => {
      repositorio.buscarComRota.mockResolvedValue(
        entrega(new Date(Date.now() - umaHora)),
      );

      await service.registrar(
        1,
        { observacao: 'Cliente pediu outro horário' },
        ana,
      );

      expect(repositorio.atualizar).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          status: StatusEntrega.ATRASADA,
          observacao: 'Cliente pediu outro horário',
        }),
      );
    });

    it('entrega da rota de outro motorista responde 404', async () => {
      repositorio.buscarComRota.mockResolvedValue(entrega(new Date()));
      const bruno = { ...ana, sub: 11 };

      await expect(service.registrar(1, {}, bruno)).rejects.toThrow(
        NotFoundException,
      );
      expect(repositorio.atualizar).not.toHaveBeenCalled();
    });

    it('não registra com a rota ainda planejada', async () => {
      repositorio.buscarComRota.mockResolvedValue(
        entrega(new Date(Date.now() + umaHora), StatusRota.PLANEJADA),
      );

      await expect(service.registrar(1, {}, ana)).rejects.toThrow(
        TransicaoInvalidaExcecao,
      );
    });

    it('não registra de novo uma entrega já finalizada', async () => {
      const jaConcluida = entrega(new Date(Date.now() + umaHora));
      jaConcluida.status = StatusEntrega.CONCLUIDA;
      repositorio.buscarComRota.mockResolvedValue(jaConcluida);

      await expect(service.registrar(1, {}, ana)).rejects.toThrow(
        'A entrega 1 já foi finalizada (CONCLUIDA).',
      );
    });
  });

  describe('cancelar', () => {
    it('o operador cancela qualquer entrega pendente, guardando o motivo', async () => {
      repositorio.buscarComRota.mockResolvedValue(
        entrega(new Date(), StatusRota.PLANEJADA),
      );
      const juliana: UsuarioToken = {
        sub: 3,
        email: 'operador@frotas.com',
        papel: Papel.OPERADOR,
      };

      await service.cancelar(1, 'Cliente desistiu da compra', juliana);

      expect(repositorio.atualizar).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          status: StatusEntrega.CANCELADA,
          motivoCancelamento: 'Cliente desistiu da compra',
        }),
      );
    });
  });

  describe('criar e importar do ERP', () => {
    const pedido = (codigo: string): PedidoImportado => ({
      codigo,
      destinatario: 'Mercado Bom Preço',
      endereco: 'Rua Paraná, 100',
      cidade: 'Toledo',
      latitude: -24.72,
      longitude: -53.74,
      prazo: new Date(Date.now() + 24 * umaHora).toISOString(),
    });

    it('recusa prazo no passado', async () => {
      const atrasado = { ...pedido('X'), prazo: '2020-01-01T10:00:00Z' };
      await expect(service.criar(atrasado)).rejects.toThrow(
        'O prazo precisa ser no futuro.',
      );
    });

    it('recusa o mesmo pedido duas vezes no mesmo envio', async () => {
      await expect(
        service.importar([pedido('PED-1'), pedido('PED-1')]),
      ).rejects.toThrow(BadRequestException);
    });

    it('recusa pedido que já foi importado antes', async () => {
      repositorio.buscarPorCodigos.mockResolvedValue([
        { codigoExterno: 'PED-1' },
      ]);

      await expect(service.importar([pedido('PED-1')])).rejects.toThrow(
        new ConflictException('Pedidos que já foram importados: PED-1.'),
      );
    });
  });
});
