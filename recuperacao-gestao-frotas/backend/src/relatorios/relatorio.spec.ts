import { paraCsv, Relatorio } from './relatorio';

describe('paraCsv (RF12)', () => {
  const relatorio: Relatorio = {
    titulo: 'Relatório financeiro',
    periodo: { de: '2026-12-01', ate: '2026-12-16' },
    geradoEm: '2026-12-16T12:00:00.000Z',
    secoes: [
      {
        titulo: 'Custos por veículo',
        colunas: [
          { campo: 'placa', titulo: 'Placa', tipo: 'texto' },
          { campo: 'litros', titulo: 'Litros', tipo: 'decimal' },
          { campo: 'custo', titulo: 'Custo', tipo: 'dinheiro' },
          { campo: 'dia', titulo: 'Último abastecimento', tipo: 'data' },
        ],
        linhas: [
          { placa: 'RHA1B23', litros: 210.5, custo: 1290.4, dia: '2026-12-15' },
          { placa: '=1+1', litros: null, custo: 0, dia: null },
          { placa: 'Posto "Central"; Matriz', litros: 1, custo: 1, dia: null },
        ],
        totais: { placa: null, litros: 211.5, custo: 1291.4, dia: null },
      },
    ],
  };

  const csv = paraCsv(relatorio);
  const linhas = csv.split('\r\n');

  it('começa com o BOM para o Excel ler os acentos', () => {
    expect(csv.startsWith('\uFEFF')).toBe(true);
  });

  it('usa ponto e vírgula e vírgula nos decimais', () => {
    expect(linhas[1]).toBe('Período;01/12/2026 a 16/12/2026');
    expect(linhas[3]).toBe('Placa;Litros;Custo;Último abastecimento');
    expect(linhas[4]).toBe('RHA1B23;210,5;1290,40;15/12/2026');
  });

  it('não deixa texto virar fórmula no Excel', () => {
    expect(linhas[5]).toBe("'=1+1;;0,00;");
  });

  it('também protege a fórmula escondida atrás de um tab', () => {
    const tab = String.fromCharCode(9);
    const comTab = paraCsv({
      ...relatorio,
      secoes: [
        {
          ...relatorio.secoes[0],
          linhas: [{ placa: `${tab}=1+1`, litros: 1, custo: 1, dia: null }],
        },
      ],
    });
    expect(comTab.split('\r\n')[4]).toBe(`'${tab}=1+1;1,0;1,00;`);
  });

  it('coloca entre aspas o texto com ; ou aspas', () => {
    expect(linhas[6]).toBe('"Posto ""Central""; Matriz";1,0;1,00;');
  });

  it('fecha a seção com a linha de total', () => {
    expect(linhas[7]).toBe('Total;211,5;1291,40;');
  });
});
