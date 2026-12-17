import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  calcularSalto,
  montarPagina,
  Pagina,
} from '../comum/dto/paginacao.dto';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { arredondar } from '../comum/utils/valores';
import { MotoristasService } from '../motoristas/motoristas.service';
import { RotasService } from '../rotas/rotas.service';
import { VeiculosService } from '../veiculos/veiculos.service';
import { Abastecimento } from './abastecimento.entity';
import { AbastecimentosRepository } from './abastecimentos.repository';
import {
  ListarAbastecimentosDto,
  RegistrarAbastecimentoDto,
} from './dto/abastecimento.dto';

// Regras dos abastecimentos (RF7):
// R1. Só o motorista registra, e só durante uma viagem (rota em andamento).
// R2. O veículo é o da rota. O motorista não escolhe.
// R3. O odômetro não pode ser menor que o km atual do veículo, e o km do
//     veículo é atualizado junto, na mesma transação.
// R4. O preço por litro é calculado pelo servidor.
// R5. O motorista só vê os abastecimentos dele.
@Injectable()
export class AbastecimentosService {
  constructor(
    private readonly abastecimentosRepository: AbastecimentosRepository,
    private readonly motoristasService: MotoristasService,
    private readonly rotasService: RotasService,
    private readonly veiculosService: VeiculosService,
    private readonly dataSource: DataSource,
  ) {}

  async registrar(
    dto: RegistrarAbastecimentoDto,
    usuario: UsuarioToken,
  ): Promise<Abastecimento> {
    const motorista = await this.motoristasService.buscarPorUsuario(
      usuario.sub,
    );

    // R1
    const rota = await this.rotasService.emAndamentoDoMotorista(motorista.id);
    if (!rota) {
      throw new UnprocessableEntityException(
        'O abastecimento só pode ser registrado durante uma viagem (com a rota em andamento).',
      );
    }

    const id = await this.dataSource.transaction(async (manager) => {
      // R3: se o km for menor, dá 422 e nada é gravado
      await this.veiculosService.registrarKm(
        rota.veiculoId,
        dto.kmOdometro,
        manager,
      );

      const abastecimento = await this.abastecimentosRepository.criar(
        {
          veiculoId: rota.veiculoId, // R2
          motoristaId: motorista.id,
          rotaId: rota.id,
          combustivel: dto.combustivel,
          litros: dto.litros,
          valorTotal: dto.valorTotal,
          precoLitro: arredondar(dto.valorTotal / dto.litros, 3), // R4
          kmOdometro: dto.kmOdometro,
          posto: dto.posto ?? null,
        },
        manager,
      );
      return abastecimento.id;
    });

    return this.buscar(id);
  }

  async buscar(id: number): Promise<Abastecimento> {
    const abastecimento = await this.abastecimentosRepository.buscarPorId(id);
    if (!abastecimento) {
      throw new NotFoundException(`Abastecimento ${id} não encontrado.`);
    }
    return abastecimento;
  }

  async listar(
    filtros: ListarAbastecimentosDto,
    usuario: UsuarioToken,
  ): Promise<Pagina<Abastecimento>> {
    let motoristaId = filtros.motoristaId;

    // R5: para o motorista o filtro é sempre ele mesmo
    if (usuario.papel === Papel.MOTORISTA) {
      const motorista = await this.motoristasService.buscarPorUsuario(
        usuario.sub,
      );
      motoristaId = motorista.id;
    }

    const [itens, total] = await this.abastecimentosRepository.listar({
      veiculoId: filtros.veiculoId,
      motoristaId,
      de: filtros.de,
      ate: filtros.ate,
      ...calcularSalto(filtros),
    });
    return montarPagina(itens, total, filtros);
  }
}
