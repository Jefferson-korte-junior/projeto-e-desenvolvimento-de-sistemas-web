import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { EntityManager } from 'typeorm';
import {
  calcularSalto,
  montarPagina,
  Pagina,
} from '../comum/dto/paginacao.dto';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import {
  AtualizarUsuarioDto,
  CriarUsuarioDto,
  ListarUsuariosDto,
} from './dto/usuario.dto';
import { Usuario } from './usuario.entity';
import { UsuariosRepository } from './usuarios.repository';

// custo do bcrypt (2^10 rodadas): lento o bastante para atrapalhar quem
// tenta adivinhar senhas e rápido o bastante para o login
export const RODADAS_BCRYPT = 10;

export interface NovaConta {
  nome: string;
  email: string;
  senha: string;
  papel: Papel;
}

@Injectable()
export class UsuariosService {
  constructor(private readonly usuariosRepository: UsuariosRepository) {}

  // Usado pelo admin (POST /usuarios) e pelo cadastro de motorista.
  // Recebe o manager quando faz parte de uma transação.
  async criarConta(
    dados: NovaConta,
    manager?: EntityManager,
  ): Promise<Usuario> {
    const jaExiste = await this.usuariosRepository.buscarPorEmail(
      dados.email,
      manager,
    );
    if (jaExiste) {
      throw new ConflictException('Este e-mail já está cadastrado.');
    }

    const senhaHash = await bcrypt.hash(dados.senha, RODADAS_BCRYPT);
    const criado = await this.usuariosRepository.criar(
      {
        nome: dados.nome,
        email: dados.email,
        senhaHash,
        papel: dados.papel,
        ativo: true,
      },
      manager,
    );

    // busca de novo para devolver sem o hash (select: false)
    return (await this.usuariosRepository.buscarPorId(criado.id, manager))!;
  }

  criarPeloAdmin(dto: CriarUsuarioDto): Promise<Usuario> {
    // o motorista precisa da CNH junto, então ele tem a rota própria
    if (dto.papel === Papel.MOTORISTA) {
      throw new UnprocessableEntityException(
        'Motorista é cadastrado em /motoristas, junto com a CNH.',
      );
    }
    return this.criarConta(dto);
  }

  async buscarPorId(id: number): Promise<Usuario> {
    const usuario = await this.usuariosRepository.buscarPorId(id);
    if (!usuario) {
      throw new NotFoundException(`Usuário ${id} não encontrado.`);
    }
    return usuario;
  }

  // usado pelo AuthGuard em toda requisição, para saber se a conta do
  // token ainda está ativa e com o mesmo papel
  buscarParaSessao(id: number): Promise<Usuario | null> {
    return this.usuariosRepository.buscarPorId(id);
  }

  // usado só pelo AuthService (precisa do hash para comparar a senha)
  buscarParaLogin(email: string): Promise<Usuario | null> {
    return this.usuariosRepository.buscarPorEmailComSenha(email);
  }

  async listar(filtros: ListarUsuariosDto): Promise<Pagina<Usuario>> {
    const [itens, total] = await this.usuariosRepository.listar({
      papel: filtros.papel,
      busca: filtros.busca,
      ...calcularSalto(filtros),
    });
    return montarPagina(itens, total, filtros);
  }

  async atualizar(
    id: number,
    dto: AtualizarUsuarioDto,
    solicitante: UsuarioToken,
  ): Promise<Usuario> {
    const usuario = await this.buscarPorId(id);

    // o administrador não pode se trancar para fora do sistema
    if (id === solicitante.sub && dto.ativo === false) {
      throw new UnprocessableEntityException(
        'Você não pode desativar a sua própria conta.',
      );
    }
    if (id === solicitante.sub && dto.papel && dto.papel !== Papel.ADMIN) {
      throw new UnprocessableEntityException(
        'Você não pode tirar o seu próprio acesso de administrador.',
      );
    }

    // motorista tem a CNH guardada, então não vira outro papel (e vice-versa)
    const mudaPapel = dto.papel !== undefined && dto.papel !== usuario.papel;
    if (
      mudaPapel &&
      (dto.papel === Papel.MOTORISTA || usuario.papel === Papel.MOTORISTA)
    ) {
      throw new UnprocessableEntityException(
        'O papel de motorista não pode ser trocado. Desative a conta e crie outra.',
      );
    }

    await this.atualizarConta(id, dto);
    return this.buscarPorId(id);
  }

  // Também usado pelo MotoristasService: o nome e o "ativo" do motorista
  // ficam na conta dele
  async atualizarConta(
    id: number,
    dados: { nome?: string; papel?: Papel; ativo?: boolean },
    manager?: EntityManager,
  ): Promise<void> {
    const mudancas: Partial<Usuario> = {};
    if (dados.nome !== undefined) mudancas.nome = dados.nome;
    if (dados.papel !== undefined) mudancas.papel = dados.papel;
    if (dados.ativo !== undefined) mudancas.ativo = dados.ativo;

    if (Object.keys(mudancas).length > 0) {
      await this.usuariosRepository.atualizar(id, mudancas, manager);
    }
  }

  async trocarSenha(
    id: number,
    senhaAtual: string,
    novaSenha: string,
  ): Promise<void> {
    const usuario = await this.usuariosRepository.buscarPorIdComSenha(id);
    if (!usuario) {
      throw new NotFoundException(`Usuário ${id} não encontrado.`);
    }

    // 422 e não 401: o 401 o front entende como "sessão expirada"
    const confere = await bcrypt.compare(senhaAtual, usuario.senhaHash);
    if (!confere) {
      throw new UnprocessableEntityException('A senha atual não confere.');
    }
    if (senhaAtual === novaSenha) {
      throw new UnprocessableEntityException(
        'A nova senha precisa ser diferente da atual.',
      );
    }

    const senhaHash = await bcrypt.hash(novaSenha, RODADAS_BCRYPT);
    await this.usuariosRepository.atualizar(id, { senhaHash });
  }
}
