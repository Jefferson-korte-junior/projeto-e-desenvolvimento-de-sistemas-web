import { SituacaoValidade } from '../tipos/situacao-validade.enum';
import {
  dataHoraNoBanco,
  diasDoPeriodo,
  diasEntre,
  formatarData,
  situacaoDaValidade,
  somarDias,
} from './datas';
import { distanciaDoTrajeto, distanciaKm } from './distancia';
import { arredondar, porcentagem } from './valores';

describe('datas', () => {
  it('soma e subtrai dias, virando mês e ano', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(somarDias('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('conta os dias entre duas datas', () => {
    expect(diasEntre('2026-12-16', '2026-12-28')).toBe(12);
    expect(diasEntre('2026-12-16', '2026-12-11')).toBe(-5);
  });

  it('formata para o padrão brasileiro', () => {
    expect(formatarData('2026-12-16')).toBe('16/12/2026');
  });

  it('grava data e hora em UTC no formato do banco', () => {
    const data = new Date('2026-12-16T18:30:00.000Z');
    expect(dataHoraNoBanco(data)).toBe('2026-12-16 18:30:00.000');
  });

  it('lista os dias do período contando o primeiro e o último', () => {
    expect(diasDoPeriodo('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  describe('situacaoDaValidade (RF10)', () => {
    const hoje = '2026-12-16';

    it('vencida quando a data já passou', () => {
      expect(situacaoDaValidade('2026-12-11', hoje)).toEqual({
        situacao: SituacaoValidade.VENCIDA,
        diasRestantes: -5,
      });
    });

    it('no próprio dia ainda vale, mas avisa', () => {
      expect(situacaoDaValidade('2026-12-16', hoje).situacao).toBe(
        SituacaoValidade.VENCE_EM_BREVE,
      );
    });

    it('avisa até 30 dias antes', () => {
      expect(situacaoDaValidade('2027-01-15', hoje).situacao).toBe(
        SituacaoValidade.VENCE_EM_BREVE,
      );
      expect(situacaoDaValidade('2027-01-16', hoje).situacao).toBe(
        SituacaoValidade.VALIDA,
      );
    });
  });
});

describe('distancia', () => {
  it('mede a distância em linha reta entre duas cidades', () => {
    const santaHelena = { latitude: -24.8605, longitude: -54.3318 };
    const cascavel = { latitude: -24.9555, longitude: -53.4552 };
    // uns 89 km em linha reta
    expect(distanciaKm(santaHelena, cascavel)).toBeCloseTo(89, 0);
  });

  it('soma o trajeto ponto a ponto', () => {
    const a = { latitude: 0, longitude: 0 };
    const b = { latitude: 0, longitude: 1 };
    const ida = distanciaKm(a, b);
    expect(distanciaDoTrajeto([a, b, a])).toBeCloseTo(ida * 2, 6);
    expect(distanciaDoTrajeto([a])).toBe(0);
  });
});

describe('valores', () => {
  it('arredonda dinheiro e porcentagem', () => {
    expect(arredondar(19.990000000000002)).toBe(19.99);
    expect(arredondar(3.14159, 3)).toBe(3.142);
    expect(porcentagem(6, 7)).toBe(85.7);
    // sem base para calcular não inventa 0%
    expect(porcentagem(0, 0)).toBeNull();
  });
});
