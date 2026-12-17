import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DeepPartial,
  EntityManager,
  FindOptionsWhere,
  Like,
  Repository,
} from 'typeorm';
import { Veiculo } from './veiculo.entity';
import { SituacaoVeiculo, TipoVeiculo } from './veiculo.enums';

export interface FiltrosVeiculos {
  busca?: string;
  tipo?: TipoVeiculo;
  situacao?: SituacaoVeiculo;
  ativo?: boolean;
  centroId?: number;
  skip: number;
  take: number;
}

@Injectable()
export class VeiculosRepository {
  constructor(
    @InjectRepository(Veiculo)
    private readonly repositorio: Repository<Veiculo>,
  ) {}

  private repo(manager?: EntityManager): Repository<Veiculo> {
    return manager ? manager.getRepository(Veiculo) : this.repositorio;
  }

  buscarPorId(id: number, manager?: EntityManager): Promise<Veiculo | null> {
    return this.repo(manager).findOneBy({ id });
  }

  buscarPorPlaca(placa: string): Promise<Veiculo | null> {
    return this.repositorio.findOneBy({ placa });
  }

  criar(dados: DeepPartial<Veiculo>): Promise<Veiculo> {
    return this.repositorio.save(this.repositorio.create(dados));
  }

  // update e não save: o veículo vem do banco com o objeto "centro" junto,
  // e no save o centro antigo ganharia do centroId novo
  async atualizar(
    id: number,
    dados: Partial<Veiculo>,
    manager?: EntityManager,
  ): Promise<void> {
    // PATCH com corpo vazio: não tem o que gravar
    if (Object.keys(dados).length === 0) return;
    await this.repo(manager).update(id, dados);
  }

  listar({
    busca,
    tipo,
    situacao,
    ativo,
    centroId,
    skip,
    take,
  }: FiltrosVeiculos) {
    const base: FindOptionsWhere<Veiculo> = {};
    if (tipo) base.tipo = tipo;
    if (situacao) base.situacao = situacao;
    if (ativo !== undefined) base.ativo = ativo;
    if (centroId) base.centroId = centroId;

    // busca na placa OU na marca OU no modelo
    const where = busca
      ? [
          { ...base, placa: Like(`%${busca}%`) },
          { ...base, marca: Like(`%${busca}%`) },
          { ...base, modelo: Like(`%${busca}%`) },
        ]
      : base;

    return this.repositorio.findAndCount({
      where,
      order: { placa: 'ASC' },
      skip,
      take,
    });
  }

  // a frota é pequena, então os alertas e o planejamento usam a lista toda
  listarAtivos(): Promise<Veiculo[]> {
    return this.repositorio.find({
      where: { ativo: true },
      order: { placa: 'ASC' },
    });
  }

  listarTodos(): Promise<Veiculo[]> {
    return this.repositorio.find({ order: { placa: 'ASC' } });
  }
}
