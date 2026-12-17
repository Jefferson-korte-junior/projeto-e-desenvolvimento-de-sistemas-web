"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Aviso from "@/components/Aviso";
import Campo from "@/components/Campo";
import Carregando from "@/components/Carregando";
import Info from "@/components/Info";
import Selo from "@/components/Selo";
import { api } from "@/lib/api";
import { formatarData, formatarDataHora, formatarDinheiro, formatarNumero, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";
import { dataOpcional, numero, numeroOpcional, texto, textoOpcional } from "@/lib/validacoes";

const schemaServico = z.object({
  descricao: texto("Descreva o serviço", 200),
  pecas: textoOpcional(300),
  custoPecas: numero("Digite o custo das peças (0 se não teve)", { maximo: 1000000 }),
  custoMaoObra: numero("Digite o custo da mão de obra", { maximo: 1000000 }),
});

const schemaConclusao = z.object({
  observacao: textoOpcional(300),
  proximaData: dataOpcional(),
  proximoKm: numeroOpcional({ minimo: 1, inteiro: true }),
});

// RF9: o mecânico começa a manutenção, registra cada serviço feito no
// veículo (peças e custos) e conclui. O veículo fica EM_MANUTENCAO até
// terminar, então não entra em rota nesse meio tempo.
export default function Manutencao() {
  const { id } = useParams();
  const { dados: m, erro, carregando, recarregar } = useRequisicao(`/manutencoes/${id}`);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucesso, setSucesso] = useState("");
  const [iniciando, setIniciando] = useState(false);

  if (erro) return <Aviso erro={erro} />;
  if (carregando && !m) return <Carregando />;

  async function iniciar() {
    setErroAcao(null);
    setSucesso("");
    setIniciando(true);
    try {
      await api(`/manutencoes/${m.id}/iniciar`, { metodo: "PATCH" });
      setSucesso("Manutenção iniciada. O veículo fica em manutenção até você concluir.");
      recarregar();
    } catch (e) {
      setErroAcao(e);
    } finally {
      setIniciando(false);
    }
  }

  return (
    <div className="space-y-4">
      <Link href="/oficina" className="link text-sm">
        Voltar para a oficina
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">
          {m.veiculo.placa} <span className="font-normal text-slate-500">{m.veiculo.modelo}</span>
        </h1>
        <Selo valor={m.status} />
      </div>

      <Aviso erro={erroAcao} sucesso={sucesso} />

      <section className="cartao">
        <p className="mb-4 font-medium">
          {rotulo(m.tipo)}: {m.descricao}
        </p>
        <div className="grid gap-4 sm:grid-cols-4">
          <Info rotulo="Prevista para">
            {m.dataPrevista ? formatarData(m.dataPrevista) : "-"}
            {m.kmPrevisto && <span className="block text-sm">aos {formatarNumero(m.kmPrevisto)} km</span>}
          </Info>
          <Info rotulo="Km do veículo">{formatarNumero(m.veiculo.kmAtual)} km</Info>
          <Info rotulo="Começou">{formatarDataHora(m.iniciadaEm)}</Info>
          <Info rotulo="Terminou">{formatarDataHora(m.concluidaEm)}</Info>
          <Info rotulo="Mecânico">{m.mecanico?.nome ?? "-"}</Info>
          <Info rotulo="Custo total">{formatarDinheiro(m.custoTotal)}</Info>
        </div>
        {m.observacao && <p className="mt-3 text-sm text-slate-600">Obs.: {m.observacao}</p>}

        {m.status === "AGENDADA" && (
          <button className="botao mt-4" onClick={iniciar} disabled={iniciando}>
            {iniciando ? "Começando..." : "Começar manutenção"}
          </button>
        )}
      </section>

      <section className="cartao">
        <h2 className="subtitulo">Serviços feitos</h2>
        {m.servicos.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum serviço registrado ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Serviço</th>
                  <th>Peças usadas</th>
                  <th className="text-right">Custo das peças</th>
                  <th className="text-right">Mão de obra</th>
                  <th>Quem fez</th>
                </tr>
              </thead>
              <tbody>
                {m.servicos.map((s) => (
                  <tr key={s.id}>
                    <td>{s.descricao}</td>
                    <td>{s.pecas ?? "-"}</td>
                    <td className="text-right">{formatarDinheiro(s.custoPecas)}</td>
                    <td className="text-right">{formatarDinheiro(s.custoMaoObra)}</td>
                    <td>
                      {s.mecanico?.nome ?? "-"}
                      <span className="block text-xs text-slate-500">{formatarDataHora(s.realizadoEm)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {m.status === "EM_ANDAMENTO" && (
          <NovoServico
            manutencaoId={m.id}
            aoSalvar={() => {
              setSucesso("Serviço registrado.");
              recarregar();
            }}
          />
        )}
      </section>

      {m.status === "EM_ANDAMENTO" && (
        <ConcluirManutencao
          manutencao={m}
          aoSalvar={() => {
            setSucesso("Manutenção concluída. O veículo voltou a ficar disponível.");
            recarregar();
          }}
        />
      )}

      <HistoricoDoVeiculo veiculoId={m.veiculoId} atual={m.id} />
    </div>
  );
}

function NovoServico({ manutencaoId, aoSalvar }) {
  const [erro, setErro] = useState(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schemaServico) });

  async function salvar(dados) {
    setErro(null);
    try {
      await api(`/manutencoes/${manutencaoId}/servicos`, { metodo: "POST", corpo: dados });
      reset();
      aoSalvar();
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} className="mt-4 grid gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-2">
      <h3 className="font-semibold sm:col-span-2">Registrar serviço</h3>
      <div className="sm:col-span-2">
        <Aviso erro={erro} />
      </div>
      <Campo rotulo="O que foi feito" erro={errors.descricao?.message}>
        <input className="campo" placeholder="Ex.: Troca das pastilhas de freio" {...register("descricao")} />
      </Campo>
      <Campo rotulo="Peças usadas (se teve)" erro={errors.pecas?.message}>
        <input className="campo" placeholder="Ex.: 4 pastilhas, 1 disco" {...register("pecas")} />
      </Campo>
      <Campo rotulo="Custo das peças (R$)" erro={errors.custoPecas?.message}>
        <input type="number" step="0.01" className="campo" {...register("custoPecas")} />
      </Campo>
      <Campo rotulo="Mão de obra (R$)" erro={errors.custoMaoObra?.message}>
        <input type="number" step="0.01" className="campo" {...register("custoMaoObra")} />
      </Campo>
      <div className="sm:col-span-2">
        <button type="submit" className="botao" disabled={isSubmitting}>
          {isSubmitting ? "Salvando..." : "Registrar serviço"}
        </button>
      </div>
    </form>
  );
}

function ConcluirManutencao({ manutencao, aoSalvar }) {
  const [erro, setErro] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schemaConclusao) });

  async function salvar(dados) {
    setErro(null);
    try {
      await api(`/manutencoes/${manutencao.id}/concluir`, { metodo: "PATCH", corpo: dados });
      aoSalvar();
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} className="cartao grid gap-3 sm:grid-cols-3">
      <h2 className="subtitulo sm:col-span-3">Concluir manutenção</h2>
      <p className="text-sm text-slate-600 sm:col-span-3">
        Precisa ter pelo menos um serviço registrado. Se informar a próxima data ou o próximo km, a próxima revisão
        preventiva já fica agendada.
      </p>
      <div className="sm:col-span-3">
        <Aviso erro={erro} />
      </div>
      <Campo rotulo="Observação (se quiser)" erro={errors.observacao?.message}>
        <input className="campo" {...register("observacao")} />
      </Campo>
      <Campo rotulo="Próxima revisão em" erro={errors.proximaData?.message}>
        <input type="date" className="campo" {...register("proximaData")} />
      </Campo>
      <Campo
        rotulo="ou aos (km)"
        erro={errors.proximoKm?.message}
        dica={`Hoje o veículo está com ${formatarNumero(manutencao.veiculo.kmAtual)} km`}
      >
        <input type="number" className="campo" {...register("proximoKm")} />
      </Campo>
      <div className="sm:col-span-3">
        <button type="submit" className="botao" disabled={isSubmitting}>
          {isSubmitting ? "Salvando..." : "Concluir manutenção"}
        </button>
      </div>
    </form>
  );
}

