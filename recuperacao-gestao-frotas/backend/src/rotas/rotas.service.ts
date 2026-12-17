import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CentrosService } from '../centros/centros.service';
import {
  calcularSalto,
  montarPagina,
  Pagina,
} from '../comum/dto/paginacao.dto';
import { IndisponivelExcecao } from '../comum/excecoes/indisponivel.excecao';
import { TransicaoInvalidaExcecao } from '../comum/excecoes/transicao-invalida.excecao';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { formatarData, hojeLocal } from '../comum/utils/datas';
import { distanciaDoTrajeto } from '../comum/utils/distancia';
import { arredondar } from '../comum/utils/valores';
import { Entrega } from '../entregas/entrega.entity';
import { ResumoEntregas } from '../entregas/entregas.repository';
import { EntregasService } from '../entregas/entregas.service';
import { conferirHabilitacao } from '../motoristas/cnh';
import { Motorista } from '../motoristas/motorista.entity';
import { MotoristasService } from '../motoristas/motoristas.service';
import { Veiculo } from '../veiculos/veiculo.entity';
import { SituacaoVeiculo } from '../veiculos/veiculo.enums';
import { VeiculosService } from '../veiculos/veiculos.service';
import {
  ConcluirRotaDto,
  CriarRotaDto,
  IniciarRotaDto,
  ListarRotasDto,
} from './dto/rota.dto';
import { Rota } from './rota.entity';
import { StatusRota } from './rota.enums';
import { RotasRepository } from './rotas.repository';

export type RotaComResumo = Rota & { resumoEntregas: ResumoEntregas };

// Regras das rotas (RF4):
// R1. Só dá para planejar rota para hoje ou para frente.
// R2. O veículo precisa estar ativo e fora de manutenção.
// R3. O motorista precisa estar ativo, com a CNH valendo no dia da rota e
//     com categoria que sirva para o veículo (cnh.ts).
// R4. Veículo e motorista não ficam em duas rotas abertas no mesmo dia.
// R5. Cada entrega precisa estar pendente e fora de outra rota.
// R6. A carga das entregas não pode passar da capacidade do veículo.
// R7. O km previsto é a soma das distâncias: centro, entregas na ordem e
//     volta ao centro.
// R8. Fluxo: PLANEJADA -> EM_ANDAMENTO -> CONCLUIDA. Só a PLANEJADA pode
//     ser cancelada, e as entregas dela voltam para a fila.
// R9. Só o motorista da rota inicia e conclui. Ao iniciar o veículo fica
//     EM_ROTA. Ao concluir volta a DISPONIVEL com o km novo.
// R10. Só conclui quando não sobra entrega pendente.
// R11. O motorista só enxerga as rotas dele (as outras dão 404).
@Injectable()
export class RotasService {
  constructor(
    private readonly rotasRepository: RotasRepository,
    private readonly entregasService: EntregasService,
    private readonly veiculosService: VeiculosService,
    private readonly motoristasService: MotoristasService,
    private readonly centrosService: CentrosService,
    private readonly dataSource: DataSource,
  ) {}

  async listar(filtros: ListarRotasDto): Promise<Pagina<RotaComResumo>> {
    const [rotas, total] = await this.rotasRepository.listar({
      status: filtros.status,
      data: filtros.data,
      veiculoId: filtros.veiculoId,
      motoristaId: filtros.motoristaId,
      ...calcularSalto(filtros),
    });
    return montarPagina(await this.comResumo(rotas), total, filtros);
  }

  // R11: as rotas do motorista logado
  async minhas(
    filtros: ListarRotasDto,
    usuario: UsuarioToken,
  ): Promise<Pagina<RotaComResumo>> {
    const motorista = await this.motoristasService.buscarPorUsuario(
      usuario.sub,
    );
    const [rotas, total] = await this.rotasRepository.listar({
      status: filtros.status,
      data: filtros.data,
      motoristaId: motorista.id,
      ...calcularSalto(filtros),
    });
    return montarPagina(await this.comResumo(rotas), total, filtros);
  }

  async buscar(id: number): Promise<Rota> {
    const rota = await this.rotasRepository.buscarPorId(id);
    if (!rota) {
      throw new NotFoundException(`Rota ${id} não encontrada.`);
    }
    return rota;
  }

  // a rota com as entregas na ordem das paradas
  async buscarCompleta(id: number, usuario?: UsuarioToken): Promise<Rota> {
    const rota = await this.buscar(id);
    if (
      usuario?.papel === Papel.MOTORISTA &&
      rota.motorista.usuarioId !== usuario.sub
    ) {
      throw new NotFoundException(`Rota ${id} não encontrada.`); // R11
    }
    rota.entregas = await this.entregasService.listarDaRota(id);
    return rota;
  }

