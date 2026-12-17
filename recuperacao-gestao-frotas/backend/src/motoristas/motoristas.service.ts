import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  calcularSalto,
  montarPagina,
  Pagina,
} from '../comum/dto/paginacao.dto';
import { Papel } from '../comum/tipos/papel.enum';
import { UsuariosService } from '../usuarios/usuarios.service';
import {
  AtualizarMotoristaDto,
  CriarMotoristaDto,
  ListarMotoristasDto,
} from './dto/motorista.dto';
import { Motorista } from './motorista.entity';
import { MotoristasRepository } from './motoristas.repository';

// Regras dos motoristas (RF3):
// R1. O motorista é cadastrado junto com a conta de login, numa transação
//     só. Se uma parte falhar, nada fica gravado.
// R2. O número da CNH não se repete.
// R3. A situação da CNH (válida, vence em breve, vencida) é calculada pela
//     validade toda vez que o motorista é consultado.
// R4. Antes de entrar numa rota a CNH é conferida (função em cnh.ts).
// R5. Desativar o motorista desativa a conta: ele não consegue mais entrar.
@Injectable()
export class MotoristasService {
  constructor(
    private readonly motoristasRepository: MotoristasRepository,
    private readonly usuariosService: UsuariosService,
    private readonly dataSource: DataSource,
  ) {}

  async listar(filtros: ListarMotoristasDto): Promise<Pagina<Motorista>> {
    const [itens, total] = await this.motoristasRepository.listar({
      busca: filtros.busca,
      situacaoCnh: filtros.situacaoCnh,
      ativo: filtros.ativo,
      ...calcularSalto(filtros),
    });
    return montarPagina(itens, total, filtros);
  }

  async buscar(id: number, manager?: EntityManager): Promise<Motorista> {
    const motorista = await this.motoristasRepository.buscarPorId(id, manager);
    if (!motorista) {
      throw new NotFoundException(`Motorista ${id} não encontrado.`);
    }
    return motorista;
  }

  // o motorista logado só tem o id da conta (sub do token)
  async buscarPorUsuario(usuarioId: number): Promise<Motorista> {
    const motorista =
      await this.motoristasRepository.buscarPorUsuario(usuarioId);
    if (!motorista) {
      throw new NotFoundException('Cadastro de motorista não encontrado.');
    }
    return motorista;
  }

  listarAtivos(): Promise<Motorista[]> {
    return this.motoristasRepository.listarAtivos();
  }

  listarTodos(): Promise<Motorista[]> {
    return this.motoristasRepository.listarTodos();
  }

  async criar(dto: CriarMotoristaDto): Promise<Motorista> {
    await this.conferirCnhLivre(dto.cnhNumero); // R2

    // R1: conta e motorista juntos
    const id = await this.dataSource.transaction(async (manager) => {
      const conta = await this.usuariosService.criarConta(
        {
          nome: dto.nome,
          email: dto.email,
          senha: dto.senha,
          papel: Papel.MOTORISTA,
        },
        manager,
      );

      const motorista = await this.motoristasRepository.criar(
        {
          usuarioId: conta.id,
          cnhNumero: dto.cnhNumero,
          cnhCategoria: dto.cnhCategoria,
          cnhValidade: dto.cnhValidade,
          telefone: dto.telefone ?? null,
        },
        manager,
      );
      return motorista.id;
    });

    return this.buscar(id);
  }

  async atualizar(id: number, dto: AtualizarMotoristaDto): Promise<Motorista> {
    const motorista = await this.buscar(id);

    if (dto.cnhNumero && dto.cnhNumero !== motorista.cnhNumero) {
      await this.conferirCnhLivre(dto.cnhNumero); // R2
    }

    const mudancas: Partial<Motorista> = {};
    if (dto.cnhNumero !== undefined) mudancas.cnhNumero = dto.cnhNumero;
    if (dto.cnhCategoria !== undefined)
      mudancas.cnhCategoria = dto.cnhCategoria;
    if (dto.cnhValidade !== undefined) mudancas.cnhValidade = dto.cnhValidade;
    if (dto.telefone !== undefined) mudancas.telefone = dto.telefone;

    await this.dataSource.transaction(async (manager) => {
      // R5: o nome e o "ativo" ficam na conta
      await this.usuariosService.atualizarConta(
        motorista.usuarioId,
        { nome: dto.nome, ativo: dto.ativo },
        manager,
      );
      await this.motoristasRepository.atualizar(id, mudancas, manager);
    });

    return this.buscar(id);
  }

  private async conferirCnhLivre(cnhNumero: string) {
    const existe = await this.motoristasRepository.buscarPorCnh(cnhNumero);
    if (existe) {
      throw new ConflictException(
        `A CNH ${cnhNumero} já está cadastrada para outro motorista.`,
      );
    }
  }
}
