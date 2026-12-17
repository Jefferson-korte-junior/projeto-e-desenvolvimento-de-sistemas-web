import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, EntityManager, In, Repository } from 'typeorm';
import { Entrega } from './entrega.entity';
import { StatusEntrega } from './entrega.enums';

export interface FiltrosEntregas {
  status?: StatusEntrega;
  aDistribuir?: boolean;
  emAtraso?: boolean;
  rotaId?: number;
  busca?: string;
  skip: number;
  take: number;
}

// quantas entregas de cada status uma rota tem
export interface ResumoEntregas {
  total: number;
  pendentes: number;
  concluidas: number;
  atrasadas: number;
  canceladas: number;
}

@Injectable()
export class EntregasRepository {
  constructor(
    @InjectRepository(Entrega)
    private readonly repositorio: Repository<Entrega>,
  ) {}

  private repo(manager?: EntityManager): Repository<Entrega> {
    return manager ? manager.getRepository(Entrega) : this.repositorio;
  }

  buscarPorId(id: number): Promise<Entrega | null> {
    return this.repositorio.findOneBy({ id });
  }

  // traz junto a rota e o motorista dela, para saber se o motorista
  // logado é o dono da entrega e se a rota está em andamento
  buscarComRota(id: number): Promise<Entrega | null> {
    return this.repositorio
      .createQueryBuilder('entrega')
      .leftJoinAndSelect('entrega.rota', 'rota')
      .leftJoinAndSelect('rota.motorista', 'motorista')
      .where('entrega.id = :id', { id })
      .getOne();
  }

  buscarPorIds(ids: number[]): Promise<Entrega[]> {
    return this.repositorio.findBy({ id: In(ids) });
  }

  buscarPorCodigos(codigos: string[]): Promise<Entrega[]> {
    return this.repositorio.findBy({ codigoExterno: In(codigos) });
  }

  criar(
    dados: DeepPartial<Entrega>,
    manager?: EntityManager,
  ): Promise<Entrega> {
    const repo = this.repo(manager);
    return repo.save(repo.create(dados));
  }

  async atualizar(
    id: number,
    dados: Partial<Entrega>,
    manager?: EntityManager,
  ): Promise<void> {
    await this.repo(manager).update(id, dados);
  }

  // coloca as entregas na rota, na ordem em que vieram (1, 2, 3...)
  async vincularARota(
    rotaId: number,
    ids: number[],
    manager: EntityManager,
  ): Promise<void> {
    for (const [indice, id] of ids.entries()) {
      await this.repo(manager).update(id, { rotaId, ordem: indice + 1 });
    }
  }

  // rota cancelada: as pendentes voltam para a fila "a distribuir"
  async desvincularPendentes(
    rotaId: number,
    manager: EntityManager,
  ): Promise<void> {
    await this.repo(manager).update(
      { rotaId, status: StatusEntrega.PENDENTE },
      { rotaId: null, ordem: null },
    );
  }

  listarDaRota(rotaId: number): Promise<Entrega[]> {
    return this.repositorio.find({
      where: { rotaId },
      order: { ordem: 'ASC' },
    });
  }

  contarPendentes(rotaId: number): Promise<number> {
    return this.repositorio.count({
      where: { rotaId, status: StatusEntrega.PENDENTE },
    });
  }

  // um GROUP BY só para montar o resumo de várias rotas de uma vez
  async resumoPorRota(rotaIds: number[]): Promise<Map<number, ResumoEntregas>> {
    const resumos = new Map<number, ResumoEntregas>();
    if (rotaIds.length === 0) return resumos;

    const linhas = await this.repositorio
      .createQueryBuilder('entrega')
      .select('entrega.rotaId', 'rotaId')
      .addSelect('entrega.status', 'status')
      .addSelect('COUNT(*)', 'quantidade')
      .where('entrega.rotaId IN (:...rotaIds)', { rotaIds })
      .groupBy('entrega.rotaId')
      .addGroupBy('entrega.status')
      .getRawMany<{
        rotaId: number;
        status: StatusEntrega;
        quantidade: number;
      }>();

    for (const id of rotaIds) {
      resumos.set(id, {
        total: 0,
        pendentes: 0,
        concluidas: 0,
        atrasadas: 0,
        canceladas: 0,
      });
    }

    const campo: Record<StatusEntrega, keyof ResumoEntregas> = {
      PENDENTE: 'pendentes',
      CONCLUIDA: 'concluidas',
      ATRASADA: 'atrasadas',
      CANCELADA: 'canceladas',
    };

    for (const linha of linhas) {
      const resumo = resumos.get(Number(linha.rotaId))!;
      const quantidade = Number(linha.quantidade);
      resumo[campo[linha.status]] += quantidade;
      resumo.total += quantidade;
    }
    return resumos;
  }

  listar(filtros: FiltrosEntregas) {
    const consulta = this.repositorio
      .createQueryBuilder('entrega')
      .orderBy('entrega.prazo', 'ASC')
      .addOrderBy('entrega.id', 'ASC')
      .offset(filtros.skip)
      .limit(filtros.take);

    if (filtros.status) {
      consulta.andWhere('entrega.status = :status', { status: filtros.status });
    }
    if (filtros.aDistribuir) {
      consulta.andWhere(
        'entrega.rotaId IS NULL AND entrega.status = :pendente',
        {
          pendente: StatusEntrega.PENDENTE,
        },
      );
    }
    if (filtros.emAtraso) {
      consulta.andWhere(
        'entrega.status = :pendente AND entrega.prazo < :agora',
        {
          pendente: StatusEntrega.PENDENTE,
          agora: new Date(),
        },
      );
    }
    if (filtros.rotaId) {
      consulta.andWhere('entrega.rotaId = :rotaId', { rotaId: filtros.rotaId });
    }
    if (filtros.busca) {
      consulta.andWhere(
        '(entrega.destinatario LIKE :busca OR entrega.cidade LIKE :busca OR entrega.codigoExterno LIKE :busca)',
        { busca: `%${filtros.busca}%` },
      );
    }

    return consulta.getManyAndCount();
  }
}
