"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Aviso from "@/components/Aviso";
import Campo from "@/components/Campo";
import Carregando from "@/components/Carregando";
import Paginacao from "@/components/Paginacao";
import { api } from "@/lib/api";
import { formatarDataHora, formatarDinheiro, formatarNumero, rotulo } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";
import { numero, textoOpcional } from "@/lib/validacoes";

const schema = z.object({
  combustivel: z.enum(["DIESEL", "GASOLINA", "ETANOL"], { error: "Escolha o combustível" }),
  litros: numero("Digite quantos litros", { minimo: 0.01, maximo: 1500 }),
  valorTotal: numero("Digite o valor pago", { minimo: 0.01, maximo: 100000 }),
  kmOdometro: numero("Digite o km do odômetro", { inteiro: true }),
  posto: textoOpcional(100),
});

// RF7: o motorista registra o abastecimento durante a viagem.
// O veículo é o da rota em andamento (a API pega sozinha).
export default function Abastecimento() {
  const rotaAtual = useRequisicao("/rotas/minhas?status=EM_ANDAMENTO&limite=1");
  const [pagina, setPagina] = useState(1);
  const lista = useRequisicao(`/abastecimentos?limite=10&pagina=${pagina}`);

  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { combustivel: "DIESEL" } });

  const rota = rotaAtual.dados?.itens[0];

  async function salvar(dados) {
    setErro(null);
    setSucesso("");
    try {
      const abastecimento = await api("/abastecimentos", { metodo: "POST", corpo: dados });
      setSucesso(
        `Abastecimento registrado: ${formatarNumero(abastecimento.litros, 2)} litros a R$ ${formatarNumero(abastecimento.precoLitro, 3)} o litro.`,
      );
      reset({ combustivel: dados.combustivel });
      lista.recarregar();
      rotaAtual.recarregar(); // o km do veículo mudou
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="titulo">Abastecimento</h1>

      <section className="cartao">
        {rotaAtual.carregando && !rotaAtual.dados && <Carregando />}
        <Aviso erro={rotaAtual.erro} />

        {rotaAtual.dados && !rota && (
          <p className="mb-4 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
            O abastecimento só pode ser registrado durante uma viagem. Inicie a rota na tela &quot;Minha rota&quot;.
          </p>
        )}

        {rota && (
          <p className="mb-4 text-sm text-slate-600">
            Veículo <strong>{rota.veiculo.placa}</strong> ({rota.veiculo.modelo}), na rota &quot;
            {rota.descricao ?? `Rota ${rota.id}`}&quot;. O odômetro está em {formatarNumero(rota.veiculo.kmAtual)} km.
          </p>
        )}

        <Aviso erro={erro} sucesso={sucesso} />

        <form onSubmit={handleSubmit(salvar)}>
          {/* sem rota em andamento o formulário fica travado */}
          <fieldset disabled={!rota} className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Combustível" erro={errors.combustivel?.message}>
              <select className="campo" {...register("combustivel")}>
                <option value="DIESEL">Diesel</option>
                <option value="GASOLINA">Gasolina</option>
                <option value="ETANOL">Etanol</option>
              </select>
            </Campo>
            <Campo rotulo="Litros" erro={errors.litros?.message}>
              <input type="number" step="0.01" className="campo" {...register("litros")} />
            </Campo>
            <Campo rotulo="Valor pago (R$)" erro={errors.valorTotal?.message}>
              <input type="number" step="0.01" className="campo" {...register("valorTotal")} />
            </Campo>
            <Campo rotulo="Km do odômetro" erro={errors.kmOdometro?.message}>
              <input type="number" className="campo" {...register("kmOdometro")} />
            </Campo>
            <Campo rotulo="Posto (se quiser)" erro={errors.posto?.message}>
              <input className="campo" {...register("posto")} />
            </Campo>
            <div className="flex items-end">
              <button type="submit" className="botao" disabled={isSubmitting}>
                {isSubmitting ? "Salvando..." : "Registrar abastecimento"}
              </button>
            </div>
          </fieldset>
        </form>
      </section>

      <section className="cartao">
        <h2 className="subtitulo">Meus abastecimentos</h2>
        {lista.carregando && !lista.dados && <Carregando />}
        <Aviso erro={lista.erro} />

        {lista.dados && lista.dados.itens.length === 0 && (
          <p className="text-sm text-slate-500">Nenhum abastecimento registrado.</p>
        )}

        {lista.dados && lista.dados.itens.length > 0 && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Veículo</th>
                  <th>Combustível</th>
                  <th className="text-right">Litros</th>
                  <th className="text-right">Valor</th>
                  <th className="text-right">R$/litro</th>
                  <th className="text-right">Km</th>
                  <th>Posto</th>
                </tr>
              </thead>
              <tbody>
                {lista.dados.itens.map((a) => (
                  <tr key={a.id}>
                    <td>{formatarDataHora(a.registradoEm)}</td>
                    <td>{a.veiculo.placa}</td>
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
        <Paginacao meta={lista.dados?.meta} aoMudar={setPagina} />
      </section>
    </div>
  );
}
