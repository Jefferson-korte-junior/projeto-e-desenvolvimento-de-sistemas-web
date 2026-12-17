import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as bcrypt from 'bcrypt';
import { DataSource, DeepPartial, EntityManager } from 'typeorm';
import {
  Abastecimento,
  Combustivel,
} from '../abastecimentos/abastecimento.entity';
import { Centro } from '../centros/centro.entity';
import { Papel } from '../comum/tipos/papel.enum';
import { formatarData, hojeLocal, somarDias } from '../comum/utils/datas';
import { distanciaDoTrajeto, Ponto } from '../comum/utils/distancia';
import { arredondar } from '../comum/utils/valores';
import { Documento, TipoDocumento } from '../documentos/documento.entity';
import { Entrega } from '../entregas/entrega.entity';
import { StatusEntrega } from '../entregas/entrega.enums';
import { Manutencao } from '../manutencoes/manutencao.entity';
import {
  StatusManutencao,
  TipoManutencao,
} from '../manutencoes/manutencao.enums';
import { Servico } from '../manutencoes/servico.entity';
import { Motorista } from '../motoristas/motorista.entity';
import { Posicao } from '../rastreamento/posicao.entity';
import { Rota } from '../rotas/rota.entity';
import { StatusRota } from '../rotas/rota.enums';
import { Usuario } from '../usuarios/usuario.entity';
import { RODADAS_BCRYPT } from '../usuarios/usuarios.service';
import { Veiculo } from '../veiculos/veiculo.entity';
import {
  CATEGORIA_EXIGIDA,
  SituacaoVeiculo,
  TipoVeiculo,
} from '../veiculos/veiculo.enums';
import { pdfSimples } from './pdf-simples';

// Dados de demonstração. Tudo é inventado: pessoas, empresas, placas e
// números de CNH. As cidades são do oeste do Paraná, com a posição
// aproximada do centro de cada uma.
// As datas são relativas ao dia em que o seed roda, assim a demonstração
// sempre tem uma CNH vencendo, uma rota em andamento hoje e assim por diante.

const CIDADES: Record<string, Ponto> = {
  'Santa Helena': { latitude: -24.8604, longitude: -54.3322 },
  Missal: { latitude: -25.0919, longitude: -54.2477 },
  Itaipulândia: { latitude: -25.1366, longitude: -54.3001 },
  'São Miguel do Iguaçu': { latitude: -25.3487, longitude: -54.2376 },
  Medianeira: { latitude: -25.295, longitude: -54.0938 },
  Matelândia: { latitude: -25.241, longitude: -53.9963 },
  'Céu Azul': { latitude: -25.1489, longitude: -53.8415 },
  'Vera Cruz do Oeste': { latitude: -25.0577, longitude: -53.877 },
  'Foz do Iguaçu': { latitude: -25.5163, longitude: -54.5854 },
  Toledo: { latitude: -24.7199, longitude: -53.7433 },
  'Marechal Cândido Rondon': { latitude: -24.556, longitude: -54.0567 },
  'Entre Rios do Oeste': { latitude: -24.7044, longitude: -54.2386 },
  'Pato Bragado': { latitude: -24.6271, longitude: -54.2265 },
  Mercedes: { latitude: -24.4538, longitude: -54.1618 },
  'Quatro Pontes': { latitude: -24.5752, longitude: -53.9759 },
  'Nova Santa Rosa': { latitude: -24.4693, longitude: -53.9552 },
  Maripá: { latitude: -24.42, longitude: -53.8286 },
  Palotina: { latitude: -24.2868, longitude: -53.8404 },
  'Assis Chateaubriand': { latitude: -24.4168, longitude: -53.5213 },
  Cascavel: { latitude: -24.9573, longitude: -53.459 },
  Corbélia: { latitude: -24.799, longitude: -53.3066 },
  'Ouro Verde do Oeste': { latitude: -24.7933, longitude: -53.9043 },
  'Diamante do Oeste': { latitude: -24.9419, longitude: -54.1052 },
  'São José das Palmeiras': { latitude: -24.8364, longitude: -54.0577 },
};

const CLIENTES = [
  'Mercado Bom Preço',
  'Agropecuária Campo Verde',
  'Farmácia Vida',
  'Loja do Construtor',
  'Padaria Pão Quente',
  'Restaurante Sabor da Terra',
  'Auto Peças Rodovia',
  'Supermercado Família',
  'Casa das Tintas',
  'Hortifruti Colheita',
  'Ferragens União',
  'Laticínios Vale Verde',
  'Cerealista Grão Dourado',
  'Móveis Conforto',
  'Papelaria Escolar',
  'Pet Shop Amigo Fiel',
];

const RUAS = [
  'Rua das Flores',
  'Avenida Brasil',
  'Rua Sete de Setembro',
  'Rua XV de Novembro',
  'Avenida Independência',
  'Rua Santos Dumont',
  'Rua Marechal Deodoro',
];

const EQUIPE = [
  { nome: 'Carla Mendes', email: 'admin@frotas.com', papel: Papel.ADMIN },
  { nome: 'Roberto Alves', email: 'gestor@frotas.com', papel: Papel.GESTOR },
  {
    nome: 'Juliana Prado',
    email: 'operador@frotas.com',
    papel: Papel.OPERADOR,
  },
  {
    nome: 'Marcos Pereira',
    email: 'mecanico@frotas.com',
    papel: Papel.MECANICO,
  },
  { nome: 'Sérgio Costa', email: 'sergio@frotas.com', papel: Papel.MECANICO },
  // conta desativada: serve para mostrar que ela não consegue entrar
  {
    nome: 'Paulo Teixeira',
    email: 'paulo@frotas.com',
    papel: Papel.OPERADOR,
    ativo: false,
  },
];

