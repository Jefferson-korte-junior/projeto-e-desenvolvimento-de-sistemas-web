import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Veiculo } from '../veiculos/veiculo.entity';

// RF5: cada ponto que o rastreador GPS do veículo manda.
// O índice deixa rápido achar a última posição de cada veículo.
@Entity('posicoes')
@Index(['veiculoId', 'registradaEm'])
export class Posicao {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Veiculo, { nullable: false })
  @JoinColumn({ name: 'veiculo_id' })
  veiculo: Relation<Veiculo>;

  @Column({ name: 'veiculo_id', type: 'integer' })
  veiculoId: number;

  /** Rota em andamento quando o ponto chegou (nulo se o veículo estava parado) */
  @Column({ name: 'rota_id', type: 'integer', nullable: true })
  rotaId: number | null;

  @Column('real')
  latitude: number;

  @Column('real')
  longitude: number;

  /** km/h */
  @Column({ type: 'real', nullable: true })
  velocidade: number | null;

  @CreateDateColumn({ name: 'registrada_em' })
  registradaEm: Date;
}
