import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Roda antes do teste de integração (setupFiles no jest-e2e.json).
// O AppModule lê o ambiente assim que é importado, então as variáveis
// precisam existir antes. O teste usa um banco e uma pasta de uploads
// temporários: o banco de desenvolvimento (dados/frotas.sqlite) não é tocado.
const pasta = mkdtempSync(join(tmpdir(), 'frotas-e2e-'));

process.env.NODE_ENV = 'test';
process.env.DB_PATH = join(pasta, 'frotas-teste.sqlite');
process.env.UPLOADS_PATH = join(pasta, 'uploads');
process.env.JWT_SECRET = 'segredo-so-para-os-testes-com-mais-de-32-caracteres';
process.env.JWT_EXPIRES_IN = '1h';
process.env.CHAVE_RASTREADOR = 'rastreador-do-teste';
process.env.CHAVE_ERP = 'erp-do-teste-123';
process.env.SENHA_DEMO = 'senha-dos-testes';
