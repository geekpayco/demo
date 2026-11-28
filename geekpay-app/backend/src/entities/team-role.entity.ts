import { Entity, Column, ManyToOne } from 'typeorm';
import Model, { TeamRoleEnumType } from './model.entity';
import User from './user.entity';
import Team from './team.entity';

@Entity('team_roles')
export default class TeamRole extends Model {
  @Column({
    default: false,
  })
  isDefaultApprover: boolean;

  @Column({
    type: 'enum',
    enum: TeamRoleEnumType,
    array: true,
    default: [],
  })
  roles: TeamRoleEnumType[];

  @ManyToOne(
    () => User,
    user => user.teamRoles,
    {
      onDelete: 'CASCADE',
    },
  )
  user: User;

  @ManyToOne(
    () => Team,
    team => team.roles,
    {
      onDelete: 'CASCADE',
    },
  )
  team: Team;
}
