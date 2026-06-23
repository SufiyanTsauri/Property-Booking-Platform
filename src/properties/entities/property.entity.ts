import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { Room } from '../../rooms/entities/room.entity';
import { ColumnNumericTransformer } from '../../common/transformers/numeric.transformer';

export enum PropertyType {
  HOTEL = 'HOTEL',
  VILLA = 'VILLA',
  APARTMENT = 'APARTMENT',
  GUEST_HOUSE = 'GUEST_HOUSE',
}

@Entity('properties')
export class Property {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  @Index()
  city: string;

  @Column({ type: 'text' })
  address: string;

  @Column({
    type: 'enum',
    enum: PropertyType,
  })
  @Index()
  type: PropertyType;

  @Column({
    type: 'numeric',
    precision: 3,
    scale: 2,
    transformer: new ColumnNumericTransformer(),
  })
  @Index()
  rating: number;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updated_at: Date;

  @OneToMany(() => Room, (room) => room.property, { cascade: true })
  rooms: Room[];
}
