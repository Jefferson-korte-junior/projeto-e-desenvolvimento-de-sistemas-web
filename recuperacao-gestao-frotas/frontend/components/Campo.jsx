// Um campo de formulário com o nome em cima e o erro embaixo.
// Uso: <Campo rotulo="Placa" erro={errors.placa?.message}><input .../></Campo>
export default function Campo({ rotulo, erro, dica, children }) {
  return (
    <label className="block">
      <span className="rotulo">{rotulo}</span>
      {children}
      {dica && !erro && <span className="mt-1 block text-xs text-slate-500">{dica}</span>}
      {erro && <span className="mt-1 block text-xs text-red-600">{erro}</span>}
    </label>
  );
}
