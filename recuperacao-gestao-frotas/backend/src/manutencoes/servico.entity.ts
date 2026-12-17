import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { transformadorDecimal } from '../comum/transformadores/decimal.transformer';
import { Usuario } from '../usuarios/usuario.entity';
import { Manutencao } from './manutencao.entity';

// RF9: serviço que o mecânico fez no veículo, dentro de uma manutenção
@Entity('servicos')
export class Servico {
  @PrimaryGeneratedColumn()
  id: number;

  // se a manutenção for apagada do banco, os serviços vão junto
  @ManyToOne(() => Manutencao, (manutencao) => manutencao.servicos, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'manutencao_id' })
  manutencao: Relation<Manutencao>;

  @Column({ name: 'manutencao_id', type: 'integer' })
  manutencaoId: number;

  @ManyToOne(() => Usuario, { eager: true, nullable: false })
  @JoinColumn({ name: 'mecanico_id' })
  mecanico: Relation<Usuario>;

  @Column({ name: 'mecanico_id', type: 'integer' })
  mecanicoId: number;

  /** Ex.: "Troca das pastilhas de freio dianteiras" */
  @Column({ length: 200 })
  descricao: string;

  /** Peças usadas (texto livre) */
  @Column({ type: 'varchar', length: 300, nullable: true })
  pecas: string | null;

  @Column({
    name: 'custo_pecas',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: transformadorDecimal,
  })
  custoPecas: number;

  @Column({
    name: 'custo_mao_obra',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: transformadorDecimal,
  })
  custoMaoObra: number;

  @CreateDateColumn({ name: 'realizado_em' })
  realizadoEm: Date;
}
