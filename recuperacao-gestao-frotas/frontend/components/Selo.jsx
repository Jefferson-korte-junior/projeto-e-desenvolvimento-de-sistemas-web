import { rotulo } from "@/lib/formatos";

// Etiqueta colorida para os status. Verde é o que está bem, amarelo pede
// atenção, vermelho é problema e azul é o que está andando agora.
const CORES = {
  CONCLUIDA: "bg-green-100 text-green-800",
  DISPONIVEL: "bg-green-100 text-green-800",
  VALIDA: "bg-green-100 text-green-800",
  ATIVO: "bg-green-100 text-green-800",

  EM_ANDAMENTO: "bg-blue-100 text-blue-800",
  EM_ROTA: "bg-blue-100 text-blue-800",
  PLANEJADA: "bg-sky-100 text-sky-800",

  PENDENTE: "bg-slate-200 text-slate-700",
  AGENDADA: "bg-amber-100 text-amber-800",
  ATRASADA: "bg-amber-100 text-amber-800",
  VENCE_EM_BREVE: "bg-amber-100 text-amber-800",
  EM_MANUTENCAO: "bg-orange-100 text-orange-800",

  CANCELADA: "bg-red-100 text-red-800",
  VENCIDA: "bg-red-100 text-red-800",
  INATIVO: "bg-slate-200 text-slate-600",
};

const TEXTOS = { ATIVO: "Ativo", INATIVO: "Inativo" };

export default function Selo({ valor }) {
  const cor = CORES[valor] ?? "bg-slate-100 text-slate-700";
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cor}`}>
      {TEXTOS[valor] ?? rotulo(valor)}
    </span>
  );
}
