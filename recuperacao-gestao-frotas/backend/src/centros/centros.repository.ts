import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, Repository } from 'typeorm';
import { Centro } from './centro.entity';

@Injectable()
export class CentrosRepository {
  constructor(
    @InjectRepository(Centro)
    private readonly repositorio: Repository<Centro>,
  ) {}

  listar(): Promise<Centro[]> {
    return this.repositorio.find({ order: { nome: 'ASC' } });
  }

  buscarPorId(id: number): Promise<Centro | null> {
    return this.repositorio.findOneBy({ id });
  }

  buscarPorNome(nome: string): Promise<Centro | null> {
    return this.repositorio.findOneBy({ nome });
  }

  salvar(dados: DeepPartial<Centro>): Promise<Centro> {
    return this.repositorio.save(this.repositorio.create(dados));
  }
}
