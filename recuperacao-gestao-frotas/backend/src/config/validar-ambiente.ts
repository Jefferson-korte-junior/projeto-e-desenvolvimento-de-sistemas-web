// Valores que vêm no .env.example. Servem para rodar na máquina, mas em
// produção qualquer um que leu o repositório saberia o segredo.
const SEGREDO_DE_DEMONSTRACAO =
  'segredo-de-desenvolvimento-troque-em-producao-2026';
const CHAVES_DE_DEMONSTRACAO = ['rastreador-demo-2026', 'erp-demo-2026'];

// Confere o .env quando a API sobe. Melhor falhar na hora, com uma
// mensagem clara, do que descobrir no primeiro login que falta o segredo.
export function validarAmbiente(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const producao = config.NODE_ENV === 'production';

  const segredo = config.JWT_SECRET;
  if (typeof segredo !== 'string' || segredo.length < 32) {
    throw new Error(
      'JWT_SECRET ausente ou curto demais (mínimo 32 caracteres). ' +
        'Copie o .env.example para .env (cp .env.example .env).',
    );
  }
  if (producao && segredo === SEGREDO_DE_DEMONSTRACAO) {
    throw new Error(
      'Em produção troque o JWT_SECRET de demonstração. Para gerar um: ' +
        `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`,
    );
  }

  // Só o número ("3600") o JWT lê como milissegundos e o token venceria
  // em 3,6 segundos. Por isso a unidade é obrigatória.
  const validade = config.JWT_EXPIRES_IN;
  if (typeof validade === 'string' && /^\d+$/.test(validade.trim())) {
    throw new Error(
      'JWT_EXPIRES_IN precisa da unidade (ex.: 1h, 30m ou 3600s).',
    );
  }

  for (const nome of ['CHAVE_RASTREADOR', 'CHAVE_ERP']) {
    const chave = config[nome];
    if (typeof chave !== 'string' || chave.length < 12) {
      throw new Error(
        `${nome} ausente ou curta demais (mínimo 12 caracteres).`,
      );
    }
    if (producao && CHAVES_DE_DEMONSTRACAO.includes(chave)) {
      throw new Error(`Em produção troque a ${nome} de demonstração.`);
    }
  }

  const porta = Number(config.PORT ?? 3001);
  if (!Number.isInteger(porta) || porta <= 0) {
    throw new Error('PORT precisa ser um número inteiro positivo.');
  }

  return { ...config, PORT: porta };
}
