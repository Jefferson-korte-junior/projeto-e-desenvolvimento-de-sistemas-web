import 'reflect-metadata';
import { join } from 'node:path';
import { DataSource } from 'typeorm';

// Usado só pela linha de comando do TypeORM para gerar migrations:
//   npm run migration:gerar -- src/database/migrations/NomeDaMudanca
// A API em si usa o opcoes-banco.ts e, em produção, roda as migrations
// sozinha quando sobe.
//
// Atenção: a migration nova sai da diferença entre as entidades e o
// banco de DB_PATH. Gere contra um banco criado só pelas migrations
// (aponte DB_PATH para um arquivo novo), porque o banco de
// desenvolvimento já fica igual às entidades por causa do synchronize.
export default new DataSource({
  type: 'better-sqlite3',
  database: process.env.DB_PATH ?? './dados/frotas.sqlite',
  entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
});
