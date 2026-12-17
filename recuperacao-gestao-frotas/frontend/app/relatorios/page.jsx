"use client";

import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import TabelaRelatorio from "@/components/TabelaRelatorio";
import { comFiltros } from "@/lib/api";
import { formatarData, formatarDataHora, hoje, somarDias } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// RF12: relatórios operacional, financeiro e de produtividade.
// O operador só tem o operacional (a API também confere isso).
const RELATORIOS = [
  { tipo: "operacional", nome: "Operacional", papeis: ["OPERADOR", "GESTOR", "ADMIN"] },
  { tipo: "financeiro", nome: "Financeiro", papeis: ["GESTOR", "ADMIN"] },
  { tipo: "produtividade", nome: "Produtividade", papeis: ["GESTOR", "ADMIN"] },
];

export default function Relatorios() {
  const eu = useRequisicao("/auth/eu");
  const [tipo, setTipo] = useState("operacional");
  const [periodo, setPeriodo] = useState({ de: somarDias(hoje(), -29), ate: hoje() });

  const relatorio = useRequisicao(comFiltros(`/relatorios/${tipo}`, periodo));
  const permitidos = RELATORIOS.filter((r) => eu.dados && r.papeis.includes(eu.dados.papel));

  // o CSV passa pelo /api do Next (que coloca o token) e o navegador baixa
  const linkCsv = `/api${comFiltros(`/relatorios/${tipo}`, { ...periodo, formato: "csv" })}`;

  return (
    <div className="space-y-4">
      <h1 className="titulo">Relatórios</h1>

      {/* print:hidden esconde as abas e os filtros na hora de imprimir */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {permitidos.map((r) => (
          <button
            key={r.tipo}
            onClick={() => setTipo(r.tipo)}
            className={tipo === r.tipo ? "botao" : "botao-claro"}
          >
            {r.nome}
          </button>
        ))}
      </div>

      <div className="cartao flex flex-wrap items-end gap-3 print:hidden">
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
        <a href={linkCsv} className="botao-claro">
          Baixar planilha (CSV)
        </a>
        {/* abre a janela de impressão do navegador, que também salva em PDF */}
        <button
          onClick={() => window.print()}
          disabled={!relatorio.dados || !!relatorio.erro}
          className="botao-claro"
        >
          Imprimir
        </button>
        <span className="text-xs text-slate-500">O período pode ter no máximo 1 ano.</span>
      </div>

      <Aviso erro={relatorio.erro} />
      {relatorio.carregando && !relatorio.dados && <Carregando />}

      {/* com erro (ex.: período maior que 1 ano) não mostra o relatório antigo */}
      {relatorio.dados && !relatorio.erro && (
        <>
          <p className="text-sm text-slate-600">
            <strong>{relatorio.dados.titulo}</strong> de {formatarData(relatorio.dados.periodo.de)} a{" "}
            {formatarData(relatorio.dados.periodo.ate)}. Gerado em {formatarDataHora(relatorio.dados.geradoEm)}.
          </p>
          {relatorio.dados.secoes.map((secao) => (
            <TabelaRelatorio key={secao.titulo} secao={secao} />
          ))}
        </>
      )}
    </div>
  );
}
