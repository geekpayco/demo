import {
  Entity, Column, ManyToOne,
} from 'typeorm';
import Model from './model.entity';
import User from './user.entity';
import Invoice from './invoice.entity';
import Team from './team.entity';

@Entity('documents')
export default class Document extends Model {
  @Column()
  name: string;

  @Column()
  path: string;

  @Column()
  mimetype: string;

  @Column({
    type: 'numeric',
  })
  size: number;

  @Column()
  md5: string;

  @ManyToOne(
    () => User,
      user => user.ownDocuments,
    { onDelete: 'CASCADE', nullable: false },
  )
  owner: User;

  @ManyToOne(
    () => User,
      contractor => contractor.documents,
    { onDelete: 'CASCADE', nullable: true },
  )
  user: User | null;

  @ManyToOne(
    () => Team,
      team => team.documents,
    { onDelete: 'CASCADE', nullable: true },
  )
  team: Team | null;

  @ManyToOne(
    () => Invoice,
      invoice => invoice.documents,
    { onDelete: 'CASCADE', nullable: true },
  )
  invoice: Invoice | null;

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      size: Number(this.size),
      type: this.mimetype,
      valid: true,
      uploadStatus: 'success',
    };
  }
}
