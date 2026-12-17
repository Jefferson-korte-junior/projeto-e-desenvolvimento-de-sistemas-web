"use client";

import { useState } from "react";
import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import Paginacao from "@/components/Paginacao";
import { comFiltros } from "@/lib/api";
import { formatarDataHora, formatarDinheiro, formatarNumero, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// RF7: abastecimentos que os motoristas registraram nas viagens
export default function Abastecimentos() {
  const [filtros, setFiltros] = useState({ veiculoId: "", motoristaId: "", de: "", ate: "" });
  const [pagina, setPagina] = useState(1);

  const veiculos = useRequisicao("/veiculos?limite=50");
  const motoristas = useRequisicao("/motoristas?limite=50");
  const { dados, erro, carregando } = useRequisicao(
    comFiltros("/abastecimentos", { ...filtros, pagina, limite: 10 }),
  );

  function mudarFiltro(nome, valor) {
    setFiltros({ ...filtros, [nome]: valor });
    setPagina(1);
  }

  return (
    <div className="space-y-4">
      <h1 className="titulo">Abastecimentos</h1>

      <div className="cartao grid gap-3 sm:grid-cols-4">
        <label className="block">
          <span className="rotulo">Veículo</span>
          <select className="campo" value={filtros.veiculoId} onChange={(e) => mudarFiltro("veiculoId", e.target.value)}>
            <option value="">Todos</option>
            {(veiculos.dados?.itens ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.placa}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Motorista</span>
          <select
            className="campo"
            value={filtros.motoristaId}
            onChange={(e) => mudarFiltro("motoristaId", e.target.value)}
          >
            <option value="">Todos</option>
            {(motoristas.dados?.itens ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.usuario.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="rotulo">De</span>
          <input type="date" className="campo" value={filtros.de} onChange={(e) => mudarFiltro("de", e.target.value)} />
        </label>
        <label className="block">
          <span className="rotulo">Até</span>
          <input type="date" className="campo" value={filtros.ate} onChange={(e) => mudarFiltro("ate", e.target.value)} />
        </label>
      </div>

      <section className="cartao">
        <Aviso erro={erro} />
        {carregando && !dados && <Carregando />}
        {dados && dados.itens.length === 0 && (
          <p className="text-sm text-slate-500">Nenhum abastecimento encontrado.</p>
        )}

        {dados && dados.itens.length > 0 && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Veículo</th>
                  <th>Motorista</th>
                  <th>Combustível</th>
                  <th className="text-right">Litros</th>
                  <th className="text-right">Valor</th>
                  <th className="text-right">R$/litro</th>
                  <th className="text-right">Km</th>
                  <th>Posto</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap">{formatarDataHora(a.registradoEm)}</td>
                    <td>{a.veiculo.placa}</td>
                    <td>{a.motorista.usuario.nome}</td>
                    <td>{rotulo(a.combustivel)}</td>
                    <td className="text-right">{formatarNumero(a.litros, 2)}</td>
                    <td className="text-right">{formatarDinheiro(a.valorTotal)}</td>
                    <td className="text-right">{formatarNumero(a.precoLitro, 3)}</td>
                    <td className="text-right">{formatarNumero(a.kmOdometro)}</td>
                    <td>{a.posto ?? "-"}</td>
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
