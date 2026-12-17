import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, EntityManager, Repository } from 'typeorm';
import { SituacaoValidade } from '../comum/tipos/situacao-validade.enum';
import { DIAS_DE_AVISO, hojeLocal, somarDias } from '../comum/utils/datas';
import { Motorista } from './motorista.entity';

export interface FiltrosMotoristas {
  busca?: string;
  situacaoCnh?: SituacaoValidade;
  ativo?: boolean;
  skip: number;
  take: number;
}

@Injectable()
export class MotoristasRepository {
  constructor(
    @InjectRepository(Motorista)
    private readonly repositorio: Repository<Motorista>,
  ) {}

  private repo(manager?: EntityManager): Repository<Motorista> {
    return manager ? manager.getRepository(Motorista) : this.repositorio;
  }

  buscarPorId(id: number, manager?: EntityManager): Promise<Motorista | null> {
    return this.repo(manager).findOneBy({ id });
  }

  buscarPorUsuario(usuarioId: number): Promise<Motorista | null> {
    return this.repositorio.findOneBy({ usuarioId });
  }

  buscarPorCnh(cnhNumero: string): Promise<Motorista | null> {
    return this.repositorio.findOneBy({ cnhNumero });
  }

  criar(
    dados: DeepPartial<Motorista>,
    manager?: EntityManager,
  ): Promise<Motorista> {
    const repo = this.repo(manager);
    return repo.save(repo.create(dados));
  }

  async atualizar(
    id: number,
    dados: Partial<Motorista>,
    manager?: EntityManager,
  ): Promise<void> {
    if (Object.keys(dados).length === 0) return;
    await this.repo(manager).update(id, dados);
  }

  // Query builder porque o filtro mistura a tabela de motoristas com a de
  // usuários (nome, e-mail e ativo ficam na conta)
  listar({ busca, situacaoCnh, ativo, skip, take }: FiltrosMotoristas) {
    const consulta = this.repositorio
      .createQueryBuilder('motorista')
      .innerJoinAndSelect('motorista.usuario', 'usuario')
      .orderBy('usuario.nome', 'ASC')
      .offset(skip)
      .limit(take);

    if (busca) {
      consulta.andWhere(
        '(usuario.nome LIKE :busca OR usuario.email LIKE :busca OR motorista.cnhNumero LIKE :busca)',
        { busca: `%${busca}%` },
      );
    }
    if (ativo !== undefined) {
      consulta.andWhere('usuario.ativo = :ativo', { ativo });
    }

    // as datas são texto AAAA-MM-DD, então dá para comparar direto
    if (situacaoCnh) {
      const hoje = hojeLocal();
      const limiteDoAviso = somarDias(hoje, DIAS_DE_AVISO);

      if (situacaoCnh === SituacaoValidade.VENCIDA) {
        consulta.andWhere('motorista.cnhValidade < :hoje', { hoje });
      } else if (situacaoCnh === SituacaoValidade.VENCE_EM_BREVE) {
        consulta.andWhere(
          'motorista.cnhValidade >= :hoje AND motorista.cnhValidade <= :limiteDoAviso',
          { hoje, limiteDoAviso },
        );
      } else {
        consulta.andWhere('motorista.cnhValidade > :limiteDoAviso', {
          limiteDoAviso,
        });
      }
    }

    return consulta.getManyAndCount();
  }

  listarAtivos(): Promise<Motorista[]> {
    return this.repositorio
      .createQueryBuilder('motorista')
      .innerJoinAndSelect('motorista.usuario', 'usuario')
      .where('usuario.ativo = :ativo', { ativo: true })
      .orderBy('usuario.nome', 'ASC')
      .getMany();
  }

  listarTodos(): Promise<Motorista[]> {
    return this.repositorio
      .createQueryBuilder('motorista')
      .innerJoinAndSelect('motorista.usuario', 'usuario')
      .orderBy('usuario.nome', 'ASC')
      .getMany();
  }
}