// validade da CNH em dias a partir de hoje (negativo = já venceu)
const MOTORISTAS = [
  {
    chave: 'ana',
    nome: 'Ana Souza',
    cnh: '50000000011',
    categoria: 'D',
    validade: 400,
  },
  {
    chave: 'bruno',
    nome: 'Bruno Lima',
    cnh: '50000000022',
    categoria: 'E',
    validade: 700,
  },
  {
    chave: 'diego',
    nome: 'Diego Ramos',
    cnh: '50000000033',
    categoria: 'C',
    validade: 12,
  },
  {
    chave: 'eduardo',
    nome: 'Eduardo Nunes',
    cnh: '50000000044',
    categoria: 'B',
    validade: -5,
  },
  {
    chave: 'fernanda',
    nome: 'Fernanda Dias',
    cnh: '50000000055',
    categoria: 'AB',
    validade: 300,
  },
];

const CENTROS = [
  {
    nome: 'CD Santa Helena',
    cidade: 'Santa Helena',
    endereco: 'Distrito Industrial, lote 12',
  },
  {
    nome: 'CD Cascavel',
    cidade: 'Cascavel',
    endereco: 'Distrito Industrial, lote 4',
  },
  {
    nome: 'CD Toledo',
    cidade: 'Toledo',
    endereco: 'Distrito Industrial, lote 31',
  },
];

// seguro e licenciamento em dias a partir de hoje
const VEICULOS = [
  {
    placa: 'RHA1B23',
    marca: 'Volvo',
    modelo: 'VM 270',
    ano: 2021,
    tipo: TipoVeiculo.CAMINHAO,
    capacidadeKg: 12000,
    centro: 'Santa Helena',
    km: 153412,
    seguro: 200,
    licenciamento: 150,
  },
  {
    placa: 'RHB2C34',
    marca: 'Mercedes-Benz',
    modelo: 'Atego 2426',
    ano: 2020,
    tipo: TipoVeiculo.CAMINHAO,
    capacidadeKg: 14000,
    centro: 'Cascavel',
    km: 200918,
    seguro: 15,
    licenciamento: 100,
  },
  {
    placa: 'BRA3D45',
    marca: 'Scania',
    modelo: 'R 450',
    ano: 2022,
    tipo: TipoVeiculo.CARRETA,
    capacidadeKg: 30000,
    centro: 'Toledo',
    km: 98105,
    seguro: 260,
    licenciamento: 190,
  },
  {
    placa: 'RHC4E56',
    marca: 'Fiat',
    modelo: 'Ducato Cargo',
    ano: 2019,
    tipo: TipoVeiculo.VAN,
    capacidadeKg: 1500,
    centro: 'Santa Helena',
    km: 132090,
    seguro: 90,
    licenciamento: -8,
  },
  {
    placa: 'AWX5167',
    marca: 'Renault',
    modelo: 'Master Furgão',
    ano: 2021,
    tipo: TipoVeiculo.VAN,
    capacidadeKg: 1600,
    centro: 'Cascavel',
    km: 88702,
    seguro: 120,
    licenciamento: 210,
  },
  {
    placa: 'RHD6G78',
    marca: 'Fiat',
    modelo: 'Fiorino',
    ano: 2023,
    tipo: TipoVeiculo.CARRO,
    capacidadeKg: 650,
    centro: 'Santa Helena',
    km: 35050,
    seguro: 300,
    licenciamento: 240,
  },
  {
    placa: 'RHE7H89',
    marca: 'Honda',
    modelo: 'CG 160 Cargo',
    ano: 2022,
    tipo: TipoVeiculo.MOTO,
    capacidadeKg: 20,
    centro: 'Toledo',
    km: 21296,
    seguro: 180,
    licenciamento: 160,
  },
  // desativado: o seguro vencido dele não gera alerta
  {
    placa: 'MKT8123',
    marca: 'Volkswagen',
    modelo: 'Delivery 9.170',
    ano: 2015,
    tipo: TipoVeiculo.CAMINHAO,
    capacidadeKg: 6000,
    centro: 'Toledo',
    km: 410200,
    seguro: -40,
    licenciamento: -40,
    ativo: false,
  },
];

// km por litro e combustível de cada tipo (valores aproximados)
const CONSUMO: Record<TipoVeiculo, number> = {
  CAMINHAO: 3.2,
  CARRETA: 2.3,
  VAN: 9,
  CARRO: 11.5,
  MOTO: 35,
};
const COMBUSTIVEL: Record<TipoVeiculo, Combustivel> = {
  CAMINHAO: Combustivel.DIESEL,
  CARRETA: Combustivel.DIESEL,
  VAN: Combustivel.DIESEL,
  CARRO: Combustivel.GASOLINA,
  MOTO: Combustivel.GASOLINA,
};
const PRECO: Record<Combustivel, number> = {
  DIESEL: 6.19,
  GASOLINA: 6.39,
  ETANOL: 4.29,
};
const PESO: Record<TipoVeiculo, number> = {
  CAMINHAO: 1800,
  CARRETA: 7000,
  VAN: 350,
  CARRO: 90,
  MOTO: 8,
};

