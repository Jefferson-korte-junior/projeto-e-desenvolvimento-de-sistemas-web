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
import { Motorista } from '../motoristas/motorista.entity';
import { Rota } from '../rotas/rota.entity';
import { Veiculo } from '../veiculos/veiculo.entity';

export enum Combustivel {
  DIESEL = 'DIESEL',
  GASOLINA = 'GASOLINA',
  ETANOL = 'ETANOL',
}

// RF7: abastecimento feito pelo motorista no meio de uma viagem
@Entity('abastecimentos')
export class Abastecimento {
  @PrimaryGeneratedColumn()
  id: number;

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

  // a rota não vem junto (já vem o veículo e o motorista), só o id
  @ManyToOne(() => Rota, { nullable: false })
  @JoinColumn({ name: 'rota_id' })
  rota: Relation<Rota>;

  @Column({ name: 'rota_id', type: 'integer' })
  rotaId: number;

  @Column({ type: 'simple-enum', enum: Combustivel })
  combustivel: Combustivel;

  @Column({
    type: 'decimal',
    precision: 8,
    scale: 2,
    transformer: transformadorDecimal,
  })
  litros: number;

  @Column({
    name: 'valor_total',
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: transformadorDecimal,
  })
  valorTotal: number;

  /** Calculado pelo servidor: valor total dividido pelos litros */
  @Column({
    name: 'preco_litro',
    type: 'decimal',
    precision: 6,
    scale: 3,
    transformer: transformadorDecimal,
  })
  precoLitro: number;

  /** Odômetro na hora de abastecer */
  @Column({ name: 'km_odometro', type: 'int' })
  kmOdometro: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  posto: string | null;

  @CreateDateColumn({ name: 'registrado_em' })
  registradoEm: Date;
}
