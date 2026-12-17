import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { hojeLocal } from '../comum/utils/datas';
import { StatusEntrega } from '../entregas/entrega.enums';
import { RotasService } from '../rotas/rotas.service';
import { SituacaoVeiculo } from '../veiculos/veiculo.enums';
import { VeiculosService } from '../veiculos/veiculos.service';
import { RegistrarPosicaoDto } from './dto/posicao.dto';
import { RastreamentoRepository } from './rastreamento.repository';

// Veículo em rota que passa disso sem mandar posição fica "sem sinal"
export const TEMPO_SEM_SINAL_MS = 2 * 60 * 1000;

// Regras do rastreamento (RF5):
// R1. O rastreador se identifica pela placa e pela chave de integração.
// R2. Cada posição fica ligada à rota em andamento do veículo, se tiver.
// R3. Veículo em rota que fica 2 minutos sem mandar posição aparece
//     como "sem sinal" no mapa.
@Injectable()
export class RastreamentoService {
  constructor(
    private readonly rastreamentoRepository: RastreamentoRepository,
    private readonly veiculosService: VeiculosService,
    private readonly rotasService: RotasService,
  ) {}

  async registrar(dto: RegistrarPosicaoDto) {
    const veiculo = await this.veiculosService.buscarPorPlaca(dto.placa); // R1
    if (!veiculo.ativo) {
      throw new UnprocessableEntityException(
        `O veículo ${veiculo.placa} está desativado.`,
      );
    }

    const rota = await this.rotasService.emAndamentoDoVeiculo(veiculo.id); // R2
    const posicao = await this.rastreamentoRepository.criar({
      veiculoId: veiculo.id,
      rotaId: rota?.id ?? null,
      latitude: dto.latitude,
      longitude: dto.longitude,
      velocidade: dto.velocidade ?? null,
    });

    return {
      id: posicao.id,
      placa: veiculo.placa,
      rotaId: posicao.rotaId,
      registradaEm: posicao.registradaEm,
    };
  }

  // O mapa do operador: todo veículo ativo com a última posição conhecida
  async atual() {
    const [veiculos, posicoes, rotas] = await Promise.all([
      this.veiculosService.listarAtivos(),
      this.rastreamentoRepository.ultimasPosicoes(),
      this.rotasService.listarEmAndamento(),
    ]);

    const posicaoDoVeiculo = new Map(posicoes.map((p) => [p.veiculoId, p]));
    const rotaDoVeiculo = new Map(rotas.map((r) => [r.veiculoId, r]));
    const agora = Date.now();

    return veiculos.map((veiculo) => {
      const posicao = posicaoDoVeiculo.get(veiculo.id);
      const rota = rotaDoVeiculo.get(veiculo.id);

      // R3
      const semSinal =
        veiculo.situacao === SituacaoVeiculo.EM_ROTA &&
        (!posicao ||
          agora - posicao.registradaEm.getTime() > TEMPO_SEM_SINAL_MS);

      return {
        veiculoId: veiculo.id,
        placa: veiculo.placa,
        modelo: `${veiculo.marca} ${veiculo.modelo}`,
        tipo: veiculo.tipo,
        situacao: veiculo.situacao,
        semSinal,
        centro: veiculo.centro.nome,
        posicao: posicao
          ? {
              latitude: posicao.latitude,
              longitude: posicao.longitude,
              velocidade: posicao.velocidade,
              registradaEm: posicao.registradaEm,
            }
          : null,
        rota: rota
          ? {
              id: rota.id,
              descricao: rota.descricao,
              motorista: rota.motorista.usuario.nome,
            }
          : null,
      };
    });
  }

  // caminho que o veículo fez num dia
  async trajeto(veiculoId: number, data: string = hojeLocal()) {
    const veiculo = await this.veiculosService.buscar(veiculoId);
    const pontos = await this.rastreamentoRepository.trajetoDoDia(
      veiculoId,
      data,
    );
    return {
      veiculoId: veiculo.id,
      placa: veiculo.placa,
      data,
      pontos: pontos.map((p) => ({
        latitude: p.latitude,
        longitude: p.longitude,
        velocidade: p.velocidade,
        rotaId: p.rotaId,
        registradaEm: p.registradaEm,
      })),
    };
  }

  // Usado pelo simulador de GPS (npm run simular-gps): para cada rota em
  // andamento diz onde o veículo está e para onde ele deve ir agora
  async rotasParaSimular() {
    const rotas = await this.rotasService.listarEmAndamento();

    return Promise.all(
      rotas.map(async (rota) => {
        const completa = await this.rotasService.buscarCompleta(rota.id);
        const ultima = await this.rastreamentoRepository.ultimaDoVeiculo(
          rota.veiculoId,
        );
        const proxima = completa.entregas.find(
          (e) => e.status === StatusEntrega.PENDENTE,
        );

        // sem entrega pendente, o veículo volta para o centro
        const destino = proxima
          ? {
              latitude: proxima.latitude,
              longitude: proxima.longitude,
              nome: `entrega ${proxima.id} (${proxima.destinatario})`,
            }
          : {
              latitude: rota.centro.latitude,
              longitude: rota.centro.longitude,
              nome: `volta para ${rota.centro.nome}`,
            };

        return {
          rotaId: rota.id,
          placa: rota.veiculo.placa,
          posicaoAtual: ultima
            ? { latitude: ultima.latitude, longitude: ultima.longitude }
            : {
                latitude: rota.centro.latitude,
                longitude: rota.centro.longitude,
              },
          destino,
        };
      }),
    );
  }
}