  // Para a tela de planejamento: quem está livre naquele dia
  async disponiveis(data: string = hojeLocal()) {
    const [veiculos, motoristas, abertas] = await Promise.all([
      this.veiculosService.listarAtivos(),
      this.motoristasService.listarAtivos(),
      this.rotasRepository.abertasNoDia(data),
    ]);

    const veiculosOcupados = new Set(abertas.map((rota) => rota.veiculoId));
    const motoristasOcupados = new Set(abertas.map((rota) => rota.motoristaId));

    return {
      data,
      veiculos: veiculos.filter(
        (v) =>
          v.situacao !== SituacaoVeiculo.EM_MANUTENCAO &&
          !veiculosOcupados.has(v.id),
      ),
      // CNH vencida no dia já fica de fora
      motoristas: motoristas.filter(
        (m) => m.cnhValidade >= data && !motoristasOcupados.has(m.id),
      ),
    };
  }

  async planejar(dto: CriarRotaDto): Promise<Rota> {
    // R1
    if (dto.data < hojeLocal()) {
      throw new UnprocessableEntityException(
        'A rota não pode ser planejada para um dia que já passou.',
      );
    }

    const centro = await this.centrosService.buscar(dto.centroId);
    const veiculo = await this.veiculosService.buscar(dto.veiculoId);
    const motorista = await this.motoristasService.buscar(dto.motoristaId);

    this.conferirVeiculo(veiculo); // R2
    this.conferirMotoristaAtivo(motorista); // R3
    conferirHabilitacao(motorista, veiculo, dto.data); // R3
    await this.conferirDisponibilidade(dto.data, veiculo, motorista); // R4

    const entregas = await this.entregasService.buscarParaRota(dto.entregaIds); // R5
    this.conferirCapacidade(veiculo, entregas); // R6

    // R7
    const kmPrevisto = arredondar(
      distanciaDoTrajeto([centro, ...entregas, centro]),
      1,
    );

    const id = await this.dataSource.transaction(async (manager) => {
      const rota = await this.rotasRepository.criar(
        {
          descricao: dto.descricao ?? null,
          data: dto.data,
          status: StatusRota.PLANEJADA,
          centroId: centro.id,
          veiculoId: veiculo.id,
          motoristaId: motorista.id,
          kmPrevisto,
        },
        manager,
      );
      await this.entregasService.vincularARota(
        rota.id,
        dto.entregaIds,
        manager,
      );
      return rota.id;
    });

    return this.buscarCompleta(id);
  }

  async iniciar(
    id: number,
    dto: IniciarRotaDto,
    usuario: UsuarioToken,
  ): Promise<Rota> {
    const rota = await this.buscarDoMotorista(id, usuario); // R9

    if (rota.status !== StatusRota.PLANEJADA) {
      throw new TransicaoInvalidaExcecao(
        `A rota ${id} está ${rota.status}. Só rota PLANEJADA pode ser iniciada.`,
      );
    }

    const hoje = hojeLocal();
    if (rota.data > hoje) {
      throw new UnprocessableEntityException(
        `Esta rota é do dia ${formatarData(rota.data)} e só pode começar nesse dia.`,
      );
    }

    // confere de novo, porque muita coisa pode ter mudado desde o planejamento
    const veiculo = rota.veiculo;
    this.conferirVeiculo(veiculo);
    if (veiculo.situacao !== SituacaoVeiculo.DISPONIVEL) {
      throw new IndisponivelExcecao(
        `O veículo ${veiculo.placa} está em outra rota agora.`,
      );
    }
    this.conferirMotoristaAtivo(rota.motorista);
    conferirHabilitacao(rota.motorista, veiculo, hoje);

    const outra = await this.rotasRepository.emAndamentoDoMotorista(
      rota.motoristaId,
    );
    if (outra) {
      throw new IndisponivelExcecao(
        `Você já tem a rota ${outra.id} em andamento. Conclua ela primeiro.`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      // o km não pode ser menor que o do veículo (o service do veículo confere)
      await this.veiculosService.registrarKm(
        veiculo.id,
        dto.kmInicial,
        manager,
      );
      await this.veiculosService.mudarSituacao(
        veiculo.id,
        SituacaoVeiculo.EM_ROTA,
        manager,
      );
      await this.rotasRepository.atualizar(
        id,
        {
          status: StatusRota.EM_ANDAMENTO,
          kmInicial: dto.kmInicial,
          iniciadaEm: new Date(),
        },
        manager,
      );
    });

    return this.buscarCompleta(id);
  }

