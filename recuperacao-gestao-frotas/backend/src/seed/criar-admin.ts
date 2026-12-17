import 'reflect-metadata';
import * as bcrypt from 'bcrypt';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { Papel } from '../comum/tipos/papel.enum';
import { Usuario } from '../usuarios/usuario.entity';
import { RODADAS_BCRYPT } from '../usuarios/usuarios.service';

// npm run criar-admin (depois do npm run build)
//
// Cria a primeira conta de administrador num banco novo, como o de
// produção, onde o seed não roda. Sem isso ninguém conseguiria entrar
// no sistema para cadastrar o resto.
//
// Lê do .env (ou do ambiente): ADMIN_NOME, ADMIN_EMAIL e ADMIN_SENHA.
// Depois de criar a conta, apague a ADMIN_SENHA do .env.
async function criarAdmin() {
  try {
    process.loadEnvFile('.env');
  } catch {
    // sem .env: usa só as variáveis do ambiente
  }

  const nome = process.env.ADMIN_NOME?.trim() || 'Administrador';
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const senha = process.env.ADMIN_SENHA;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Defina ADMIN_EMAIL com um e-mail válido.');
    process.exit(1);
  }
  if (!senha || senha.length < 8) {
    console.error('Defina ADMIN_SENHA com no mínimo 8 caracteres.');
    process.exit(1);
  }

  const caminhoDoBanco = process.env.DB_PATH ?? './dados/frotas.sqlite';
  mkdirSync(dirname(resolve(caminhoDoBanco)), { recursive: true });

  const dataSource = new DataSource({
    type: 'better-sqlite3',
    database: caminhoDoBanco,
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    // roda a partir do dist (npm run build), onde as migrations são .js
    migrations: [join(__dirname, '..', 'database', 'migrations', '*.js')],
  });
  await dataSource.initialize();

  // se a API ainda não subiu nenhuma vez, as tabelas ainda não existem
  await dataSource.runMigrations();

  const usuarios = dataSource.getRepository(Usuario);
  if (await usuarios.existsBy({ email })) {
    console.error(`Já existe uma conta com o e-mail ${email}.`);
    await dataSource.destroy();
    process.exit(1);
  }

  await usuarios.insert({
    nome,
    email,
    senhaHash: await bcrypt.hash(senha, RODADAS_BCRYPT),
    papel: Papel.ADMIN,
    ativo: true,
  });
  await dataSource.destroy();

  console.log(`Administrador ${nome} (${email}) criado em ${caminhoDoBanco}.`);
  console.log('Agora apague a ADMIN_SENHA do .env.');
}

criarAdmin().catch((erro: unknown) => {
  console.error('Não foi possível criar o administrador:', erro);
  process.exit(1);
});
