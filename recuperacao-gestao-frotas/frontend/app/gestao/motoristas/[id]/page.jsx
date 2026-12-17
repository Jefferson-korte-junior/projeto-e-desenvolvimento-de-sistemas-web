"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import Documentos from "@/components/Documentos";
import FormularioMotorista from "@/components/FormularioMotorista";
import Info from "@/components/Info";
import Selo from "@/components/Selo";
import { api } from "@/lib/api";
import { formatarData, formatarNumero } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// Tela de um motorista: CNH (RF3), últimas rotas e documentos (RF13)
export default function DetalheMotorista() {
  const { id } = useParams();
  const { dados: motorista, erro, carregando, recarregar } = useRequisicao(`/motoristas/${id}`);
  const rotas = useRequisicao(`/rotas?motoristaId=${id}&limite=10`);

  const [editando, setEditando] = useState(false);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucesso, setSucesso] = useState("");

  if (erro) return <Aviso erro={erro} />;
  if (carregando && !motorista) return <Carregando />;

  const ativo = motorista.usuario.ativo;

  // desativado o motorista não consegue mais entrar no sistema
  async function ativarOuDesativar() {
    const acao = ativo ? "desativar" : "ativar de novo";
    if (!confirm(`Quer mesmo ${acao} ${motorista.usuario.nome}?`)) return;
    setErroAcao(null);
    setSucesso("");
    try {
      await api(`/motoristas/${motorista.id}`, { metodo: "PATCH", corpo: { ativo: !ativo } });
      setSucesso(ativo ? "Motorista desativado." : "Motorista ativado.");
      recarregar();
    } catch (e) {
      setErroAcao(e);
    }
  }

  return (
    <div className="space-y-4">
      <Link href="/gestao/motoristas" className="link text-sm">
        Voltar para os motoristas
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">{motorista.usuario.nome}</h1>
        <Selo valor={ativo ? "ATIVO" : "INATIVO"} />
      </div>

      <Aviso erro={erroAcao} sucesso={sucesso} />

      {motorista.situacaoCnh === "VENCIDA" && (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          CNH vencida: este motorista não pode receber nem começar rotas até a validade ser atualizada.
        </p>
      )}

      {editando ? (
        <FormularioMotorista
          motorista={motorista}
          aoCancelar={() => setEditando(false)}
          aoSalvar={() => {
            setEditando(false);
            setSucesso("Dados do motorista salvos.");
            recarregar();
          }}
        />
      ) : (
        <section className="cartao">
          <div className="grid gap-4 sm:grid-cols-3">
            <Info rotulo="E-mail">{motorista.usuario.email}</Info>
            <Info rotulo="Telefone">{motorista.telefone ?? "-"}</Info>
            <Info rotulo="Número da CNH">{motorista.cnhNumero}</Info>
            <Info rotulo="Categoria">{motorista.cnhCategoria}</Info>
            <Info rotulo="Validade da CNH">
              <span className="flex flex-wrap items-center gap-2">
                {formatarData(motorista.cnhValidade)} <Selo valor={motorista.situacaoCnh} />
              </span>
            </Info>
            <Info rotulo="Dias para vencer">
              {motorista.diasParaVencer < 0 ? `venceu há ${-motorista.diasParaVencer} dias` : motorista.diasParaVencer}
            </Info>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="botao" onClick={() => setEditando(true)}>
              Editar
            </button>
            <button className={ativo ? "botao-perigo" : "botao-claro"} onClick={ativarOuDesativar}>
              {ativo ? "Desativar" : "Ativar de novo"}
            </button>
          </div>
        </section>
      )}

      <section className="cartao">
        <h2 className="subtitulo">Últimas rotas</h2>
        <Aviso erro={rotas.erro} />
        {rotas.carregando && !rotas.dados && <Carregando />}
        {rotas.dados && rotas.dados.itens.length === 0 && (
          <p className="text-sm text-slate-500">Nenhuma rota para este motorista.</p>
        )}
        {rotas.dados && rotas.dados.itens.length > 0 && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Dia</th>
                  <th>Rota</th>
                  <th>Veículo</th>
                  <th>Entregas feitas</th>
                  <th className="text-right">Km rodado</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rotas.dados.itens.map((rota) => (
                  <tr key={rota.id}>
                    <td>{formatarData(rota.data)}</td>
                    <td>
                      <Link href={`/operacao/rotas/${rota.id}`} className="link">
                        {rota.descricao ?? `Rota ${rota.id}`}
                      </Link>
                    </td>
                    <td>{rota.veiculo.placa}</td>
                    <td>
                      {rota.resumoEntregas.concluidas + rota.resumoEntregas.atrasadas} de {rota.resumoEntregas.total}
                    </td>
                    <td className="text-right">{rota.kmRodado !== null ? formatarNumero(rota.kmRodado) : "-"}</td>
                    <td>
                      <Selo valor={rota.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Documentos motoristaId={motorista.id} podeEditar />
    </div>
  );
}
