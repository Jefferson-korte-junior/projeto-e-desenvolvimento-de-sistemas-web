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
import { Rota } from '../rotas/rota.entity';
import { StatusEntrega } from './entrega.enums';

@Entity('entregas')
export class Entrega {
  @PrimaryGeneratedColumn()
  id: number;

  /** Número do pedido no ERP, quando a entrega veio de lá */
  @Column({
    name: 'codigo_externo',
    type: 'varchar',
    length: 40,
    nullable: true,
    unique: true,
  })
  codigoExterno: string | null;

  @Column({ length: 120 })
  destinatario: string;

  @Column({ length: 200 })
  endereco: string;

  @Column({ length: 100 })
  cidade: string;

  // coordenadas do destino, usadas no mapa e no km previsto da rota
  @Column('real')
  latitude: number;

  @Column('real')
  longitude: number;

  /** Peso da carga em kg (para conferir a capacidade do veículo) */
  @Column({ name: 'peso_kg', type: 'int', nullable: true })
  pesoKg: number | null;

  /** Data e hora limite para entregar */
  @Column({ type: 'datetime' })
  prazo: Date;

  @Column({
    type: 'simple-enum',
    enum: StatusEntrega,
    default: StatusEntrega.PENDENTE,
  })
  status: StatusEntrega;

  /** Posição na rota (1 é a primeira parada) */
  @Column({ type: 'int', nullable: true })
  ordem: number | null;

  // N:1, a entrega fica sem rota até ser distribuída (rota_id nulo).
  // Se a rota for apagada do banco, a entrega volta a ficar sem rota.
  @ManyToOne(() => Rota, (rota) => rota.entregas, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'rota_id' })
  rota: Relation<Rota> | null;

  @Column({ name: 'rota_id', type: 'integer', nullable: true })
  rotaId: number | null;

  /** Quando foi concluída, marcada como atrasada ou cancelada */
  @Column({ name: 'finalizada_em', type: 'datetime', nullable: true })
  finalizadaEm: Date | null;

  @Column({
    name: 'motivo_cancelamento',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  motivoCancelamento: string | null;

  /** Anotação do motorista ao entregar (ex.: "recebido pelo porteiro") */
  @Column({ type: 'varchar', length: 200, nullable: true })
  observacao: string | null;

  @CreateDateColumn({ name: 'criado_em' })
  criadoEm: Date;

  // calculado: ainda pendente e o prazo já passou
  emAtraso: boolean;

  @AfterLoad()
  calcularAtraso() {
    this.emAtraso =
      this.status === StatusEntrega.PENDENTE &&
      this.prazo instanceof Date &&
      this.prazo.getTime() < Date.now();
  }
}
