import { faker } from '@faker-js/faker';
import { RoleEnumType, TeamRoleEnumType } from '../../src/entities/model.entity';
import TeamRole from '../../src/entities/team-role.entity';
import Team from '../../src/entities/team.entity';
import User from '../../src/entities/user.entity';
import { createRoleUser } from '../../src/services/user.service';
import { addOrSubtractDays } from '../../src/utils/helpers';

export const USER_PASSWORD = 'password1';
export const NO_ONES_EMAIL = 'this_is_invalid@email.com';
export const NEAR_WALLET = 'wallet.testnet';

export const createNewCompany = async () => {
  const user = await createRoleUser({
    name: faker.name.firstName(),
    surname: faker.name.lastName(),
    role: RoleEnumType.COMPANY,
    email: faker.internet.email().toLowerCase(),
    password: USER_PASSWORD,
  });

  const { hashedVerificationCode, verificationCode }
      = User.createVerificationCode();
  user.verificationCode = hashedVerificationCode;
  user.verificationCodeExpires = addOrSubtractDays(new Date(), 7, true);

  const team = new Team();
  team.name = faker.company.name();
  team.address = faker.address.country();
  team.representative = user.name!;
  team.owner = user;

  await team.save();

  const teamRole = new TeamRole();
  teamRole.roles = [TeamRoleEnumType.TEAM_OWNER];
  teamRole.user = user;
  teamRole.team = team;

  await teamRole.save();

  user.team = team;
  user.teams = [team];

  await user.save();

  return { user, verificationCode };
};

export const verifyUserEmail = async (user: User) => {
  user.verified = true;
  user.verificationCode = null;
  await user.save();

  return user;
};

export const cookRegistrationBrokenFieldObject = (field: string) => {
  const brokenUserRequest = {
    name: faker.name.firstName(),
    surname: faker.name.lastName(),
    email: faker.internet.email().toLowerCase(),
    password: USER_PASSWORD,
    passwordConfirm: USER_PASSWORD,
    protocol: 'near',
    role: 'company',
  };

  // @ts-expect-error
  delete brokenUserRequest[field];

  return brokenUserRequest;
};
