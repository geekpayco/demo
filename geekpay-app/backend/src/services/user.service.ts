import bcrypt from 'bcryptjs';
import config from 'config';

import { ArrayOverlap, type FindOptionsRelations, type FindOptionsSelect, type FindOptionsWhere } from 'typeorm';
import { type FindOptionsOrder } from 'typeorm/find-options/FindOptionsOrder';
import { v4 as uuidv4 } from 'uuid';

import Invoice from '../entities/invoice.entity';
import {
  PromoCampaignEnumType,
  type ProtocolEnumType,
  RoleEnumType,
  SubscriptionEnumType,
  SubscriptionItemEnumType,
  TeamRoleEnumType,
  type TeamSubscriptionChangelogType,
} from '../entities/model.entity';
import TeamRole from '../entities/team-role.entity';
import TeamSubscriptionChangelog from '../entities/team-subscription-changelog.entity';
import Team from '../entities/team.entity';
import User from '../entities/user.entity';
import Wallet from '../entities/wallet.entity';
import { AppDataSource } from '../utils/data-source';
import { signJwt } from '../utils/jwt';

const userRepository = AppDataSource.getRepository(User);
const teamRoleRepository = AppDataSource.getRepository(TeamRole);
const teamRepository = AppDataSource.getRepository(Team);
const invoiceRepository = AppDataSource.getRepository(Invoice);
const walletRepository = AppDataSource.getRepository(Wallet);

export const getUser = async (where: FindOptionsWhere<User>) =>
  userRepository
    .createQueryBuilder('user')
    .leftJoinAndSelect('user.team', 'team')
    .leftJoinAndSelect('team.owner', 'owner')
    .where(where)
    .getOne();

export const getMyUser = async (where: FindOptionsWhere<User>) =>
  userRepository
    .createQueryBuilder('user')
    .leftJoinAndSelect('user.team', 'team')
    .where(where)
    .getOne();

export const getUserWallet = async (
  where: FindOptionsWhere<Wallet>,
  order?: FindOptionsOrder<Wallet>,
) => walletRepository.findOne({
  where,
  order,
});

export const getUserWallets = async (
  where: FindOptionsWhere<Wallet>,
  order?: FindOptionsOrder<Wallet>,
  select?: FindOptionsSelect<Wallet>,
) => walletRepository.find({
  select,
  where,
  order,
});

export const getUserWalletTypeCount = async (where: FindOptionsWhere<Wallet>) => walletRepository.countBy(where);

export const getUserById = async (id: string) => getUser({ id });

export const getUserByEmail = async (email: string) => getUser({ email });

export const getUserByGoogleId = async (google_id: string) => getUser({ google_id });
export const getUserByLinkedinId = async (linkedin_id: string) => getUser({ linkedin_id });

export const getTeamRoleByUserWithRoles = async (
  userId: string,
  roles: TeamRoleEnumType[] = [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_MEMBER],
) => teamRoleRepository.findOne({
  where: {
    user: {
      id: userId,
    },
    roles: ArrayOverlap(roles),
  },
  relations: {
    team: true,
  },
});
export const getTeamRolesByUserWithRoles = async (
  userId: string,
  roles: TeamRoleEnumType[] = [TeamRoleEnumType.TEAM_OWNER],
) => teamRoleRepository.find({
  where: {
    user: {
      id: userId,
    },
    roles: ArrayOverlap(roles),
  },
  relations: {
    team: true,
  },
});

