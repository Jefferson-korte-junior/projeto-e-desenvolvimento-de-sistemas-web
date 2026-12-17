"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Aviso from "@/components/Aviso";
import Campo from "@/components/Campo";

// Regras do login
const schema = z.object({
  email: z.string().trim().email("Digite um e-mail válido"),
  senha: z.string().min(1, "Digite sua senha"),
});

// Contas que o seed do backend cria (npm run seed). Só aparecem com o
// front rodando em desenvolvimento, para facilitar o teste.
// A senha de todas é a do SENHA_DEMO no backend/.env.
const CONTAS_DE_TESTE = [
  { email: "gestor@frotas.com", perfil: "Gestor de frota" },
  { email: "operador@frotas.com", perfil: "Operador logístico" },
  { email: "ana@frotas.com", perfil: "Motorista com rota em andamento" },
  { email: "fernanda@frotas.com", perfil: "Motorista com rota para começar hoje" },
  { email: "bruno@frotas.com", perfil: "Motorista com rota para amanhã" },
  { email: "mecanico@frotas.com", perfil: "Mecânico" },
  { email: "admin@frotas.com", perfil: "Administrador" },
];

// RF1: ninguém usa o sistema sem entrar antes
export default function Login() {
  const [erro, setErro] = useState(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  async function entrar(dados) {
    setErro(null);

    const resposta = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(dados),
    });
    const json = await resposta.json().catch(() => null);

    if (!resposta.ok) {
      setErro(json?.erro?.mensagem ?? "Não foi possível entrar. Tente de novo.");
      return;
    }

    // recarrega a página toda (e não router.push) para o menu de cima
    // buscar o usuário que acabou de entrar
    window.location.href = json.dados.inicio;
  }

  return (
    <div className="mx-auto mt-8 max-w-sm">
      <div className="cartao">
        <h1 className="titulo text-center">Entrar</h1>

        <Aviso erro={erro} />

        <form onSubmit={handleSubmit(entrar)} className="space-y-4">
          <Campo rotulo="E-mail" erro={errors.email?.message}>
            <input type="email" className="campo" autoComplete="username" {...register("email")} />
          </Campo>

          <Campo rotulo="Senha" erro={errors.senha?.message}>
            <input type="password" className="campo" autoComplete="current-password" {...register("senha")} />
          </Campo>

          <button type="submit" className="botao w-full" disabled={isSubmitting}>
            {isSubmitting ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>

      {process.env.NODE_ENV === "development" && (
        <div className="cartao mt-4 text-sm">
          <p className="mb-2 font-semibold text-slate-700">Contas de teste (seed)</p>
          <p className="mb-2 text-xs text-slate-500">
            Clique para preencher o e-mail. A senha é a do SENHA_DEMO no backend/.env.
          </p>
          <ul className="space-y-1">
            {CONTAS_DE_TESTE.map((conta) => (
              <li key={conta.email}>
                <button
                  type="button"
                  className="link"
                  onClick={() => setValue("email", conta.email, { shouldValidate: true })}
                >
                  {conta.email}
                </button>{" "}
                <span className="text-slate-500">{conta.perfil}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
