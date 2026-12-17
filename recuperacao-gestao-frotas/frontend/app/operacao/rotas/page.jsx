"use client";

import Link from "next/link";
import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import Paginacao from "@/components/Paginacao";
import Selo from "@/components/Selo";
import { comFiltros } from "@/lib/api";
import { formatarData, formatarNumero } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// RF4: rotas planejadas e distribuídas para os motoristas
export default function Rotas() {
  const [filtros, setFiltros] = useState({ status: "", data: "" });
  const [pagina, setPagina] = useState(1);

  const { dados, erro, carregando } = useRequisicao(comFiltros("/rotas", { ...filtros, pagina, limite: 10 }));

  function mudarFiltro(nome, valor) {
    setFiltros({ ...filtros, [nome]: valor });
    setPagina(1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">Rotas</h1>
        <Link href="/operacao/rotas/nova" className="botao">
          Planejar rota
        </Link>
      </div>

      <div className="cartao grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="rotulo">Status</span>
          <select className="campo" value={filtros.status} onChange={(e) => mudarFiltro("status", e.target.value)}>
            <option value="">Todos</option>
            <option value="PLANEJADA">Planejada</option>
            <option value="EM_ANDAMENTO">Em andamento</option>
            <option value="CONCLUIDA">Concluída</option>
            <option value="CANCELADA">Cancelada</option>
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Dia</span>
          <input type="date" className="campo" value={filtros.data} onChange={(e) => mudarFiltro("data", e.target.value)} />
        </label>
      </div>

      <section className="cartao">
        <Aviso erro={erro} />
        {carregando && !dados && <Carregando />}
        {dados && dados.itens.length === 0 && <p className="text-sm text-slate-500">Nenhuma rota encontrada.</p>}

        {dados && dados.itens.length > 0 && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Dia</th>
                  <th>Rota</th>
                  <th>Motorista</th>
                  <th>Veículo</th>
                  <th>Entregas</th>
                  <th className="text-right">Km previsto</th>
                  <th className="text-right">Km rodado</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((rota) => (
                  <tr key={rota.id}>
                    <td className="whitespace-nowrap">{formatarData(rota.data)}</td>
                    <td>
                      <Link href={`/operacao/rotas/${rota.id}`} className="link">
                        {rota.descricao ?? `Rota ${rota.id}`}
                      </Link>
                    </td>
                    <td>{rota.motorista.usuario.nome}</td>
                    <td>{rota.veiculo.placa}</td>
                    <td className="whitespace-nowrap">
                      {rota.resumoEntregas.concluidas + rota.resumoEntregas.atrasadas} de {rota.resumoEntregas.total}
                      {rota.resumoEntregas.pendentes > 0 && rota.status === "EM_ANDAMENTO" && (
                        <span className="block text-xs text-slate-500">{rota.resumoEntregas.pendentes} pendentes</span>
                      )}
                    </td>
                    <td className="text-right">{formatarNumero(rota.kmPrevisto, 1)}</td>
                    <td className="text-right">{rota.kmRodado !== null ? formatarNumero(rota.kmRodado) : "-"}</td>
                    <td>
                      <Selo valor={rota.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacao meta={dados?.meta} aoMudar={setPagina} />
      </section>
    </div>
  );
}