// manutenções anteriores do mesmo veículo, para o mecânico saber o que já foi feito
function HistoricoDoVeiculo({ veiculoId, atual }) {
  const { dados, erro, carregando } = useRequisicao(`/veiculos/${veiculoId}/historico`);

  const anteriores = dados?.manutencoes.filter((m) => m.id !== atual && m.status === "CONCLUIDA") ?? [];

  return (
    <section className="cartao">
      <h2 className="subtitulo">Manutenções anteriores deste veículo</h2>
      <Aviso erro={erro} />
      {carregando && !dados && <Carregando />}
      {dados && anteriores.length === 0 && <p className="text-sm text-slate-500">Nenhuma manutenção concluída antes.</p>}
      {anteriores.length > 0 && (
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Concluída em</th>
                <th>Tipo</th>
                <th>Descrição</th>
                <th>Serviços</th>
                <th className="text-right">Custo</th>
              </tr>
            </thead>
            <tbody>
              {anteriores.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{formatarDataHora(m.concluidaEm)}</td>
                  <td>{rotulo(m.tipo)}</td>
                  <td>{m.descricao}</td>
                  <td>{m.servicos.map((s) => s.descricao).join(", ") || "-"}</td>
                  <td className="text-right">{formatarDinheiro(m.custoTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
