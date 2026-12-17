import {
  AfterLoad,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { SituacaoValidade } from '../comum/tipos/situacao-validade.enum';
import { situacaoDaValidade } from '../comum/utils/datas';
import { Usuario } from '../usuarios/usuario.entity';

// O motorista é um usuário (é com a conta que ele faz login) mais os dados
// da habilitação. O nome e o "ativo" ficam na conta.
@Entity('motoristas')
export class Motorista {
  @PrimaryGeneratedColumn()
  id: number;

  // 1:1, cada conta de motorista tem um cadastro só
  @OneToOne(() => Usuario, { eager: true, nullable: false })
  @JoinColumn({ name: 'usuario_id' })
  usuario: Relation<Usuario>;

  @Column({ name: 'usuario_id', type: 'integer' })
  usuarioId: number;

  /** Número de registro da CNH (11 números) */
  @Column({ name: 'cnh_numero', length: 11, unique: true })
  cnhNumero: string;

  /** A, B, C, D, E, AB, AC, AD ou AE */
  @Column({ name: 'cnh_categoria', length: 2 })
  cnhCategoria: string;

  @Column({ name: 'cnh_validade', type: 'date' })
  cnhValidade: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  telefone: string | null;

  @CreateDateColumn({ name: 'criado_em' })
  criadoEm: Date;

  @UpdateDateColumn({ name: 'atualizado_em' })
  atualizadoEm: Date;

  // calculados toda vez que o motorista sai do banco (não são colunas)
  situacaoCnh: SituacaoValidade;
  diasParaVencer: number;

  @AfterLoad()
  calcularSituacaoCnh() {
    const { situacao, diasRestantes } = situacaoDaValidade(this.cnhValidade);
    this.situacaoCnh = situacao;
    this.diasParaVencer = diasRestantes;
  }
}
