"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import FormularioMotivo from "@/components/FormularioMotivo";
import Info from "@/components/Info";
import Selo from "@/components/Selo";
import { api } from "@/lib/api";
import { formatarData, formatarDataHora, formatarNumero } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

const MapaFrota = dynamic(() => import("@/components/MapaFrota"), {
  ssr: false,
  loading: () => <Carregando texto="Carregando o mapa..." />,
});

// Detalhe de uma rota: paradas no mapa, situação de cada entrega e o
// botão de cancelar (só enquanto ela está planejada)
export default function DetalheRota() {
  const { id } = useParams();
  const { dados: rota, erro, carregando, recarregar } = useRequisicao(`/rotas/${id}`);
  const [cancelando, setCancelando] = useState(false);

  if (erro) return <Aviso erro={erro} />;
  if (carregando && !rota) return <Carregando />;

  return (
    <div className="space-y-4">
      <Link href="/operacao/rotas" className="link text-sm">
        Voltar para as rotas
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">{rota.descricao ?? `Rota ${rota.id}`}</h1>
        <Selo valor={rota.status} />
      </div>

      <section className="cartao grid gap-4 sm:grid-cols-4">
        <Info rotulo="Dia">{formatarData(rota.data)}</Info>
        <Info rotulo="Motorista">
          {rota.motorista.usuario.nome} (CNH {rota.motorista.cnhCategoria})
        </Info>
        <Info rotulo="Veículo">
          {rota.veiculo.placa} ({rota.veiculo.modelo})
        </Info>
        <Info rotulo="Sai do centro">{rota.centro.nome}</Info>
        <Info rotulo="Km previsto">{formatarNumero(rota.kmPrevisto, 1)} km</Info>
        <Info rotulo="Km rodado">{rota.kmRodado !== null ? `${formatarNumero(rota.kmRodado)} km` : "-"}</Info>
        <Info rotulo="Começou">{formatarDataHora(rota.iniciadaEm)}</Info>
        <Info rotulo="Terminou">{formatarDataHora(rota.concluidaEm)}</Info>
      </section>

      {rota.motivoCancelamento && (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          Rota cancelada. Motivo: {rota.motivoCancelamento}
        </p>
      )}

      {rota.status === "PLANEJADA" && !cancelando && (
        <button className="botao-perigo" onClick={() => setCancelando(true)}>
          Cancelar rota
        </button>
      )}
      {cancelando && (
        <FormularioMotivo
          textoBotao="Cancelar a rota"
          aoConfirmar={async (motivo) => {
            await api(`/rotas/${rota.id}/cancelar`, { metodo: "PATCH", corpo: { motivo } });
            setCancelando(false);
            recarregar();
          }}
          aoFechar={() => setCancelando(false)}
        />
      )}

      <MapaFrota paradas={rota.entregas} centro={rota.centro} enquadrar />

      <section className="cartao">
        <h2 className="subtitulo">Paradas</h2>
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>#</th>
                <th>Destinatário</th>
                <th>Cidade</th>
                <th>Prazo</th>
                <th className="text-right">Peso</th>
                <th>Status</th>
                <th>Registrada em</th>
              </tr>
            </thead>
            <tbody>
              {rota.entregas.map((entrega) => (
                <tr key={entrega.id}>
                  <td>{entrega.ordem}</td>
                  <td>
                    {entrega.destinatario}
                    <span className="block text-xs text-slate-500">{entrega.endereco}</span>
                  </td>
                  <td>{entrega.cidade}</td>
                  <td className="whitespace-nowrap">{formatarDataHora(entrega.prazo)}</td>
                  <td className="text-right">{entrega.pesoKg ? `${formatarNumero(entrega.pesoKg)} kg` : "-"}</td>
                  <td>
                    <Selo valor={entrega.status} />
                    {entrega.observacao && (
                      <span className="block text-xs text-slate-500">Obs.: {entrega.observacao}</span>
                    )}
                    {entrega.motivoCancelamento && (
                      <span className="block text-xs text-red-700">{entrega.motivoCancelamento}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap">{formatarDataHora(entrega.finalizadaEm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
