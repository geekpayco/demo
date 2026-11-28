import { Entity, Column, ManyToOne, ManyToMany, JoinTable } from 'typeorm';
import Model from './model.entity';
import User from './user.entity';
import Team from './team.entity';
import Invoice from './invoice.entity';

@Entity('tags')
export default class Tag extends Model {
  @Column()
  title?: string;

  @ManyToOne(
    () => User,
    user => user.tags,
    {
      onDelete: 'CASCADE',
    },
  )
  user: User;

  @ManyToOne(
    () => Team,
    team => team.tags,
    {
      onDelete: 'CASCADE',
    },
  )
  team: Team;

  @ManyToMany(
    () => Invoice,
    {
      cascade: true,
    },
  )
  @JoinTable({
    name: 'invoice_tags',
    joinColumn: {
      name: 'tagId',
      referencedColumnName: 'id',
    },
    inverseJoinColumn: {
      name: 'invoiceId',
      referencedColumnName: 'id',
    },
  })
  invoices?: Invoice[];

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      user: { id: this.user?.id },
    };
  }
}
