import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  calcularSalto,
  montarPagina,
  Pagina,
} from '../comum/dto/paginacao.dto';
import { TransicaoInvalidaExcecao } from '../comum/excecoes/transicao-invalida.excecao';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { StatusRota } from '../rotas/rota.enums';
import {
  CriarEntregaDto,
  ListarEntregasDto,
  RegistrarEntregaDto,
} from './dto/entrega.dto';
import { Entrega } from './entrega.entity';
import { StatusEntrega } from './entrega.enums';
import { EntregasRepository, ResumoEntregas } from './entregas.repository';

// pedido que chega do ERP: uma entrega com o número do pedido de lá
export interface PedidoImportado extends CriarEntregaDto {
  codigo: string;
}

// Regras das entregas (RF6):
// R1. Toda entrega nasce PENDENTE e com o prazo no futuro.
// R2. Só o motorista da rota registra a entrega, e com a rota em andamento.
// R3. Quem decide se foi CONCLUIDA ou ATRASADA é o servidor, comparando a
//     hora do registro com o prazo. O motorista não escolhe.
// R4. Só entrega PENDENTE pode ser registrada ou cancelada.
// R5. Cancelar exige motivo. O motorista só cancela as da rota dele em
//     andamento. O operador e o gestor cancelam qualquer uma pendente.
// R6. O motorista só enxerga as entregas das rotas dele (as outras dão 404).
@Injectable()
export class EntregasService {
  constructor(
    private readonly entregasRepository: EntregasRepository,
    private readonly dataSource: DataSource,
  ) {}

  async listar(filtros: ListarEntregasDto): Promise<Pagina<Entrega>> {
    const [itens, total] = await this.entregasRepository.listar({
      status: filtros.status,
      aDistribuir: filtros.aDistribuir,
      emAtraso: filtros.emAtraso,
      rotaId: filtros.rotaId,
      busca: filtros.busca,
      ...calcularSalto(filtros),
    });
    return montarPagina(itens, total, filtros);
  }

  async buscar(id: number): Promise<Entrega> {
    const entrega = await this.entregasRepository.buscarPorId(id);
    if (!entrega) {
      throw new NotFoundException(`Entrega ${id} não encontrada.`);
    }
    return entrega;
  }

  // R6
  async buscarParaUsuario(id: number, usuario: UsuarioToken): Promise<Entrega> {
    const entrega = await this.buscarComRota(id);
    if (usuario.papel === Papel.MOTORISTA) {
      this.conferirDono(entrega, usuario);
    }
    // vem com o resumo da rota (status e motorista). A rota completa,
    // com veículo e centro, é consultada em /rotas/:id
    return entrega;
  }

  async criar(dto: CriarEntregaDto): Promise<Entrega> {
    const prazo = this.conferirPrazo(dto.prazo); // R1
    const criada = await this.entregasRepository.criar({
      ...dto,
      pesoKg: dto.pesoKg ?? null,
      prazo,
      status: StatusEntrega.PENDENTE,
    });
    return this.buscar(criada.id);
  }

  // Integração com o ERP: tudo ou nada. Se um pedido der problema,
  // nenhum é importado (transação).
  async importar(pedidos: PedidoImportado[]): Promise<Entrega[]> {
    const codigos = pedidos.map((pedido) => pedido.codigo);

    const repetido = codigos.find((codigo, i) => codigos.indexOf(codigo) !== i);
    if (repetido) {
      throw new BadRequestException(
        `O pedido ${repetido} aparece mais de uma vez no mesmo envio.`,
      );
    }

    const jaImportadas =
      await this.entregasRepository.buscarPorCodigos(codigos);
    if (jaImportadas.length > 0) {
      const lista = jaImportadas.map((e) => e.codigoExterno).join(', ');
      throw new ConflictException(`Pedidos que já foram importados: ${lista}.`);
    }

    const prazos = pedidos.map((pedido) => this.conferirPrazo(pedido.prazo));

    return this.dataSource.transaction(async (manager) => {
      const criadas: Entrega[] = [];
      for (const [i, { codigo, ...dados }] of pedidos.entries()) {
        const entrega = await this.entregasRepository.criar(
          {
            ...dados,
            codigoExterno: codigo,
            pesoKg: dados.pesoKg ?? null,
            prazo: prazos[i],
            status: StatusEntrega.PENDENTE,
          },
          manager,
        );
        criadas.push(entrega);
      }
      return criadas;
    });
  }

