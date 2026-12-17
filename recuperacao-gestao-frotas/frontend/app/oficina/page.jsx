"use client";

import Link from "next/link";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import Selo from "@/components/Selo";
import { formatarData, formatarDataHora, formatarDinheiro, formatarNumero, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// Tela inicial do mecânico: o que está na oficina agora, o que está
// agendado e o que foi concluído por último (RF8 e RF9)
export default function Oficina() {
  const andamento = useRequisicao("/manutencoes?status=EM_ANDAMENTO&limite=50");
  const agendadas = useRequisicao("/manutencoes?status=AGENDADA&limite=50");
  const concluidas = useRequisicao("/manutencoes?status=CONCLUIDA&limite=10");

  return (
    <div className="space-y-6">
      <h1 className="titulo">Oficina</h1>

      <Lista
        titulo="Em andamento"
        requisicao={andamento}
        vazio="Nenhum veículo na oficina agora."
        destaque="border-l-blue-600"
      />
      <Lista
        titulo="Agendadas"
        requisicao={agendadas}
        vazio="Nenhuma manutenção agendada."
        destaque="border-l-amber-500"
      />
      <Lista titulo="Concluídas por último" requisicao={concluidas} vazio="Nenhuma manutenção concluída." />
    </div>
  );
}

function Lista({ titulo, requisicao, vazio, destaque = "border-l-slate-300" }) {
  const { dados, erro, carregando } = requisicao;

  return (
    <section>
      <h2 className="subtitulo">{titulo}</h2>
      <Aviso erro={erro} />
      {carregando && !dados && <Carregando />}
      {dados && dados.itens.length === 0 && <p className="text-sm text-slate-500">{vazio}</p>}

      <div className="grid gap-3 md:grid-cols-2">
        {dados?.itens.map((m) => (
          <Link
            key={m.id}
            href={`/oficina/${m.id}`}
            className={`cartao block border-l-4 hover:bg-slate-50 ${destaque}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {m.veiculo.placa} <span className="font-normal text-slate-500">{m.veiculo.modelo}</span>
                </p>
                <p className="text-sm">
                  {rotulo(m.tipo)}: {m.descricao}
                </p>
              </div>
              <Selo valor={m.status} />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {m.status === "AGENDADA" && m.dataPrevista && `Prevista para ${formatarData(m.dataPrevista)}. `}
              {m.status === "AGENDADA" && m.kmPrevisto && `Aos ${formatarNumero(m.kmPrevisto)} km (o veículo está com ${formatarNumero(m.veiculo.kmAtual)} km). `}
              {m.iniciadaEm && m.status === "EM_ANDAMENTO" && `Começou em ${formatarDataHora(m.iniciadaEm)}. `}
              {m.concluidaEm && `Concluída em ${formatarDataHora(m.concluidaEm)}. `}
              {m.mecanico && `Mecânico: ${m.mecanico.nome}. `}
              {m.custoTotal > 0 && `Custo: ${formatarDinheiro(m.custoTotal)}.`}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
