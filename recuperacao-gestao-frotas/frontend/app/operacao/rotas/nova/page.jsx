"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import { api } from "@/lib/api";
import { categoriaCobre } from "@/lib/cnh";
import { formatarDataHora, formatarNumero, hoje, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

const MapaFrota = dynamic(() => import("@/components/MapaFrota"), {
  ssr: false,
  loading: () => <Carregando texto="Carregando o mapa..." />,
});

// RF4: planejar a rota de um dia. Escolhe o veículo, o motorista e as
// entregas na ordem das paradas. Quem confere tudo de verdade (CNH,
// capacidade, se o veículo está livre) é a API. Aqui a tela só ajuda.
export default function NovaRota() {
  const router = useRouter();

  const [data, setData] = useState(hoje());
  const [veiculoId, setVeiculoId] = useState("");
  const [motoristaId, setMotoristaId] = useState("");
  const [centroId, setCentroId] = useState("");
  const [descricao, setDescricao] = useState("");
  const [escolhidas, setEscolhidas] = useState([]); // entregas, na ordem das paradas
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const centros = useRequisicao("/centros");
  const livres = useRequisicao(`/rotas/disponiveis?data=${data}`);
  const entregas = useRequisicao("/entregas?aDistribuir=true&limite=50");

  const veiculos = livres.dados?.veiculos ?? [];
  const motoristas = livres.dados?.motoristas ?? [];
  const veiculo = veiculos.find((v) => v.id === Number(veiculoId));
  const centro = centros.dados?.find((c) => c.id === Number(centroId));
  const pesoTotal = escolhidas.reduce((soma, e) => soma + (e.pesoKg ?? 0), 0);
  const passouDoPeso = veiculo && pesoTotal > veiculo.capacidadeKg;

  // as paradas no mapa com o número da ordem. O useMemo evita que o mapa
  // seja redesenhado a cada letra digitada na descrição
  const paradasNoMapa = useMemo(
    () => escolhidas.map((e, i) => ({ ...e, ordem: i + 1, status: "PENDENTE" })),
    [escolhidas],
  );

  function mudarData(novaData) {
    setData(novaData);
    // quem está livre muda de um dia para o outro
    setVeiculoId("");
    setMotoristaId("");
  }

  function escolherVeiculo(id) {
    setVeiculoId(id);
    // a rota sai do centro onde o veículo fica (dá para trocar)
    const v = veiculos.find((x) => x.id === Number(id));
    if (v) setCentroId(String(v.centroId));
    // o motorista escolhido antes pode não ter CNH para o veículo novo
    setMotoristaId("");
  }

  // marca ou desmarca a entrega. A marcada vai para o fim da lista de paradas
  function marcar(entrega) {
    if (escolhidas.some((e) => e.id === entrega.id)) {
      setEscolhidas(escolhidas.filter((e) => e.id !== entrega.id));
    } else {
      setEscolhidas([...escolhidas, entrega]);
    }
  }

  // troca a parada de lugar com a de cima (-1) ou a de baixo (+1)
  function mover(indice, direcao) {
    const outro = indice + direcao;
    if (outro < 0 || outro >= escolhidas.length) return;
    const nova = [...escolhidas];
    [nova[indice], nova[outro]] = [nova[outro], nova[indice]];
    setEscolhidas(nova);
  }

  // diz por que o motorista não serve para o veículo escolhido
  function problemaDoMotorista(m) {
    if (m.situacaoCnh === "VENCIDA") return "CNH vencida";
    if (veiculo && !categoriaCobre(m.cnhCategoria, veiculo.categoriaExigida)) {
      return `CNH ${m.cnhCategoria} não serve, o veículo pede ${veiculo.categoriaExigida}`;
    }
    return "";
  }

  async function salvar(e) {
    e.preventDefault();
    setErro(null);
    if (!veiculoId || !motoristaId || !centroId) {
      setErro("Escolha o veículo, o motorista e o centro de saída.");
      return;
    }
    if (escolhidas.length === 0) {
      setErro("Escolha pelo menos uma entrega.");
      return;
    }

    setEnviando(true);
    try {
      const rota = await api("/rotas", {
        metodo: "POST",
        corpo: {
          data,
          centroId: Number(centroId),
          veiculoId: Number(veiculoId),
          motoristaId: Number(motoristaId),
          entregaIds: escolhidas.map((e) => e.id),
          descricao: descricao.trim() || undefined,
        },
      });
      router.push(`/operacao/rotas/${rota.id}`);
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <Link href="/operacao/rotas" className="link text-sm">
        Voltar para as rotas
      </Link>
      <h1 className="titulo">Planejar rota</h1>

      <section className="cartao grid gap-4 sm:grid-cols-2">
        <h2 className="subtitulo sm:col-span-2">1. Dia, veículo e motorista</h2>

        <label className="block">
          <span className="rotulo">Dia da rota</span>
          <input type="date" className="campo" min={hoje()} value={data} onChange={(e) => mudarData(e.target.value)} />
        </label>
        <label className="block">
          <span className="rotulo">Descrição (se quiser)</span>
          <input
            className="campo"
            maxLength={120}
            placeholder="Ex.: Toledo e Marechal, manhã"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
          />
        </label>

        <label className="block">
          <span className="rotulo">Veículo (só os livres no dia)</span>
          <select className="campo" value={veiculoId} onChange={(e) => escolherVeiculo(e.target.value)}>
            <option value="">Escolha...</option>
            {veiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.placa} | {v.modelo} | {rotulo(v.tipo)} | {formatarNumero(v.capacidadeKg)} kg | {v.centro.nome}
              </option>
            ))}
          </select>
          {livres.dados && veiculos.length === 0 && (
            <span className="mt-1 block text-xs text-red-600">Nenhum veículo livre nesse dia.</span>
          )}
        </label>

        <label className="block">
          <span className="rotulo">Centro de saída</span>
          <select className="campo" value={centroId} onChange={(e) => setCentroId(e.target.value)}>
            <option value="">Escolha...</option>
            {(centros.dados ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>

        <label className="block sm:col-span-2">
          <span className="rotulo">Motorista (só os livres no dia)</span>
          <select className="campo" value={motoristaId} onChange={(e) => setMotoristaId(e.target.value)}>
            <option value="">Escolha...</option>
            {motoristas.map((m) => {
              const problema = problemaDoMotorista(m);
              return (
                <option key={m.id} value={m.id} disabled={!!problema}>
                  {m.usuario.nome} (CNH {m.cnhCategoria}){problema ? ` | ${problema}` : ""}
                </option>
              );
            })}
          </select>
          {livres.dados && motoristas.length === 0 && (
            <span className="mt-1 block text-xs text-red-600">Nenhum motorista livre nesse dia.</span>
          )}
        </label>
      </section>

      <section className="cartao">
        <h2 className="subtitulo">2. Entregas que ainda não têm rota</h2>
        <Aviso erro={entregas.erro} />
        {entregas.carregando && !entregas.dados && <Carregando />}
        {entregas.dados && entregas.dados.itens.length === 0 && (
          <p className="text-sm text-slate-500">
            Todas as entregas pendentes já estão em alguma rota. Cadastre entregas novas na tela de Entregas.
          </p>
        )}

        {entregas.dados && entregas.dados.itens.length > 0 && (
          <div className="max-h-80 overflow-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th />
                  <th>Destinatário</th>
                  <th>Cidade</th>
                  <th>Prazo</th>
                  <th className="text-right">Peso</th>
                </tr>
              </thead>
              <tbody>
                {entregas.dados.itens.map((entrega) => (
                  <tr key={entrega.id} className="cursor-pointer hover:bg-slate-50" onClick={() => marcar(entrega)}>
                    <td>
                      <input type="checkbox" readOnly checked={escolhidas.some((e) => e.id === entrega.id)} />
                    </td>
                    <td>{entrega.destinatario}</td>
                    <td>{entrega.cidade}</td>
                    <td className="whitespace-nowrap">
                      {formatarDataHora(entrega.prazo)}
                      {entrega.emAtraso && (
                        <span className="block text-xs font-semibold text-amber-700">prazo vencido</span>
                      )}
                    </td>
                    <td className="text-right">{entrega.pesoKg ? `${formatarNumero(entrega.pesoKg)} kg` : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="cartao">
        <h2 className="subtitulo">3. Ordem das paradas</h2>
        {escolhidas.length === 0 ? (
          <p className="text-sm text-slate-500">Marque as entregas na lista acima.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <ol className="space-y-2">
              {escolhidas.map((entrega, i) => (
                <li key={entrega.id} className="flex items-center justify-between gap-2 rounded-md border border-slate-200 p-2 text-sm">
                  <span>
                    <strong>{i + 1}.</strong> {entrega.destinatario} ({entrega.cidade})
                  </span>
                  <span className="flex gap-1">
                    <button type="button" className="botao-claro botao-pequeno" onClick={() => mover(i, -1)} disabled={i === 0}>
                      subir
                    </button>
                    <button
                      type="button"
                      className="botao-claro botao-pequeno"
                      onClick={() => mover(i, 1)}
                      disabled={i === escolhidas.length - 1}
                    >
                      descer
                    </button>
                    <button type="button" className="botao-claro botao-pequeno" onClick={() => marcar(entrega)}>
                      tirar
                    </button>
                  </span>
                </li>
              ))}
            </ol>

            <MapaFrota paradas={paradasNoMapa} centro={centro} enquadrar />
          </div>
        )}

        <p className={`mt-3 text-sm ${passouDoPeso ? "font-semibold text-red-600" : "text-slate-600"}`}>
          Peso total: {formatarNumero(pesoTotal)} kg
          {veiculo && ` de ${formatarNumero(veiculo.capacidadeKg)} kg que o ${veiculo.placa} aguenta`}
          {passouDoPeso && ". Passou da capacidade do veículo."}
        </p>
      </section>

      <Aviso erro={erro} />

      <button type="submit" className="botao" disabled={enviando}>
        {enviando ? "Salvando..." : "Salvar rota"}
      </button>
    </form>
  );
}
