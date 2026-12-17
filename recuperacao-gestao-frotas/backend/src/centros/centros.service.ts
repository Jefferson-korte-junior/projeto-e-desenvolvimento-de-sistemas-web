import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Centro } from './centro.entity';
import { CentrosRepository } from './centros.repository';
import { AtualizarCentroDto, CriarCentroDto } from './dto/centro.dto';

@Injectable()
export class CentrosService {
  constructor(private readonly centrosRepository: CentrosRepository) {}

  // são poucos centros, então a lista vem inteira, sem paginação
  listar(): Promise<Centro[]> {
    return this.centrosRepository.listar();
  }

  async buscar(id: number): Promise<Centro> {
    const centro = await this.centrosRepository.buscarPorId(id);
    if (!centro) {
      throw new NotFoundException(
        `Centro de distribuição ${id} não encontrado.`,
      );
    }
    return centro;
  }

  async criar(dto: CriarCentroDto): Promise<Centro> {
    await this.conferirNomeLivre(dto.nome);
    return this.centrosRepository.salvar(dto);
  }

  async atualizar(id: number, dto: AtualizarCentroDto): Promise<Centro> {
    const centro = await this.buscar(id);
    if (dto.nome && dto.nome !== centro.nome) {
      await this.conferirNomeLivre(dto.nome);
    }
    return this.centrosRepository.salvar({ ...centro, ...dto });
  }

  private async conferirNomeLivre(nome: string) {
    const existe = await this.centrosRepository.buscarPorNome(nome);
    if (existe) {
      throw new ConflictException(`Já existe um centro chamado "${nome}".`);
    }
  }
}