// Rotas que já aconteceram. Resultado de cada entrega, na ordem:
// C = concluída no prazo, A = atrasada, X = cancelada
const HISTORICO = [
  {
    dias: 24,
    motorista: 'ana',
    placa: 'RHA1B23',
    centro: 'Santa Helena',
    destinos: ['Missal', 'Medianeira', 'Matelândia'],
    resultados: 'CCA',
    km: 182,
  },
  {
    dias: 22,
    motorista: 'bruno',
    placa: 'BRA3D45',
    centro: 'Toledo',
    destinos: ['Palotina', 'Maripá'],
    resultados: 'CC',
    km: 215,
  },
  {
    dias: 20,
    motorista: 'diego',
    placa: 'RHB2C34',
    centro: 'Cascavel',
    destinos: ['Corbélia', 'Céu Azul', 'Vera Cruz do Oeste'],
    resultados: 'CCC',
    km: 171,
  },
  {
    dias: 19,
    motorista: 'eduardo',
    placa: 'AWX5167',
    centro: 'Cascavel',
    destinos: ['Ouro Verde do Oeste', 'Toledo'],
    resultados: 'CA',
    km: 140,
  },
  {
    dias: 17,
    motorista: 'ana',
    placa: 'RHA1B23',
    centro: 'Santa Helena',
    destinos: [
      'Entre Rios do Oeste',
      'Pato Bragado',
      'Marechal Cândido Rondon',
    ],
    resultados: 'CCC',
    km: 124,
  },
  {
    dias: 15,
    motorista: 'fernanda',
    placa: 'RHD6G78',
    centro: 'Santa Helena',
    destinos: ['Diamante do Oeste', 'São José das Palmeiras'],
    resultados: 'CC',
    km: 96,
  },
  {
    dias: 13,
    motorista: 'bruno',
    placa: 'BRA3D45',
    centro: 'Toledo',
    destinos: ['Assis Chateaubriand', 'Nova Santa Rosa'],
    resultados: 'CA',
    km: 192,
  },
  {
    dias: 11,
    motorista: 'eduardo',
    placa: 'RHC4E56',
    centro: 'Santa Helena',
    destinos: ['Itaipulândia', 'São Miguel do Iguaçu'],
    resultados: 'CX',
    km: 118,
  },
  {
    dias: 9,
    motorista: 'diego',
    placa: 'RHB2C34',
    centro: 'Cascavel',
    destinos: ['Toledo', 'Quatro Pontes'],
    resultados: 'CC',
    km: 163,
  },
  {
    dias: 6,
    motorista: 'ana',
    placa: 'RHA1B23',
    centro: 'Santa Helena',
    destinos: ['Medianeira', 'São Miguel do Iguaçu', 'Foz do Iguaçu'],
    resultados: 'CAC',
    km: 236,
  },
  {
    dias: 4,
    motorista: 'fernanda',
    placa: 'RHE7H89',
    centro: 'Toledo',
    destinos: ['Ouro Verde do Oeste'],
    resultados: 'C',
    km: 44,
  },
  {
    dias: 2,
    motorista: 'bruno',
    placa: 'BRA3D45',
    centro: 'Toledo',
    destinos: ['Marechal Cândido Rondon', 'Mercedes'],
    resultados: 'CC',
    km: 166,
  },
  {
    dias: 1,
    motorista: 'diego',
    placa: 'RHB2C34',
    centro: 'Cascavel',
    destinos: ['Corbélia', 'Assis Chateaubriand'],
    resultados: 'AC',
    km: 152,
  },
];

export interface OpcoesSeed {
  senha: string;
  pastaUploads: string;
}

export interface ResumoSeed {
  contas: { nome: string; email: string; papel: Papel; ativo: boolean }[];
  veiculos: number;
  rotas: number;
  entregas: number;
  documentos: number;
}

interface Parada {
  cidade: string;
  pesoKg: number;
  prazo: Date;
  status: StatusEntrega;
  finalizadaEm?: Date;
  motivoCancelamento?: string;
  observacao?: string;
  codigoExterno?: string;
}

interface Contexto {
  m: EntityManager;
  hoje: string;
  pastaUploads: string;
  sequencia: number;
}

// ---- datas ----

function daquiHoras(horas: number): Date {
  return new Date(Date.now() + horas * 60 * 60 * 1000);
}

// um horário de um dia (no fuso do servidor)
function noDia(dia: string, hora: number, minuto = 0): Date {
  const [ano, mes, d] = dia.split('-').map(Number);
  return new Date(ano, mes - 1, d, hora, minuto);
}

function maisHoras(data: Date, horas: number): Date {
  return new Date(data.getTime() + horas * 60 * 60 * 1000);
}

// ---- seed ----

