import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, Repository } from 'typeorm';
import { Posicao } from './posicao.entity';

@Injectable()
export class RastreamentoRepository {
  constructor(
    @InjectRepository(Posicao)
    private readonly repositorio: Repository<Posicao>,
  ) {}

  criar(dados: DeepPartial<Posicao>): Promise<Posicao> {
    return this.repositorio.save(this.repositorio.create(dados));
  }

  // a última posição de cada veículo (a de maior id, que é a mais nova)
  ultimasPosicoes(): Promise<Posicao[]> {
    return this.repositorio
      .createQueryBuilder('posicao')
      .where(
        'posicao.id IN (SELECT MAX(p.id) FROM posicoes p GROUP BY p.veiculo_id)',
      )
      .getMany();
  }

  ultimaDoVeiculo(veiculoId: number): Promise<Posicao | null> {
    return this.repositorio.findOne({
      where: { veiculoId },
      order: { id: 'DESC' },
    });
  }

  // O banco guarda a hora em UTC. O "localtime" converte para o fuso do
  // servidor antes de comparar com o dia pedido.
  trajetoDoDia(veiculoId: number, data: string): Promise<Posicao[]> {
    return this.repositorio
      .createQueryBuilder('posicao')
      .where('posicao.veiculoId = :veiculoId', { veiculoId })
      .andWhere("date(posicao.registrada_em, 'localtime') = :data", { data })
      .orderBy('posicao.id', 'ASC')
      .getMany();
  }
}
