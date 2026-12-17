import { formatarData, formatarNumero, rotulo } from "@/lib/formatos";

// Uma seção de relatório. Os três relatórios da API vêm no mesmo formato
// (colunas, linhas e totais), então uma tabela só serve para todos.
// Cada coluna diz o tipo do valor, e é isso que decide a formatação.
const NUMEROS = ["inteiro", "decimal", "dinheiro", "porcentagem"];

function formatar(valor, tipo) {
  if (valor === null || valor === undefined || valor === "") return "-";
  // o título da coluna já diz "(R$)", então aqui vai só o número
  if (tipo === "dinheiro") return formatarNumero(valor, 2);
  if (tipo === "inteiro") return formatarNumero(valor);
  if (tipo === "decimal") return formatarNumero(valor, 1);
  if (tipo === "porcentagem") return `${formatarNumero(valor, 1)}%`;
  if (tipo === "data") return formatarData(valor);
  // status como CONCLUIDA vira "Concluída"
  return rotulo(valor);
}

export default function TabelaRelatorio({ secao }) {
  const alinhar = (coluna) => (NUMEROS.includes(coluna.tipo) ? "text-right whitespace-nowrap" : "");

  return (
    <section className="cartao">
      <h2 className="subtitulo">{secao.titulo}</h2>

      {secao.linhas.length === 0 ? (
        <p className="text-sm text-slate-500">Nada registrado no período.</p>
      ) : (
        // na tela cada registro fica numa linha só, e a tabela rola para o lado
        // se não couber. No papel não dá para rolar, então lá o texto quebra
        // e a letra diminui
        <div className="overflow-x-auto print:overflow-visible">
          <table className="tabela whitespace-nowrap print:text-xs print:whitespace-normal">
            <thead>
              <tr>
                {secao.colunas.map((coluna) => (
                  <th key={coluna.campo} className={alinhar(coluna)}>
                    {coluna.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {secao.linhas.map((linha, i) => (
                <tr key={i}>
                  {secao.colunas.map((coluna) => (
                    <td key={coluna.campo} className={alinhar(coluna)}>
                      {formatar(linha[coluna.campo], coluna.tipo)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {secao.totais && (
              <tfoot>
                <tr className="bg-slate-50 font-semibold">
                  {secao.colunas.map((coluna, i) => (
                    <td key={coluna.campo} className={alinhar(coluna)}>
                      {/* a primeira coluna vira o nome da linha. Coluna sem total fica em branco */}
                      {i === 0
                        ? "Total"
                        : secao.totais[coluna.campo] === undefined
                          ? ""
                          : formatar(secao.totais[coluna.campo], coluna.tipo)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </section>
  );
}