export async function popularBanco(
  dataSource: DataSource,
  { senha, pastaUploads }: OpcoesSeed,
): Promise<ResumoSeed> {
  await prepararPastaUploads(pastaUploads);
  const senhaHash = await bcrypt.hash(senha, RODADAS_BCRYPT);

  // tudo numa transação: no SQLite isso deixa o seed muito mais rápido
  return dataSource.transaction(async (m) => {
    const ctx: Contexto = { m, hoje: hojeLocal(), pastaUploads, sequencia: 0 };
    const { hoje } = ctx;

    // 1. contas da equipe e dos motoristas
    const contas = await m.getRepository(Usuario).save([
      ...EQUIPE.map((pessoa) => ({
        nome: pessoa.nome,
        email: pessoa.email,
        papel: pessoa.papel,
        ativo: pessoa.ativo ?? true,
        senhaHash,
      })),
      ...MOTORISTAS.map((pessoa) => ({
        nome: pessoa.nome,
        email: `${pessoa.chave}@frotas.com`,
        papel: Papel.MOTORISTA,
        ativo: true,
        senhaHash,
      })),
    ]);
    const conta = (email: string) => contas.find((c) => c.email === email)!;

    // 2. cadastro da CNH de cada motorista
    const motoristas = new Map<string, Motorista>();
    for (const pessoa of MOTORISTAS) {
      const motorista = await m.getRepository(Motorista).save({
        usuarioId: conta(`${pessoa.chave}@frotas.com`).id,
        cnhNumero: pessoa.cnh,
        cnhCategoria: pessoa.categoria,
        cnhValidade: somarDias(hoje, pessoa.validade),
        telefone: null,
      });
      motoristas.set(pessoa.chave, motorista);
    }

    // 3. centros de distribuição
    const centros = new Map<string, Centro>();
    for (const dados of CENTROS) {
      const ponto = CIDADES[dados.cidade];
      const centro = await m.getRepository(Centro).save({
        nome: dados.nome,
        cidade: dados.cidade,
        uf: 'PR',
        endereco: dados.endereco,
        latitude: ponto.latitude,
        longitude: ponto.longitude,
      });
      centros.set(dados.cidade, centro);
    }

    // 4. veículos (o km certo é gravado no fim, depois das rotas)
    const veiculos = new Map<string, Veiculo>();
    const odometro = new Map<string, number>();
    for (const dados of VEICULOS) {
      const veiculo = await m.getRepository(Veiculo).save({
        placa: dados.placa,
        marca: dados.marca,
        modelo: dados.modelo,
        ano: dados.ano,
        tipo: dados.tipo,
        categoriaExigida: CATEGORIA_EXIGIDA[dados.tipo],
        capacidadeKg: dados.capacidadeKg,
        kmAtual: dados.km,
        situacao: SituacaoVeiculo.DISPONIVEL,
        seguroValidade: somarDias(hoje, dados.seguro),
        licenciamentoValidade: somarDias(hoje, dados.licenciamento),
        ativo: dados.ativo ?? true,
        centroId: centros.get(dados.centro)!.id,
      });
      veiculos.set(dados.placa, veiculo);
      odometro.set(dados.placa, dados.km);
    }

    let totalRotas = 0;
    let totalEntregas = 0;

    // 5. rotas que já aconteceram, com entregas e abastecimento
    for (const item of HISTORICO) {
      const dia = somarDias(hoje, -item.dias);
      const veiculo = veiculos.get(item.placa)!;
      const motorista = motoristas.get(item.motorista)!;
      const kmInicial = odometro.get(item.placa)!;
      const kmFinal = kmInicial + item.km;

      const paradas: Parada[] = item.destinos.map((cidade, i) => {
        const finalizadaEm = noDia(dia, 9, i * 90); // 9h, 10h30, 12h
        const resultado = item.resultados[i];
        const pesoKg = PESO[veiculo.tipo] + i * 10;

        if (resultado === 'X') {
          return {
            cidade,
            pesoKg,
            prazo: noDia(dia, 17),
            status: StatusEntrega.CANCELADA,
            finalizadaEm,
            motivoCancelamento: 'Cliente fechado, pediu para remarcar',
          };
        }
        return {
          cidade,
          pesoKg,
          // atrasada: o prazo era 1 hora antes de entregar
          prazo: maisHoras(finalizadaEm, resultado === 'A' ? -1 : 3),
          status:
            resultado === 'A'
              ? StatusEntrega.ATRASADA
              : StatusEntrega.CONCLUIDA,
          finalizadaEm,
        };
      });

      const { rota } = await criarRota(ctx, {
        data: dia,
        status: StatusRota.CONCLUIDA,
        centro: centros.get(item.centro)!,
        veiculo,
        motorista,
        paradas,
        kmInicial,
        kmFinal,
        iniciadaEm: noDia(dia, 7, 30),
        concluidaEm: noDia(dia, 15, 30),
      });

      await criarAbastecimento(ctx, {
        veiculo,
        motorista,
        rota,
        km: kmInicial + Math.round(item.km / 2),
        litros: arredondar(item.km / CONSUMO[veiculo.tipo], 2),
        preco: arredondar(
          PRECO[COMBUSTIVEL[veiculo.tipo]] + (item.dias % 3) * 0.04,
          3,
        ),
        quando: noDia(dia, 11),
      });

      odometro.set(item.placa, kmFinal);
      totalRotas++;
      totalEntregas += paradas.length;
    }

    // 6. rota cancelada (as entregas dela voltaram para a fila)
    await criarRota(ctx, {
      data: somarDias(hoje, -3),
      status: StatusRota.CANCELADA,
      centro: centros.get('Cascavel')!,
      veiculo: veiculos.get('AWX5167')!,
      motorista: motoristas.get('diego')!,
      paradas: [],
      descricao: 'Entregas em Toledo',
      motivoCancelamento: 'O veículo foi chamado para outra operação',
    });
    totalRotas++;

    // 7. rota da Ana: em andamento agora, com 2 entregas feitas e 2 faltando
    const caminhaoDaAna = veiculos.get('RHA1B23')!;
    const kmSaidaAna = odometro.get('RHA1B23')!;
    const rotaDaAna = await criarRota(ctx, {
      data: hoje,
      status: StatusRota.EM_ANDAMENTO,
      centro: centros.get('Santa Helena')!,
      veiculo: caminhaoDaAna,
      motorista: motoristas.get('ana')!,
      descricao: 'Entregas da região sul',
      kmInicial: kmSaidaAna,
      iniciadaEm: daquiHoras(-4),
      paradas: [
        {
          cidade: 'Missal',
          pesoKg: 1500,
          prazo: daquiHoras(1),
          status: StatusEntrega.CONCLUIDA,
          finalizadaEm: daquiHoras(-2.7),
          observacao: 'Recebido pelo gerente',
        },
        {
          cidade: 'Itaipulândia',
          pesoKg: 2000,
          prazo: daquiHoras(-2),
          status: StatusEntrega.ATRASADA,
          finalizadaEm: daquiHoras(-1.3),
        },
        {
          cidade: 'São Miguel do Iguaçu',
          pesoKg: 1800,
          prazo: daquiHoras(2),
          status: StatusEntrega.PENDENTE,
        },
        {
          cidade: 'Medianeira',
          pesoKg: 2200,
          prazo: daquiHoras(4),
          status: StatusEntrega.PENDENTE,
        },
      ],
    });
    const kmAgoraAna = kmSaidaAna + 61;
    await criarAbastecimento(ctx, {
      veiculo: caminhaoDaAna,
      motorista: motoristas.get('ana')!,
      rota: rotaDaAna.rota,
      km: kmAgoraAna,
      litros: 150,
      preco: PRECO.DIESEL,
      quando: daquiHoras(-1.8),
      posto: 'Posto Trevo',
    });
    odometro.set('RHA1B23', kmAgoraAna);

    // caminho que o rastreador da Ana já mandou hoje
    const [missal, itaipulandia, saoMiguel] = rotaDaAna.entregas;
    const meioDoCaminho = {
      latitude:
        itaipulandia.latitude +
        (saoMiguel.latitude - itaipulandia.latitude) * 0.4,
      longitude:
        itaipulandia.longitude +
        (saoMiguel.longitude - itaipulandia.longitude) * 0.4,
    };
    await criarTrajeto(ctx, {
      veiculo: caminhaoDaAna,
      rotaId: rotaDaAna.rota.id,
      pontos: [
        centros.get('Santa Helena')!,
        missal,
        itaipulandia,
        meioDoCaminho,
      ],
      inicio: daquiHoras(-4),
      fim: daquiHoras(-1 / 60),
    });

    // 8. rota da Fernanda: planejada para hoje (dá para iniciar na demonstração)
    await criarRota(ctx, {
      data: hoje,
      status: StatusRota.PLANEJADA,
      centro: centros.get('Santa Helena')!,
      veiculo: veiculos.get('RHD6G78')!,
      motorista: motoristas.get('fernanda')!,
      descricao: 'Rota do lago',
      paradas: [
        {
          cidade: 'Entre Rios do Oeste',
          pesoKg: 80,
          prazo: daquiHoras(5),
          status: StatusEntrega.PENDENTE,
        },
        {
          cidade: 'Pato Bragado',
          pesoKg: 120,
          prazo: daquiHoras(6),
          status: StatusEntrega.PENDENTE,
        },
        {
          cidade: 'Mercedes',
          pesoKg: 60,
          prazo: daquiHoras(8),
          status: StatusEntrega.PENDENTE,
        },
      ],
    });

    // 9. rota do Bruno: planejada para amanhã
    await criarRota(ctx, {
      data: somarDias(hoje, 1),
      status: StatusRota.PLANEJADA,
      centro: centros.get('Toledo')!,
      veiculo: veiculos.get('BRA3D45')!,
      motorista: motoristas.get('bruno')!,
      descricao: 'Carga para a região norte',
      paradas: [
        {
          cidade: 'Palotina',
          pesoKg: 9000,
          prazo: daquiHoras(28),
          status: StatusEntrega.PENDENTE,
        },
        {
          cidade: 'Assis Chateaubriand',
          pesoKg: 7000,
          prazo: daquiHoras(30),
          status: StatusEntrega.PENDENTE,
        },
        {
          cidade: 'Maripá',
          pesoKg: 5000,
          prazo: daquiHoras(32),
          status: StatusEntrega.PENDENTE,
        },
      ],
    });
    totalRotas += 3;
    totalEntregas += 10;

    // 10. entregas pendentes que ainda não estão em rota nenhuma
    const ano = hoje.slice(0, 4);
    const aDistribuir: Parada[] = [
      {
        cidade: 'Toledo',
        pesoKg: 800,
        prazo: daquiHoras(26),
        status: StatusEntrega.PENDENTE,
      },
      {
        cidade: 'Marechal Cândido Rondon',
        pesoKg: 1200,
        prazo: daquiHoras(30),
        status: StatusEntrega.PENDENTE,
      },
      {
        cidade: 'Cascavel',
        pesoKg: 40,
        prazo: daquiHoras(8),
        status: StatusEntrega.PENDENTE,
      },
      // esta já passou do prazo e ainda não saiu
      {
        cidade: 'Medianeira',
        pesoKg: 2500,
        prazo: daquiHoras(-3),
        status: StatusEntrega.PENDENTE,
      },
      // estas duas vieram do ERP
      {
        cidade: 'Santa Helena',
        pesoKg: 600,
        prazo: daquiHoras(50),
        status: StatusEntrega.PENDENTE,
        codigoExterno: `PED-${ano}-0451`,
      },
      {
        cidade: 'Missal',
        pesoKg: 300,
        prazo: daquiHoras(52),
        status: StatusEntrega.PENDENTE,
        codigoExterno: `PED-${ano}-0452`,
      },
    ];
    await m
      .getRepository(Entrega)
      .save(
        aDistribuir.map((parada) =>
          dadosDaEntrega(ctx, parada, daquiHoras(-20)),
        ),
      );
    totalEntregas += aDistribuir.length;

    // 11. última posição dos veículos parados: no centro deles
    let horasAtras = 2;
    for (const dados of VEICULOS) {
      if (dados.placa === 'RHA1B23' || dados.ativo === false) continue;
      const centro = centros.get(dados.centro)!;
      await m.getRepository(Posicao).save({
        veiculoId: veiculos.get(dados.placa)!.id,
        rotaId: null,
        latitude: centro.latitude,
        longitude: centro.longitude,
        velocidade: 0,
        registradaEm: daquiHoras(-horasAtras),
      });
      horasAtras++;
    }

    // 12. manutenções e serviços
    await criarManutencoes(ctx, veiculos, conta);

    // 13. documentos anexados, com arquivos PDF de verdade
    const documentos = await criarDocumentos(
      ctx,
      veiculos,
      motoristas,
      conta('gestor@frotas.com'),
    );

    // 14. km e situação final de cada veículo
    for (const [placa, veiculo] of veiculos) {
      let situacao = SituacaoVeiculo.DISPONIVEL;
      if (placa === 'RHA1B23') situacao = SituacaoVeiculo.EM_ROTA;
      if (placa === 'RHC4E56') situacao = SituacaoVeiculo.EM_MANUTENCAO;
      await m.getRepository(Veiculo).update(veiculo.id, {
        kmAtual: odometro.get(placa),
        situacao,
      });
    }

    return {
      contas: contas.map((c) => ({
        nome: c.nome,
        email: c.email,
        papel: c.papel,
        ativo: c.ativo,
      })),
      veiculos: veiculos.size,
      rotas: totalRotas,
      entregas: totalEntregas,
      documentos,
    };
  });
}

