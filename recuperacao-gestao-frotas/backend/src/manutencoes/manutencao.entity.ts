import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { transformadorDecimal } from '../comum/transformadores/decimal.transformer';
import { Usuario } from '../usuarios/usuario.entity';
import { Veiculo } from '../veiculos/veiculo.entity';
import { StatusManutencao, TipoManutencao } from './manutencao.enums';
import { Servico } from './servico.entity';

// RF8: manutenções preventivas e corretivas de cada veículo
@Entity('manutencoes')
export class Manutencao {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Veiculo, { eager: true, nullable: false })
  @JoinColumn({ name: 'veiculo_id' })
  veiculo: Relation<Veiculo>;

  @Column({ name: 'veiculo_id', type: 'integer' })
  veiculoId: number;

  @Column({ type: 'simple-enum', enum: TipoManutencao })
  tipo: TipoManutencao;

  /** Ex.: "Troca de óleo e filtros" ou "Barulho no freio" */
  @Column({ length: 200 })
  descricao: string;

  @Column({
    type: 'simple-enum',
    enum: StatusManutencao,
    default: StatusManutencao.AGENDADA,
  })
  status: StatusManutencao;

  /** Até quando fazer (a revisão vence por data...) */
  @Column({ name: 'data_prevista', type: 'date', nullable: true })
  dataPrevista: string | null;

  /** ...ou por km rodado */
  @Column({ name: 'km_previsto', type: 'int', nullable: true })
  kmPrevisto: number | null;

  /** Mecânico que pegou o serviço (preenchido quando inicia) */
  @ManyToOne(() => Usuario, { eager: true, nullable: true })
  @JoinColumn({ name: 'mecanico_id' })
  mecanico: Relation<Usuario> | null;

  @Column({ name: 'mecanico_id', type: 'integer', nullable: true })
  mecanicoId: number | null;

  @Column({ name: 'iniciada_em', type: 'datetime', nullable: true })
  iniciadaEm: Date | null;

  @Column({ name: 'concluida_em', type: 'datetime', nullable: true })
  concluidaEm: Date | null;

  /** Soma das peças e da mão de obra de todos os serviços */
  @Column({
    name: 'custo_total',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: transformadorDecimal,
  })
  custoTotal: number;

  @Column({ type: 'varchar', length: 300, nullable: true })
  observacao: string | null;

  // RF9: o que os mecânicos fizeram nessa manutenção
  @OneToMany(() => Servico, (servico) => servico.manutencao)
  servicos: Relation<Servico[]>;

  @CreateDateColumn({ name: 'criado_em' })
  criadoEm: Date;
}
