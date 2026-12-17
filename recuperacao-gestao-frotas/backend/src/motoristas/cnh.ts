import { HabilitacaoInvalidaExcecao } from '../comum/excecoes/habilitacao-invalida.excecao';
import { formatarData } from '../comum/utils/datas';
import type { Veiculo } from '../veiculos/veiculo.entity';
import type { Motorista } from './motorista.entity';

// Categorias de CNH que o sistema aceita.
// AB, AC, AD e AE são de quem tem moto e mais uma categoria de carro.
export const CATEGORIAS_CNH = ['A', 'B', 'C', 'D', 'E', 'AB', 'AC', 'AD', 'AE'];

// Da menor para a maior. Quem tem uma categoria também dirige as anteriores
// (quem tem E dirige D, C e B). A moto (A) fica de fora dessa ordem.
const ORDEM_CARRO = ['B', 'C', 'D', 'E'];

// A CNH do motorista serve para a categoria que o veículo exige?
export function categoriaCobre(categoriaCnh: string, exigida: string): boolean {
  if (exigida === 'A') {
    return categoriaCnh.includes('A');
  }

  // "AD" vira "D", "A" vira "" (só moto)
  const parteCarro = categoriaCnh.replace('A', '');
  if (!parteCarro) {
    return false;
  }
  return ORDEM_CARRO.indexOf(parteCarro) >= ORDEM_CARRO.indexOf(exigida);
}

// RF3: antes de colocar o motorista num veículo, confere a CNH dele.
// A CNH precisa valer no dia da rota e a categoria precisa servir para o
// tipo do veículo. Se não der, responde 422 com o código CNH_INVALIDA.
export function conferirHabilitacao(
  motorista: Motorista,
  veiculo: Veiculo,
  data: string,
): void {
  const nome = motorista.usuario.nome;

  // vence no fim do dia: no próprio dia da validade ainda pode dirigir
  if (motorista.cnhValidade < data) {
    throw new HabilitacaoInvalidaExcecao(
      `A CNH de ${nome} vale até ${formatarData(motorista.cnhValidade)}, antes do dia da rota (${formatarData(data)}).`,
    );
  }

  if (!categoriaCobre(motorista.cnhCategoria, veiculo.categoriaExigida)) {
    throw new HabilitacaoInvalidaExcecao(
      `A CNH de ${nome} é categoria ${motorista.cnhCategoria} e o veículo ${veiculo.placa} exige categoria ${veiculo.categoriaExigida}.`,
    );
  }
}