// ---- partes do seed ----

// Apaga só os arquivos que o próprio sistema cria (nome aleatório),
// nunca outra coisa que esteja na pasta
async function prepararPastaUploads(pasta: string) {
  await mkdir(pasta, { recursive: true });
  const nomeDoSistema = /^[0-9a-f-]{36}\.(pdf|png|jpg)$/;
  for (const arquivo of await readdir(pasta)) {
    if (nomeDoSistema.test(arquivo)) {
      await rm(join(pasta, arquivo), { force: true });
    }
  }
}

function dadosDaEntrega(
  ctx: Contexto,
  parada: Parada,
  criadoEm: Date,
): DeepPartial<Entrega> {
  ctx.sequencia++;
  const n = ctx.sequencia;
  const ponto = CIDADES[parada.cidade];
  // espalha um pouco as entregas dentro da mesma cidade
  const deslocamento = (n % 5) * 0.003;

  return {
    codigoExterno: parada.codigoExterno ?? null,
    destinatario: CLIENTES[n % CLIENTES.length],
    endereco: `${RUAS[n % RUAS.length]}, ${100 + ((n * 37) % 1900)}`,
    cidade: parada.cidade,
    latitude: arredondar(ponto.latitude + deslocamento, 6),
    longitude: arredondar(ponto.longitude - deslocamento, 6),
    pesoKg: parada.pesoKg,
    prazo: parada.prazo,
    status: parada.status,
    finalizadaEm: parada.finalizadaEm ?? null,
    motivoCancelamento: parada.motivoCancelamento ?? null,
    observacao: parada.observacao ?? null,
    criadoEm,
  };
}

