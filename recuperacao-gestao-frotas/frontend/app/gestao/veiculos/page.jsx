"use client";

import Link from "next/link";
import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import FormularioVeiculo from "@/components/FormularioVeiculo";
import Paginacao from "@/components/Paginacao";
import Selo from "@/components/Selo";
import { comFiltros } from "@/lib/api";
import { formatarData, formatarNumero, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// RF2: veículos da frota. O gestor cadastra aqui e edita/desativa na
// tela de cada veículo.
export default function Veiculos() {
  const [filtros, setFiltros] = useState({ busca: "", tipo: "", situacao: "", ativo: "true" });
  const [pagina, setPagina] = useState(1);
  const [abrirFormulario, setAbrirFormulario] = useState(false);
  const [sucesso, setSucesso] = useState("");

  const centros = useRequisicao("/centros");
  const { dados, erro, carregando, recarregar } = useRequisicao(
    comFiltros("/veiculos", { ...filtros, pagina, limite: 10 }),
  );

  function mudarFiltro(nome, valor) {
    setFiltros({ ...filtros, [nome]: valor });
    setPagina(1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">Veículos</h1>
        {!abrirFormulario && (
          <button className="botao" onClick={() => setAbrirFormulario(true)}>
            Novo veículo
          </button>
        )}
      </div>

      <Aviso sucesso={sucesso} />

      {abrirFormulario && centros.dados && (
        <FormularioVeiculo
          centros={centros.dados}
          aoCancelar={() => setAbrirFormulario(false)}
          aoSalvar={(veiculo) => {
            setAbrirFormulario(false);
            setSucesso(`Veículo ${veiculo.placa} cadastrado.`);
            recarregar();
          }}
        />
      )}

      <div className="cartao grid gap-3 sm:grid-cols-4">
        <label className="block">
          <span className="rotulo">Buscar</span>
          <input
            className="campo"
            placeholder="Placa, marca ou modelo"
            value={filtros.busca}
            onChange={(e) => mudarFiltro("busca", e.target.value)}
          />
        </label>
        <label className="block">
          <span className="rotulo">Tipo</span>
          <select className="campo" value={filtros.tipo} onChange={(e) => mudarFiltro("tipo", e.target.value)}>
            <option value="">Todos</option>
            <option value="MOTO">Moto</option>
            <option value="CARRO">Carro</option>
            <option value="VAN">Van</option>
            <option value="CAMINHAO">Caminhão</option>
            <option value="CARRETA">Carreta</option>
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Situação</span>
          <select className="campo" value={filtros.situacao} onChange={(e) => mudarFiltro("situacao", e.target.value)}>
            <option value="">Todas</option>
            <option value="DISPONIVEL">Disponível</option>
            <option value="EM_ROTA">Em rota</option>
            <option value="EM_MANUTENCAO">Em manutenção</option>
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
        {dados && dados.itens.length === 0 && <p className="text-sm text-slate-500">Nenhum veículo encontrado.</p>}

        {dados && dados.itens.length > 0 && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Placa</th>
                  <th>Veículo</th>
                  <th>Tipo</th>
                  <th>Centro</th>
                  <th className="text-right">Km</th>
                  <th>Seguro</th>
                  <th>Licenciamento</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <Link href={`/gestao/veiculos/${v.id}`} className="link font-medium">
                        {v.placa}
                      </Link>
                    </td>
                    <td>
                      {v.marca} {v.modelo} ({v.ano})
                    </td>
                    <td>
                      {rotulo(v.tipo)}
                      <span className="block text-xs text-slate-500">CNH {v.categoriaExigida}</span>
                    </td>
                    <td>{v.centro.nome}</td>
                    <td className="text-right">{formatarNumero(v.kmAtual)}</td>
                    <td>
                      <Validade data={v.seguroValidade} situacao={v.situacaoSeguro} />
                    </td>
                    <td>
                      <Validade data={v.licenciamentoValidade} situacao={v.situacaoLicenciamento} />
                    </td>
                    <td>{v.ativo ? <Selo valor={v.situacao} /> : <Selo valor="INATIVO" />}</td>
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

function Validade({ data, situacao }) {
  if (!data) return "-";
  return (
    <span className="whitespace-nowrap">
      {formatarData(data)}
      {situacao !== "VALIDA" && (
        <span className="ml-1">
          <Selo valor={situacao} />
        </span>
      )}
    </span>
  );
}
