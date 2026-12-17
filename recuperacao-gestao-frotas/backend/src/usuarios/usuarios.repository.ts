import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DeepPartial,
  EntityManager,
  FindOptionsWhere,
  Like,
  Repository,
} from 'typeorm';
import { Papel } from '../comum/tipos/papel.enum';
import { Usuario } from './usuario.entity';

export interface FiltrosUsuarios {
  papel?: Papel;
  busca?: string;
  skip: number;
  take: number;
}

// Só guarda e busca. Não decide nada: devolve null quando não acha,
// e o service é quem transforma isso em 404.
@Injectable()
export class UsuariosRepository {
  constructor(
    @InjectRepository(Usuario)
    private readonly repositorio: Repository<Usuario>,
  ) {}

  // dentro de uma transação usamos o repositório do "manager" dela
  private repo(manager?: EntityManager): Repository<Usuario> {
    return manager ? manager.getRepository(Usuario) : this.repositorio;
  }

  buscarPorId(id: number, manager?: EntityManager): Promise<Usuario | null> {
    return this.repo(manager).findOneBy({ id });
  }

  buscarPorEmail(
    email: string,
    manager?: EntityManager,
  ): Promise<Usuario | null> {
    return this.repo(manager).findOneBy({ email });
  }

  // O hash tem select: false. Só o login e a troca de senha precisam dele,
  // por isso o addSelect fica isolado nestes dois métodos.
  buscarPorEmailComSenha(email: string): Promise<Usuario | null> {
    return this.repositorio
      .createQueryBuilder('usuario')
      .addSelect('usuario.senhaHash')
      .where('usuario.email = :email', { email })
      .getOne();
  }

  buscarPorIdComSenha(id: number): Promise<Usuario | null> {
    return this.repositorio
      .createQueryBuilder('usuario')
      .addSelect('usuario.senhaHash')
      .where('usuario.id = :id', { id })
      .getOne();
  }

  criar(
    dados: DeepPartial<Usuario>,
    manager?: EntityManager,
  ): Promise<Usuario> {
    const repo = this.repo(manager);
    return repo.save(repo.create(dados));
  }

  async atualizar(
    id: number,
    dados: Partial<Usuario>,
    manager?: EntityManager,
  ): Promise<void> {
    await this.repo(manager).update(id, dados);
  }

  listar({ papel, busca, skip, take }: FiltrosUsuarios) {
    const base: FindOptionsWhere<Usuario> = papel ? { papel } : {};

    // busca no nome OU no e-mail (um array no where vira OR)
    const where = busca
      ? [
          { ...base, nome: Like(`%${busca}%`) },
          { ...base, email: Like(`%${busca}%`) },
        ]
      : base;

    return this.repositorio.findAndCount({
      where,
      order: { nome: 'ASC' },
      skip,
      take,
    });
  }
}
