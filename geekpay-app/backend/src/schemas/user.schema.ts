import { object, string, type TypeOf, nativeEnum, array, boolean } from 'zod';
import {
  PromoCampaignEnumType,
  ProtocolEnumType,
  RoleEnumType,
  SubscriptionEnumType,
  TeamRoleEnumType, WalletEnumType, WalletTransactionRoleEnumType,
} from '../entities/model.entity';

export const createUserSchema = object({
  body: object({
    name: string({
      required_error: 'Name is required',
    }).max(40, 'Name is too long').optional(),
    surname: string({
      required_error: 'surname is required',
    }).max(40, 'surname is too long').optional(),
    email: string({
      required_error: 'Email address is required',
    }).email('Invalid email address'),
    password: string({
      required_error: 'Password is required',
    })
      .min(8, 'Password must be more than 8 characters')
      .max(32, 'Password must be less than 32 characters'),
    protocol: nativeEnum(ProtocolEnumType),
    role: nativeEnum(RoleEnumType),
    package: nativeEnum(SubscriptionEnumType).optional(),
    campaign: nativeEnum(PromoCampaignEnumType).optional().default(PromoCampaignEnumType.NO_CAMPAIGN),
  }),
});

export const refreshPasswordSchema = object({
  body: object({
    email: string({}).email('Invalid email address'),
  }),
});

export const updatePasswordSchema = object({
  body: object({
    password: string({}).min(8, 'Password must be more than 8 characters').max(32, 'Password must be less than 32 characters'),
    verificationCode: string({}).max(80, 'Verification code is too long'),
  }),
});

export const changePasswordSchema = object({
  body: object({
    currentPassword: string({}).min(8, 'Password must be more than 8 characters').max(32, 'Password must be less than 32 characters'),
    password: string({}).min(8, 'Password must be more than 8 characters').max(32, 'Password must be less than 32 characters'),
  }),
});

export const updateUserSchema = object({
  body: object({
    name: string({}).max(40, 'Name is too long'),
    surname: string({}).max(40, 'surname is too long'),
    password: string({
      required_error: 'Password is required',
    })
      .min(8, 'Password must be more than 8 characters')
      .max(32, 'Password must be less than 32 characters'),
    verificationCode: string({}).max(80, 'Verification code is too long'),
  }),
});

export const updateUserInfo = object({
  body: object({
    info: object({
      address: string({}).max(100, 'Address is too long'),
      name: string({}).max(80, 'Company Legal Name is too long'),
      representative: string({}).max(80, 'Company Representative is too long'),
    }),
  }),
});

export const updateTeamSubscription = object({
  body: object({
    subscription: nativeEnum(SubscriptionEnumType),
  }),
});

export const updateUserProfile = object({
  body: object({
    name: string({}).max(40, 'Name is too long'),
    surname: string({}).max(40, 'Surname is too long'),
    address: string({}).max(100, 'Address is too long').nullable(),
    role: nativeEnum(RoleEnumType),
  }),
});

export const updateUserAccountId = object({
  body: object({
    accountId: string({}).max(80, 'Account is too long'),
    protocol: nativeEnum(ProtocolEnumType),
    wallet: nativeEnum(WalletEnumType),
    type: nativeEnum(WalletTransactionRoleEnumType).optional(),
  }),
});

export const updateUserWalletAcceptedToken = object({
  body: object({
    accountId: string({}).max(80, 'Account is too long'),
    token: string({}).max(60, 'Token is too long'),
  }),
});

export const getUserWalletAcceptedTokens = object({
  body: object({
    accountId: string({}).max(80, 'Account is too long'),
  }),
});

export const triggerTeamMemberRole = object({
  body: object({
    userId: string({}).max(36, 'User ID is too long'),
    role: nativeEnum(TeamRoleEnumType),
    isAdding: boolean(),
  }),
});

export const updateWallet = object({
  body: object({
    active: boolean().optional(),
    name: string().optional(),
    transactionRole: nativeEnum(WalletTransactionRoleEnumType).optional(),
  }),
});

export const joinUserSchema = object({
  body: object({
    inviteCode: string().optional(),
    role: nativeEnum(RoleEnumType),
  }),
});

export const nearWalletSchema = object({
  body: object({
    walletAccount: string({}).max(80, 'Account is too long'),
  }),
});

export const inviteUserSchema = object({
  body: object({
    emails: array(
      string({
        required_error: 'Email is required',
      }).email('Invalid email address'),
    ),
    protocol: nativeEnum(ProtocolEnumType),
  }),
});

export const revokeResendInviteSchema = object({
  body: object({
    email: string({
      required_error: 'Email is required',
    }).email('Invalid email address'),
  }),
});

export const loginUserSchema = object({
  body: object({
    email: string({
      required_error: 'Email address is required',
    }).email('Invalid email address'),
    password: string({
      required_error: 'Password is required',
    }).min(8, 'Invalid email or password'),
  }),
});

export const ssoSchema = object({
  body: object({
    provider: string(),
    access_token: string(),
    form_type: string(),
    role: nativeEnum(RoleEnumType),
    protocol: nativeEnum(ProtocolEnumType),
    campaign: nativeEnum(PromoCampaignEnumType).optional().default(PromoCampaignEnumType.NO_CAMPAIGN),
  }),
});

export const verifyEmailSchema = object({
  params: object({
    verificationCode: string().max(80, 'Verification code is too long'),
  }),
});

export const requireIdSchema = object({
  body: object({
    id: string(),
  }),
});

export type CreateUserInput = TypeOf<typeof createUserSchema>['body'];
export type UpdateUserSchema = TypeOf<typeof updateUserSchema>['body'];
export type LoginUserInput = TypeOf<typeof loginUserSchema>['body'];
export type SingleSignOnInput = TypeOf<typeof ssoSchema>['body'];
export type VerifyEmailInput = TypeOf<typeof verifyEmailSchema>['params'];
