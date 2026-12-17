import {
  BadRequestException,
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
import { IndisponivelExcecao } from '../comum/excecoes/indisponivel.excecao';
import { TransicaoInvalidaExcecao } from '../comum/excecoes/transicao-invalida.excecao';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { hojeLocal } from '../comum/utils/datas';
import { arredondar } from '../comum/utils/valores';
import { Veiculo } from '../veiculos/veiculo.entity';
import { SituacaoVeiculo } from '../veiculos/veiculo.enums';
import { VeiculosService } from '../veiculos/veiculos.service';
import {
  ConcluirManutencaoDto,
  CriarManutencaoDto,
  CriarServicoDto,
  ListarManutencoesDto,
} from './dto/manutencao.dto';
import { Manutencao } from './manutencao.entity';
import { StatusManutencao, TipoManutencao } from './manutencao.enums';
import { ManutencoesRepository } from './manutencoes.repository';

// Regras das manutenções (RF8 e RF9):
// R1. Preventiva precisa de data prevista ou de km previsto (a revisão
//     vence pelo que chegar primeiro).
// R2. A data prevista não pode ser no passado e o km previsto precisa ser
//     maior que o km atual do veículo.
// R3. Fluxo: AGENDADA -> EM_ANDAMENTO -> CONCLUIDA. Só a AGENDADA pode
//     ser cancelada.
// R4. O mecânico inicia: o veículo não pode estar em rota nem em outra
//     manutenção. Enquanto isso o veículo fica EM_MANUTENCAO e não entra
//     em rota nenhuma.
// R5. Serviço só entra com a manutenção em andamento. O custo total é a
//     soma de peças e mão de obra dos serviços.
// R6. Só conclui com pelo menos um serviço lançado. O veículo volta para
//     DISPONIVEL.
// R7. Ao concluir dá para já agendar a próxima preventiva.
@Injectable()
export class ManutencoesService {
  constructor(
    private readonly manutencoesRepository: ManutencoesRepository,
    private readonly veiculosService: VeiculosService,
    private readonly dataSource: DataSource,
  ) {}

  async listar(filtros: ListarManutencoesDto): Promise<Pagina<Manutencao>> {
    const [itens, total] = await this.manutencoesRepository.listar({
      status: filtros.status,
      tipo: filtros.tipo,
      veiculoId: filtros.veiculoId,
      ...calcularSalto(filtros),
    });
    return montarPagina(itens, total, filtros);
  }

  async buscar(id: number): Promise<Manutencao> {
    const manutencao = await this.manutencoesRepository.buscarPorId(id);
    if (!manutencao) {
      throw new NotFoundException(`Manutenção ${id} não encontrada.`);
    }
    return manutencao;
  }

  async criar(dto: CriarManutencaoDto): Promise<Manutencao> {
    const veiculo = await this.veiculosService.buscar(dto.veiculoId);

    // R1
    if (
      dto.tipo === TipoManutencao.PREVENTIVA &&
      !dto.dataPrevista &&
      !dto.kmPrevisto
    ) {
      throw new BadRequestException(
        'Manutenção preventiva precisa de dataPrevista ou kmPrevisto.',
      );
    }
    this.conferirPrevisao(veiculo, dto.dataPrevista, dto.kmPrevisto); // R2

    const criada = await this.manutencoesRepository.criar({
      veiculoId: veiculo.id,
      tipo: dto.tipo,
      descricao: dto.descricao,
      status: StatusManutencao.AGENDADA,
      dataPrevista: dto.dataPrevista ?? null,
      kmPrevisto: dto.kmPrevisto ?? null,
      custoTotal: 0,
    });
    return this.buscar(criada.id);
  }

  async iniciar(id: number, usuario: UsuarioToken): Promise<Manutencao> {
    const manutencao = await this.buscar(id);
    this.conferirStatus(manutencao, StatusManutencao.AGENDADA, 'iniciada'); // R3

    // R4
    const veiculo = manutencao.veiculo;
    if (veiculo.situacao === SituacaoVeiculo.EM_ROTA) {
      throw new UnprocessableEntityException(
        `O veículo ${veiculo.placa} está em rota. Espere ele voltar para começar a manutenção.`,
      );
    }
    if (veiculo.situacao === SituacaoVeiculo.EM_MANUTENCAO) {
      throw new IndisponivelExcecao(
        `O veículo ${veiculo.placa} já está em outra manutenção.`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await this.manutencoesRepository.atualizar(
        id,
        {
          status: StatusManutencao.EM_ANDAMENTO,
          mecanicoId: usuario.sub,
          iniciadaEm: new Date(),
        },
        manager,
      );
      await this.veiculosService.mudarSituacao(
        veiculo.id,
        SituacaoVeiculo.EM_MANUTENCAO,
        manager,
      );
    });

    return this.buscar(id);
  }

  async adicionarServico(
    id: number,
    dto: CriarServicoDto,
    usuario: UsuarioToken,
  ): Promise<Manutencao> {
    const manutencao = await this.buscar(id);

    // R5
    if (manutencao.status !== StatusManutencao.EM_ANDAMENTO) {
      throw new TransicaoInvalidaExcecao(
        `A manutenção ${id} está ${manutencao.status}. Serviço só entra com a manutenção EM_ANDAMENTO.`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await this.manutencoesRepository.criarServico(
        {
          manutencaoId: id,
          mecanicoId: usuario.sub,
          descricao: dto.descricao,
          pecas: dto.pecas ?? null,
          custoPecas: dto.custoPecas,
          custoMaoObra: dto.custoMaoObra,
        },
        manager,
      );

      // R5: recalcula o total com o serviço novo
      const total = await this.manutencoesRepository.somarServicos(id, manager);
      await this.manutencoesRepository.atualizar(
        id,
        { custoTotal: arredondar(total) },
        manager,
      );
    });

    return this.buscar(id);
  }

  async concluir(id: number, dto: ConcluirManutencaoDto): Promise<Manutencao> {
    const manutencao = await this.buscar(id);
    this.conferirStatus(manutencao, StatusManutencao.EM_ANDAMENTO, 'concluída'); // R3

    // R6
    const quantidade = await this.manutencoesRepository.contarServicos(id);
    if (quantidade === 0) {
      throw new UnprocessableEntityException(
        'Lance pelo menos um serviço antes de concluir a manutenção.',
      );
    }

    // R7: a próxima revisão segue as mesmas regras de uma nova (R2)
    const agendaProxima = Boolean(dto.proximaData || dto.proximoKm);
    if (agendaProxima) {
      this.conferirPrevisao(manutencao.veiculo, dto.proximaData, dto.proximoKm);
    }

    await this.dataSource.transaction(async (manager) => {
      await this.manutencoesRepository.atualizar(
        id,
        {
          status: StatusManutencao.CONCLUIDA,
          concluidaEm: new Date(),
          observacao: dto.observacao ?? manutencao.observacao,
        },
        manager,
      );
      await this.veiculosService.mudarSituacao(
        manutencao.veiculoId,
        SituacaoVeiculo.DISPONIVEL,
        manager,
      );

      if (agendaProxima) {
        await this.manutencoesRepository.criar(
          {
            veiculoId: manutencao.veiculoId,
            tipo: TipoManutencao.PREVENTIVA,
            descricao:
              manutencao.tipo === TipoManutencao.PREVENTIVA
                ? manutencao.descricao
                : 'Revisão preventiva',
            status: StatusManutencao.AGENDADA,
            dataPrevista: dto.proximaData ?? null,
            kmPrevisto: dto.proximoKm ?? null,
            custoTotal: 0,
          },
          manager,
        );
      }
    });

    return this.buscar(id);
  }

  async cancelar(id: number, motivo: string): Promise<Manutencao> {
    const manutencao = await this.buscar(id);
    this.conferirStatus(manutencao, StatusManutencao.AGENDADA, 'cancelada'); // R3

    await this.manutencoesRepository.atualizar(id, {
      status: StatusManutencao.CANCELADA,
      observacao: `Cancelada: ${motivo}`,
    });
    return this.buscar(id);
  }

  // RF9: tudo o que já foi feito num veículo
  async historicoDoVeiculo(veiculoId: number) {
    const veiculo = await this.veiculosService.buscar(veiculoId);
    const manutencoes =
      await this.manutencoesRepository.listarDoVeiculo(veiculoId);

    const totalGasto = manutencoes
      .filter((m) => m.status === StatusManutencao.CONCLUIDA)
      .reduce((soma, m) => soma + m.custoTotal, 0);

    return {
      veiculo,
      totalGasto: arredondar(totalGasto),
      quantidadeServicos: manutencoes.reduce(
        (soma, m) => soma + m.servicos.length,
        0,
      ),
      manutencoes,
    };
  }

  // usado pelos alertas (RF10)
  preventivasAgendadas(): Promise<Manutencao[]> {
    return this.manutencoesRepository.preventivasAgendadas();
  }

  // ---- conferências ----

  private conferirStatus(
    manutencao: Manutencao,
    esperado: StatusManutencao,
    acao: string,
  ) {
    if (manutencao.status !== esperado) {
      throw new TransicaoInvalidaExcecao(
        `A manutenção ${manutencao.id} está ${manutencao.status}. Só manutenção ${esperado} pode ser ${acao}.`,
      );
    }
  }

  private conferirPrevisao(veiculo: Veiculo, data?: string, km?: number) {
    if (data && data < hojeLocal()) {
      throw new UnprocessableEntityException(
        'A data prevista não pode ser no passado.',
      );
    }
    if (km && km <= veiculo.kmAtual) {
      throw new UnprocessableEntityException(
        `O km previsto precisa ser maior que o km atual do veículo ${veiculo.placa} (${veiculo.kmAtual}).`,
      );
    }
  }
}
