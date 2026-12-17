"use client";

import Link from "next/link";
import { useState } from "react";
import Aviso from "@/components/Aviso";
import BarrasHorizontais from "@/components/BarrasHorizontais";
import Carregando from "@/components/Carregando";
import GraficoColunas from "@/components/GraficoColunas";
import Selo from "@/components/Selo";
import { comFiltros } from "@/lib/api";
import { contar, formatarDinheiro, formatarNumero, hoje, rotulo, somarDias } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// cores das séries dos gráficos, sempre na mesma ordem
const AZUL = "#257de0";
const LARANJA = "#f47230";
const VERDE_AGUA = "#00b894";

// "2026-12-05" vira "05/12" embaixo das colunas
const diaEMes = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

// porcentagem com uma casa. Sem dados no período a API manda null
const porcento = (valor) => (valor === null ? "-" : `${formatarNumero(valor, 1)}%`);

// RF11: indicadores de desempenho da frota no período escolhido
// (padrão: últimos 30 dias) e o resumo dos alertas (RF10)
export default function Painel() {
  const [periodo, setPeriodo] = useState({ de: somarDias(hoje(), -29), ate: hoje() });

  const indicadores = useRequisicao(comFiltros("/indicadores", periodo));
  const alertas = useRequisicao("/alertas");

  const i = indicadores.dados;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="titulo mb-0">Painel da frota</h1>
        <div className="flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="rotulo">De</span>
            <input
              type="date"
              className="campo"
              value={periodo.de}
              onChange={(e) => setPeriodo({ ...periodo, de: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="rotulo">Até</span>
            <input
              type="date"
              className="campo"
              value={periodo.ate}
              onChange={(e) => setPeriodo({ ...periodo, ate: e.target.value })}
            />
          </label>
        </div>
      </div>

      <Aviso erro={indicadores.erro} />
      {indicadores.carregando && !i && <Carregando />}

      {i && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Numero
              titulo="Veículos ativos"
              valor={i.frota.ativos}
              detalhe={`${contar(i.frota.disponiveis, "disponível", "disponíveis")}, ${i.frota.emRota} em rota, ${i.frota.emManutencao} em manutenção`}
            />
            <Numero
              titulo="Disponibilidade da frota"
              valor={porcento(i.frota.disponibilidade)}
              detalhe={`Em uso agora: ${porcento(i.frota.utilizacao)}`}
            />
            <Numero
              titulo="Entregas no prazo"
              valor={porcento(i.entregas.noPrazo)}
              detalhe={`${i.entregas.concluidas} no prazo, ${contar(i.entregas.atrasadas, "atrasada", "atrasadas")}, ${contar(i.entregas.canceladas, "cancelada", "canceladas")}`}
            />
            <Numero
              titulo="Entregas pendentes"
              valor={i.entregas.pendentes}
              detalhe={`${i.entregas.aDistribuir} sem rota, ${i.entregas.emAtraso} com prazo vencido`}
            />
            <Numero
              titulo="Km rodados"
              valor={formatarNumero(i.rotas.kmRodados)}
              detalhe={`${contar(i.rotas.concluidas, "rota concluída", "rotas concluídas")}, ${i.rotas.emAndamento} em andamento`}
            />
            <Numero
              titulo="Combustível"
              valor={formatarDinheiro(i.combustivel.valor)}
              detalhe={`${formatarNumero(i.combustivel.litros, 1)} L, média de ${formatarNumero(i.combustivel.consumoMedioKmL, 1)} km/L`}
            />
            <Numero
              titulo="Manutenção"
              valor={formatarDinheiro(i.manutencao.custo)}
              detalhe={`${contar(i.manutencao.preventivas, "preventiva", "preventivas")} e ${contar(i.manutencao.corretivas, "corretiva", "corretivas")} no período`}
            />
            <Numero
              titulo="Custo por km"
              valor={formatarDinheiro(i.custos.porKm)}
              detalhe={`Custo total: ${formatarDinheiro(i.custos.total)}`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="cartao">
              <h2 className="subtitulo">Entregas finalizadas por dia</h2>
              <GraficoColunas
                dados={i.graficos.entregasPorDia}
                rotulo="dia"
                formatarRotulo={diaEMes}
                series={[
                  { campo: "concluidas", nome: "Concluídas no prazo", cor: AZUL },
                  { campo: "atrasadas", nome: "Atrasadas", cor: LARANJA },
                  { campo: "canceladas", nome: "Canceladas", cor: VERDE_AGUA },
                ]}
              />
            </section>

            <section className="cartao">
              <h2 className="subtitulo">Custo por veículo</h2>
              {i.graficos.custoPorVeiculo.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhum gasto no período.</p>
              ) : (
                <BarrasHorizontais
                  dados={i.graficos.custoPorVeiculo}
                  rotulo="placa"
                  formatar={formatarDinheiro}
                  series={[
                    { campo: "combustivel", nome: "Combustível", cor: AZUL },
                    { campo: "manutencao", nome: "Manutenção", cor: LARANJA },
                  ]}
                />
              )}
            </section>
          </div>
        </>
      )}

      <section className="cartao">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="subtitulo mb-0">Alertas de vencimento</h2>
          <Link href="/gestao/alertas" className="link text-sm">
            Ver todos
          </Link>
        </div>
        <Aviso erro={alertas.erro} />
        {alertas.carregando && !alertas.dados && <Carregando />}
        {alertas.dados && (
          <>
            <p className="mb-3 text-sm text-slate-600">
              {contar(alertas.dados.resumo.vencidos, "vencido", "vencidos")} e {alertas.dados.resumo.venceEmBreve} vencendo nos
              próximos 30 dias.
            </p>
            <ul className="divide-y divide-slate-100">
              {alertas.dados.itens.slice(0, 5).map((alerta, n) => (
                <li key={n} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    <span className="mr-2 text-xs text-slate-500">{rotulo(alerta.categoria)}</span>
                    {alerta.titulo}
                    <span className="block text-xs text-slate-500">{alerta.detalhe}</span>
                  </span>
                  <Selo valor={alerta.situacao} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

// quadradinho com um número grande
function Numero({ titulo, valor, detalhe }) {
  return (
    <div className="cartao">
      <p className="text-sm text-slate-500">{titulo}</p>
      <p className="my-1 text-2xl font-bold text-slate-800">{valor}</p>
      <p className="text-xs text-slate-500">{detalhe}</p>
    </div>
  );
}
