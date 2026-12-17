"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Aviso from "@/components/Aviso";
import Campo from "@/components/Campo";
import Carregando from "@/components/Carregando";
import Paginacao from "@/components/Paginacao";
import Selo from "@/components/Selo";
import { api, comFiltros } from "@/lib/api";
import { formatarData, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";
import { texto } from "@/lib/validacoes";

// motorista não entra aqui: ele é cadastrado em Motoristas, junto com a CNH
const PAPEIS = ["OPERADOR", "GESTOR", "MECANICO", "ADMIN"];

const schema = z.object({
  nome: texto("Digite o nome", 120),
  email: z.string().trim().email("Digite um e-mail válido"),
  senha: z.string().min(8, "A senha inicial precisa de pelo menos 8 caracteres").max(72, "No máximo 72 caracteres"),
  papel: z.enum(PAPEIS, { error: "Escolha o perfil" }),
});

// Contas de acesso. O administrador cria as contas, troca o perfil e
// desativa quem não deve mais entrar.
export default function Usuarios() {
  const [filtros, setFiltros] = useState({ papel: "", busca: "" });
  const [pagina, setPagina] = useState(1);
  const [abrirFormulario, setAbrirFormulario] = useState(false);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucesso, setSucesso] = useState("");

  const { dados, erro, carregando, recarregar } = useRequisicao(
    comFiltros("/usuarios", { ...filtros, pagina, limite: 10 }),
  );

  function mudarFiltro(nome, valor) {
    setFiltros({ ...filtros, [nome]: valor });
    setPagina(1);
  }

  async function mudar(usuario, mudanca, mensagem) {
    setErroAcao(null);
    setSucesso("");
    try {
      await api(`/usuarios/${usuario.id}`, { metodo: "PATCH", corpo: mudanca });
      setSucesso(mensagem);
      recarregar();
    } catch (e) {
      setErroAcao(e);
    }
  }

  function trocarPapel(usuario, papel) {
    if (!confirm(`Mudar ${usuario.nome} para ${rotulo(papel)}?`)) return;
    mudar(usuario, { papel }, `${usuario.nome} agora é ${rotulo(papel)}.`);
  }

  function ativarOuDesativar(usuario) {
    const acao = usuario.ativo ? "desativar" : "ativar de novo";
    if (!confirm(`Quer mesmo ${acao} a conta de ${usuario.nome}?`)) return;
    mudar(
      usuario,
      { ativo: !usuario.ativo },
      usuario.ativo ? `Conta de ${usuario.nome} desativada.` : `Conta de ${usuario.nome} ativada.`,
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">Usuários</h1>
        {!abrirFormulario && (
          <button className="botao" onClick={() => setAbrirFormulario(true)}>
            Nova conta
          </button>
        )}
      </div>

      <Aviso erro={erroAcao} sucesso={sucesso} />

      {abrirFormulario && (
        <NovaConta
          aoCancelar={() => setAbrirFormulario(false)}
          aoSalvar={(usuario) => {
            setAbrirFormulario(false);
            setSucesso(`Conta de ${usuario.nome} criada.`);
            recarregar();
          }}
        />
      )}

      <div className="cartao grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="rotulo">Buscar</span>
          <input
            className="campo"
            placeholder="Nome ou e-mail"
            value={filtros.busca}
            onChange={(e) => mudarFiltro("busca", e.target.value)}
          />
        </label>
        <label className="block">
          <span className="rotulo">Perfil</span>
          <select className="campo" value={filtros.papel} onChange={(e) => mudarFiltro("papel", e.target.value)}>
            <option value="">Todos</option>
            {[...PAPEIS, "MOTORISTA"].map((p) => (
              <option key={p} value={p}>
                {rotulo(p)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="cartao">
        <Aviso erro={erro} />
        {carregando && !dados && <Carregando />}
        {dados && dados.itens.length === 0 && <p className="text-sm text-slate-500">Nenhuma conta encontrada.</p>}

        {dados && dados.itens.length > 0 && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Perfil</th>
                  <th>Criada em</th>
                  <th>Situação</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((u) => (
                  <tr key={u.id}>
                    <td>{u.nome}</td>
                    <td>{u.email}</td>
                    <td>
                      {u.papel === "MOTORISTA" ? (
                        <span>
                          Motorista{" "}
                          <Link href="/gestao/motoristas" className="link text-xs">
                            (ver em Motoristas)
                          </Link>
                        </span>
                      ) : (
                        <select
                          className="campo py-1"
                          value={u.papel}
                          onChange={(e) => trocarPapel(u, e.target.value)}
                        >
                          {PAPEIS.map((p) => (
                            <option key={p} value={p}>
                              {rotulo(p)}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>{formatarData(u.criadoEm)}</td>
                    <td>
                      <Selo valor={u.ativo ? "ATIVO" : "INATIVO"} />
                    </td>
                    <td>
                      <button
                        className={u.ativo ? "link text-red-600" : "link"}
                        onClick={() => ativarOuDesativar(u)}
                      >
                        {u.ativo ? "Desativar" : "Ativar"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacao meta={dados?.meta} aoMudar={setPagina} />
      </section>
    </div>
  );
}

function NovaConta({ aoSalvar, aoCancelar }) {
  const [erro, setErro] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { papel: "OPERADOR" } });

  async function salvar(dados) {
    setErro(null);
    try {
      const usuario = await api("/usuarios", { metodo: "POST", corpo: dados });
      aoSalvar(usuario);
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} className="cartao grid gap-4 sm:grid-cols-2">
      <h2 className="subtitulo sm:col-span-2">Nova conta</h2>
      <p className="text-sm text-slate-600 sm:col-span-2">
        Para motorista use a tela Motoristas, porque lá também vai a CNH.
      </p>
      <div className="sm:col-span-2">
        <Aviso erro={erro} />
      </div>
      <Campo rotulo="Nome" erro={errors.nome?.message}>
        <input className="campo" {...register("nome")} />
      </Campo>
      <Campo rotulo="E-mail" erro={errors.email?.message}>
        <input type="email" className="campo" autoComplete="off" {...register("email")} />
      </Campo>
      <Campo rotulo="Senha inicial" erro={errors.senha?.message} dica="A pessoa troca depois em Trocar senha">
        <input type="password" className="campo" autoComplete="new-password" {...register("senha")} />
      </Campo>
      <Campo rotulo="Perfil" erro={errors.papel?.message}>
        <select className="campo" {...register("papel")}>
          {PAPEIS.map((p) => (
            <option key={p} value={p}>
              {rotulo(p)}
            </option>
          ))}
        </select>
      </Campo>
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="botao" disabled={isSubmitting}>
          {isSubmitting ? "Salvando..." : "Criar conta"}
        </button>
        <button type="button" className="botao-claro" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
