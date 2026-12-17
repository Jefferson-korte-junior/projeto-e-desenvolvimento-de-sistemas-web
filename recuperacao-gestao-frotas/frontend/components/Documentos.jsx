"use client";

import { useState } from "react";
import { api, comFiltros } from "@/lib/api";
import { formatarData, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";
import Aviso from "./Aviso";
import Carregando from "./Carregando";
import Selo from "./Selo";

// RF13: documentos anexados a um veículo ou a um motorista.
// O gestor envia e apaga. O motorista só vê os dele (a API já filtra).
const TIPOS_VEICULO = ["CRLV", "APOLICE_SEGURO", "LAUDO", "NOTA_FISCAL", "OUTRO"];
const TIPOS_MOTORISTA = ["CNH", "LAUDO", "NOTA_FISCAL", "OUTRO"];
const TAMANHO_MAXIMO = 5 * 1024 * 1024; // 5 MB, o mesmo limite da API

export default function Documentos({ veiculoId, motoristaId, podeEditar = false }) {
  const tipos = veiculoId ? TIPOS_VEICULO : TIPOS_MOTORISTA;
  const { dados, erro, carregando, recarregar } = useRequisicao(
    comFiltros("/documentos", { veiculoId, motoristaId, limite: 50 }),
  );

  const [abrirFormulario, setAbrirFormulario] = useState(false);
  const [erroEnvio, setErroEnvio] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    const formulario = e.currentTarget;
    setErroEnvio(null);

    const arquivo = formulario.arquivo.files[0];
    if (!arquivo) {
      setErroEnvio("Escolha o arquivo.");
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO) {
      setErroEnvio("O arquivo passa de 5 MB.");
      return;
    }

    // o FormData já pega tipo, descrição, validade e o arquivo do formulário
    const dadosDoFormulario = new FormData(formulario);
    if (veiculoId) dadosDoFormulario.append("veiculoId", veiculoId);
    if (motoristaId) dadosDoFormulario.append("motoristaId", motoristaId);
    // campo vazio não vai (a API recusaria a validade vazia)
    if (!dadosDoFormulario.get("validade")) dadosDoFormulario.delete("validade");
    if (!dadosDoFormulario.get("descricao")) dadosDoFormulario.delete("descricao");

    setEnviando(true);
    try {
      await api("/documentos", { metodo: "POST", corpo: dadosDoFormulario });
      formulario.reset();
      setAbrirFormulario(false);
      recarregar();
    } catch (e) {
      setErroEnvio(e);
    } finally {
      setEnviando(false);
    }
  }

  async function apagar(documento) {
    if (!confirm(`Apagar o documento "${documento.nomeOriginal}"?`)) return;
    try {
      await api(`/documentos/${documento.id}`, { metodo: "DELETE" });
      recarregar();
    } catch (e) {
      alert(e.message);
    }
  }

  return (
    <section className="cartao">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="subtitulo mb-0">Documentos</h2>
        {podeEditar && !abrirFormulario && (
          <button className="botao botao-pequeno" onClick={() => setAbrirFormulario(true)}>
            Anexar documento
          </button>
        )}
      </div>

      {abrirFormulario && (
        <form onSubmit={enviar} className="mb-4 grid gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Aviso erro={erroEnvio} />
          </div>
          <label className="block">
            <span className="rotulo">Tipo</span>
            <select name="tipo" className="campo" defaultValue={tipos[0]}>
              {tipos.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {rotulo(tipo)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="rotulo">Validade (se tiver)</span>
            <input type="date" name="validade" className="campo" />
          </label>
          <label className="block sm:col-span-2">
            <span className="rotulo">Descrição</span>
            <input name="descricao" className="campo" maxLength={150} placeholder="Ex.: Laudo de opacidade da fumaça" />
          </label>
          <label className="block sm:col-span-2">
            <span className="rotulo">Arquivo (PDF, PNG ou JPG até 5 MB)</span>
            <input type="file" name="arquivo" accept=".pdf,.png,.jpg,.jpeg" className="campo" />
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className="botao" disabled={enviando}>
              {enviando ? "Enviando..." : "Enviar"}
            </button>
            <button type="button" className="botao-claro" onClick={() => setAbrirFormulario(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {carregando && !dados && <Carregando />}
      <Aviso erro={erro} />

      {dados && dados.itens.length === 0 && (
        <p className="text-sm text-slate-500">Nenhum documento anexado.</p>
      )}

      {dados && dados.itens.length > 0 && (
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Descrição</th>
                <th>Validade</th>
                <th>Arquivo</th>
                <th>Enviado em</th>
                {podeEditar && <th />}
              </tr>
            </thead>
            <tbody>
              {dados.itens.map((documento) => (
                <tr key={documento.id}>
                  <td>{rotulo(documento.tipo)}</td>
                  <td>{documento.descricao ?? "-"}</td>
                  <td>
                    {documento.validade ? (
                      <span className="flex flex-wrap items-center gap-2">
                        {formatarData(documento.validade)}
                        <Selo valor={documento.situacaoValidade} />
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td>
                    {/* passa pelo /api do Next, que coloca o token */}
                    <a href={`/api/documentos/${documento.id}/arquivo`} target="_blank" rel="noreferrer" className="link">
                      {documento.nomeOriginal}
                    </a>
                  </td>
                  <td>
                    {formatarData(documento.criadoEm)}
                    {documento.enviadoPor && (
                      <span className="block text-xs text-slate-500">por {documento.enviadoPor.nome}</span>
                    )}
                  </td>
                  {podeEditar && (
                    <td>
                      <button className="link text-red-600" onClick={() => apagar(documento)}>
                        Apagar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
