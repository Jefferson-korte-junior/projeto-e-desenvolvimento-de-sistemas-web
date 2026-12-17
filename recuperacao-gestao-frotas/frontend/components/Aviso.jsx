// Caixinha de erro (vermelha) ou de sucesso (verde).
// "erro" pode ser um texto ou o Error que a função api() lança. Quando a
// API recusa os dados, o Error traz a lista do que está errado em "detalhes".
export default function Aviso({ erro, sucesso }) {
  if (erro) {
    const mensagem = typeof erro === "string" ? erro : erro.message;
    const detalhes = erro.detalhes ?? [];
    return (
      <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        <p>{mensagem}</p>
        {detalhes.length > 0 && (
          <ul className="mt-1 list-disc pl-5">
            {detalhes.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (sucesso) {
    return (
      <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
        {sucesso}
      </div>
    );
  }

  return null;
}
