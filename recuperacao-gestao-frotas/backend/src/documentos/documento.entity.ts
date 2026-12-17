import {
  AfterLoad,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { SituacaoValidade } from '../comum/tipos/situacao-validade.enum';
import { situacaoDaValidade } from '../comum/utils/datas';
import { Motorista } from '../motoristas/motorista.entity';
import { Usuario } from '../usuarios/usuario.entity';
import { Veiculo } from '../veiculos/veiculo.entity';

export enum TipoDocumento {
  CNH = 'CNH',
  CRLV = 'CRLV',
  APOLICE_SEGURO = 'APOLICE_SEGURO',
  LAUDO = 'LAUDO',
  NOTA_FISCAL = 'NOTA_FISCAL',
  OUTRO = 'OUTRO',
}

// RF13: arquivo anexado a um veículo ou a um motorista.
// O arquivo fica na pasta de uploads e aqui fica só o registro dele.
@Entity('documentos')
export class Documento {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'simple-enum', enum: TipoDocumento })
  tipo: TipoDocumento;

  @Column({ type: 'varchar', length: 150, nullable: true })
  descricao: string | null;

  /** Quando o documento vence (entra nos alertas) */
  @Column({ type: 'date', nullable: true })
  validade: string | null;

  /** Nome do arquivo no computador de quem enviou */
  @Column({ name: 'nome_original', length: 200 })
  nomeOriginal: string;

  /** Nome com que o arquivo foi salvo no servidor (aleatório) */
  @Column({ length: 60 })
  arquivo: string;

  @Column({ length: 60 })
  mimetype: string;

  /** Tamanho em bytes */
  @Column('int')
  tamanho: number;

  // o documento é de um veículo OU de um motorista
  @ManyToOne(() => Veiculo, { eager: true, nullable: true })
  @JoinColumn({ name: 'veiculo_id' })
  veiculo: Relation<Veiculo> | null;

  @Column({ name: 'veiculo_id', type: 'integer', nullable: true })
  veiculoId: number | null;

  @ManyToOne(() => Motorista, { eager: true, nullable: true })
  @JoinColumn({ name: 'motorista_id' })
  motorista: Relation<Motorista> | null;

  @Column({ name: 'motorista_id', type: 'integer', nullable: true })
  motoristaId: number | null;

  @ManyToOne(() => Usuario, { eager: true, nullable: false })
  @JoinColumn({ name: 'enviado_por_id' })
  enviadoPor: Relation<Usuario>;

  @Column({ name: 'enviado_por_id', type: 'integer' })
  enviadoPorId: number;

  @CreateDateColumn({ name: 'criado_em' })
  criadoEm: Date;

  // calculado: só para documento com validade
  situacaoValidade: SituacaoValidade | null;

  @AfterLoad()
  calcularSituacao() {
    this.situacaoValidade = this.validade
      ? situacaoDaValidade(this.validade).situacao
      : null;
  }
}
