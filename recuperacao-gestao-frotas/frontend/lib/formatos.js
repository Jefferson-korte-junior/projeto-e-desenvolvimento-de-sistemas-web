// Formatação usada nas telas: datas, dinheiro, números e o nome em
// português de cada status que vem da API.

const ROTULOS = {
  // entregas e rotas
  PENDENTE: "Pendente",
  CONCLUIDA: "Concluída",
  ATRASADA: "Atrasada",
  CANCELADA: "Cancelada",
  PLANEJADA: "Planejada",
  EM_ANDAMENTO: "Em andamento",
  // veículos
  DISPONIVEL: "Disponível",
  EM_ROTA: "Em rota",
  EM_MANUTENCAO: "Em manutenção",
  MOTO: "Moto",
  CARRO: "Carro",
  VAN: "Van",
  CAMINHAO: "Caminhão",
  CARRETA: "Carreta",
  // manutenções
  AGENDADA: "Agendada",
  PREVENTIVA: "Preventiva",
  CORRETIVA: "Corretiva",
  // validade de CNH, seguro e documentos
  VALIDA: "Em dia",
  VENCE_EM_BREVE: "Vence em breve",
  VENCIDA: "Vencida",
  // combustível
  DIESEL: "Diesel",
  GASOLINA: "Gasolina",
  ETANOL: "Etanol",
  // documentos e alertas
  CNH: "CNH",
  CRLV: "CRLV",
  APOLICE_SEGURO: "Apólice de seguro",
  LAUDO: "Laudo",
  NOTA_FISCAL: "Nota fiscal",
  OUTRO: "Outro",
  SEGURO: "Seguro",
  LICENCIAMENTO: "Licenciamento",
  DOCUMENTO: "Documento",
  REVISAO: "Revisão",
  // perfis
  MOTORISTA: "Motorista",
  OPERADOR: "Operador logístico",
  GESTOR: "Gestor de frota",
  MECANICO: "Mecânico",
  ADMIN: "Administrador",
};

export function rotulo(valor) {
  return ROTULOS[valor] ?? valor;
}

// "2026-12-16" vira "16/12/2026". Data com hora usa o fuso do navegador.
export function formatarData(valor) {
  if (!valor) return "-";
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split("-");
    return `${dia}/${mes}/${ano}`;
  }
  return new Date(valor).toLocaleDateString("pt-BR");
}

export function formatarDataHora(valor) {
  if (!valor) return "-";
  return new Date(valor).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function formatarHora(valor) {
  if (!valor) return "-";
  return new Date(valor).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatarDinheiro(valor) {
  return Number(valor ?? 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatarNumero(valor, casas = 0) {
  if (valor === null || valor === undefined) return "-";
  return Number(valor).toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

// Data de hoje no formato do <input type="date"> (AAAA-MM-DD)
export function hoje() {
  return paraInput(new Date());
}

// soma dias numa data AAAA-MM-DD (número negativo volta no tempo)
export function somarDias(data, dias) {
  const [ano, mes, dia] = data.split("-").map(Number);
  return paraInput(new Date(ano, mes - 1, dia + dias));
}

function paraInput(data) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}

// "1 cancelada", "2 canceladas"
export function contar(quantidade, singular, plural) {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}
