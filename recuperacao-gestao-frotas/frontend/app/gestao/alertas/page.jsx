"use client";

import Link from "next/link";
import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import Selo from "@/components/Selo";
import { rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// RF10: tudo que está vencido ou vence nos próximos 30 dias: CNH,
// seguro, licenciamento, documentos com validade e revisões (por data
// ou por km). A API já manda os vencidos primeiro.
export default function Alertas() {
  const { dados, erro, carregando } = useRequisicao("/alertas");
  const [categoria, setCategoria] = useState("");
  const [situacao, setSituacao] = useState("");

  if (erro) return <Aviso erro={erro} />;
  if (carregando && !dados) return <Carregando />;

  // o filtro é feito aqui mesmo, a lista não é grande
  const itens = dados.itens.filter(
    (a) => (!categoria || a.categoria === categoria) && (!situacao || a.situacao === situacao),
  );

  return (
    <div className="space-y-4">
      <h1 className="titulo">Alertas</h1>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="cartao">
          <p className="text-sm text-slate-500">Total</p>
          <p className="text-2xl font-bold">{dados.resumo.total}</p>
        </div>
        <div className="cartao">
          <p className="text-sm text-slate-500">Vencidos</p>
          <p className="text-2xl font-bold text-red-700">{dados.resumo.vencidos}</p>
        </div>
        <div className="cartao">
          <p className="text-sm text-slate-500">Vencem em até 30 dias</p>
          <p className="text-2xl font-bold text-amber-700">{dados.resumo.venceEmBreve}</p>
        </div>
      </div>

      <div className="cartao grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="rotulo">Tipo</span>
          <select className="campo" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Todos</option>
            <option value="CNH">CNH</option>
            <option value="SEGURO">Seguro</option>
            <option value="LICENCIAMENTO">Licenciamento</option>
            <option value="DOCUMENTO">Documento</option>
            <option value="REVISAO">Revisão</option>
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Situação</span>
          <select className="campo" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
            <option value="">Todas</option>
            <option value="VENCIDA">Vencidos</option>
            <option value="VENCE_EM_BREVE">Vencem em breve</option>
          </select>
        </label>
      </div>

      <section className="cartao">
        {itens.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum alerta. Está tudo em dia.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Situação</th>
                  <th>Tipo</th>
                  <th>Alerta</th>
                  <th>Detalhe</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {itens.map((alerta, n) => (
                  <tr key={n}>
                    <td>
                      <Selo valor={alerta.situacao} />
                    </td>
                    <td>{rotulo(alerta.categoria)}</td>
                    <td>{alerta.titulo}</td>
                    <td>{alerta.detalhe}</td>
                    <td>
                      {alerta.motoristaId && (
                        <Link href={`/gestao/motoristas/${alerta.motoristaId}`} className="link">
                          Abrir motorista
                        </Link>
                      )}
                      {!alerta.motoristaId && alerta.veiculoId && (
                        <Link href={`/gestao/veiculos/${alerta.veiculoId}`} className="link">
                          Abrir veículo
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
