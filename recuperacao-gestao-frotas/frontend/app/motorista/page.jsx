"use client";

import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import FormularioMotivo from "@/components/FormularioMotivo";
import Selo from "@/components/Selo";
import { api } from "@/lib/api";
import { formatarData, formatarDataHora, formatarHora, formatarNumero, hoje } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// Tela inicial do motorista: a rota em andamento com as paradas, as
// próximas rotas e as que já passaram (RF4 e RF6)
export default function MinhaRota() {
  const { dados, erro, carregando, recarregar } = useRequisicao("/rotas/minhas?limite=30");

  if (erro) return <Aviso erro={erro} />;
  if (carregando && !dados) return <Carregando />;

  const rotas = dados.itens;
  const emAndamento = rotas.find((r) => r.status === "EM_ANDAMENTO");
  // a API manda da mais nova para a mais velha. As planejadas ficam na
  // ordem dos dias, com a mais próxima primeiro
  const planejadas = rotas.filter((r) => r.status === "PLANEJADA").reverse();
  const anteriores = rotas.filter((r) => r.status === "CONCLUIDA" || r.status === "CANCELADA");

  return (
    <div className="space-y-6">
      <h1 className="titulo">Minha rota</h1>

      {emAndamento ? (
        <RotaEmAndamento rotaId={emAndamento.id} aoMudar={recarregar} />
      ) : (
        <p className="cartao text-slate-600">Você não tem nenhuma rota em andamento agora.</p>
      )}

      <section>
        <h2 className="subtitulo">Próximas rotas</h2>
        {planejadas.length === 0 && <p className="text-sm text-slate-500">Nenhuma rota planejada para você.</p>}
        <div className="space-y-3">
          {planejadas.map((rota) => (
            <RotaPlanejada key={rota.id} rota={rota} temOutraEmAndamento={!!emAndamento} aoMudar={recarregar} />
          ))}
        </div>
      </section>

      <section className="cartao">
        <h2 className="subtitulo">Rotas anteriores</h2>
        {anteriores.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhuma rota concluída ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Dia</th>
                  <th>Rota</th>
                  <th>Veículo</th>
                  <th>Entregas feitas</th>
                  <th>Km rodado</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {anteriores.map((rota) => (
                  <tr key={rota.id}>
                    <td>{formatarData(rota.data)}</td>
                    <td>
                      {rota.descricao ?? `Rota ${rota.id}`}
                      {rota.motivoCancelamento && (
                        <span className="block text-xs text-red-700">{rota.motivoCancelamento}</span>
                      )}
                    </td>
                    <td>{rota.veiculo.placa}</td>
                    <td>
                      {rota.resumoEntregas.concluidas + rota.resumoEntregas.atrasadas} de {rota.resumoEntregas.total}
                    </td>
                    <td>{rota.kmRodado !== null ? `${formatarNumero(rota.kmRodado)} km` : "-"}</td>
                    <td>
                      <Selo valor={rota.status} />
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

function CabecalhoDaRota({ rota }) {
  return (
    <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-lg font-semibold">{rota.descricao ?? `Rota ${rota.id}`}</h2>
        <p className="text-sm text-slate-600">
          {formatarData(rota.data)} | {rota.veiculo.placa} ({rota.veiculo.modelo}) | saída de {rota.centro.nome} |{" "}
          {formatarNumero(rota.kmPrevisto, 1)} km previstos
        </p>
      </div>
      <Selo valor={rota.status} />
    </div>
  );
}

// A rota que está acontecendo: o motorista registra cada parada aqui
function RotaEmAndamento({ rotaId, aoMudar }) {
  const { dados: rota, erro, carregando, recarregar } = useRequisicao(`/rotas/${rotaId}`);

  if (erro) return <Aviso erro={erro} />;
  if (carregando && !rota) return <Carregando />;

  const pendentes = rota.entregas.filter((e) => e.status === "PENDENTE").length;

  // depois de registrar uma entrega busca a rota e a lista de novo
  function atualizar() {
    recarregar();
    aoMudar();
  }

  return (
    <section className="cartao border-l-4 border-l-blue-600">
      <CabecalhoDaRota rota={rota} />
      <p className="mb-3 text-sm text-slate-600">
        Saiu às {formatarHora(rota.iniciadaEm)} com {formatarNumero(rota.kmInicial)} km no odômetro.
      </p>

      <Paradas entregas={rota.entregas} podeRegistrar aoMudar={atualizar} />

      {pendentes > 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          Faltam {pendentes} de {rota.entregas.length} entregas. A rota só pode ser concluída depois de registrar todas.
        </p>
      ) : (
        <ConcluirRota rota={rota} aoMudar={aoMudar} />
      )}
    </section>
  );
}

function Paradas({ entregas, podeRegistrar = false, aoMudar }) {
  return (
    <ol className="space-y-2">
      {entregas.map((entrega) => (
        <li key={entrega.id} className="rounded-md border border-slate-200 p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-medium">
                {entrega.ordem}. {entrega.destinatario}
              </p>
              <p className="text-sm text-slate-600">
                {entrega.endereco}, {entrega.cidade}
              </p>
              <p className="text-xs text-slate-500">
                Prazo: {formatarDataHora(entrega.prazo)}
                {entrega.pesoKg ? ` | ${formatarNumero(entrega.pesoKg)} kg` : ""}
              </p>
              {/* abre o caminho até a parada no Google Maps (no celular abre o app) */}
              {entrega.status === "PENDENTE" && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${entrega.latitude},${entrega.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="link text-xs"
                >
                  Abrir no Google Maps
                </a>
              )}
              {entrega.observacao && <p className="text-xs text-slate-500">Obs.: {entrega.observacao}</p>}
              {entrega.motivoCancelamento && (
                <p className="text-xs text-red-700">Motivo: {entrega.motivoCancelamento}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {entrega.emAtraso && <span className="text-xs font-semibold text-amber-700">Prazo vencido</span>}
              <Selo valor={entrega.status} />
            </div>
          </div>

          {podeRegistrar && entrega.status === "PENDENTE" && <AcoesDaEntrega entrega={entrega} aoMudar={aoMudar} />}
        </li>
      ))}
    </ol>
  );
}

// Botões de cada parada: entregue (vira CONCLUIDA, ou ATRASADA se passou
// do prazo) ou não entregue (vira CANCELADA, com o motivo)
function AcoesDaEntrega({ entrega, aoMudar }) {
  const [modo, setModo] = useState(""); // "", "entregue" ou "cancelar"
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function registrar(e) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await api(`/entregas/${entrega.id}/registrar`, {
        metodo: "PATCH",
        corpo: { observacao: observacao.trim() || undefined },
      });
      aoMudar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  }

  if (modo === "cancelar") {
    return (
      <FormularioMotivo
        titulo="Por que não foi possível entregar?"
        textoBotao="Registrar como não entregue"
        aoConfirmar={async (motivo) => {
          await api(`/entregas/${entrega.id}/cancelar`, { metodo: "PATCH", corpo: { motivo } });
          aoMudar();
        }}
        aoFechar={() => setModo("")}
      />
    );
  }

  if (modo === "entregue") {
    return (
      <form onSubmit={registrar} className="mt-2 rounded-md border border-green-200 bg-green-50 p-3">
        <Aviso erro={erro} />
        <label className="block">
          <span className="rotulo">Observação (se quiser)</span>
          <input
            className="campo"
            maxLength={200}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            placeholder="Ex.: recebido pelo porteiro"
          />
        </label>
        <div className="mt-2 flex gap-2">
          <button type="submit" className="botao botao-pequeno" disabled={enviando}>
            {enviando ? "Salvando..." : "Confirmar entrega"}
          </button>
          <button type="button" className="botao-claro botao-pequeno" onClick={() => setModo("")}>
            Voltar
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="mt-2 flex gap-2">
      <button className="botao botao-pequeno" onClick={() => setModo("entregue")}>
        Entregue
      </button>
      <button className="botao-claro botao-pequeno" onClick={() => setModo("cancelar")}>
        Não consegui entregar
      </button>
    </div>
  );
}

function ConcluirRota({ rota, aoMudar }) {
  const [kmFinal, setKmFinal] = useState("");
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function concluir(e) {
    e.preventDefault();
    const km = Number(kmFinal);
    if (!kmFinal || !Number.isInteger(km) || km < 0) {
      setErro("Digite o km do odômetro (número inteiro).");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await api(`/rotas/${rota.id}/concluir`, { metodo: "PATCH", corpo: { kmFinal: km } });
      aoMudar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={concluir} className="mt-4 rounded-md bg-green-50 p-3">
      <p className="mb-2 text-sm font-medium text-green-800">
        Todas as entregas foram registradas. Quando chegar no centro, conclua a rota.
      </p>
      <Aviso erro={erro} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="rotulo">Km do odômetro na chegada</span>
          <input
            type="number"
            className="campo w-48"
            value={kmFinal}
            onChange={(e) => setKmFinal(e.target.value)}
            placeholder={`mínimo ${rota.veiculo.kmAtual}`}
          />
        </label>
        <button type="submit" className="botao" disabled={enviando}>
          {enviando ? "Salvando..." : "Concluir rota"}
        </button>
      </div>
    </form>
  );
}

function RotaPlanejada({ rota, temOutraEmAndamento, aoMudar }) {
  const [verParadas, setVerParadas] = useState(false);
  const [abrirInicio, setAbrirInicio] = useState(false);
  const [kmInicial, setKmInicial] = useState(String(rota.veiculo.kmAtual));
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  // a API só deixa começar a rota no dia dela
  const chegouODia = rota.data <= hoje();

  async function iniciar(e) {
    e.preventDefault();
    const km = Number(kmInicial);
    if (!kmInicial || !Number.isInteger(km) || km < 0) {
      setErro("Digite o km do odômetro (número inteiro).");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await api(`/rotas/${rota.id}/iniciar`, { metodo: "PATCH", corpo: { kmInicial: km } });
      aoMudar();
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  }

  return (
    <div className="cartao">
      <CabecalhoDaRota rota={rota} />
      <p className="text-sm text-slate-600">{rota.resumoEntregas.total} entregas</p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button className="botao-claro botao-pequeno" onClick={() => setVerParadas(!verParadas)}>
          {verParadas ? "Esconder paradas" : "Ver paradas"}
        </button>
        {chegouODia && !temOutraEmAndamento && !abrirInicio && (
          <button className="botao botao-pequeno" onClick={() => setAbrirInicio(true)}>
            Iniciar rota
          </button>
        )}
      </div>

      {!chegouODia && (
        <p className="mt-2 text-xs text-slate-500">Pode ser iniciada no dia {formatarData(rota.data)}.</p>
      )}
      {chegouODia && temOutraEmAndamento && (
        <p className="mt-2 text-xs text-slate-500">Conclua a rota em andamento antes de começar esta.</p>
      )}

      {abrirInicio && (
        <form onSubmit={iniciar} className="mt-3 rounded-md bg-blue-50 p-3">
          <Aviso erro={erro} />
          <div className="flex flex-wrap items-end gap-2">
            <label className="block">
              <span className="rotulo">Km do odômetro na saída</span>
              <input
                type="number"
                className="campo w-48"
                value={kmInicial}
                onChange={(e) => setKmInicial(e.target.value)}
              />
            </label>
            <button type="submit" className="botao" disabled={enviando}>
              {enviando ? "Iniciando..." : "Confirmar saída"}
            </button>
            <button type="button" className="botao-claro" onClick={() => setAbrirInicio(false)}>
              Voltar
            </button>
          </div>
        </form>
      )}

      {verParadas && <ParadasDaRota rotaId={rota.id} />}
    </div>
  );
}

function ParadasDaRota({ rotaId }) {
  const { dados: rota, erro, carregando } = useRequisicao(`/rotas/${rotaId}`);

  if (erro) return <Aviso erro={erro} />;
  if (carregando && !rota) return <Carregando />;

  return (
    <div className="mt-3">
      <Paradas entregas={rota.entregas} />
    </div>
  );
}
