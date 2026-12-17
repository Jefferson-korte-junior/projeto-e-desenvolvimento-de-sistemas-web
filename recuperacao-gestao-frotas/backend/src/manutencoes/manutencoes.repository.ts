import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DeepPartial,
  EntityManager,
  FindOptionsWhere,
  Repository,
} from 'typeorm';
import { Manutencao } from './manutencao.entity';
import { StatusManutencao, TipoManutencao } from './manutencao.enums';
import { Servico } from './servico.entity';

export interface FiltrosManutencoes {
  status?: StatusManutencao;
  tipo?: TipoManutencao;
  veiculoId?: number;
  skip: number;
  take: number;
}

// Cuida das duas tabelas do módulo: manutenções e serviços
@Injectable()
export class ManutencoesRepository {
  constructor(
    @InjectRepository(Manutencao)
    private readonly manutencoes: Repository<Manutencao>,
    @InjectRepository(Servico)
    private readonly servicos: Repository<Servico>,
  ) {}

  private repo(manager?: EntityManager): Repository<Manutencao> {
    return manager ? manager.getRepository(Manutencao) : this.manutencoes;
  }

  // com os serviços na ordem em que foram lançados
  buscarPorId(id: number): Promise<Manutencao | null> {
    return this.manutencoes.findOne({
      where: { id },
      relations: { servicos: true },
      order: { servicos: { id: 'ASC' } },
    });
  }

  criar(
    dados: DeepPartial<Manutencao>,
    manager?: EntityManager,
  ): Promise<Manutencao> {
    const repo = this.repo(manager);
    return repo.save(repo.create(dados));
  }

  async atualizar(
    id: number,
    dados: Partial<Manutencao>,
    manager?: EntityManager,
  ): Promise<void> {
    await this.repo(manager).update(id, dados);
  }

  listar({ status, tipo, veiculoId, skip, take }: FiltrosManutencoes) {
    const where: FindOptionsWhere<Manutencao> = {};
    if (status) where.status = status;
    if (tipo) where.tipo = tipo;
    if (veiculoId) where.veiculoId = veiculoId;

    return this.manutencoes.findAndCount({
      where,
      order: { id: 'DESC' },
      skip,
      take,
    });
  }

  // histórico completo de um veículo (RF9)
  listarDoVeiculo(veiculoId: number): Promise<Manutencao[]> {
    return this.manutencoes.find({
      where: { veiculoId },
      relations: { servicos: true },
      order: { id: 'DESC', servicos: { id: 'ASC' } },
    });
  }

  // usadas pelos alertas de revisão (RF10)
  preventivasAgendadas(): Promise<Manutencao[]> {
    return this.manutencoes.find({
      where: {
        tipo: TipoManutencao.PREVENTIVA,
        status: StatusManutencao.AGENDADA,
      },
      order: { id: 'ASC' },
    });
  }

  emAndamentoDoVeiculo(veiculoId: number): Promise<Manutencao | null> {
    return this.manutencoes.findOneBy({
      veiculoId,
      status: StatusManutencao.EM_ANDAMENTO,
    });
  }

  criarServico(
    dados: DeepPartial<Servico>,
    manager: EntityManager,
  ): Promise<Servico> {
    const repo = manager.getRepository(Servico);
    return repo.save(repo.create(dados));
  }

  contarServicos(manutencaoId: number): Promise<number> {
    return this.servicos.countBy({ manutencaoId });
  }

  // soma peças + mão de obra de todos os serviços da manutenção
  async somarServicos(
    manutencaoId: number,
    manager: EntityManager,
  ): Promise<number> {
    const resultado = await manager
      .getRepository(Servico)
      .createQueryBuilder('servico')
      .select(
        'COALESCE(SUM(servico.custoPecas + servico.custoMaoObra), 0)',
        'total',
      )
      .where('servico.manutencaoId = :manutencaoId', { manutencaoId })
      .getRawOne<{ total: number }>();
    return Number(resultado?.total ?? 0);
  }
}
