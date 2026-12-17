import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CentrosService } from '../centros/centros.service';
import {
  calcularSalto,
  montarPagina,
  Pagina,
} from '../comum/dto/paginacao.dto';
import {
  AtualizarVeiculoDto,
  CriarVeiculoDto,
  ListarVeiculosDto,
} from './dto/veiculo.dto';
import { Veiculo } from './veiculo.entity';
import { CATEGORIA_EXIGIDA, SituacaoVeiculo } from './veiculo.enums';
import { VeiculosRepository } from './veiculos.repository';

// Regras dos veículos (RF2):
// R1. A placa não se repete.
// R2. A categoria de CNH exigida sai do tipo do veículo, quem cadastra não escolhe.
// R3. O veículo fica num centro de distribuição que precisa existir.
// R4. O km só muda pelas rotas e abastecimentos, e nunca diminui.
// R5. Veículo em rota não pode ser desativado.
// R6. Não existe exclusão: desativar guarda o histórico de rotas e gastos.
@Injectable()
export class VeiculosService {
  constructor(
    private readonly veiculosRepository: VeiculosRepository,
    private readonly centrosService: CentrosService,
  ) {}

  async listar(filtros: ListarVeiculosDto): Promise<Pagina<Veiculo>> {
    const [itens, total] = await this.veiculosRepository.listar({
      busca: filtros.busca,
      tipo: filtros.tipo,
      situacao: filtros.situacao,
      ativo: filtros.ativo,
      centroId: filtros.centroId,
      ...calcularSalto(filtros),
    });
    return montarPagina(itens, total, filtros);
  }

  async buscar(id: number, manager?: EntityManager): Promise<Veiculo> {
    const veiculo = await this.veiculosRepository.buscarPorId(id, manager);
    if (!veiculo) {
      throw new NotFoundException(`Veículo ${id} não encontrado.`);
    }
    return veiculo;
  }

  // usado pelo rastreador, que só conhece a placa
  async buscarPorPlaca(placa: string): Promise<Veiculo> {
    const veiculo = await this.veiculosRepository.buscarPorPlaca(placa);
    if (!veiculo) {
      throw new NotFoundException(`Nenhum veículo com a placa ${placa}.`);
    }
    return veiculo;
  }

  listarAtivos(): Promise<Veiculo[]> {
    return this.veiculosRepository.listarAtivos();
  }

  listarTodos(): Promise<Veiculo[]> {
    return this.veiculosRepository.listarTodos();
  }

  async criar(dto: CriarVeiculoDto): Promise<Veiculo> {
    await this.conferirPlacaLivre(dto.placa); // R1
    await this.centrosService.buscar(dto.centroId); // R3

    const criado = await this.veiculosRepository.criar({
      ...dto,
      categoriaExigida: CATEGORIA_EXIGIDA[dto.tipo], // R2
      kmAtual: dto.kmAtual ?? 0,
      situacao: SituacaoVeiculo.DISPONIVEL,
      ativo: true,
    });
    return this.buscar(criado.id);
  }

  async atualizar(id: number, dto: AtualizarVeiculoDto): Promise<Veiculo> {
    const veiculo = await this.buscar(id);

    if (dto.placa && dto.placa !== veiculo.placa) {
      await this.conferirPlacaLivre(dto.placa); // R1
    }
    if (dto.centroId && dto.centroId !== veiculo.centroId) {
      await this.centrosService.buscar(dto.centroId); // R3
    }

    // R5
    if (dto.ativo === false && veiculo.situacao === SituacaoVeiculo.EM_ROTA) {
      throw new UnprocessableEntityException(
        `O veículo ${veiculo.placa} está em rota. Espere a rota terminar para desativar.`,
      );
    }

    const mudancas: Partial<Veiculo> = { ...dto };
    if (dto.tipo) {
      mudancas.categoriaExigida = CATEGORIA_EXIGIDA[dto.tipo]; // R2
    }

    await this.veiculosRepository.atualizar(id, mudancas);
    return this.buscar(id);
  }

  // As rotas e as manutenções mudam a situação (em rota, em manutenção...).
  // Recebe o manager porque sempre acontece junto com outra gravação.
  async mudarSituacao(
    id: number,
    situacao: SituacaoVeiculo,
    manager?: EntityManager,
  ): Promise<void> {
    await this.veiculosRepository.atualizar(id, { situacao }, manager);
  }

  // R4: chamado quando a rota começa e termina e no abastecimento
  async registrarKm(
    id: number,
    km: number,
    manager?: EntityManager,
  ): Promise<void> {
    const veiculo = await this.buscar(id, manager);
    if (km < veiculo.kmAtual) {
      throw new UnprocessableEntityException(
        `O km informado (${km}) é menor que o km atual do veículo ${veiculo.placa} (${veiculo.kmAtual}).`,
      );
    }
    await this.veiculosRepository.atualizar(id, { kmAtual: km }, manager);
  }

  private async conferirPlacaLivre(placa: string) {
    const existe = await this.veiculosRepository.buscarPorPlaca(placa);
    if (existe) {
      throw new ConflictException(`Já existe um veículo com a placa ${placa}.`);
    }
  }
}