async function criarRota(
  ctx: Contexto,
  dados: {
    data: string;
    status: StatusRota;
    centro: Centro;
    veiculo: Veiculo;
    motorista: Motorista;
    paradas: Parada[];
    descricao?: string;
    kmInicial?: number;
    kmFinal?: number;
    iniciadaEm?: Date;
    concluidaEm?: Date;
    motivoCancelamento?: string;
  },
) {
  // a rota e as entregas foram cadastradas na tarde do dia anterior
  const criadoEm = noDia(somarDias(dados.data, -1), 16);
  const entregas = dados.paradas.map((parada) =>
    dadosDaEntrega(ctx, parada, criadoEm),
  );

  const pontos = entregas.map((e) => ({
    latitude: e.latitude as number,
    longitude: e.longitude as number,
  }));
  const kmPrevisto = arredondar(
    distanciaDoTrajeto([dados.centro, ...pontos, dados.centro]),
    1,
  );

  const rota = await ctx.m.getRepository(Rota).save({
    descricao: dados.descricao ?? null,
    data: dados.data,
    status: dados.status,
    centroId: dados.centro.id,
    veiculoId: dados.veiculo.id,
    motoristaId: dados.motorista.id,
    kmPrevisto,
    kmInicial: dados.kmInicial ?? null,
    kmFinal: dados.kmFinal ?? null,
    iniciadaEm: dados.iniciadaEm ?? null,
    concluidaEm: dados.concluidaEm ?? null,
    motivoCancelamento: dados.motivoCancelamento ?? null,
    criadoEm,
  });

  const salvas = await ctx.m.getRepository(Entrega).save(
    entregas.map((entrega, i) => ({
      ...entrega,
      rotaId: rota.id,
      ordem: i + 1,
    })),
  );

  return { rota, entregas: salvas as Entrega[] };
}

