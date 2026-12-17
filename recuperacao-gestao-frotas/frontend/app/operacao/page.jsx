"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import Selo from "@/components/Selo";
import { formatarHora, formatarNumero } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// o Leaflet usa o "window" do navegador, então o mapa não roda no servidor
const MapaFrota = dynamic(() => import("@/components/MapaFrota"), {
  ssr: false,
  loading: () => <Carregando texto="Carregando o mapa..." />,
});

// RF5: onde está cada veículo agora. A tela busca as posições de novo a
// cada 5 segundos. As posições chegam na API pelo rastreador (no projeto,
// o simulador de GPS do backend: npm run simular-gps).
export default function Operacao() {
  const atual = useRequisicao("/rastreamento/atual");
  const [selecionado, setSelecionado] = useState(null);

  const veiculos = atual.dados ?? [];
  const escolhido = veiculos.find((v) => v.veiculoId === selecionado);
  const rotaId = escolhido?.rota?.id;

  // trajeto de hoje e paradas da rota do veículo escolhido
  const trajeto = useRequisicao(selecionado ? `/rastreamento/veiculos/${selecionado}` : null);
  const rota = useRequisicao(rotaId ? `/rotas/${rotaId}` : null);

  const recarregarAtual = atual.recarregar;
  const recarregarTrajeto = trajeto.recarregar;
  const recarregarRota = rota.recarregar;
  useEffect(() => {
    const relogio = setInterval(() => {
      recarregarAtual();
      recarregarTrajeto();
      recarregarRota();
    }, 5000);
    return () => clearInterval(relogio);
  }, [recarregarAtual, recarregarTrajeto, recarregarRota]);

  // a resposta velha (de outro veículo) não aparece no mapa
  const pontos = selecionado && trajeto.dados?.veiculoId === selecionado ? trajeto.dados.pontos : [];
  const paradas = rotaId && rota.dados?.id === rotaId ? rota.dados.entregas : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">Mapa da frota</h1>
        <span className="text-xs text-slate-500">Atualiza sozinho a cada 5 segundos</span>
      </div>

      <Aviso erro={atual.erro} />

      <MapaFrota
        veiculos={veiculos}
        trajeto={pontos}
        paradas={paradas}
        selecionado={selecionado}
        aoEscolher={setSelecionado}
      />

      {/* legenda das cores do mapa */}
      <div className="flex flex-wrap gap-4 text-xs text-slate-600">
        <Legenda cor="#2563eb" texto="Em rota" />
        <Legenda cor="#16a34a" texto="Disponível" />
        <Legenda cor="#ea580c" texto="Em manutenção" />
        <Legenda cor="#dc2626" texto="Sem sinal há mais de 2 minutos" />
        <Legenda cor="#facc15" texto="Parada pendente" />
        <Legenda cor="#cbd5e1" texto="Parada já registrada" />
      </div>

      {escolhido && (
        <div className="cartao flex flex-wrap items-center justify-between gap-2 border-l-4 border-l-blue-600">
          <div>
            <p className="font-semibold">
              {escolhido.placa} ({escolhido.modelo})
            </p>
            <p className="text-sm text-slate-600">
              {escolhido.rota
                ? `${escolhido.rota.descricao ?? `Rota ${escolhido.rota.id}`} com ${escolhido.rota.motorista}`
                : "Sem rota agora"}
              {pontos.length > 0 && ` | ${pontos.length} posições hoje`}
            </p>
          </div>
          <div className="flex gap-2">
            {escolhido.rota && (
              <Link href={`/operacao/rotas/${escolhido.rota.id}`} className="botao-claro botao-pequeno">
                Ver rota
              </Link>
            )}
            <button className="botao-claro botao-pequeno" onClick={() => setSelecionado(null)}>
              Fechar
            </button>
          </div>
        </div>
      )}

      <section className="cartao">
        <h2 className="subtitulo">Veículos</h2>
        {atual.carregando && !atual.dados && <Carregando />}
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Placa</th>
                <th>Situação</th>
                <th>Centro</th>
                <th>Rota / motorista</th>
                <th className="text-right">Velocidade</th>
                <th>Última posição</th>
              </tr>
            </thead>
            <tbody>
              {veiculos.map((v) => (
                <tr
                  key={v.veiculoId}
                  onClick={() => setSelecionado(v.veiculoId)}
                  className={`cursor-pointer hover:bg-slate-50 ${v.veiculoId === selecionado ? "bg-blue-50" : ""}`}
                >
                  <td className="font-medium">
                    {v.placa}
                    <span className="block text-xs font-normal text-slate-500">{v.modelo}</span>
                  </td>
                  <td>
                    <Selo valor={v.situacao} />
                    {v.semSinal && <span className="ml-1 text-xs font-semibold text-red-600">sem sinal</span>}
                  </td>
                  <td>{v.centro}</td>
                  <td>{v.rota ? `${v.rota.descricao ?? `Rota ${v.rota.id}`} (${v.rota.motorista})` : "-"}</td>
                  <td className="text-right">
                    {v.posicao ? `${formatarNumero(v.posicao.velocidade)} km/h` : "-"}
                  </td>
                  <td>{v.posicao ? formatarHora(v.posicao.registradaEm) : "sem posição"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Legenda({ cor, texto }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="inline-block h-3 w-3 rounded-full border border-white shadow" style={{ backgroundColor: cor }} />
      {texto}
    </span>
  );
}