  async registrar(
    id: number,
    dto: RegistrarEntregaDto,
    usuario: UsuarioToken,
  ): Promise<Entrega> {
    const entrega = await this.buscarComRota(id);
    this.conferirDono(entrega, usuario); // R2
    this.conferirRotaEmAndamento(entrega); // R2
    this.conferirPendente(entrega); // R4

    // R3: no prazo ou atrasada, quem decide é o relógio do servidor
    const agora = new Date();
    const status =
      agora.getTime() <= entrega.prazo.getTime()
        ? StatusEntrega.CONCLUIDA
        : StatusEntrega.ATRASADA;

    await this.entregasRepository.atualizar(id, {
      status,
      finalizadaEm: agora,
      observacao: dto.observacao ?? null,
    });
    return this.buscar(id);
  }

  async cancelar(
    id: number,
    motivo: string,
    usuario: UsuarioToken,
  ): Promise<Entrega> {
    const entrega = await this.buscarComRota(id);

    // R5
    if (usuario.papel === Papel.MOTORISTA) {
      this.conferirDono(entrega, usuario);
      this.conferirRotaEmAndamento(entrega);
    }
    this.conferirPendente(entrega); // R4

    await this.entregasRepository.atualizar(id, {
      status: StatusEntrega.CANCELADA,
      finalizadaEm: new Date(),
      motivoCancelamento: motivo,
    });
    return this.buscar(id);
  }

  // ---- usados pelo RotasService ----

  // Confere as entregas escolhidas para uma rota nova e devolve na
  // mesma ordem em que vieram
  async buscarParaRota(ids: number[]): Promise<Entrega[]> {
    const encontradas = await this.entregasRepository.buscarPorIds(ids);
    const porId = new Map(encontradas.map((e) => [e.id, e]));

    return ids.map((id) => {
      const entrega = porId.get(id);
      if (!entrega) {
        throw new NotFoundException(`Entrega ${id} não encontrada.`);
      }
      if (entrega.status !== StatusEntrega.PENDENTE) {
        throw new UnprocessableEntityException(
          `A entrega ${id} não está pendente (${entrega.status}).`,
        );
      }
      if (entrega.rotaId) {
        throw new UnprocessableEntityException(
          `A entrega ${id} já está na rota ${entrega.rotaId}.`,
        );
      }
      return entrega;
    });
  }

  vincularARota(rotaId: number, ids: number[], manager: EntityManager) {
    return this.entregasRepository.vincularARota(rotaId, ids, manager);
  }

  desvincularPendentes(rotaId: number, manager: EntityManager) {
    return this.entregasRepository.desvincularPendentes(rotaId, manager);
  }

  listarDaRota(rotaId: number): Promise<Entrega[]> {
    return this.entregasRepository.listarDaRota(rotaId);
  }

  contarPendentes(rotaId: number): Promise<number> {
    return this.entregasRepository.contarPendentes(rotaId);
  }

  resumoPorRota(rotaIds: number[]): Promise<Map<number, ResumoEntregas>> {
    return this.entregasRepository.resumoPorRota(rotaIds);
  }

  // ---- conferências ----

  private async buscarComRota(id: number): Promise<Entrega> {
    const entrega = await this.entregasRepository.buscarComRota(id);
    if (!entrega) {
      throw new NotFoundException(`Entrega ${id} não encontrada.`);
    }
    return entrega;
  }

  // a entrega de outro motorista responde 404, igual a uma que não existe
  private conferirDono(entrega: Entrega, usuario: UsuarioToken) {
    if (entrega.rota?.motorista?.usuarioId !== usuario.sub) {
      throw new NotFoundException(`Entrega ${entrega.id} não encontrada.`);
    }
  }

  private conferirRotaEmAndamento(entrega: Entrega) {
    if (entrega.rota?.status !== StatusRota.EM_ANDAMENTO) {
      throw new TransicaoInvalidaExcecao(
        'A entrega só pode ser registrada ou cancelada pelo motorista com a rota em andamento.',
      );
    }
  }

  private conferirPendente(entrega: Entrega) {
    if (entrega.status !== StatusEntrega.PENDENTE) {
      throw new TransicaoInvalidaExcecao(
        `A entrega ${entrega.id} já foi finalizada (${entrega.status}).`,
      );
    }
  }

  private conferirPrazo(prazo: string): Date {
    const data = new Date(prazo);
    if (data.getTime() <= Date.now()) {
      throw new UnprocessableEntityException('O prazo precisa ser no futuro.');
    }
    return data;
  }
}
