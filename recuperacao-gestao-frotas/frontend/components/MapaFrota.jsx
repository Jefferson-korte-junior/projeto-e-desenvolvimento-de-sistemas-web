"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { rotulo } from "@/lib/formatos";

// Mapa com o Leaflet e o mapa do OpenStreetMap (RF5).
// O Leaflet mexe direto no HTML da div, então o React só cria a div e o
// resto acontece nos useEffect.
//
// veiculos:   lista do /rastreamento/atual (bolinha colorida com a placa)
// trajeto:    pontos por onde o veículo escolhido passou hoje (linha azul)
// paradas:    entregas da rota (bolinha amarela = pendente, cinza = já foi)
// centro:     centro de distribuição de onde a rota sai (bolinha roxa)
// selecionado / aoEscolher: veículo escolhido (o mapa vai até ele)
// enquadrar:  ajusta o zoom para caber todas as paradas
//
// Usar sempre com dynamic(..., { ssr: false }), porque o Leaflet precisa
// do "window" do navegador.

const CENTRO_DO_MAPA = [-24.95, -54.0]; // oeste do Paraná

const COR_DA_SITUACAO = {
  EM_ROTA: "#2563eb",
  DISPONIVEL: "#16a34a",
  EM_MANUTENCAO: "#ea580c",
};
const COR_SEM_SINAL = "#dc2626";

export default function MapaFrota({
  veiculos = [],
  trajeto = [],
  paradas = [],
  centro = null,
  selecionado = null,
  aoEscolher = () => {},
  enquadrar = false,
}) {
  const divRef = useRef(null);
  const mapaRef = useRef(null);
  const camadaVeiculos = useRef(null);
  const camadaRota = useRef(null);

  // cria o mapa uma vez só
  useEffect(() => {
    const mapa = L.map(divRef.current).setView(CENTRO_DO_MAPA, 9);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapa);

    camadaRota.current = L.layerGroup().addTo(mapa);
    camadaVeiculos.current = L.layerGroup().addTo(mapa);
    mapaRef.current = mapa;

    return () => mapa.remove();
  }, []);

  // desenha os veículos de novo toda vez que chega posição nova
  useEffect(() => {
    const camada = camadaVeiculos.current;
    camada.clearLayers();

    for (const v of veiculos) {
      if (!v.posicao) continue;
      const cor = v.semSinal ? COR_SEM_SINAL : (COR_DA_SITUACAO[v.situacao] ?? "#64748b");

      L.circleMarker([v.posicao.latitude, v.posicao.longitude], {
        radius: v.veiculoId === selecionado ? 11 : 8,
        color: "#ffffff",
        weight: 2,
        fillColor: cor,
        fillOpacity: 1,
      })
        .bindTooltip(v.placa, { permanent: true, direction: "top", offset: [0, -8] })
        .on("click", () => aoEscolher(v.veiculoId))
        .addTo(camada);
    }
  }, [veiculos, selecionado, aoEscolher]);

  // trajeto, paradas e centro da rota
  useEffect(() => {
    const camada = camadaRota.current;
    camada.clearLayers();

    if (trajeto.length > 1) {
      L.polyline(
        trajeto.map((p) => [p.latitude, p.longitude]),
        { color: "#2563eb", weight: 3, opacity: 0.7 },
      ).addTo(camada);
    }

    if (centro) {
      L.circleMarker([centro.latitude, centro.longitude], {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: "#7c3aed",
        fillOpacity: 1,
      })
        .bindTooltip(`Centro: ${centro.nome}`)
        .addTo(camada);
    }

    for (const parada of paradas) {
      L.circleMarker([parada.latitude, parada.longitude], {
        radius: 6,
        color: "#334155",
        weight: 2,
        fillColor: parada.status === "PENDENTE" ? "#facc15" : "#cbd5e1",
        fillOpacity: 1,
      })
        .bindTooltip(`${parada.ordem ?? "-"}. ${parada.destinatario} (${rotulo(parada.status)})`)
        .addTo(camada);
    }

    // ajusta o zoom para mostrar a rota inteira
    if (enquadrar && paradas.length > 0) {
      const pontos = paradas.map((p) => [p.latitude, p.longitude]);
      if (centro) pontos.push([centro.latitude, centro.longitude]);
      mapaRef.current.fitBounds(pontos, { padding: [30, 30], maxZoom: 12 });
    }
  }, [trajeto, paradas, centro, enquadrar]);

  // quando escolhe outro veículo, o mapa vai até ele.
  // Só depende do "selecionado" de propósito: se dependesse da lista de
  // veículos, o mapa pularia de volta a cada 5 segundos.
  useEffect(() => {
    const v = veiculos.find((x) => x.veiculoId === selecionado);
    if (v?.posicao) {
      mapaRef.current.flyTo([v.posicao.latitude, v.posicao.longitude], 11);
    }
  }, [selecionado]);

  return <div ref={divRef} className="z-0 h-[480px] w-full rounded-lg border border-slate-200" />;
}
