"use client";

import Aviso from "@/components/Aviso";
import Carregando from "@/components/Carregando";
import Documentos from "@/components/Documentos";
import Info from "@/components/Info";
import Selo from "@/components/Selo";
import { formatarData } from "@/lib/formatos";
import { useRequisicao } from "@/lib/useRequisicao";

// O motorista vê os dados dele, a situação da CNH (RF3) e os documentos
// que o gestor anexou (RF13)
export default function MeusDados() {
  const { dados: eu, erro, carregando } = useRequisicao("/motoristas/eu");

  if (erro) return <Aviso erro={erro} />;
  if (carregando && !eu) return <Carregando />;

  return (
    <div className="space-y-6">
      <h1 className="titulo">Meus dados</h1>

      {eu.situacaoCnh === "VENCIDA" && (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          Sua CNH está vencida. Enquanto ela não for renovada você não pode começar rotas. Procure o gestor da frota.
        </p>
      )}
      {eu.situacaoCnh === "VENCE_EM_BREVE" && (
        <p className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Sua CNH vence em {eu.diasParaVencer} dias. Lembre de renovar.
        </p>
      )}

      <section className="cartao grid gap-4 sm:grid-cols-3">
        <Info rotulo="Nome">{eu.usuario.nome}</Info>
        <Info rotulo="E-mail">{eu.usuario.email}</Info>
        <Info rotulo="Telefone">{eu.telefone ?? "-"}</Info>
        <Info rotulo="Número da CNH">{eu.cnhNumero}</Info>
        <Info rotulo="Categoria">{eu.cnhCategoria}</Info>
        <Info rotulo="Validade da CNH">
          <span className="flex flex-wrap items-center gap-2">
            {formatarData(eu.cnhValidade)} <Selo valor={eu.situacaoCnh} />
          </span>
        </Info>
      </section>

      {/* sem veiculoId e motoristaId: a API devolve só os documentos dele */}
      <Documentos />
    </div>
  );
}
