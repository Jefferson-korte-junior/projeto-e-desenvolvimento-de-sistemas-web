"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Aviso from "@/components/Aviso";
import Campo from "@/components/Campo";
import Carregando from "@/components/Carregando";
import { api } from "@/lib/api";
import { CIDADES } from "@/lib/cidades";
import { formatarNumero } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";
import { numero, texto, textoOpcional } from "@/lib/validacoes";

const schema = z.object({
  nome: texto("Digite o nome do centro", 100),
  cidade: texto("Digite a cidade", 100),
  uf: z.string().trim().regex(/^[A-Za-z]{2}$/, "A UF tem 2 letras (ex.: PR)"),
  endereco: textoOpcional(200),
  latitude: numero("Digite a latitude", { minimo: -90, maximo: 90 }),
  longitude: numero("Digite a longitude", { minimo: -180, maximo: 180 }),
});

// Centros de distribuição: de onde os veículos saem e para onde voltam.
// A posição de cada um é usada no mapa e no cálculo do km previsto das rotas.
export default function Centros() {
  const { dados: centros, erro, carregando, recarregar } = useRequisicao("/centros");
  // null = fechado, "novo" = cadastro, ou o centro que está sendo editado
  const [formulario, setFormulario] = useState(null);
  const [sucesso, setSucesso] = useState("");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo mb-0">Centros de distribuição</h1>
        {!formulario && (
          <button className="botao" onClick={() => setFormulario("novo")}>
            Novo centro
          </button>
        )}
      </div>

      <Aviso sucesso={sucesso} />

      {formulario && (
        <FormularioCentro
          // o key faz o formulário começar do zero ao trocar de centro
          key={formulario === "novo" ? "novo" : formulario.id}
          centro={formulario === "novo" ? null : formulario}
          aoCancelar={() => setFormulario(null)}
          aoSalvar={(centro) => {
            setFormulario(null);
            setSucesso(`Centro ${centro.nome} salvo.`);
            recarregar();
          }}
        />
      )}

      <section className="cartao">
        <Aviso erro={erro} />
        {carregando && !centros && <Carregando />}
        {centros && (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Cidade</th>
                  <th>Endereço</th>
                  <th>Posição</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {centros.map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium">{c.nome}</td>
                    <td>
                      {c.cidade}/{c.uf}
                    </td>
                    <td>{c.endereco ?? "-"}</td>
                    <td className="whitespace-nowrap text-xs text-slate-500">
                      {formatarNumero(c.latitude, 4)}, {formatarNumero(c.longitude, 4)}
                    </td>
                    <td>
                      <button className="link" onClick={() => setFormulario(c)}>
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function FormularioCentro({ centro, aoSalvar, aoCancelar }) {
  const [erro, setErro] = useState(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: centro
      ? {
          nome: centro.nome,
          cidade: centro.cidade,
          uf: centro.uf,
          endereco: centro.endereco ?? "",
          latitude: centro.latitude,
          longitude: centro.longitude,
        }
      : { uf: "PR" },
  });

  // escolheu uma cidade da lista: já preenche a posição
  function preencherPosicao(e) {
    const nome = e.target.value.trim().toLowerCase();
    const cidade = CIDADES.find((c) => c.nome.toLowerCase() === nome);
    if (cidade) {
      setValue("latitude", cidade.latitude, { shouldValidate: true });
      setValue("longitude", cidade.longitude, { shouldValidate: true });
    }
  }

  async function salvar(dados) {
    setErro(null);
    try {
      const salvo = centro
        ? await api(`/centros/${centro.id}`, { metodo: "PATCH", corpo: dados })
        : await api("/centros", { metodo: "POST", corpo: dados });
      aoSalvar(salvo);
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} className="cartao grid gap-4 sm:grid-cols-3">
      <h2 className="subtitulo sm:col-span-3">{centro ? `Editar ${centro.nome}` : "Novo centro"}</h2>
      <div className="sm:col-span-3">
        <Aviso erro={erro} />
      </div>
      <Campo rotulo="Nome" erro={errors.nome?.message}>
        <input className="campo" placeholder="Ex.: CD Foz do Iguaçu" {...register("nome")} />
      </Campo>
      <Campo rotulo="Cidade" erro={errors.cidade?.message} dica="Escolha da lista para preencher a posição">
        <input className="campo" list="lista-cidades" {...register("cidade", { onChange: preencherPosicao })} />
      </Campo>
      <datalist id="lista-cidades">
        {CIDADES.map((c) => (
          <option key={c.nome} value={c.nome} />
        ))}
      </datalist>
      <Campo rotulo="UF" erro={errors.uf?.message}>
        <input className="campo uppercase" maxLength={2} {...register("uf")} />
      </Campo>
      <Campo rotulo="Endereço (se quiser)" erro={errors.endereco?.message}>
        <input className="campo" {...register("endereco")} />
      </Campo>
      <Campo rotulo="Latitude" erro={errors.latitude?.message}>
        <input type="number" step="any" className="campo" {...register("latitude")} />
      </Campo>
      <Campo rotulo="Longitude" erro={errors.longitude?.message}>
        <input type="number" step="any" className="campo" {...register("longitude")} />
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
