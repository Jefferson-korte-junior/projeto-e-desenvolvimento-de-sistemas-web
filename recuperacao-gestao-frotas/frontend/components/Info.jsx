// Um dado com o nome pequeno em cima. Usado nas telas de detalhe.
export default function Info({ rotulo, children }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{rotulo}</p>
      <div className="font-medium text-slate-800">{children}</div>
    </div>
  );
}