async function criarAbastecimento(
  ctx: Contexto,
  dados: {
    veiculo: Veiculo;
    motorista: Motorista;
    rota: Rota;
    km: number;
    litros: number;
    preco: number;
    quando: Date;
    posto?: string;
  },
) {
  await ctx.m.getRepository(Abastecimento).save({
    veiculoId: dados.veiculo.id,
    motoristaId: dados.motorista.id,
    rotaId: dados.rota.id,
    combustivel: COMBUSTIVEL[dados.veiculo.tipo],
    litros: dados.litros,
    valorTotal: arredondar(dados.litros * dados.preco),
    precoLitro: dados.preco,
    kmOdometro: dados.km,
    posto: dados.posto ?? 'Posto da Rodovia',
    registradoEm: dados.quando,
  });
}

// pontos em linha reta entre as paradas, com o horário espalhado
// igualmente entre o início e o fim
async function criarTrajeto(
  ctx: Contexto,
  dados: {
    veiculo: Veiculo;
    rotaId: number;
    pontos: Ponto[];
    inicio: Date;
    fim: Date;
  },
) {
  const PASSOS_POR_TRECHO = 6;
  const caminho: Ponto[] = [];
  for (let i = 1; i < dados.pontos.length; i++) {
    const de = dados.pontos[i - 1];
    const para = dados.pontos[i];
    for (let passo = 0; passo < PASSOS_POR_TRECHO; passo++) {
      const t = passo / PASSOS_POR_TRECHO;
      caminho.push({
        latitude: de.latitude + (para.latitude - de.latitude) * t,
        longitude: de.longitude + (para.longitude - de.longitude) * t,
      });
    }
  }
  caminho.push(dados.pontos[dados.pontos.length - 1]);

  const intervalo =
    (dados.fim.getTime() - dados.inicio.getTime()) / (caminho.length - 1);

  await ctx.m.getRepository(Posicao).save(
    caminho.map((ponto, i) => ({
      veiculoId: dados.veiculo.id,
      rotaId: dados.rotaId,
      latitude: arredondar(ponto.latitude, 6),
      longitude: arredondar(ponto.longitude, 6),
      velocidade: 55 + (i % 4) * 7,
      registradaEm: new Date(dados.inicio.getTime() + i * intervalo),
    })),
  );
}

async function criarManutencoes(
  ctx: Contexto,
  veiculos: Map<string, Veiculo>,
  conta: (email: string) => Usuario,
) {
  const { m, hoje } = ctx;
  const marcos = conta('mecanico@frotas.com');
  const sergio = conta('sergio@frotas.com');

  // concluídas, com os serviços feitos
  const concluidas = [
    {
      placa: 'RHB2C34',
      tipo: TipoManutencao.PREVENTIVA,
      descricao: 'Revisão dos 200.000 km',
      dias: 10,
      mecanico: marcos,
      servicos: [
        {
          descricao: 'Troca de óleo do motor e filtros',
          pecas: 'Óleo 15W40 (30 L), filtros de óleo, ar e combustível',
          custoPecas: 890,
          custoMaoObra: 180,
        },
        {
          descricao: 'Regulagem dos freios',
          pecas: null,
          custoPecas: 0,
          custoMaoObra: 150,
        },
      ],
    },
    {
      placa: 'BRA3D45',
      tipo: TipoManutencao.CORRETIVA,
      descricao: 'Pneu dianteiro furado',
      dias: 18,
      mecanico: sergio,
      servicos: [
        {
          descricao: 'Troca do pneu dianteiro esquerdo',
          pecas: 'Pneu 295/80 R22.5',
          custoPecas: 1450,
          custoMaoObra: 80,
        },
      ],
    },
    {
      placa: 'RHE7H89',
      tipo: TipoManutencao.PREVENTIVA,
      descricao: 'Revisão dos 21.000 km',
      dias: 3,
      mecanico: sergio,
      servicos: [
        {
          descricao: 'Troca de óleo e do kit relação',
          pecas: 'Óleo 10W30, kit relação',
          custoPecas: 210,
          custoMaoObra: 90,
        },
      ],
    },
  ];

  for (const item of concluidas) {
    const dia = somarDias(hoje, -item.dias);
    const custoTotal = item.servicos.reduce(
      (soma, s) => soma + s.custoPecas + s.custoMaoObra,
      0,
    );
    const manutencao = await m.getRepository(Manutencao).save({
      veiculoId: veiculos.get(item.placa)!.id,
      tipo: item.tipo,
      descricao: item.descricao,
      status: StatusManutencao.CONCLUIDA,
      dataPrevista: dia,
      mecanicoId: item.mecanico.id,
      iniciadaEm: noDia(dia, 8),
      concluidaEm: noDia(dia, 17),
      custoTotal,
      observacao: 'Veículo liberado',
      criadoEm: noDia(somarDias(dia, -4), 10),
    });
    await m.getRepository(Servico).save(
      item.servicos.map((servico, i) => ({
        ...servico,
        manutencaoId: manutencao.id,
        mecanicoId: item.mecanico.id,
        realizadoEm: noDia(dia, 11 + i * 3),
      })),
    );
  }

  // em andamento: a van está na oficina agora
  const ontem = somarDias(hoje, -1);
  const naOficina = await m.getRepository(Manutencao).save({
    veiculoId: veiculos.get('RHC4E56')!.id,
    tipo: TipoManutencao.CORRETIVA,
    descricao: 'Barulho na suspensão dianteira',
    status: StatusManutencao.EM_ANDAMENTO,
    dataPrevista: ontem,
    mecanicoId: marcos.id,
    iniciadaEm: noDia(ontem, 14),
    custoTotal: 930,
    criadoEm: noDia(ontem, 9),
  });
  await m.getRepository(Servico).save({
    manutencaoId: naOficina.id,
    mecanicoId: marcos.id,
    descricao: 'Diagnóstico e troca da bandeja dianteira',
    pecas: 'Bandeja dianteira direita',
    custoPecas: 680,
    custoMaoObra: 250,
    realizadoEm: noDia(ontem, 16, 30),
  });

  // agendadas: duas delas geram alerta de revisão
  const agendadas = [
    // vencida pela data (6 dias atrasada)
    {
      placa: 'AWX5167',
      tipo: TipoManutencao.PREVENTIVA,
      descricao: 'Revisão dos 90.000 km',
      dataPrevista: somarDias(hoje, -6),
      kmPrevisto: 90000,
    },
    // vence pelo km (faltam menos de 1000 km)
    {
      placa: 'RHD6G78',
      tipo: TipoManutencao.PREVENTIVA,
      descricao: 'Troca de óleo e filtros',
      dataPrevista: null,
      kmPrevisto: 35800,
    },
    {
      placa: 'RHA1B23',
      tipo: TipoManutencao.PREVENTIVA,
      descricao: 'Revisão geral',
      dataPrevista: somarDias(hoje, 45),
      kmPrevisto: null,
    },
    {
      placa: 'BRA3D45',
      tipo: TipoManutencao.CORRETIVA,
      descricao: 'Verificar vazamento de ar no freio',
      dataPrevista: somarDias(hoje, 3),
      kmPrevisto: null,
    },
  ];
  for (const item of agendadas) {
    await m.getRepository(Manutencao).save({
      veiculoId: veiculos.get(item.placa)!.id,
      tipo: item.tipo,
      descricao: item.descricao,
      status: StatusManutencao.AGENDADA,
      dataPrevista: item.dataPrevista,
      kmPrevisto: item.kmPrevisto,
      custoTotal: 0,
      criadoEm: noDia(somarDias(hoje, -20), 10),
    });
  }

  // cancelada
  await m.getRepository(Manutencao).save({
    veiculoId: veiculos.get('MKT8123')!.id,
    tipo: TipoManutencao.CORRETIVA,
    descricao: 'Troca de embreagem',
    status: StatusManutencao.CANCELADA,
    dataPrevista: somarDias(hoje, -25),
    custoTotal: 0,
    observacao: 'Cancelada: o veículo vai ser vendido',
    criadoEm: noDia(somarDias(hoje, -30), 10),
  });
}

