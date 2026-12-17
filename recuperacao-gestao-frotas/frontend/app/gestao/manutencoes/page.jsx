"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Aviso from "@/components/Aviso";
import Campo from "@/components/Campo";
import Carregando from "@/components/Carregando";
import FormularioMotivo from "@/components/FormularioMotivo";
import Paginacao from "@/components/Paginacao";
import Selo from "@/components/Selo";
import { api, comFiltros } from "@/lib/api";
import { formatarData, formatarDinheiro, formatarNumero, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";
import { dataOpcional, numero, numeroOpcional, texto } from "@/lib/validacoes";

const schema = z
  .object({
    veiculoId: numero("Escolha o veículo", { minimo: 1, inteiro: true }),
    tipo: z.enum(["PREVENTIVA", "CORRETIVA"], { error: "Escolha o tipo" }),
    descricao: texto("Descreva a manutenção", 200),
    dataPrevista: dataOpcional(),
    kmPrevisto: numeroOpcional({ minimo: 1, inteiro: true }),
  })
  // a preventiva precisa de quando: uma data, um km ou os dois
  .refine((d) => d.tipo !== "PREVENTIVA" || d.dataPrevista || d.kmPrevisto, {
    message: "Na preventiva informe a data ou o km previsto",
    path: ["dataPrevista"],
  });

// RF8: manutenções preventivas e corretivas. O gestor agenda e cancela.
// Quem começa, registra os serviços e conclui é o mecânico (tela Oficina).
export default function Manutencoes() {
  const [filtros, setFiltros] = useState({ status: "", tipo: "", veiculoId: "" });
  const [pagina, setPagina] = useState(1);
  const [abrirFormulario, setAbrirFormulario] = useState(false);
  const [cancelando, setCancelando] = useState(null);
  const [sucesso, setSucesso] = useState("");

  const veiculos = useRequisicao("/veiculos?ativo=true&limite=50");
  const { dados, erro, carregando, recarregar } = useRequisicao(
    comFiltros("/manutencoes", { ...filtros, pagina, limite: 10 }),
  );

  function mudarFiltro(nome, valor) {
    setFiltros({ ...filtros, [nome]: valor });
    setPagina(1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">Manutenções</h1>
        {!abrirFormulario && (
          <button className="botao" onClick={() => setAbrirFormulario(true)}>
            Agendar manutenção
          </button>
        )}
      </div>

      <Aviso sucesso={sucesso} />

      {abrirFormulario && veiculos.dados && (
        <AgendarManutencao
          veiculos={veiculos.dados.itens}
          aoCancelar={() => setAbrirFormulario(false)}
          aoSalvar={() => {
            setAbrirFormulario(false);
            setSucesso("Manutenção agendada. Ela já aparece para os mecânicos.");
            recarregar();
          }}
        />
      )}

      <div className="cartao grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="rotulo">Status</span>
          <select className="campo" value={filtros.status} onChange={(e) => mudarFiltro("status", e.target.value)}>
            <option value="">Todos</option>
            <option value="AGENDADA">Agendada</option>
            <option value="EM_ANDAMENTO">Em andamento</option>
            <option value="CONCLUIDA">Concluída</option>
            <option value="CANCELADA">Cancelada</option>
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Tipo</span>
          <select className="campo" value={filtros.tipo} onChange={(e) => mudarFiltro("tipo", e.target.value)}>
            <option value="">Todos</option>
            <option value="PREVENTIVA">Preventiva</option>
            <option value="CORRETIVA">Corretiva</option>
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Veículo</span>
          <select className="campo" value={filtros.veiculoId} onChange={(e) => mudarFiltro("veiculoId", e.target.value)}>
            <option value="">Todos</option>
            {(veiculos.dados?.itens ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.placa} ({v.modelo})
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="cartao">
        <Aviso erro={erro} />
        {carregando && !dados && <Carregando />}
        {dados && dados.itens.length === 0 && <p className="text-sm text-slate-500">Nenhuma manutenção encontrada.</p>}

        {dados && dados.itens.length > 0 && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Veículo</th>
                  <th>Tipo</th>
                  <th>Descrição</th>
                  <th>Previsto</th>
                  <th>Mecânico</th>
                  <th className="text-right">Custo</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <Link href={`/gestao/veiculos/${m.veiculoId}`} className="link">
                        {m.veiculo.placa}
                      </Link>
                    </td>
                    <td>{rotulo(m.tipo)}</td>
                    <td>
                      {m.descricao}
                      {m.observacao && <span className="block text-xs text-slate-500">{m.observacao}</span>}
                    </td>
                    <td className="whitespace-nowrap">
                      {m.dataPrevista ? formatarData(m.dataPrevista) : ""}
                      {m.kmPrevisto && <span className="block text-xs text-slate-500">aos {formatarNumero(m.kmPrevisto)} km</span>}
                      {!m.dataPrevista && !m.kmPrevisto && "-"}
                    </td>
                    <td>{m.mecanico?.nome ?? "-"}</td>
                    <td className="text-right">{formatarDinheiro(m.custoTotal)}</td>
                    <td>
                      <Selo valor={m.status} />
                    </td>
                    <td>
                      {m.status === "AGENDADA" && cancelando !== m.id && (
                        <button className="link text-red-600" onClick={() => setCancelando(m.id)}>
                          Cancelar
                        </button>
                      )}
                      {cancelando === m.id && (
                        <FormularioMotivo
                          aoConfirmar={async (motivo) => {
                            await api(`/manutencoes/${m.id}/cancelar`, { metodo: "PATCH", corpo: { motivo } });
                            setCancelando(null);
                            recarregar();
                          }}
                          aoFechar={() => setCancelando(null)}
                        />
                      )}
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

function AgendarManutencao({ veiculos, aoSalvar, aoCancelar }) {
  const [erro, setErro] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { tipo: "PREVENTIVA" } });

  async function salvar(dados) {
    setErro(null);
    try {
      const manutencao = await api("/manutencoes", { metodo: "POST", corpo: dados });
      aoSalvar(manutencao);
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} className="cartao grid gap-4 sm:grid-cols-2">
      <h2 className="subtitulo sm:col-span-2">Agendar manutenção</h2>
      <div className="sm:col-span-2">
        <Aviso erro={erro} />
      </div>

      <Campo rotulo="Veículo" erro={errors.veiculoId?.message}>
        <select className="campo" {...register("veiculoId")}>
          <option value="">Escolha...</option>
          {veiculos.map((v) => (
            <option key={v.id} value={v.id}>
              {v.placa} ({v.modelo}), {formatarNumero(v.kmAtual)} km
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Tipo" erro={errors.tipo?.message}>
        <select className="campo" {...register("tipo")}>
          <option value="PREVENTIVA">Preventiva (revisão programada)</option>
          <option value="CORRETIVA">Corretiva (conserto)</option>
        </select>
      </Campo>
      <div className="sm:col-span-2">
        <Campo rotulo="Descrição" erro={errors.descricao?.message}>
          <input className="campo" placeholder="Ex.: Revisão dos 160.000 km" {...register("descricao")} />
        </Campo>
      </div>
      <Campo rotulo="Data prevista" erro={errors.dataPrevista?.message}>
        <input type="date" className="campo" {...register("dataPrevista")} />
      </Campo>
      <Campo rotulo="Km previsto" erro={errors.kmPrevisto?.message} dica="A revisão vence quando o veículo chegar nesse km">
        <input type="number" className="campo" {...register("kmPrevisto")} />
      </Campo>

      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="botao" disabled={isSubmitting}>
          {isSubmitting ? "Salvando..." : "Agendar"}
        </button>
        <button type="button" className="botao-claro" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
