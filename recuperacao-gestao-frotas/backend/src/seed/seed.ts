import 'reflect-metadata';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { popularBanco } from './popular-banco';

// npm run seed
// Apaga o banco de desenvolvimento, cria as tabelas de novo e coloca os
// dados de demonstração. Não roda em produção.
async function rodarSeed() {
  try {
    process.loadEnvFile('.env');
  } catch {
    // sem .env: valem os valores padrão abaixo
  }

  if (process.env.NODE_ENV === 'production') {
    console.error(
      'O seed apaga o banco inteiro, então ele não roda com NODE_ENV=production.',
    );
    process.exit(1);
  }

  const senha = process.env.SENHA_DEMO;
  if (!senha || senha.length < 8) {
    console.error(
      'Defina SENHA_DEMO no .env (mínimo 8 caracteres). Ela vira a senha das contas de demonstração.',
    );
    process.exit(1);
  }

  const caminhoDoBanco = process.env.DB_PATH ?? './dados/frotas.sqlite';
  mkdirSync(dirname(resolve(caminhoDoBanco)), { recursive: true });

  const dataSource = new DataSource({
    type: 'better-sqlite3',
    database: caminhoDoBanco,
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
  });
  await dataSource.initialize();

  // true = apaga todas as tabelas antes de criar
  await dataSource.synchronize(true);

  const resumo = await popularBanco(dataSource, {
    senha,
    pastaUploads: resolve(process.env.UPLOADS_PATH ?? './uploads'),
  });
  await dataSource.destroy();

  console.log('\nBanco de demonstração criado em', caminhoDoBanco);
  console.log(
    `${resumo.veiculos} veículos, ${resumo.rotas} rotas, ${resumo.entregas} entregas e ${resumo.documentos} documentos.\n`,
  );
  console.log('Contas (a senha de todas é o valor de SENHA_DEMO no .env):');
  console.table(
    resumo.contas.map((c) => ({
      email: c.email,
      papel: c.papel,
      nome: c.nome,
      situacao: c.ativo ? 'ativa' : 'desativada',
    })),
  );
}

rodarSeed().catch((erro: unknown) => {
  console.error('O seed falhou:', erro);
  process.exit(1);
});
