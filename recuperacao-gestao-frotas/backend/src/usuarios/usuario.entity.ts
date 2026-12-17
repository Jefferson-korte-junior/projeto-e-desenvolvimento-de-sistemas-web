import { ApiHideProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Papel } from '../comum/tipos/papel.enum';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 120 })
  nome: string;

  @Column({ length: 160, unique: true })
  email: string;

  // Só o hash do bcrypt. select: false = nunca vem nas consultas,
  // a não ser que o repository peça (só o login e a troca de senha pedem).
  @ApiHideProperty()
  @Column({ name: 'senha_hash', select: false })
  senhaHash: string;

  @Column({ type: 'simple-enum', enum: Papel })
  papel: Papel;

  /** Conta desativada não consegue entrar */
  @Column({ default: true })
  ativo: boolean;

  @CreateDateColumn({ name: 'criado_em' })
  criadoEm: Date;

  @UpdateDateColumn({ name: 'atualizado_em' })
  atualizadoEm: Date;
}