  async concluir(
    id: number,
    dto: ConcluirRotaDto,
    usuario: UsuarioToken,
  ): Promise<Rota> {
    const rota = await this.buscarDoMotorista(id, usuario); // R9

    if (rota.status !== StatusRota.EM_ANDAMENTO) {
      throw new TransicaoInvalidaExcecao(
        `A rota ${id} está ${rota.status}. Só rota EM_ANDAMENTO pode ser concluída.`,
      );
    }

    // R10
    const pendentes = await this.entregasService.contarPendentes(id);
    if (pendentes > 0) {
      throw new UnprocessableEntityException(
        `Ainda existem entregas pendentes nesta rota (${pendentes}). Registre ou cancele antes de concluir.`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await this.veiculosService.registrarKm(
        rota.veiculoId,
        dto.kmFinal,
        manager,
      );
      await this.veiculosService.mudarSituacao(
        rota.veiculoId,
        SituacaoVeiculo.DISPONIVEL,
        manager,
      );
      await this.rotasRepository.atualizar(
        id,
        {
          status: StatusRota.CONCLUIDA,
          kmFinal: dto.kmFinal,
          concluidaEm: new Date(),
        },
        manager,
      );
    });

    return this.buscarCompleta(id);
  }

  async cancelar(id: number, motivo: string): Promise<Rota> {
    const rota = await this.buscar(id);

    // R8
    if (rota.status !== StatusRota.PLANEJADA) {
      throw new TransicaoInvalidaExcecao(
        `A rota ${id} está ${rota.status}. Só rota PLANEJADA pode ser cancelada.`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await this.rotasRepository.atualizar(
        id,
        { status: StatusRota.CANCELADA, motivoCancelamento: motivo },
        manager,
      );
      await this.entregasService.desvincularPendentes(id, manager);
    });

    return this.buscarCompleta(id);
  }

  // ---- usados pelo rastreamento e pelos abastecimentos ----

  emAndamentoDoMotorista(motoristaId: number): Promise<Rota | null> {
    return this.rotasRepository.emAndamentoDoMotorista(motoristaId);
  }

  emAndamentoDoVeiculo(veiculoId: number): Promise<Rota | null> {
    return this.rotasRepository.emAndamentoDoVeiculo(veiculoId);
  }

  listarEmAndamento(): Promise<Rota[]> {
    return this.rotasRepository.listarEmAndamento();
  }

  // ---- conferências ----

  private async buscarDoMotorista(id: number, usuario: UsuarioToken) {
    const rota = await this.buscar(id);
    if (rota.motorista.usuarioId !== usuario.sub) {
      throw new NotFoundException(`Rota ${id} não encontrada.`);
    }
    return rota;
  }

  private conferirVeiculo(veiculo: Veiculo) {
    if (!veiculo.ativo) {
      throw new UnprocessableEntityException(
        `O veículo ${veiculo.placa} está desativado.`,
      );
    }
    if (veiculo.situacao === SituacaoVeiculo.EM_MANUTENCAO) {
      throw new UnprocessableEntityException(
        `O veículo ${veiculo.placa} está em manutenção.`,
      );
    }
  }

  private conferirMotoristaAtivo(motorista: Motorista) {
    if (!motorista.usuario.ativo) {
      throw new UnprocessableEntityException(
        `O motorista ${motorista.usuario.nome} está desativado.`,
      );
    }
  }

  private async conferirDisponibilidade(
    data: string,
    veiculo: Veiculo,
    motorista: Motorista,
  ) {
    const abertas = await this.rotasRepository.abertasNoDia(data);
    const dia = formatarData(data);

    const doVeiculo = abertas.find((rota) => rota.veiculoId === veiculo.id);
    if (doVeiculo) {
      throw new IndisponivelExcecao(
        `O veículo ${veiculo.placa} já está na rota ${doVeiculo.id} do dia ${dia}.`,
      );
    }

    const doMotorista = abertas.find(
      (rota) => rota.motoristaId === motorista.id,
    );
    if (doMotorista) {
      throw new IndisponivelExcecao(
        `${motorista.usuario.nome} já está na rota ${doMotorista.id} do dia ${dia}.`,
      );
    }
  }

  private conferirCapacidade(veiculo: Veiculo, entregas: Entrega[]) {
    if (!veiculo.capacidadeKg) return;

    const carga = entregas.reduce((soma, e) => soma + (e.pesoKg ?? 0), 0);
    if (carga > veiculo.capacidadeKg) {
      throw new UnprocessableEntityException(
        `A carga das entregas (${carga} kg) passa da capacidade do veículo ${veiculo.placa} (${veiculo.capacidadeKg} kg).`,
      );
    }
  }

  // junta em cada rota quantas entregas ela tem de cada status
  private async comResumo(rotas: Rota[]): Promise<RotaComResumo[]> {
    const resumos = await this.entregasService.resumoPorRota(
      rotas.map((rota) => rota.id),
    );
    return rotas.map((rota) =>
      Object.assign(rota, { resumoEntregas: resumos.get(rota.id)! }),
    );
  }
}
