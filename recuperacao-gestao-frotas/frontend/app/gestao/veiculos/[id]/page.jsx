"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import Documentos from "@/components/Documentos";
import FormularioVeiculo from "@/components/FormularioVeiculo";
import Info from "@/components/Info";
import Selo from "@/components/Selo";
import { api } from "@/lib/api";
import { formatarData, formatarDataHora, formatarDinheiro, formatarNumero, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// Tela de um veículo: dados, edição, desativar (RF2), histórico de
// manutenção com os serviços (RF8 e RF9) e documentos (RF13)
export default function DetalheVeiculo() {
  const { id } = useParams();
  const { dados: veiculo, erro, carregando, recarregar } = useRequisicao(`/veiculos/${id}`);
  const centros = useRequisicao("/centros");
  const historico = useRequisicao(`/veiculos/${id}/historico`);

  const [editando, setEditando] = useState(false);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucesso, setSucesso] = useState("");

  if (erro) return <Aviso erro={erro} />;
  if (carregando && !veiculo) return <Carregando />;

  // não existe apagar veículo: desativar guarda o histórico
  async function ativarOuDesativar() {
    const acao = veiculo.ativo ? "desativar" : "ativar de novo";
    if (!confirm(`Quer mesmo ${acao} o veículo ${veiculo.placa}?`)) return;
    setErroAcao(null);
    setSucesso("");
    try {
      await api(`/veiculos/${veiculo.id}`, { metodo: "PATCH", corpo: { ativo: !veiculo.ativo } });
      setSucesso(veiculo.ativo ? "Veículo desativado." : "Veículo ativado.");
      recarregar();
    } catch (e) {
      setErroAcao(e);
    }
  }

  return (
    <div className="space-y-4">
      <Link href="/gestao/veiculos" className="link text-sm">
        Voltar para os veículos
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">
          {veiculo.placa} <span className="font-normal text-slate-500">{veiculo.marca} {veiculo.modelo}</span>
        </h1>
        <div className="flex gap-2">
          {veiculo.ativo ? <Selo valor={veiculo.situacao} /> : <Selo valor="INATIVO" />}
        </div>
      </div>

      <Aviso erro={erroAcao} sucesso={sucesso} />

      {editando && centros.dados ? (
        <FormularioVeiculo
          veiculo={veiculo}
          centros={centros.dados}
          aoCancelar={() => setEditando(false)}
          aoSalvar={() => {
            setEditando(false);
            setSucesso("Dados do veículo salvos.");
            recarregar();
          }}
        />
      ) : (
        <section className="cartao">
          <div className="grid gap-4 sm:grid-cols-4">
            <Info rotulo="Tipo">
              {rotulo(veiculo.tipo)} (pede CNH {veiculo.categoriaExigida})
            </Info>
            <Info rotulo="Ano">{veiculo.ano}</Info>
            <Info rotulo="Km atual">{formatarNumero(veiculo.kmAtual)} km</Info>
            <Info rotulo="Capacidade">
              {veiculo.capacidadeKg ? `${formatarNumero(veiculo.capacidadeKg)} kg` : "-"}
            </Info>
            <Info rotulo="Centro">{veiculo.centro.nome}</Info>
            <Info rotulo="Seguro">
              {veiculo.seguroValidade ? (
                <span className="flex flex-wrap items-center gap-2">
                  {formatarData(veiculo.seguroValidade)} <Selo valor={veiculo.situacaoSeguro} />
                </span>
              ) : (
                "-"
              )}
            </Info>
            <Info rotulo="Licenciamento">
              {veiculo.licenciamentoValidade ? (
                <span className="flex flex-wrap items-center gap-2">
                  {formatarData(veiculo.licenciamentoValidade)} <Selo valor={veiculo.situacaoLicenciamento} />
                </span>
              ) : (
                "-"
              )}
            </Info>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="botao" onClick={() => setEditando(true)}>
              Editar
            </button>
            <button className={veiculo.ativo ? "botao-perigo" : "botao-claro"} onClick={ativarOuDesativar}>
              {veiculo.ativo ? "Desativar" : "Ativar de novo"}
            </button>
          </div>
        </section>
      )}

      <section className="cartao">
        <h2 className="subtitulo">Histórico de manutenção</h2>
        <Aviso erro={historico.erro} />
        {historico.carregando && !historico.dados && <Carregando />}
        {historico.dados && (
          <>
            <p className="mb-3 text-sm text-slate-600">
              {historico.dados.quantidadeServicos} serviços registrados, total gasto de{" "}
              {formatarDinheiro(historico.dados.totalGasto)}.
            </p>
            {historico.dados.manutencoes.length === 0 && (
              <p className="text-sm text-slate-500">Nenhuma manutenção registrada.</p>
            )}
            <div className="space-y-3">
              {historico.dados.manutencoes.map((m) => (
                <div key={m.id} className="rounded-md border border-slate-200 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">
                        {rotulo(m.tipo)}: {m.descricao}
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.dataPrevista && `Prevista para ${formatarData(m.dataPrevista)}`}
                        {m.kmPrevisto && ` | aos ${formatarNumero(m.kmPrevisto)} km`}
                        {m.concluidaEm && ` | concluída em ${formatarDataHora(m.concluidaEm)}`}
                        {m.mecanico && ` | mecânico: ${m.mecanico.nome}`}
                      </p>
                      {m.observacao && <p className="text-xs text-slate-500">Obs.: {m.observacao}</p>}
                    </div>
                    <div className="text-right">
                      <Selo valor={m.status} />
                      <p className="mt-1 text-sm font-medium">{formatarDinheiro(m.custoTotal)}</p>
                    </div>
                  </div>
                  {m.servicos.length > 0 && (
                    <table className="tabela mt-2">
                      <thead>
                        <tr>
                          <th>Serviço</th>
                          <th>Peças usadas</th>
                          <th className="text-right">Custo das peças</th>
                          <th className="text-right">Mão de obra</th>
                          <th>Quem fez</th>
                        </tr>
                      </thead>
                      <tbody>
                        {m.servicos.map((s) => (
                          <tr key={s.id}>
                            <td>{s.descricao}</td>
                            <td>{s.pecas ?? "-"}</td>
                            <td className="text-right">{formatarDinheiro(s.custoPecas)}</td>
                            <td className="text-right">{formatarDinheiro(s.custoMaoObra)}</td>
                            <td>
                              {s.mecanico?.nome ?? "-"}
                              <span className="block text-xs text-slate-500">{formatarDataHora(s.realizadoEm)}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <Documentos veiculoId={veiculo.id} podeEditar />
    </div>
  );
}
