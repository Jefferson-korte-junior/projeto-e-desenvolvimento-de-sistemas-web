import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

// Centro de distribuição: o depósito de onde as rotas saem e para onde
// os veículos voltam
@Entity('centros_distribuicao')
export class Centro {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100, unique: true })
  nome: string;

  @Column({ length: 100 })
  cidade: string;

  @Column({ length: 2 })
  uf: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  endereco: string | null;

  @Column('real')
  latitude: number;

  @Column('real')
  longitude: number;

  @CreateDateColumn({ name: 'criado_em' })
  criadoEm: Date;
}
