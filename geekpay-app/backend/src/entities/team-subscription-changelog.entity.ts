import { Entity, Column, ManyToOne } from 'typeorm';
import Model, {
  SubscriptionEnumType,
  TeamSubscriptionChangelogType,
} from './model.entity';
import User from './user.entity';
import Team from './team.entity';

@Entity('team_subscription_changelog')
export default class TeamSubscriptionChangelog extends Model {
  @Column({
    type: 'enum',
    enum: TeamSubscriptionChangelogType,
  })
  type: TeamSubscriptionChangelogType;

  @Column({
    type: 'enum',
    enum: SubscriptionEnumType,
  })
  subscription: SubscriptionEnumType;

  @ManyToOne(
    () => User,
    user => user.teamSubscriptionChangelogs,
    {
      onDelete: 'CASCADE',
    },
  )
  user: User;

  @ManyToOne(
    () => Team,
    team => team.subscriptionChangelogs,
    {
      onDelete: 'CASCADE',
    },
  )
  team: Team;
}
