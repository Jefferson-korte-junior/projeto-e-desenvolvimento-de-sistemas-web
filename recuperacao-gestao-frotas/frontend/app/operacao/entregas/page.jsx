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
import { CIDADES } from "@/lib/cidades";
import { formatarDataHora, formatarNumero, hoje, somarDias } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";
import { numero, numeroOpcional, texto } from "@/lib/validacoes";

const schema = z.object({
  destinatario: texto("Digite o destinatário", 120),
  endereco: texto("Digite o endereço", 200),
  cidade: texto("Digite a cidade", 100),
  latitude: numero("Digite a latitude", { minimo: -90, maximo: 90 }),
  longitude: numero("Digite a longitude", { minimo: -180, maximo: 180 }),
  pesoKg: numeroOpcional({ minimo: 1, inteiro: true }),
  prazo: z.string().min(1, "Escolha a data e a hora do prazo"),
});

// RF6: lista de entregas com o status de cada uma (concluída, atrasada,
// cancelada ou pendente). O operador cadastra entregas novas e cancela
// as pendentes. As entregas que vêm do ERP também aparecem aqui.
export default function Entregas() {
  const [filtros, setFiltros] = useState({ status: "", aDistribuir: false, emAtraso: false, busca: "" });
  const [pagina, setPagina] = useState(1);
  const [abrirFormulario, setAbrirFormulario] = useState(false);
  const [cancelando, setCancelando] = useState(null); // id da entrega
  const [sucesso, setSucesso] = useState("");

  const { dados, erro, carregando, recarregar } = useRequisicao(
    comFiltros("/entregas", { ...filtros, pagina, limite: 10 }),
  );

  function mudarFiltro(nome, valor) {
    setFiltros({ ...filtros, [nome]: valor });
    setPagina(1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">Entregas</h1>
        {!abrirFormulario && (
          <button className="botao" onClick={() => setAbrirFormulario(true)}>
            Nova entrega
          </button>
        )}
      </div>

      <Aviso sucesso={sucesso} />

      {abrirFormulario && (
        <NovaEntrega
          aoFechar={() => setAbrirFormulario(false)}
          aoSalvar={(entrega) => {
            setAbrirFormulario(false);
            setSucesso(`Entrega para ${entrega.destinatario} cadastrada. Ela já pode entrar numa rota.`);
            recarregar();
          }}
        />
      )}

      <div className="cartao grid gap-3 sm:grid-cols-4">
        <label className="block">
          <span className="rotulo">Buscar</span>
          <input
            className="campo"
            placeholder="Destinatário, cidade ou pedido"
            value={filtros.busca}
            onChange={(e) => mudarFiltro("busca", e.target.value)}
          />
        </label>
        <label className="block">
          <span className="rotulo">Status</span>
          <select className="campo" value={filtros.status} onChange={(e) => mudarFiltro("status", e.target.value)}>
            <option value="">Todos</option>
            <option value="PENDENTE">Pendente</option>
            <option value="CONCLUIDA">Concluída</option>
            <option value="ATRASADA">Atrasada</option>
            <option value="CANCELADA">Cancelada</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm sm:mt-6">
          <input
            type="checkbox"
            checked={filtros.aDistribuir}
            onChange={(e) => mudarFiltro("aDistribuir", e.target.checked)}
          />
          Só as que ainda não têm rota
        </label>
        <label className="flex items-center gap-2 text-sm sm:mt-6">
          <input
            type="checkbox"
            checked={filtros.emAtraso}
            onChange={(e) => mudarFiltro("emAtraso", e.target.checked)}
          />
          Só pendentes com prazo vencido
        </label>
      </div>

      <section className="cartao">
        <Aviso erro={erro} />
        {carregando && !dados && <Carregando />}
        {dados && dados.itens.length === 0 && <p className="text-sm text-slate-500">Nenhuma entrega encontrada.</p>}

        {dados && dados.itens.length > 0 && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Destinatário</th>
                  <th>Cidade</th>
                  <th>Prazo</th>
                  <th className="text-right">Peso</th>
                  <th>Rota</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((entrega) => (
                  <tr key={entrega.id}>
                    <td className="whitespace-nowrap">{entrega.codigoExterno ?? `#${entrega.id}`}</td>
                    <td>
                      {entrega.destinatario}
                      <span className="block text-xs text-slate-500">{entrega.endereco}</span>
                    </td>
                    <td>{entrega.cidade}</td>
                    <td className="whitespace-nowrap">
                      {formatarDataHora(entrega.prazo)}
                      {entrega.emAtraso && (
                        <span className="block text-xs font-semibold text-amber-700">prazo vencido</span>
                      )}
                    </td>
                    <td className="text-right">{entrega.pesoKg ? `${formatarNumero(entrega.pesoKg)} kg` : "-"}</td>
                    <td>
                      {entrega.rotaId ? (
                        <Link href={`/operacao/rotas/${entrega.rotaId}`} className="link">
                          Rota {entrega.rotaId}
                        </Link>
                      ) : (
                        <span className="text-slate-500">sem rota</span>
                      )}
                    </td>
                    <td>
                      <Selo valor={entrega.status} />
                      {entrega.finalizadaEm && (
                        <span className="block text-xs text-slate-500">{formatarDataHora(entrega.finalizadaEm)}</span>
                      )}
                      {entrega.motivoCancelamento && (
                        <span className="block text-xs text-red-700">{entrega.motivoCancelamento}</span>
                      )}
                    </td>
                    <td>
                      {entrega.status === "PENDENTE" && cancelando !== entrega.id && (
                        <button className="link text-red-600" onClick={() => setCancelando(entrega.id)}>
                          Cancelar
                        </button>
                      )}
                      {cancelando === entrega.id && (
                        <FormularioMotivo
                          aoConfirmar={async (motivo) => {
                            await api(`/entregas/${entrega.id}/cancelar`, { metodo: "PATCH", corpo: { motivo } });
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

function NovaEntrega({ aoSalvar, aoFechar }) {
  const [erro, setErro] = useState(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    // prazo padrão: amanhã às 18h
    defaultValues: { prazo: `${somarDias(hoje(), 1)}T18:00` },
  });

  // escolheu uma cidade da lista: já preenche a posição dela no mapa
  function preencherPosicao(e) {
    const nome = e.target.value.trim().toLowerCase();
    const cidade = CIDADES.find((c) => c.nome.toLowerCase() === nome);
    if (cidade) {
      setValue("latitude", cidade.latitude, { shouldValidate: true });
      setValue("longitude", cidade.longitude, { shouldValidate: true });
    }
  }

  async function salvar(dados) {
    setErro(null);
    try {
      // o campo datetime-local vem sem fuso. toISOString manda com o fuso
      // certo, então a API entende a mesma hora que a pessoa escolheu
      const entrega = await api("/entregas", {
        metodo: "POST",
        corpo: { ...dados, prazo: new Date(dados.prazo).toISOString() },
      });
      aoSalvar(entrega);
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} className="cartao grid gap-4 sm:grid-cols-2">
      <h2 className="subtitulo sm:col-span-2">Nova entrega</h2>
      <div className="sm:col-span-2">
        <Aviso erro={erro} />
      </div>

      <Campo rotulo="Destinatário" erro={errors.destinatario?.message}>
        <input className="campo" {...register("destinatario")} />
      </Campo>
      <Campo rotulo="Endereço" erro={errors.endereco?.message}>
        <input className="campo" placeholder="Rua, número" {...register("endereco")} />
      </Campo>
      <Campo rotulo="Cidade" erro={errors.cidade?.message} dica="Escolha da lista para preencher a posição">
        <input className="campo" list="lista-cidades" {...register("cidade", { onChange: preencherPosicao })} />
      </Campo>
      <datalist id="lista-cidades">
        {CIDADES.map((c) => (
          <option key={c.nome} value={c.nome} />
        ))}
      </datalist>
      <div className="grid grid-cols-2 gap-2">
        <Campo rotulo="Latitude" erro={errors.latitude?.message}>
          <input type="number" step="any" className="campo" {...register("latitude")} />
        </Campo>
        <Campo rotulo="Longitude" erro={errors.longitude?.message}>
          <input type="number" step="any" className="campo" {...register("longitude")} />
        </Campo>
      </div>
      <Campo rotulo="Peso em kg (se souber)" erro={errors.pesoKg?.message}>
        <input type="number" className="campo" {...register("pesoKg")} />
      </Campo>
      <Campo rotulo="Prazo de entrega" erro={errors.prazo?.message}>
        <input type="datetime-local" className="campo" {...register("prazo")} />
      </Campo>

      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="botao" disabled={isSubmitting}>
          {isSubmitting ? "Salvando..." : "Cadastrar entrega"}
        </button>
        <button type="button" className="botao-claro" onClick={aoFechar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
