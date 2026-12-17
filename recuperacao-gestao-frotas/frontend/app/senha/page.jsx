"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Aviso from "@/components/Aviso";
import Campo from "@/components/Campo";
import { api } from "@/lib/api";

const schema = z
  .object({
    senhaAtual: z.string().min(1, "Digite a senha atual"),
    novaSenha: z
      .string()
      .min(8, "A nova senha precisa de pelo menos 8 caracteres")
      .max(72, "No máximo 72 caracteres"),
    confirmacao: z.string(),
  })
  .refine((dados) => dados.novaSenha === dados.confirmacao, {
    message: "As duas senhas não são iguais",
    path: ["confirmacao"],
  });

// Qualquer perfil pode trocar a própria senha (o admin cria a conta com
// uma senha inicial e a pessoa troca aqui)
export default function TrocarSenha() {
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  async function salvar(dados) {
    setErro(null);
    setSucesso("");
    try {
      await api("/auth/senha", {
        metodo: "PATCH",
        corpo: { senhaAtual: dados.senhaAtual, novaSenha: dados.novaSenha },
      });
      setSucesso("Senha trocada. Use a nova senha no próximo login.");
      reset();
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="titulo">Trocar senha</h1>
      <div className="cartao">
        <Aviso erro={erro} sucesso={sucesso} />
        <form onSubmit={handleSubmit(salvar)} className="space-y-4">
          <Campo rotulo="Senha atual" erro={errors.senhaAtual?.message}>
            <input type="password" className="campo" autoComplete="current-password" {...register("senhaAtual")} />
          </Campo>
          <Campo rotulo="Nova senha" erro={errors.novaSenha?.message}>
            <input type="password" className="campo" autoComplete="new-password" {...register("novaSenha")} />
          </Campo>
          <Campo rotulo="Repita a nova senha" erro={errors.confirmacao?.message}>
            <input type="password" className="campo" autoComplete="new-password" {...register("confirmacao")} />
          </Campo>
          <button type="submit" className="botao w-full" disabled={isSubmitting}>
            {isSubmitting ? "Salvando..." : "Trocar senha"}
          </button>
        </form>
      </div>
    </div>
  );
}
