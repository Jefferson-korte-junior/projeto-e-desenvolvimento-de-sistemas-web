"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "@/lib/api";
import { CATEGORIAS_CNH } from "@/lib/cnh";
import { data, texto, textoOpcional } from "@/lib/validacoes";
import Aviso from "./Aviso";
import Campo from "./Campo";

// dados da CNH, iguais no cadastro e na edição
const camposDaCnh = {
  nome: texto("Digite o nome", 120),
  cnhNumero: z.string().trim().regex(/^\d{11}$/, "A CNH tem 11 números (sem ponto e sem traço)"),
  cnhCategoria: z.enum(CATEGORIAS_CNH, { error: "Escolha a categoria" }),
  cnhValidade: data("Escolha a validade da CNH"),
  telefone: textoOpcional(20),
};

// no cadastro também vai o login do motorista
const schemaNovo = z.object({
  ...camposDaCnh,
  email: z.string().trim().email("Digite um e-mail válido"),
  senha: z.string().min(8, "A senha inicial precisa de pelo menos 8 caracteres").max(72, "No máximo 72 caracteres"),
});
const schemaEdicao = z.object(camposDaCnh);

// RF3: cadastro do motorista com a habilitação. Sem "motorista" é novo.
export default function FormularioMotorista({ motorista, aoSalvar, aoCancelar }) {
  const editando = !!motorista;
  const [erro, setErro] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(editando ? schemaEdicao : schemaNovo),
    defaultValues: editando
      ? {
          nome: motorista.usuario.nome,
          cnhNumero: motorista.cnhNumero,
          cnhCategoria: motorista.cnhCategoria,
          cnhValidade: motorista.cnhValidade,
          telefone: motorista.telefone ?? "",
        }
      : { cnhCategoria: "B" },
  });

  async function salvar(dados) {
    setErro(null);
    try {
      const salvo = editando
        ? await api(`/motoristas/${motorista.id}`, { metodo: "PATCH", corpo: dados })
        : await api("/motoristas", { metodo: "POST", corpo: dados });
      aoSalvar(salvo);
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} className="cartao grid gap-4 sm:grid-cols-3">
      <h2 className="subtitulo sm:col-span-3">{editando ? "Editar motorista" : "Novo motorista"}</h2>
      <div className="sm:col-span-3">
        <Aviso erro={erro} />
      </div>

      <Campo rotulo="Nome" erro={errors.nome?.message}>
        <input className="campo" {...register("nome")} />
      </Campo>
      {!editando && (
        <>
          <Campo rotulo="E-mail (login)" erro={errors.email?.message}>
            <input type="email" className="campo" autoComplete="off" {...register("email")} />
          </Campo>
          <Campo rotulo="Senha inicial" erro={errors.senha?.message} dica="O motorista pode trocar depois">
            <input type="password" className="campo" autoComplete="new-password" {...register("senha")} />
          </Campo>
        </>
      )}
      <Campo rotulo="Número da CNH" erro={errors.cnhNumero?.message}>
        <input className="campo" inputMode="numeric" maxLength={11} {...register("cnhNumero")} />
      </Campo>
      <Campo rotulo="Categoria" erro={errors.cnhCategoria?.message}>
        <select className="campo" {...register("cnhCategoria")}>
          {CATEGORIAS_CNH.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Validade da CNH" erro={errors.cnhValidade?.message}>
        <input type="date" className="campo" {...register("cnhValidade")} />
      </Campo>
      <Campo rotulo="Telefone (se quiser)" erro={errors.telefone?.message}>
        <input className="campo" placeholder="(45) 99999-0000" {...register("telefone")} />
      </Campo>

      <div className="flex gap-2 sm:col-span-3">
        <button type="submit" className="botao" disabled={isSubmitting}>
          {isSubmitting ? "Salvando..." : "Salvar"}
        </button>
        <button type="button" className="botao-claro" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
