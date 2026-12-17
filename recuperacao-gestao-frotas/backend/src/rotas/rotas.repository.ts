import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DeepPartial,
  EntityManager,
  FindOptionsWhere,
  In,
  Repository,
} from 'typeorm';
import { Rota } from './rota.entity';
import { STATUS_ABERTOS, StatusRota } from './rota.enums';

export interface FiltrosRotas {
  status?: StatusRota;
  data?: string;
  veiculoId?: number;
  motoristaId?: number;
  skip: number;
  take: number;
}

// O centro, o veículo e o motorista vêm junto sozinhos (eager na entidade)
@Injectable()
export class RotasRepository {
  constructor(
    @InjectRepository(Rota)
    private readonly repositorio: Repository<Rota>,
  ) {}

  private repo(manager?: EntityManager): Repository<Rota> {
    return manager ? manager.getRepository(Rota) : this.repositorio;
  }

  buscarPorId(id: number): Promise<Rota | null> {
    return this.repositorio.findOneBy({ id });
  }

  criar(dados: DeepPartial<Rota>, manager: EntityManager): Promise<Rota> {
    const repo = this.repo(manager);
    return repo.save(repo.create(dados));
  }

  async atualizar(
    id: number,
    dados: Partial<Rota>,
    manager?: EntityManager,
  ): Promise<void> {
    await this.repo(manager).update(id, dados);
  }

  listar({ status, data, veiculoId, motoristaId, skip, take }: FiltrosRotas) {
    const where: FindOptionsWhere<Rota> = {};
    if (status) where.status = status;
    if (data) where.data = data;
    if (veiculoId) where.veiculoId = veiculoId;
    if (motoristaId) where.motoristaId = motoristaId;

    return this.repositorio.findAndCount({
      where,
      order: { data: 'DESC', id: 'DESC' },
      skip,
      take,
    });
  }

  // rotas que ainda ocupam veículo e motorista naquele dia
  abertasNoDia(data: string): Promise<Rota[]> {
    return this.repositorio.find({
      where: { data, status: In(STATUS_ABERTOS) },
    });
  }

  emAndamentoDoMotorista(motoristaId: number): Promise<Rota | null> {
    return this.repositorio.findOneBy({
      motoristaId,
      status: StatusRota.EM_ANDAMENTO,
    });
  }

  emAndamentoDoVeiculo(veiculoId: number): Promise<Rota | null> {
    return this.repositorio.findOneBy({
      veiculoId,
      status: StatusRota.EM_ANDAMENTO,
    });
  }

  listarEmAndamento(): Promise<Rota[]> {
    return this.repositorio.find({
      where: { status: StatusRota.EM_ANDAMENTO },
      order: { id: 'ASC' },
    });
  }
}
