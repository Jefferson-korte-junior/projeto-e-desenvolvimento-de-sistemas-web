import { HabilitacaoInvalidaExcecao } from '../comum/excecoes/habilitacao-invalida.excecao';
import type { Veiculo } from '../veiculos/veiculo.entity';
import { categoriaCobre, conferirHabilitacao } from './cnh';
import type { Motorista } from './motorista.entity';

describe('CNH (RF3)', () => {
  describe('categoriaCobre', () => {
    // [categoria da CNH, categoria que o veículo exige, pode dirigir?]
    const casos: [string, string, boolean][] = [
      ['B', 'B', true],
      ['C', 'B', true], // categoria maior dirige as menores
      ['E', 'C', true],
      ['D', 'E', false],
      ['B', 'C', false],
      ['A', 'A', true],
      ['A', 'B', false], // só moto não dirige carro
      ['B', 'A', false], // só carro não dirige moto
      ['AB', 'A', true],
      ['AB', 'B', true],
      ['AD', 'C', true],
      ['AC', 'E', false],
    ];

    it.each(casos)('CNH %s para veículo %s: %s', (cnh, exigida, esperado) => {
      expect(categoriaCobre(cnh, exigida)).toBe(esperado);
    });
  });

  describe('conferirHabilitacao', () => {
    const motorista = {
      usuario: { nome: 'Diego Ramos' },
      cnhCategoria: 'C',
      cnhValidade: '2026-12-28',
    } as Motorista;

    const caminhao = { placa: 'BRA3D45', categoriaExigida: 'C' } as Veiculo;
    const carreta = { placa: 'RHB2C34', categoriaExigida: 'E' } as Veiculo;

    it('aceita quando a CNH vale no dia e a categoria serve', () => {
      expect(() =>
        conferirHabilitacao(motorista, caminhao, '2026-12-20'),
      ).not.toThrow();
    });

    it('aceita no próprio dia da validade', () => {
      expect(() =>
        conferirHabilitacao(motorista, caminhao, '2026-12-28'),
      ).not.toThrow();
    });

    it('recusa quando a CNH vence antes do dia da rota', () => {
      expect(() =>
        conferirHabilitacao(motorista, caminhao, '2026-12-29'),
      ).toThrow(
        'A CNH de Diego Ramos vale até 28/12/2026, antes do dia da rota (29/12/2026).',
      );
    });

    it('recusa categoria que não serve, com o código CNH_INVALIDA', () => {
      let erro: HabilitacaoInvalidaExcecao | undefined;
      try {
        conferirHabilitacao(motorista, carreta, '2026-12-20');
      } catch (e) {
        erro = e as HabilitacaoInvalidaExcecao;
      }

      expect(erro).toBeInstanceOf(HabilitacaoInvalidaExcecao);
      expect(erro!.getStatus()).toBe(422);
      expect(erro!.getResponse()).toEqual({
        message:
          'A CNH de Diego Ramos é categoria C e o veículo RHB2C34 exige categoria E.',
        codigo: 'CNH_INVALIDA',
      });
    });
  });
});
