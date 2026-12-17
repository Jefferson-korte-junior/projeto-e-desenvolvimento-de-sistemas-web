"use client";

import Link from "next/link";
import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import FormularioMotorista from "@/components/FormularioMotorista";
import Paginacao from "@/components/Paginacao";
import Selo from "@/components/Selo";
import { comFiltros } from "@/lib/api";
import { formatarData } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// RF3: motoristas e as habilitações (CNH) deles
export default function Motoristas() {
  const [filtros, setFiltros] = useState({ busca: "", situacaoCnh: "", ativo: "true" });
  const [pagina, setPagina] = useState(1);
  const [abrirFormulario, setAbrirFormulario] = useState(false);
  const [sucesso, setSucesso] = useState("");

  const { dados, erro, carregando, recarregar } = useRequisicao(
    comFiltros("/motoristas", { ...filtros, pagina, limite: 10 }),
  );

  function mudarFiltro(nome, valor) {
    setFiltros({ ...filtros, [nome]: valor });
    setPagina(1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">Motoristas</h1>
        {!abrirFormulario && (
          <button className="botao" onClick={() => setAbrirFormulario(true)}>
            Novo motorista
          </button>
        )}
      </div>

      <Aviso sucesso={sucesso} />

      {abrirFormulario && (
        <FormularioMotorista
          aoCancelar={() => setAbrirFormulario(false)}
          aoSalvar={(motorista) => {
            setAbrirFormulario(false);
            setSucesso(`Motorista ${motorista.usuario?.nome ?? ""} cadastrado. Ele já pode entrar com o e-mail e a senha inicial.`);
            recarregar();
          }}
        />
      )}

      <div className="cartao grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="rotulo">Buscar</span>
          <input
            className="campo"
            placeholder="Nome, e-mail ou número da CNH"
            value={filtros.busca}
            onChange={(e) => mudarFiltro("busca", e.target.value)}
          />
        </label>
        <label className="block">
          <span className="rotulo">Situação da CNH</span>
          <select
            className="campo"
            value={filtros.situacaoCnh}
            onChange={(e) => mudarFiltro("situacaoCnh", e.target.value)}
          >
            <option value="">Todas</option>
            <option value="VALIDA">Em dia</option>
            <option value="VENCE_EM_BREVE">Vence em breve</option>
            <option value="VENCIDA">Vencida</option>
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Cadastro</span>
          <select className="campo" value={filtros.ativo} onChange={(e) => mudarFiltro("ativo", e.target.value)}>
            <option value="true">Ativos</option>
            <option value="false">Desativados</option>
            <option value="">Todos</option>
          </select>
        </label>
      </div>

      <section className="cartao">
        <Aviso erro={erro} />
        {carregando && !dados && <Carregando />}
        {dados && dados.itens.length === 0 && <p className="text-sm text-slate-500">Nenhum motorista encontrado.</p>}

        {dados && dados.itens.length > 0 && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>CNH</th>
                  <th>Categoria</th>
                  <th>Validade</th>
                  <th>Telefone</th>
                  <th>Cadastro</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <Link href={`/gestao/motoristas/${m.id}`} className="link font-medium">
                        {m.usuario.nome}
                      </Link>
                    </td>
                    <td>{m.usuario.email}</td>
                    <td>{m.cnhNumero}</td>
                    <td>{m.cnhCategoria}</td>
                    <td className="whitespace-nowrap">
                      {formatarData(m.cnhValidade)} <Selo valor={m.situacaoCnh} />
                    </td>
                    <td>{m.telefone ?? "-"}</td>
                    <td>
                      <Selo valor={m.usuario.ativo ? "ATIVO" : "INATIVO"} />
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
