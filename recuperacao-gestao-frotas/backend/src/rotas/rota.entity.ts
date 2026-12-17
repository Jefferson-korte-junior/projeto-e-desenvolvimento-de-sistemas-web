import {
  AfterLoad,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Centro } from '../centros/centro.entity';
import { transformadorDecimal } from '../comum/transformadores/decimal.transformer';
import { Entrega } from '../entregas/entrega.entity';
import { Motorista } from '../motoristas/motorista.entity';
import { Veiculo } from '../veiculos/veiculo.entity';
import { StatusRota } from './rota.enums';

// RF4: a rota junta um veículo, um motorista e as entregas do dia,
// saindo de um centro de distribuição.
// Os dois índices são a segunda trava da regra "um veículo e um motorista
// só podem estar em uma rota aberta por dia". Quem avisa primeiro é o
// RotasService, com uma mensagem clara. Se algo passar por ele, o próprio
// banco recusa e a API responde 409. Rota concluída ou cancelada não conta.
@Entity('rotas')
@Index('UQ_rotas_veiculo_dia_aberta', ['veiculoId', 'data'], {
  unique: true,
  where: "status IN ('PLANEJADA', 'EM_ANDAMENTO')",
})
@Index('UQ_rotas_motorista_dia_aberta', ['motoristaId', 'data'], {
  unique: true,
  where: "status IN ('PLANEJADA', 'EM_ANDAMENTO')",
})
export class Rota {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 120, nullable: true })
  descricao: string | null;

  /** Dia da rota (AAAA-MM-DD) */
  @Column({ type: 'date' })
  data: string;

  @Column({
    type: 'simple-enum',
    enum: StatusRota,
    default: StatusRota.PLANEJADA,
  })
  status: StatusRota;

  @ManyToOne(() => Centro, { eager: true, nullable: false })
  @JoinColumn({ name: 'centro_id' })
  centro: Relation<Centro>;

  @Column({ name: 'centro_id', type: 'integer' })
  centroId: number;

  @ManyToOne(() => Veiculo, { eager: true, nullable: false })
  @JoinColumn({ name: 'veiculo_id' })
  veiculo: Relation<Veiculo>;

  @Column({ name: 'veiculo_id', type: 'integer' })
  veiculoId: number;

  @ManyToOne(() => Motorista, { eager: true, nullable: false })
  @JoinColumn({ name: 'motorista_id' })
  motorista: Relation<Motorista>;

  @Column({ name: 'motorista_id', type: 'integer' })
  motoristaId: number;

  /** Estimativa em linha reta: centro, entregas na ordem e volta ao centro */
  @Column({
    name: 'km_previsto',
    type: 'decimal',
    precision: 8,
    scale: 1,
    transformer: transformadorDecimal,
  })
  kmPrevisto: number;

  /** Odômetro na saída (o motorista informa ao iniciar) */
  @Column({ name: 'km_inicial', type: 'int', nullable: true })
  kmInicial: number | null;

  /** Odômetro na volta (o motorista informa ao concluir) */
  @Column({ name: 'km_final', type: 'int', nullable: true })
  kmFinal: number | null;

  @Column({ name: 'iniciada_em', type: 'datetime', nullable: true })
  iniciadaEm: Date | null;

  @Column({ name: 'concluida_em', type: 'datetime', nullable: true })
  concluidaEm: Date | null;

  @Column({
    name: 'motivo_cancelamento',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  motivoCancelamento: string | null;

  // 1:N, a FK fica na tabela de entregas
  @OneToMany(() => Entrega, (entrega) => entrega.rota)
  entregas: Relation<Entrega[]>;

  @CreateDateColumn({ name: 'criado_em' })
  criadoEm: Date;

  @UpdateDateColumn({ name: 'atualizado_em' })
  atualizadoEm: Date;

  // calculado: quanto o veículo rodou de verdade
  kmRodado: number | null;

  @AfterLoad()
  calcularKmRodado() {
    this.kmRodado =
      this.kmInicial !== null &&
      this.kmInicial !== undefined &&
      this.kmFinal !== null &&
      this.kmFinal !== undefined
        ? this.kmFinal - this.kmInicial
        : null;
  }
}