export const getTeamRoleByUserAndTeamWithRoles = async (
  userId: string,
  teamId: string,
  roles: TeamRoleEnumType[] = [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_MEMBER],
) => teamRoleRepository.findOne({
  where: {
    user: {
      id: userId,
    },
    team: {
      id: teamId,
    },
    roles: ArrayOverlap(roles),
  },
  relations: {
    team: true,
  },
});
export const getTeamRoleByUserAndTeam = async (
  userId: string,
  teamId: string,
) => teamRoleRepository.findOne({
  where: {
    user: {
      id: userId,
    },
    team: {
      id: teamId,
    },
  },
});
export const getTeamRoleById = async (
  id: string,
  user: User,
  relations: FindOptionsRelations<TeamRole> | undefined = undefined,
) => {
  const where: any = {
    id,
  };

  if (user.role === RoleEnumType.COMPANY) {
    // The team is the only thing scoping this query, so without one there is nothing this
    // user may read. Previously an undefined id made TypeORM drop the team filter, leaving
    // the lookup scoped by id alone — any team role could then be read by a teamless
    // company user.
    if (!user.team?.id) {
      return null;
    }

    where.team = {
      id: user.team.id,
    };
  } else {
    where.user = {
      id: user.id,
    };
  }

  return teamRoleRepository.findOne({
    where,
    relations,
  });
};

export const getTeam = async (where: FindOptionsWhere<User>) =>
  teamRepository
    .createQueryBuilder('team')
    .leftJoinAndSelect('team.owner', 'owner')
    .where(where)
    .getOne();

export const getTeamById = async (id: string) => getTeam({ id });

export const getTeamRoles = async (
  roles: TeamRoleEnumType[],
  userId: string | null,
  teamId: string | null = null,
  filterByDefaultApprover: boolean | null = null,
) => {
  const qb = teamRoleRepository.createQueryBuilder('tr')
    .select('tr')
    .leftJoinAndSelect('tr.team', 'team')
    .leftJoinAndSelect('tr.user', 'user')
    .leftJoinAndSelect('team.owner', 'owner')
    .where('tr.roles && :roles', { roles })
    .orderBy({ 'tr.created_at': 'DESC' });

  if (teamId) {
    qb.andWhere('team.id = :teamId', { teamId });
  }

  if (userId) {
    qb.andWhere('user.id = :userId', { userId });
  }

  if (filterByDefaultApprover !== null) {
    qb.andWhere('tr.isDefaultApprover = :filterByDefaultApprover', { filterByDefaultApprover });
  }

  return qb.getMany();
};

export const getTeamRoleContractorOrMember = (teamRole: TeamRole) => ({
  ...teamRole.user.toJSON(),
  created_at: teamRole.created_at,
  team: {
    ...teamRole.team.toJSON(),
    roles: teamRole.roles,
  },
  team_role_id: teamRole.id,
});

export const getTeamRoleCompanyOwner = (teamRole: TeamRole) => ({
  ...teamRole.team.owner.toJSON(),
  created_at: teamRole.created_at,
  team: {
    ...teamRole.team.toJSON(),
    roles: [],
  },
  team_role_id: teamRole.id,
});

export const getTeamUsers = async (
  roles: TeamRoleEnumType[],
  userId: string | null,
  teamId: string | null = null,
  filterByDefaultApprover: boolean | null = null,
) => {
  const teamRoles = await getTeamRoles(roles, userId, teamId, filterByDefaultApprover);

  return teamRoles?.map(teamRole => (teamId
    ? getTeamRoleContractorOrMember(teamRole)
    : getTeamRoleCompanyOwner(teamRole)),
  ) ?? [];
};

export const getInviterByUserId = async (userId: string): Promise<User | null> => {
  const user = await userRepository.createQueryBuilder('user')
    .select('user.id')
    .leftJoinAndSelect('user.users', 'users')
    .where('user.id = :userId', { userId })
    .getOne();

  if (user?.users?.length) {
    const [inviter] = user.users;

    return inviter;
  }

  return null;
};

export const getMyInvoices = async (query: any): Promise<Invoice[]> => invoiceRepository.find(query);

export const getMyInvoicesCount = async (query: any) => invoiceRepository
  .createQueryBuilder('invoice')
  .leftJoin('invoice.receiver', 'receiver')
  .leftJoin('invoice.sender', 'sender')
  .leftJoin('invoice.team', 'team')
  .where(query.where)
  .getCount();

