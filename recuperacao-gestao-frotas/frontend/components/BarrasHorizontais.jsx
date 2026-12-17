"use client";

import { useState } from "react";
import { Dica, Legenda, TabelaDosNumeros } from "./GraficoColunas";

// Barras deitadas e empilhadas, uma por linha. Usado no painel para o
// custo de cada veículo (combustível + manutenção).
//
// dados:   [{ placa: "RHA1B23", combustivel: 900, manutencao: 300 }]
// rotulo:  campo que aparece à esquerda (ex. "placa")
// series:  [{ campo, nome, cor }] na ordem da esquerda para a direita
// formatar: como mostrar o valor (ex. dinheiro)
export default function BarrasHorizontais({ dados, rotulo, series, formatar = (v) => v }) {
  const [ativo, setAtivo] = useState(null);

  const total = (item) => series.reduce((soma, s) => soma + (item[s.campo] ?? 0), 0);
  const maximo = Math.max(1, ...dados.map(total));

  return (
    <div>
      <Legenda series={series} />

      <div className="mt-3 space-y-2">
        {dados.map((item, i) => (
          <div
            key={item[rotulo]}
            className="relative flex items-center gap-3"
            onMouseEnter={() => setAtivo(i)}
            onMouseLeave={() => setAtivo(null)}
          >
            <span className="w-20 shrink-0 text-sm text-[#191919]">{item[rotulo]}</span>

            <div className="relative flex flex-1 items-center">
              {/* a barra começa reta na base e termina arredondada */}
              <div className="flex h-4 gap-0.5" style={{ width: `${(total(item) / maximo) * 85}%` }}>
                {series
                  .filter((s) => (item[s.campo] ?? 0) > 0)
                  .map((s, j, visiveis) => (
                    <div
                      key={s.campo}
                      className={j === visiveis.length - 1 ? "rounded-r" : ""}
                      style={{
                        flexGrow: item[s.campo],
                        flexBasis: 0,
                        minWidth: 2,
                        backgroundColor: s.cor,
                        opacity: ativo === null || ativo === i ? 1 : 0.55,
                      }}
                    />
                  ))}
              </div>
              {/* só um número no fim da barra: o total */}
              <span className="ml-2 whitespace-nowrap text-xs text-[#666666] tabular-nums">
                {formatar(total(item))}
              </span>

              {ativo === i && (
                <Dica
                  titulo={item[rotulo]}
                  formatar={formatar}
                  linhas={series.map((s) => ({ ...s, valor: item[s.campo] ?? 0 }))}
                />
              )}
            </div>
          </div>
        ))}
      </div>

      <TabelaDosNumeros dados={dados} rotulo={rotulo} series={series} formatar={formatar} />
    </div>
  );
}
