import {
  AfterLoad,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Centro } from '../centros/centro.entity';
import { SituacaoValidade } from '../comum/tipos/situacao-validade.enum';
import { situacaoDaValidade } from '../comum/utils/datas';
import { SituacaoVeiculo, TipoVeiculo } from './veiculo.enums';

@Entity('veiculos')
export class Veiculo {
  @PrimaryGeneratedColumn()
  id: number;

  /** Sem traço: ABC1234 (antiga) ou ABC1D23 (Mercosul) */
  @Column({ length: 7, unique: true })
  placa: string;

  @Column({ length: 60 })
  marca: string;

  @Column({ length: 60 })
  modelo: string;

  @Column('int')
  ano: number;

  @Column({ type: 'simple-enum', enum: TipoVeiculo })
  tipo: TipoVeiculo;

  /** Calculada pelo servidor a partir do tipo (ex.: caminhão exige C) */
  @Column({ name: 'categoria_exigida', length: 1 })
  categoriaExigida: string;

  @Column({ name: 'capacidade_kg', type: 'int', nullable: true })
  capacidadeKg: number | null;

  /** Odômetro. Só muda pelas rotas e abastecimentos. */
  @Column({ name: 'km_atual', type: 'int', default: 0 })
  kmAtual: number;

  @Column({
    type: 'simple-enum',
    enum: SituacaoVeiculo,
    default: SituacaoVeiculo.DISPONIVEL,
  })
  situacao: SituacaoVeiculo;

  @Column({ name: 'seguro_validade', type: 'date', nullable: true })
  seguroValidade: string | null;

  @Column({ name: 'licenciamento_validade', type: 'date', nullable: true })
  licenciamentoValidade: string | null;

  /** Veículo desativado não entra em rota, mas o histórico continua */
  @Column({ default: true })
  ativo: boolean;

  /** Centro de distribuição onde o veículo fica (a base dele) */
  @ManyToOne(() => Centro, { eager: true, nullable: false })
  @JoinColumn({ name: 'centro_id' })
  centro: Relation<Centro>;

  @Column({ name: 'centro_id', type: 'integer' })
  centroId: number;

  @CreateDateColumn({ name: 'criado_em' })
  criadoEm: Date;

  @UpdateDateColumn({ name: 'atualizado_em' })
  atualizadoEm: Date;

  // Não são colunas: calculadas sempre que o veículo sai do banco,
  // para a tela já mostrar a cor certa
  situacaoSeguro: SituacaoValidade | null;
  situacaoLicenciamento: SituacaoValidade | null;

  @AfterLoad()
  calcularVencimentos() {
    this.situacaoSeguro = this.seguroValidade
      ? situacaoDaValidade(this.seguroValidade).situacao
      : null;
    this.situacaoLicenciamento = this.licenciamentoValidade
      ? situacaoDaValidade(this.licenciamentoValidade).situacao
      : null;
  }
}