export const getMyInvoicesCountByStatus = async (query: any) => invoiceRepository
  .createQueryBuilder('invoice')
  .select('COUNT(status)')
  .addSelect('status')
  .leftJoin('invoice.receiver', 'receiver')
  .leftJoin('invoice.sender', 'sender')
  .leftJoin('invoice.team', 'team')
  .where(query.where)
  .groupBy('status')
  .getRawMany();

export const getMyInvoicesTotal = async (query: any) => invoiceRepository
  .createQueryBuilder('invoice')
  .select('SUM(total_amount)', 'amount')
  .addSelect('token')
  .leftJoin('invoice.receiver', 'receiver')
  .leftJoin('invoice.sender', 'sender')
  .leftJoin('invoice.team', 'team')
  .where(query.where)
  .groupBy('token')
  .getRawMany();

export const createRoleUser = async (input: {
  email: string;
  protocol?: ProtocolEnumType;
  role: RoleEnumType;
  password?: string;
  name?: string;
  surname?: string;
  google_id?: string;
  linkedin_id?: string;
  avatar?: string | null;
  verified?: boolean;
  is_welcome_discarded?: boolean;
  campaign?: PromoCampaignEnumType,
}): Promise<User> =>
  AppDataSource.manager.save(
    AppDataSource.manager.create(User, {
      ...input,
      password: input?.password ?? uuidv4(),
      campaign: input?.campaign ?? PromoCampaignEnumType.NO_CAMPAIGN,
    }),
  );

export const addUserRelation = async (inviterId: string, invitee: User) => {
  const inviter: User = await userRepository
    .createQueryBuilder('user')
    .leftJoinAndSelect('user.users', 'users')
    .where('user.id = :inviterId', { inviterId })
    .getOneOrFail();

  if (inviter.users?.length) {
    inviter.users.push(invitee);
  } else {
    inviter.users = [invitee];
  }

  await AppDataSource.manager.save(inviter);
};

export const addUserRelations = async (inviter: User, invitee: User) => {
  await addUserRelation(inviter.id, invitee);
  await addUserRelation(invitee.id, inviter);
};

export const addUserToTeam = async (team: Team, userId: string, role: TeamRoleEnumType = TeamRoleEnumType.TEAM_CONTRACTOR) => {
  const user: User = await userRepository
    .createQueryBuilder('user')
    .leftJoinAndSelect('user.teams', 'teams')
    .leftJoinAndSelect('user.team', 'team')
    .where('user.id = :userId', { userId })
    .getOneOrFail();

  if (role === TeamRoleEnumType.TEAM_OWNER
    || (role === TeamRoleEnumType.TEAM_MEMBER && !user.team)) {
    user.team = team;
  }

  if (user.teams?.length) {
    user.teams.push(team);
  } else {
    user.teams = [team];
  }

  await AppDataSource.manager.save(user);

  await addTeamRoleForUser(team, user, role);
};

export const addTeamRoleForUser = async (team: Team, user: User, role: TeamRoleEnumType = TeamRoleEnumType.TEAM_CONTRACTOR) => {
  const exTeamRole = await teamRoleRepository
    .findOneBy({
      team: {
        id: team.id,
      },
      user: {
        id: user.id,
      },
    });

  if (exTeamRole) {
    if (!exTeamRole.roles.includes(role)) {
      exTeamRole.roles.push(role);

      await AppDataSource.manager.save(exTeamRole);
    }
  } else {
    const teamRole = new TeamRole();

    teamRole.roles = [role];
    teamRole.team = team;
    teamRole.user = user;

    await AppDataSource.manager.save(teamRole);
  }
};

