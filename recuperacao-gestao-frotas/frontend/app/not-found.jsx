import Link from "next/link";

export default function NaoEncontrada() {
  return (
    <div className="cartao mx-auto mt-10 max-w-md text-center">
      <h1 className="titulo">Página não encontrada</h1>
      <p className="mb-4 text-slate-600">Esse endereço não existe no sistema.</p>
      <Link href="/" className="botao">
        Voltar para o início
      </Link>
    </div>
  );
}
