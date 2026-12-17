// Embaixo das listas: total de registros e os botões de página.
// "meta" vem da API: { total, pagina, limite, paginas }
export default function Paginacao({ meta, aoMudar }) {
  if (!meta) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
      <span>
        {meta.total} {meta.total === 1 ? "registro" : "registros"}
        {meta.paginas > 1 && `, página ${meta.pagina} de ${meta.paginas}`}
      </span>

      {meta.paginas > 1 && (
        <div className="flex gap-2">
          <button
            className="botao-claro botao-pequeno"
            disabled={meta.pagina <= 1}
            onClick={() => aoMudar(meta.pagina - 1)}
          >
            Anterior
          </button>
          <button
            className="botao-claro botao-pequeno"
            disabled={meta.pagina >= meta.paginas}
            onClick={() => aoMudar(meta.pagina + 1)}
          >
            Próxima
          </button>
        </div>
      )}
    </div>
  );
}