export const triggerTeamMemberRoleForUser = async (teamId: string, userId: string, role: TeamRoleEnumType, isAdding: boolean) => {
  const exTeamRole = await teamRoleRepository
    .findOneOrFail({
      where: {
        team: {
          id: teamId,
        },
        user: {
          id: userId,
        },
        roles: ArrayOverlap([TeamRoleEnumType.TEAM_MEMBER]),
      },
    });

  if (exTeamRole.roles.includes(role)) {
    if (isAdding) {
      return;
    }

    exTeamRole.roles = exTeamRole.roles.filter(teamRole => teamRole !== role);

    if (exTeamRole.isDefaultApprover && role === TeamRoleEnumType.TEAM_APPROVER) {
      exTeamRole.isDefaultApprover = false;
    }
  } else {
    if (!isAdding) {
      return;
    }

    exTeamRole.roles.push(role);
  }

  await AppDataSource.manager.save(exTeamRole);
};

export const getAccessToken = async (user: User) =>
  // Create Access and Refresh tokens
  signJwt({ sub: user.id }, 'accessTokenPrivateKey', {
    expiresIn: config.get<string>('accessTokenExpiresIn'),
  });

export const comparePasswords = async (
  candidatePassword: string,
  hashedPassword: string,
) => bcrypt.compare(candidatePassword, hashedPassword);

export const createEmptyTeam = async (
  user: User,
  subscription: SubscriptionEnumType = SubscriptionEnumType.ESCROW,
  info = {
    name: '',
    address: '',
    representative: '',
  },
  campaign: PromoCampaignEnumType = PromoCampaignEnumType.NO_CAMPAIGN,
): Promise<Team> => {
  const team = new Team();

  team.name = info.name;
  team.address = info.address;
  team.representative = info.representative;
  team.owner = user;
  team.subscription = subscription;
  team.campaign = campaign;

  await team.save();

  await addUserToTeam(team, user.id, TeamRoleEnumType.TEAM_OWNER);

  return team;
};

export const getCurrentSubscriptionItems = (subscription: SubscriptionEnumType) => {
  switch (subscription) {
    case SubscriptionEnumType.SOLO:
      return [
        SubscriptionItemEnumType.BATCH_PAYMENT,
      ];
    case SubscriptionEnumType.TEAM:
      return [
        SubscriptionItemEnumType.BATCH_PAYMENT,
        SubscriptionItemEnumType.APPROVALS,
        SubscriptionItemEnumType.MEMBERS,
      ];
    case SubscriptionEnumType.ESCROW:
      return [
        SubscriptionItemEnumType.BATCH_PAYMENT,
        SubscriptionItemEnumType.SMART_CONTRACT,
        SubscriptionItemEnumType.APPROVALS,
        SubscriptionItemEnumType.MEMBERS,
      ];
    default:
      return [];
  }
};

export const hasCurrentSubscriptionItem = (
  user: User,
  subscriptionItem: SubscriptionItemEnumType,
) => {
  if (user.role === RoleEnumType.COMPANY && user.team?.subscription) {
    const subscriptionItems = getCurrentSubscriptionItems(user.team?.subscription);

    return subscriptionItems.includes(subscriptionItem);
  }

  return false;
};

export const hasUserTeamRoles = async (user: User, roles: TeamRoleEnumType[]) => {
  if (user.role === RoleEnumType.COMPANY && user.team) {
    const teamRole = await getTeamRoleByUserAndTeam(user.id, user.team.id);

    return roles
      .some(role => (teamRole?.roles ?? []).includes(role));
  }

  return false;
};

export const assignTeamRoles = async (user: User) => {
  if (user.role === RoleEnumType.COMPANY) {
    if (user.team) {
      const teamRole = await getTeamRoleByUserAndTeam(user.id, user.team.id);

      user.team.roles = (teamRole?.roles as any) ?? [];
    }

    const teamRoles = await getTeamRolesByUserWithRoles(user.id, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_MEMBER]);

    user.teams = teamRoles.map(teamRole => teamRole.team);
  }
};

export const createTeamSubscriptionChangelog = async (
  type: TeamSubscriptionChangelogType,
  subscription: SubscriptionEnumType,
  user: User,
  team: Team,
): Promise<TeamSubscriptionChangelog> =>
  AppDataSource.manager.save(
    AppDataSource.manager.create(TeamSubscriptionChangelog, {
      user,
      team,
      type,
      subscription,
    }),
  );
