"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "@/lib/api";
import { rotulo } from "@/lib/formatos";
import { dataOpcional, numero, numeroOpcional, texto } from "@/lib/validacoes";
import Aviso from "./Aviso";
import Campo from "./Campo";

const TIPOS = ["MOTO", "CARRO", "VAN", "CAMINHAO", "CARRETA"];
const ANO_MAXIMO = new Date().getFullYear() + 1;

const schema = z.object({
  // aceita com ou sem traço (a API tira o traço e põe em maiúsculo)
  placa: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}[- ]?[0-9][A-Za-z0-9][0-9]{2}$/, "Placa no formato ABC1234 ou ABC1D23"),
  marca: texto("Digite a marca", 60),
  modelo: texto("Digite o modelo", 60),
  ano: numero("Digite o ano", { minimo: 1980, maximo: ANO_MAXIMO, inteiro: true }),
  tipo: z.enum(TIPOS, { error: "Escolha o tipo" }),
  capacidadeKg: numeroOpcional({ inteiro: true }),
  kmAtual: numeroOpcional({ inteiro: true }),
  seguroValidade: dataOpcional(),
  licenciamentoValidade: dataOpcional(),
  centroId: numero("Escolha o centro", { minimo: 1, inteiro: true }),
});

// RF2: cadastro e edição de veículo. Sem "veiculo" é um cadastro novo.
export default function FormularioVeiculo({ veiculo, centros, aoSalvar, aoCancelar }) {
  const editando = !!veiculo;
  const [erro, setErro] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: editando
      ? {
          placa: veiculo.placa,
          marca: veiculo.marca,
          modelo: veiculo.modelo,
          ano: veiculo.ano,
          tipo: veiculo.tipo,
          capacidadeKg: veiculo.capacidadeKg ?? "",
          seguroValidade: veiculo.seguroValidade ?? "",
          licenciamentoValidade: veiculo.licenciamentoValidade ?? "",
          centroId: veiculo.centroId,
        }
      : { tipo: "CAMINHAO" },
  });

  async function salvar(dados) {
    setErro(null);
    try {
      const salvo = editando
        ? await api(`/veiculos/${veiculo.id}`, { metodo: "PATCH", corpo: dados })
        : await api("/veiculos", { metodo: "POST", corpo: dados });
      aoSalvar(salvo);
    } catch (e) {
      setErro(e);
    }
  }

  return (
    <form onSubmit={handleSubmit(salvar)} className="cartao grid gap-4 sm:grid-cols-3">
      <h2 className="subtitulo sm:col-span-3">{editando ? "Editar veículo" : "Novo veículo"}</h2>
      <div className="sm:col-span-3">
        <Aviso erro={erro} />
      </div>

      <Campo rotulo="Placa" erro={errors.placa?.message}>
        <input className="campo uppercase" placeholder="ABC1D23" {...register("placa")} />
      </Campo>
      <Campo rotulo="Marca" erro={errors.marca?.message}>
        <input className="campo" {...register("marca")} />
      </Campo>
      <Campo rotulo="Modelo" erro={errors.modelo?.message}>
        <input className="campo" {...register("modelo")} />
      </Campo>
      <Campo rotulo="Ano" erro={errors.ano?.message}>
        <input type="number" className="campo" {...register("ano")} />
      </Campo>
      <Campo rotulo="Tipo" erro={errors.tipo?.message} dica="O tipo define a CNH que o motorista precisa ter">
        <select className="campo" {...register("tipo")}>
          {TIPOS.map((tipo) => (
            <option key={tipo} value={tipo}>
              {rotulo(tipo)}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Capacidade de carga (kg)" erro={errors.capacidadeKg?.message}>
        <input type="number" className="campo" {...register("capacidadeKg")} />
      </Campo>
      {!editando && (
        <Campo rotulo="Km no odômetro hoje" erro={errors.kmAtual?.message} dica="Depois o km muda pelas rotas">
          <input type="number" className="campo" {...register("kmAtual")} />
        </Campo>
      )}
      <Campo rotulo="Seguro vale até" erro={errors.seguroValidade?.message}>
        <input type="date" className="campo" {...register("seguroValidade")} />
      </Campo>
      <Campo rotulo="Licenciamento vale até" erro={errors.licenciamentoValidade?.message}>
        <input type="date" className="campo" {...register("licenciamentoValidade")} />
      </Campo>
      <Campo rotulo="Centro de distribuição" erro={errors.centroId?.message}>
        <select className="campo" {...register("centroId")}>
          <option value="">Escolha...</option>
          {centros.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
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
