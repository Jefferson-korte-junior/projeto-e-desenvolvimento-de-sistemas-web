"use client";

import { useState } from "react";

// Gráfico de colunas empilhadas feito só com div (sem biblioteca).
// Usado no painel do gestor para as entregas de cada dia.
//
// dados:   lista de objetos, ex. [{ dia: "2026-12-01", concluidas: 3, atrasadas: 1 }]
// rotulo:  campo que vai embaixo de cada coluna (ex. "dia")
// series:  [{ campo, nome, cor }] na ordem de baixo para cima
// formatarRotulo: função que deixa o rótulo curto (ex. "01/12")
export default function GraficoColunas({ dados, rotulo, series, formatarRotulo = (v) => v }) {
  const [ativo, setAtivo] = useState(null);

  const total = (item) => series.reduce((soma, s) => soma + (item[s.campo] ?? 0), 0);
  const maximo = Math.max(1, ...dados.map(total));
  // com muitas colunas, só alguns rótulos embaixo para não amontoar
  const cadaQuantos = Math.ceil(dados.length / 8);

  return (
    <div>
      <Legenda series={series} />

      <div className="relative mt-3 flex">
        {/* escala do lado esquerdo: só o máximo e o zero */}
        <div className="flex h-48 w-8 flex-col justify-between pr-1 text-right text-xs text-[#666666]">
          <span>{maximo}</span>
          <span>0</span>
        </div>

        <div className="relative flex h-48 flex-1 items-end border-b border-[#c2c2c2]">
          {/* linha de grade no meio, bem clara */}
          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-[#e7e7e7]" />

          {dados.map((item, i) => (
            <div
              key={item[rotulo]}
              className="relative flex h-full flex-1 cursor-default items-end justify-center px-px"
              onMouseEnter={() => setAtivo(i)}
              onMouseLeave={() => setAtivo(null)}
            >
              {/* a coluna cresce a partir da base. Cada parte tem 2px de
                  espaço entre elas e só o topo é arredondado */}
              <div
                className="flex w-full max-w-6 flex-col-reverse gap-0.5"
                style={{ height: `${(total(item) / maximo) * 100}%` }}
              >
                {series
                  .filter((s) => (item[s.campo] ?? 0) > 0)
                  .map((s, j, visiveis) => (
                    <div
                      key={s.campo}
                      className={j === visiveis.length - 1 ? "rounded-t" : ""}
                      style={{
                        flexGrow: item[s.campo],
                        flexBasis: 0,
                        minHeight: 2,
                        backgroundColor: s.cor,
                        opacity: ativo === null || ativo === i ? 1 : 0.55,
                      }}
                    />
                  ))}
              </div>

              {ativo === i && (
                <Dica titulo={formatarRotulo(item[rotulo])} linhas={series.map((s) => ({ ...s, valor: item[s.campo] ?? 0 }))} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* rótulos do eixo de baixo */}
      <div className="ml-8 flex">
        {dados.map((item, i) => (
          <div key={item[rotulo]} className="flex-1 text-center text-xs text-[#666666]">
            {i % cadaQuantos === 0 ? formatarRotulo(item[rotulo]) : ""}
          </div>
        ))}
      </div>

      <TabelaDosNumeros dados={dados} rotulo={rotulo} series={series} formatarRotulo={formatarRotulo} />
    </div>
  );
}

export function Legenda({ series }) {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-[#666666]">
      {series.map((s) => (
        <span key={s.campo} className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.cor }} />
          {s.nome}
        </span>
      ))}
    </div>
  );
}

// caixinha que aparece em cima da coluna quando passa o mouse
export function Dica({ titulo, linhas, formatar = (v) => v }) {
  return (
    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-black/10 bg-white px-3 py-2 text-xs text-[#191919] shadow-md">
      <p className="mb-1 font-semibold">{titulo}</p>
      {linhas.map((l) => (
        <p key={l.campo} className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: l.cor }} />
          {l.nome}: <strong>{formatar(l.valor)}</strong>
        </p>
      ))}
    </div>
  );
}

// os mesmos números em tabela, para quem não enxerga bem as cores
export function TabelaDosNumeros({ dados, rotulo, series, formatarRotulo = (v) => v, formatar = (v) => v }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-[#666666]">Ver os números em tabela</summary>
      <div className="mt-2 max-h-64 overflow-auto">
        <table className="tabela">
          <thead>
            <tr>
              <th />
              {series.map((s) => (
                <th key={s.campo} className="text-right">{s.nome}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dados.map((item) => (
              <tr key={item[rotulo]}>
                <td>{formatarRotulo(item[rotulo])}</td>
                {series.map((s) => (
                  <td key={s.campo} className="text-right tabular-nums">{formatar(item[s.campo] ?? 0)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
