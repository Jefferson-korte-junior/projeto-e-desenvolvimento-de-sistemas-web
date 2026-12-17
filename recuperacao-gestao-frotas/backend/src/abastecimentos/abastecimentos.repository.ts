import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DeepPartial,
  EntityManager,
  FindOptionsWhere,
  Raw,
  Repository,
} from 'typeorm';
import { Abastecimento } from './abastecimento.entity';

export interface FiltrosAbastecimentos {
  veiculoId?: number;
  motoristaId?: number;
  de?: string;
  ate?: string;
  skip: number;
  take: number;
}

@Injectable()
export class AbastecimentosRepository {
  constructor(
    @InjectRepository(Abastecimento)
    private readonly repositorio: Repository<Abastecimento>,
  ) {}

  buscarPorId(id: number): Promise<Abastecimento | null> {
    return this.repositorio.findOneBy({ id });
  }

  criar(
    dados: DeepPartial<Abastecimento>,
    manager: EntityManager,
  ): Promise<Abastecimento> {
    const repo = manager.getRepository(Abastecimento);
    return repo.save(repo.create(dados));
  }

  listar({
    veiculoId,
    motoristaId,
    de,
    ate,
    skip,
    take,
  }: FiltrosAbastecimentos) {
    const where: FindOptionsWhere<Abastecimento> = {};
    if (veiculoId) where.veiculoId = veiculoId;
    if (motoristaId) where.motoristaId = motoristaId;

    // a hora fica em UTC no banco: o "localtime" passa para o fuso do servidor
    if (de || ate) {
      where.registradoEm = Raw(
        (coluna) => `date(${coluna}, 'localtime') BETWEEN :de AND :ate`,
        { de: de ?? '0000-01-01', ate: ate ?? '9999-12-31' },
      );
    }

    return this.repositorio.findAndCount({
      where,
      order: { registradoEm: 'DESC', id: 'DESC' },
      skip,
      take,
    });
  }
}