async function criarDocumentos(
  ctx: Contexto,
  veiculos: Map<string, Veiculo>,
  motoristas: Map<string, Motorista>,
  gestor: Usuario,
): Promise<number> {
  const { m, hoje } = ctx;
  const veiculo = (placa: string) => veiculos.get(placa)!;
  const motorista = (chave: string) => motoristas.get(chave)!;

  const lista = [
    {
      tipo: TipoDocumento.CRLV,
      descricao: 'CRLV do Volvo VM 270',
      validade: veiculo('RHA1B23').licenciamentoValidade,
      veiculo: veiculo('RHA1B23'),
    },
    {
      tipo: TipoDocumento.APOLICE_SEGURO,
      descricao: 'Apólice de seguro',
      validade: veiculo('RHB2C34').seguroValidade,
      veiculo: veiculo('RHB2C34'),
    },
    // laudo vencido e laudo vencendo: geram alerta
    {
      tipo: TipoDocumento.LAUDO,
      descricao: 'Laudo de opacidade da fumaça',
      validade: somarDias(hoje, -2),
      veiculo: veiculo('RHA1B23'),
    },
    {
      tipo: TipoDocumento.LAUDO,
      descricao: 'Laudo do cronotacógrafo',
      validade: somarDias(hoje, 20),
      veiculo: veiculo('BRA3D45'),
    },
    {
      tipo: TipoDocumento.NOTA_FISCAL,
      descricao: 'Nota da bandeja da suspensão',
      validade: null,
      veiculo: veiculo('RHC4E56'),
    },
    {
      tipo: TipoDocumento.CNH,
      descricao: 'CNH digital',
      validade: motorista('ana').cnhValidade,
      motorista: motorista('ana'),
    },
    {
      tipo: TipoDocumento.OUTRO,
      descricao: 'Certificado do curso MOPP',
      validade: somarDias(hoje, 200),
      motorista: motorista('bruno'),
    },
  ];

  for (const [i, item] of lista.entries()) {
    const referente = item.veiculo
      ? `Veículo ${item.veiculo.placa}`
      : `Motorista ${MOTORISTAS.find((p) => p.cnh === item.motorista.cnhNumero)!.nome}`;

    const conteudo = pdfSimples([
      'Frotas e Logística: documento de exemplo',
      `${item.tipo}: ${item.descricao}`,
      referente,
      item.validade
        ? `Validade: ${formatarData(item.validade)}`
        : 'Sem validade',
      'Arquivo gerado pelo seed só para a demonstração do sistema.',
    ]);

    const arquivo = `${randomUUID()}.pdf`;
    await writeFile(join(ctx.pastaUploads, arquivo), conteudo);

    const nomeBase = item.descricao
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');

    await m.getRepository(Documento).save({
      tipo: item.tipo,
      descricao: item.descricao,
      validade: item.validade,
      nomeOriginal: `${nomeBase}.pdf`,
      arquivo,
      mimetype: 'application/pdf',
      tamanho: conteudo.length,
      veiculoId: item.veiculo?.id ?? null,
      motoristaId: item.motorista?.id ?? null,
      enviadoPorId: gestor.id,
      criadoEm: noDia(somarDias(hoje, -(30 - i)), 10),
    });
  }
  return lista.length;
}
