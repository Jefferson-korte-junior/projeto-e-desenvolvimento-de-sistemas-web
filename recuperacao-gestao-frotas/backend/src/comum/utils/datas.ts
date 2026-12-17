import { SituacaoValidade } from '../tipos/situacao-validade.enum';

// Quantos dias antes de vencer o sistema já começa a avisar (RF10)
export const DIAS_DE_AVISO = 30;

// Data no formato 2026-12-16, no fuso do servidor.
// É o mesmo formato das colunas "date" do banco e do <input type="date">,
// então dá para comparar como texto (<, <=, >=).
export function dataLocal(data: Date = new Date()): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

export function hojeLocal(): string {
  return dataLocal(new Date());
}

// Soma dias numa data AAAA-MM-DD (número negativo volta no tempo)
export function somarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  return dataLocal(new Date(ano, mes - 1, dia + dias));
}

// Quantos dias faltam de "de" até "ate". Negativo quando já passou.
export function diasEntre(de: string, ate: string): number {
  const [ano1, mes1, dia1] = de.split('-').map(Number);
  const [ano2, mes2, dia2] = ate.split('-').map(Number);
  const umDia = 24 * 60 * 60 * 1000;
  // Date.UTC para o horário de verão não bagunçar a conta
  return Math.round(
    (Date.UTC(ano2, mes2 - 1, dia2) - Date.UTC(ano1, mes1 - 1, dia1)) / umDia,
  );
}

// Situação de qualquer coisa que vence (CNH, seguro, documento...).
// Vence no fim do dia da validade: no próprio dia ainda está valendo.
export function situacaoDaValidade(validade: string, hoje = hojeLocal()) {
  const diasRestantes = diasEntre(hoje, validade);

  let situacao = SituacaoValidade.VALIDA;
  if (diasRestantes < 0) {
    situacao = SituacaoValidade.VENCIDA;
  } else if (diasRestantes <= DIAS_DE_AVISO) {
    situacao = SituacaoValidade.VENCE_EM_BREVE;
  }

  return { situacao, diasRestantes };
}

// 2026-12-16 vira 16/12/2026 (para as mensagens de erro e os relatórios)
export function formatarData(data: string): string {
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}

// Data e hora em UTC no mesmo formato que o TypeORM grava no SQLite
// (2026-12-16 18:30:00.000). Usado nas consultas em SQL puro.
export function dataHoraNoBanco(data: Date = new Date()): string {
  return data.toISOString().replace('T', ' ').replace('Z', '');
}

// Lista os dias de "de" até "ate", contando os dois
export function diasDoPeriodo(de: string, ate: string): string[] {
  const dias: string[] = [];
  for (let dia = de; dia <= ate; dia = somarDias(dia, 1)) {
    dias.push(dia);
  }
  return dias;
}
