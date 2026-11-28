import { S3 } from '@aws-sdk/client-s3';
import bcrypt from 'bcryptjs';
import config from 'config';
import { stringify } from 'csv-stringify';
import { type NextFunction, type Request, type Response } from 'express';
import { type UploadedFile } from 'express-fileupload';
import * as fs from 'fs';
import { transform } from 'stream-transform';
import { And, Between, Equal, ILike, In, IsNull, Not, Raw } from 'typeorm';

import {
  InvoiceChangelogType,
  InvoicePaymentMethodEnumType,
  InvoiceStatus,
  OperationEnumType,
  ProtocolEnumType,
  RoleEnumType,
  SubscriptionEnumType,
  TeamRoleEnumType,
  type WalletAccountBalanceToken,
  type WalletEnumType, WalletTransactionRoleEnumType,
} from '../entities/model.entity';
import Team from '../entities/team.entity';
import User from '../entities/user.entity';
import Wallet from '../entities/wallet.entity';

import {
  findTransactions,
  getTransactionsAmount,
  getTransactionsCount,
} from '../services/invoice-transactions.service';
import {
  createInvoiceChangelog,
  findInvoicesByTagIds,
  findTransactionsByInvoiceIds,
  getInvoicesUserReviews,
  getInvoicesUserReviewsCount,
  isTagRelated,
} from '../services/invoices.service';

import {
  addUserRelations,
  addUserToTeam,
  assignTeamRoles,
  comparePasswords,
  createEmptyTeam,
  createRoleUser,
  createTeamSubscriptionChangelog,
  getMyInvoices,
  getMyInvoicesCount,
  getMyInvoicesCountByStatus,
  getMyInvoicesTotal,
  getTeamById,
  getTeamRoleByUserWithRoles,
  getTeamRoleById,
  getTeamRoleCompanyOwner,
  getTeamRoleContractorOrMember,
  getTeamRoles, getTeamRolesByUserWithRoles,
  getTeamUsers,
  getUserByEmail,
  getUserById,
  getUserWallet,
  getUserWalletTypeCount,
  triggerTeamMemberRoleForUser,
  getTeamRoleByUserAndTeamWithRoles,
  getUserWallets,
} from '../services/user.service';
import { formatCryptoAmountByProtocol } from '../utils/amountParser';
import Email, { generateUrl } from '../utils/email';
import {
  addOrSubtractDays,
  getCustomerRecipientTitle,
  getCustomInvoiceId,
  getProtocolByToken,
  getProtocolCurrency,
  getTokensByProtocol,
  getTransactionSiteByProtocol,
  sendGtagEvent,
  tokenSymbols,
} from '../utils/helpers';
import { registerUserByProtocol } from '../utils/protocol-adapter';
import { invalidAccountIdMessage, nearDrop } from './auth.controller';

const PAGE_LENGTH = 25;

enum SortByOptions {
  NAME = 'name',
  TOTAL_AMOUNT = 'total_amount',
  STATUS = 'status',
  CREATED_AT = 'created_at',
  INVOICE_ID = 'invoice_id',
}

enum TransactionSortByOptions {
  AMOUNT = 'amount',
  FEE = 'fee',
  GAS = 'gasPrice',
  TOKEN = 'token',
  CREATED_AT = 'created_at',
}

export const getMyInvoicesHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    if (user.role === RoleEnumType.COMPANY && !user.team) {
      return res.status(200).json({
        data: {
          invoices: [],
          invoicesCount: {},
          invoicesTotal: [],
        },
      });
    }

    let { sortBy, direction, page, token, protocol, dateRange, searchInput, status, userId, tags, archive } = req.body;
    const query = {
      where: [{} as any],
      relations: {},
      select: {},
      order: {},
      skip: 0,
      take: PAGE_LENGTH,
    };
    const [fromDate, toDate] = dateRange ?? [];
    const ids = tags?.length
      ? await findInvoicesByTagIds(tags.map((tag: any) => tag?.id))
      : [];
    const archiveColumn = user.role === RoleEnumType.COMPANY
      ? 'archived_for_team'
      : 'archived_for_receiver';

    if (!status?.length) {
      status = Object.values(InvoiceStatus);
    }

    if (userId) {
      query.where = [
        user.role === RoleEnumType.COMPANY
          ? {
            team: { id: user.team.id },
            receiver: { id: userId },
          }
          : {
            team: { id: userId },
            receiver: { id: user.id },
          },
      ];
    } else {
      let search;
      let amountSearch;

      if (typeof searchInput === 'string' && searchInput.trim().length) {
        if (isFinite(Number(searchInput.trim()))) {
          amountSearch = Number(searchInput.trim());
        } else {
          search = searchInput.trim();
        }

        query.where = user.role === RoleEnumType.COMPANY ? [
          {
            team: { id: user.team.id },
            ...(search
                ? { receiver: { name: ILike(`%${search}%`) } }
                : amountSearch
                  ? { total_amount: Equal(amountSearch) }
                  : {}
            ),
          },
          {
            team: { id: user.team.id },
            ...(search
                ? { receiver: { surname: ILike(`%${search}%`) } }
                : amountSearch
                  ? { invoice_id: Equal(amountSearch) }
                  : {}
            ),
          },
          {
            team: { id: user.team.id },
            ...(search ?? amountSearch
                ? { custom_invoice_id: ILike(`%${search ?? amountSearch}%`) }
                : {}
            ),
          },
        ] : [
          {
            receiver: { id: user.id },
            ...(search
                ? { team: { name: ILike(`%${search}%`) } }
                : amountSearch
                  ? { total_amount: Equal(amountSearch) }
                  : {}
            ),
          },
          {
            receiver: { id: user.id },
            ...(search
                ? { team: { representative: ILike(`%${search}%`) } }
                : amountSearch
                  ? { invoice_id: Equal(amountSearch) }
                  : {}
            ),
          },
          {
            receiver: { id: user.id },
            ...(search ?? amountSearch
              ? { custom_invoice_id: ILike(`%${search ?? amountSearch}%`) }
              : {}),
          },
        ];
      } else {
        query.where = user.role === RoleEnumType.COMPANY ? [
          {
            team: { id: user.team.id },
          },
        ] : [
          {
            receiver: { id: user.id },
          },
        ];
      }
    }

    const completeWhere = [
      ...query.where,
      ...query.where.map(where => ({
        ...where,
        author: Raw(
          alias => `(${alias} ${user.role === RoleEnumType.COMPANY ? '!=' : '='} "receiverId"::text OR ${alias} = '${user.id}')`,
        ),
      })),
    ];
    if (status.includes(InvoiceStatus.DRAFT)) {
      query.where = completeWhere;
    }

    query.where = query.where.map(where => ({
      ...where,
      ...(protocol && Object.values(ProtocolEnumType).includes(protocol)
        ? { token: In(getTokensByProtocol(protocol)) }
        : {}),
      ...(token ? { token } : {}),
      ...(tags?.length ? {
        id: In(ids),
      } : {}),
      ...(fromDate && toDate ? {
        created_at: Between(fromDate, toDate),
      } : {}),
      [archiveColumn]: Boolean(archive),
      status: where.author
        ? InvoiceStatus.DRAFT
        : And(In(status), Not(InvoiceStatus.DRAFT)),
    }));

    query.relations = {
      receiver: true,
      sender: true,
      team: true,
      tags: {
        user: true,
        team: true,
      },
      documents: true,
    };

    query.order = { updated_at: 'desc' };
    if (sortBy === SortByOptions.NAME) {
      query.order = { [user.role === RoleEnumType.COMPANY ? 'receiver' : 'sender']: { [sortBy]: direction } };
    }

    if ([
      SortByOptions.TOTAL_AMOUNT,
      SortByOptions.STATUS,
      SortByOptions.CREATED_AT,
      SortByOptions.INVOICE_ID,
    ].includes(sortBy)) {
      query.order = { [sortBy]: direction };
    }

    query.order = {
      ...query.order,
      tags: {
        created_at: 'asc',
      },
    };

    if (page) {
      query.skip = Number(page) * PAGE_LENGTH;
    }

    const [
      invoices,
      invoicesInArchive,
      invoicesCounters,
      invoicesTotal,
    ] = await Promise.all([
      getMyInvoices(query),
      getMyInvoicesCount({
        where: (archive ? query.where : completeWhere)
          .map(where => ({
            ...where,
            [archiveColumn]: true,
            status: where.author
              ? InvoiceStatus.DRAFT
              : archive
                ? And(In(status), Not(InvoiceStatus.DRAFT))
                : And(In(Object.values(InvoiceStatus)), Not(InvoiceStatus.DRAFT)),
          })),
      }),
      getMyInvoicesCountByStatus({
        where: completeWhere.map(where => ({
          ...where,
          [archiveColumn]: false,
          status: where.author
            ? InvoiceStatus.DRAFT
            : And(In(Object.values(InvoiceStatus)), Not(InvoiceStatus.DRAFT)),
        })),
      }),
      getMyInvoicesTotal({
        where: query.where
          .filter(where => typeof where.author === 'undefined')
          .map(where => ({
            ...where,
            [archiveColumn]: false,
            status: In([InvoiceStatus.PAID, InvoiceStatus.CLOSED]),
          })),
      }),
    ]);

    for (const invoice of invoices) {
      invoice.tags = invoice.tags?.filter(tag => isTagRelated(tag, user));
    }

    const invoicesCount: { [key in InvoiceStatus]: number } = invoicesCounters.reduce((prev, { status, count }) => {
      prev[status] = Number(count);

      return prev;
    }, {});

    res.status(200).json({
      data: {
        invoices,
        invoicesCount,
        invoicesTotal,
        invoicesInArchive,
        invoicesUserReviews: user.role === RoleEnumType.COMPANY && invoicesCount.inReview
          ? await getInvoicesUserReviews(
            invoices.filter(invoice => invoice.status === InvoiceStatus.IN_REVIEW)
              .map(invoice => invoice.id),
            user,
          )
          : undefined,
        invoicesUserReviewsCount: user.role === RoleEnumType.COMPANY && invoicesCount.inReview
          ? await getInvoicesUserReviewsCount(user)
          : undefined,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const getMyInvoicesReadyToPayHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    if (user.role !== RoleEnumType.COMPANY) {
      return res.status(400).json({
        message: 'Wrong user role',
      });
    }

    if (!user.team) {
      return res.status(200).json({
        data: {
          invoices: [],
          protocols: [],
          tokens: [],
        },
      });
    }

    const query = {
      where: [{
        team: { id: user.team.id },
        status: InvoiceStatus.READY_TO_PAY,
        receiver_account_id: Not(IsNull()),
        archived_for_team: false,
      }],
      order: { updated_at: 'desc' },
    };

    const invoices = await getMyInvoices(query);
    const protocols: ProtocolEnumType[] = [];
    const tokens: WalletAccountBalanceToken[] = [];

    for (const invoice of invoices) {
      // An intents invoice is USD-denominated with no settlement chain - it is paid through
      // the intents bulk flow, so it must not leak a fake NEAR/USD choice into the escrow
      // bulk-payment picker (getProtocolByToken would misread USD_NEAR as the NEAR chain).
      if (invoice.payment_method === InvoicePaymentMethodEnumType.NEAR_INTENTS) {
        continue;
      }

      const protocol = getProtocolByToken(invoice.token);

      protocols.push(protocol);
      tokens.push(invoice.token);
    }

    res.status(200).json({
      invoices,
      protocols: [...new Set(protocols)],
      tokens: [...new Set(tokens)],
    });
  } catch (err: any) {
    next(err);
  }
};

export const getMyInvoiceReports = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { sortBy, direction, page, token, dateRange, protocol, generateCsv, tags, account } = req.body;
    const
      query = {
        where: [{}],
        relations: {},
        order: {},
        skip: 0,
        take: generateCsv === true ? undefined : PAGE_LENGTH,
      };
    const [fromDate, toDate] = dateRange ?? [];
    const invoiceIds = tags?.length
      ? await findInvoicesByTagIds(tags.map((tag: any) => tag?.id))
      : [];
    const ids = invoiceIds?.length
      ? await findTransactionsByInvoiceIds(
        invoiceIds,
        user.role === RoleEnumType.COMPANY ? 'sender' : 'receiver',
        user.id,
      )
      : [];

    query.where = [
      {
        ...(user.role === RoleEnumType.COMPANY
            ? {
              team: { id: user.team.id },
            }
            : {
              user: { id: user.id },
            }
        ),
        operation: user.role === RoleEnumType.COMPANY
          ? In([OperationEnumType.PAYMENT, OperationEnumType.REFUND])
          : OperationEnumType.WITHDRAWAL,
        ...(token ? { token } : {}),
        ...(protocol && Object.values(ProtocolEnumType).includes(protocol)
            ? { protocol }
            : {}
        ),
        ...(tags?.length ? {
          id: In(ids),
        } : {}),
        ...(fromDate && toDate ? { created_at: Between(fromDate, toDate) } : {}),
        ...(account ? { account } : {}),
      },
    ];

    query.relations = {
      invoices: {
        [user.role === RoleEnumType.COMPANY ? 'receiver' : 'sender']: true,
        tags: {
          user: true,
          team: true,
        },
      },
      team: true,
    };

    query.order = {
      created_at: 'desc',
      invoices: {
        tags: {
          created_at: 'asc',
        },
      },
    };

    if ([
      TransactionSortByOptions.AMOUNT,
      TransactionSortByOptions.GAS,
      TransactionSortByOptions.FEE,
      TransactionSortByOptions.TOKEN,
      TransactionSortByOptions.CREATED_AT,
    ].includes(sortBy)) {
      query.order = {
        [sortBy]: direction,
        invoices: {
          tags: {
            created_at: 'asc',
          },
        },
      };
    }

    if (page) {
      query.skip = page * PAGE_LENGTH;
    }

    const [
      transactions,
      amounts,
      count,
    ] = await Promise.all([
      await findTransactions(query),
      await getTransactionsAmount(query),
      await getTransactionsCount(query),
    ]);

    for (const transaction of transactions) {
      for (const invoice of transaction.invoices!) {
        invoice.tags = invoice.tags?.filter(tag => isTagRelated(tag, user));
      }
    }

    if (!generateCsv) {
      return res.status(200).json({
        transactions,
        total: {
          amounts,
          count,
        },
      });
    }

    res.type('application/octet-stream; charset=utf-8');

    const transformer = transform(data => data);

    transformer
      .pipe(stringify({
        header: true,
        columns: [
          {
            key: 'id',
            header: 'Payment request #',
          },
          {
            key: 'contractor',
            header: 'Contractor',
          },
          {
            key: 'date',
            header: 'Date',
          },
          {
            key: 'from',
            header: 'From',
          },
          {
            key: 'to',
            header: 'To',
          },
          {
            key: 'tags',
            header: 'Tags',
          },
          {
            key: 'amount',
            header: 'Amount',
          },
          {
            key: 'fee',
            header: 'GeekPay Fee',
          },
          {
            key: 'currency',
            header: 'Currency',
          },
          {
            key: 'gas',
            header: `Network Fee, ${getProtocolCurrency(protocol)}`,
          },
          {
            key: 'tx',
            header: 'Transaction',
          },
        ],
      }))
      .pipe(res);

    transactions.forEach(transaction => {
      transformer.write({
        id: transaction.invoices?.map(invoice => getCustomInvoiceId(invoice)).join('\n'),
        contractor: transaction.invoices?.map(invoice => getCustomerRecipientTitle(
          user.role === 'contractor'
            ? invoice.sender
            : invoice.receiver,
        )).join('\n'),
        date: `${transaction.created_at.getDate()}.${transaction.created_at.getMonth() >= 9 ? '' : '0'}${transaction.created_at.getMonth() + 1}.${transaction.created_at.getFullYear()}`,
        from: transaction.invoices?.map(invoice => invoice.sender_account_id ?? '').join('\n'),
        to: transaction.invoices?.map(invoice => invoice.receiver_account_id ?? '').join('\n'),
        tags: transaction.invoices?.map(invoice => invoice.tags?.map(tag => tag.title).join(', ')).join('\n'),
        amount: transaction.amount,
        fee: user.role === 'contractor' ? 0 : transaction.fee,
        currency: tokenSymbols[transaction.token],
        gas: formatCryptoAmountByProtocol(transaction.gasPrice, protocol, 10),
        tx: `${getTransactionSiteByProtocol(protocol)}${transaction.hash}`,
      });
    });

    transformer.end();
  } catch (err: any) {
    next(err);
  }
};

export const getMyUsersHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    const users = user.role === RoleEnumType.COMPANY
      ? user.team
        ? await getTeamUsers([TeamRoleEnumType.TEAM_CONTRACTOR], null, user.team.id)
        : []
      : await getTeamUsers([TeamRoleEnumType.TEAM_CONTRACTOR], user.id);

    res.status(200).json({
      data: {
        users,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const getMyTeamMembersHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    const users = user.team
      ? await getTeamUsers([TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_MEMBER], null, user.team.id)
      : [];

    res.status(200).json({
      data: {
        users,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const getMyTeamDefaultApproversHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    const approvers = user.team
      ? await getTeamUsers(
        [TeamRoleEnumType.TEAM_APPROVER, TeamRoleEnumType.TEAM_OWNER],
        null,
        user.team.id,
        true,
      )
      : [];

    res.status(200).json({
      approvers,
    });
  } catch (err: any) {
    next(err);
  }
};

export const getMyUserHandler = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    const relations = {
      team: {
        owner: true,
      },
      user: true,
    };
    const teamRole = await getTeamRoleById(req.params.id, user, relations);

    if (!teamRole) {
      return res.status(404).json();
    }

    res.status(200).json({
      data: {
        user: (user.role === RoleEnumType.COMPANY
            ? getTeamRoleContractorOrMember(teamRole)
            : getTeamRoleCompanyOwner(teamRole)
        ),
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const deleteMyUserHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    const teamRole = await getTeamRoleById(req.body.id, user);

    if (!teamRole) {
      return res.status(404).json();
    }

    teamRole.roles = teamRole.roles.filter(role => role !== TeamRoleEnumType.TEAM_CONTRACTOR);

    await teamRole.save();

    res.status(200).json({
      message: `${user.role === RoleEnumType.COMPANY ? 'Contractor' : 'Client'} removed`,
    });
  } catch (err: any) {
    next(err);
  }
};

export const deleteTeamMemberHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    const relations = {
      user: {
        team: true,
      },
    };
    const teamRole = await getTeamRoleById(req.body.id, user, relations);

    if (!teamRole) {
      return res.status(404).json();
    }

    const isOwner = teamRole.roles.some(role => role === TeamRoleEnumType.TEAM_OWNER);

    if (isOwner) {
      return res.status(400).json();
    }

    teamRole.roles = teamRole.roles.filter(role => ![
      TeamRoleEnumType.TEAM_MEMBER,
      TeamRoleEnumType.TEAM_ADMIN,
      TeamRoleEnumType.TEAM_APPROVER,
    ].includes(role));

    await teamRole.save();

    if (user.team?.id === teamRole.user.team?.id) {
      teamRole.user.team = (await getTeamRoleByUserWithRoles(teamRole.user.id))?.team ?? await createEmptyTeam(teamRole.user);

      await teamRole.user.save();
    }

    res.status(200).json({
      message: 'Member removed',
    });
  } catch (err: any) {
    next(err);
  }
};

export const getUserHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    await assignTeamRoles(user);

    res.status(200).json({
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const triggerTeamMemberRoleHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { userId, role, isAdding } = req.body;

    if (![TeamRoleEnumType.TEAM_ADMIN, TeamRoleEnumType.TEAM_APPROVER].includes(role)) {
      return res.status(400).json({
        message: 'Wrong role provided',
      });
    }

    await triggerTeamMemberRoleForUser(user.team.id, userId, role, isAdding);

    res.status(200).json();
  } catch (err: any) {
    next(err);
  }
};

export const updateTeamProfileHandler = async (
  req: Request,
  res: Response,
  next: NextFunction) => {
  try {
    const { user } = res.locals;

    const {
      info: {
        name,
        address,
        representative,
      },
    } = req.body;
    const team: Team = user.team as Team || new Team();

    team.name = name as string;
    team.address = address as string;
    team.representative = representative as string;
    team.owner = user as User;

    await team.save();

    user.team = team;

    await user.save();

    res.status(200).json({
      message: 'Company information saved',
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const createTeamHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    if (user.role !== RoleEnumType.COMPANY) {
      return res.status(400).json({
        message: 'Wrong user role',
      });
    }

    const {
      info,
    } = req.body;

    user.team = await createEmptyTeam(user, SubscriptionEnumType.ESCROW, info);

    await assignTeamRoles(user);

    res.status(200).json({
      message: 'Company created',
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const updateTeamSubscriptionHandler = async (
  req: Request,
  res: Response,
  next: NextFunction) =>
  res.status(403).json({
    message: 'Action not allowed',
  });

// @todo: delete or update updateTeamSubscriptionHandler method code
// try {
//   const { user } = res.locals;
//   const {
//     subscription,
//   } = req.body;
//
//   if (user.role === RoleEnumType.COMPANY && !user.team) {
//     return res.status(400).json({
//       message: 'Company required',
//     });
//   }
//
//   const { team } = user;
//
//   if (team.subscription !== subscription) {
//     team.subscription = subscription;
//
//     if (![SubscriptionEnumType.ESCROW, SubscriptionEnumType.TEAM].includes(subscription)) {
//       team.approvalsRequired = 0;
//     }
//
//     await team.save();
//
//     await createTeamSubscriptionChangelog(
//       TeamSubscriptionChangelogType.UPDATED,
//       subscription,
//       user,
//       team,
//     );
//   }
//
//   res.status(200).json({
//     message: 'Pricing plan updated',
//     data: {
//       user,
//     },
//   });
// } catch (err: any) {
//   next(err);
// }

export const updateTeamApprovalSettingsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction) => {
  try {
    const { user } = res.locals;

    if (user.role === RoleEnumType.COMPANY && !user.team) {
      return res.status(400).json({
        message: 'Company required',
      });
    }

    const { approvers, approvalsRequired, approvalThreshold } = req.body;
    const { team } = user;

    team.approvalsRequired = approvalsRequired || 0;
    team.approvalThreshold = approvalThreshold || 0;

    await team.save();

    const teamRoles = await getTeamRoles(
      [TeamRoleEnumType.TEAM_APPROVER, TeamRoleEnumType.TEAM_OWNER],
      null,
      user.team.id,
    );

    for (const teamRole of teamRoles) {
      const isDefaultApprover = approvers.includes(teamRole.user.id);
      if (teamRole.isDefaultApprover !== isDefaultApprover) {
        teamRole.isDefaultApprover = isDefaultApprover;

        await teamRole.save();
      }
    }

    res.status(200).json({
      message: 'Approval settings saved',
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const updateProfileHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { name, surname, address, role } = req.body;

    user.name = name;
    user.surname = surname;
    user.address = address;

    if (role === RoleEnumType.COMPANY) {
      user.team = user.team ?? (await getTeamRoleByUserWithRoles(user.id))?.team ?? await createEmptyTeam(user);
    }

    user.role = role;

    await user.save();

    await assignTeamRoles(user);

    res.status(200).json({
      message: 'Profile saved',
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const updateTeamHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { id } = req.body;

    if (user.role !== RoleEnumType.COMPANY) {
      return res.status(400).json({
        message: 'Wrong user role',
      });
    }

    const teamRole = await getTeamRoleByUserAndTeamWithRoles(user.id, id);

    if (!teamRole) {
      return res.status(404).json();
    }

    user.team = teamRole.team;

    await user.save();

    await assignTeamRoles(user);

    res.status(200).json({
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const deleteAvatarHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
  isTeam = false,
) => {
  try {
    const { user } = res.locals;

    let key;
    if (isTeam) {
      key = user.team.logo;
      user.team.logo = null;

      await user.team.save();
    } else {
      key = user.avatar;
      user.avatar = null;

      await user.save();
    }

    if (key) {
      const s3 = new S3({
        region: config.get<string>('awsS3Region'),
      });

      await s3.deleteObject({
        Bucket: config.get<string>('awsS3ImagesBucketName'),
        Key: key.split('/').at(-1),
      });
    }

    res.status(200).json({
      message: `${isTeam ? 'Logo' : 'Avatar'} removed`,
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const deleteTeamLogoHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  await deleteAvatarHandler(req, res, next, true);
};

export const uploadAvatarHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
  isTeam = false,
) => {
  try {
    const { user } = res.locals;
    const { files } = req;

    if (!files || Object.keys(files).length === 0) {
      return res.status(400).json({
        message: 'No file provided',
      });
    }

    const s3 = new S3({
      region: config.get<string>('awsS3Region'),
    });

    const file = files.avatar as UploadedFile;
    const blob = fs.readFileSync(file.tempFilePath);
    const filename = `${isTeam ? user.team.id : user.id}-${Date.now().toString()}.jpg`;

    await s3.putObject({
      Bucket: config.get<string>('awsS3ImagesBucketName'),
      Key: filename,
      Body: blob,
    });

    const location = `https://${config.get<string>('awsS3ImagesBucketName')}.s3.amazonaws.com/${encodeURIComponent(filename)}`;
    if (isTeam) {
      user.team.logo = location;

      await user.team.save();
    } else {
      user.avatar = location;

      await user.save();
    }

    try {
      await file.mv('/dev/null');
    } catch (e) {
      console.log('[invoice.controller.uploadDocumentHandler] Move file error', e);
    }

    res.status(200).json({
      message: `${isTeam ? 'Logo' : 'Avatar'} changed`,
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const uploadTeamLogoHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  await uploadAvatarHandler(req, res, next, true);
};

export const changePasswordHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { currentPassword, password } = req.body;

    // Check if password is valid
    if (!(await comparePasswords(currentPassword, user.password))) {
      return res.status(400).json({
        message: 'Wrong current password',
      });
    }

    user.password = await bcrypt.hash(password, 12);

    await user.save();

    res.status(200).json({
      message: 'Password changed',
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const discardWelcomeStepsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction) => {
  try {
    const { user } = res.locals;

    user.is_welcome_discarded = true;

    await user.save();

    res.status(200).json({
      message: 'Welcome steps won\'t appear anymore',
    });
  } catch (err: any) {
    next(err);
  }
};

export const inviteUserHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const { user } = res.locals;
    const { emails, protocol } = req.body;

    let email;

    if (user.role === RoleEnumType.COMPANY && !user.team) {
      return res.status(400).json({
        message: 'Company required',
      });
    }

    for (email of emails) {
      const exUser = await getUserByEmail(email);

      if (exUser) {
        if (user.role === RoleEnumType.CONTRACTOR) {
          const teamRoles = await getTeamRolesByUserWithRoles(exUser.id);

          if (teamRoles.length) {
            for (const teamRole of teamRoles) {
              await addUserToTeam(teamRole.team, user.id);
            }
          } else {
            const newTeam = await createEmptyTeam(exUser);

            await addUserToTeam(newTeam, user.id);
          }
        } else {
          await addUserToTeam(user.team, exUser.id);
        }

        await addUserRelations(user, exUser);

        continue;
      }

      const newUser = await createRoleUser({
        email: email.toLowerCase(),
        role: user.role === RoleEnumType.COMPANY
          ? RoleEnumType.CONTRACTOR
          : RoleEnumType.COMPANY,
        protocol,
      });

      const { hashedVerificationCode, verificationCode }
        = User.createVerificationCode();
      newUser.verificationCode = hashedVerificationCode;
      newUser.verificationCodeExpires = addOrSubtractDays(new Date(), 7, true);

      await newUser.save();

      if (user.role === RoleEnumType.CONTRACTOR) {
        const team = await createEmptyTeam(newUser);

        await addUserToTeam(team, user.id);
      } else {
        await addUserToTeam(user.team, newUser.id);
      }

      await addUserRelations(user, newUser);

      // Send Verification Email
      const redirectUrl = generateUrl(`auth/updateuser/${verificationCode}`);

      try {
        await new Email(newUser, redirectUrl, '3').sendInviteLink(user);
      } catch (error) {
        console.error('[user.controller.createContractorRoleUserHandler]', error);

        newUser.verificationCode = null;
        await newUser.save();
      }
    }

    return res.status(200).json({
      message: `${emails.length > 1
        ? 'Invitations'
        : 'Invitation'
      } sent`,
    });
  } catch (err: any) {
    console.error('[user.controller.createContractorRoleUserHandler]', err);

    return res.status(500).json({
      message: 'Error occurred, please try again later',
    });
  }
};

export const inviteTeamMemberHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const { user } = res.locals;
    const { emails, protocol } = req.body;

    let email;
    const skipped = [];

    if (!user.team) {
      return res.status(400).json({
        message: 'Team required to invite members',
      });
    }

    for (email of emails) {
      const exUser = await getUserByEmail(email);

      if (exUser) {
        if (exUser.email === user.email) {
          skipped.push(email);

          continue;
        }

        await addUserToTeam(user.team, exUser.id, TeamRoleEnumType.TEAM_MEMBER);

        continue;
      }

      const newUser = await createRoleUser({
        email: email.toLowerCase(),
        role: RoleEnumType.COMPANY,
        is_welcome_discarded: true,
        protocol,
      });

      const { hashedVerificationCode, verificationCode }
        = User.createVerificationCode();
      newUser.verificationCode = hashedVerificationCode;
      newUser.verificationCodeExpires = addOrSubtractDays(new Date(), 7, true);

      await newUser.save();

      await addUserToTeam(user.team, newUser.id, TeamRoleEnumType.TEAM_MEMBER);

      // Send Verification Email
      const redirectUrl = generateUrl(`auth/updateuser/${verificationCode}`);

      try {
        await new Email(newUser, redirectUrl, '3').sendInviteLink(user);
      } catch (error) {
        console.error('[user.controller.createContractorRoleUserHandler]', error);

        newUser.verificationCode = null;
        await newUser.save();

        skipped.push(email);
      }
    }

    return res.status(200).json({
      message: `${skipped.length
        ? `${emails.length - skipped.length} from ${emails.length}`
        : ''
      } ${emails.length > 1
        ? 'Invitations'
        : 'Invitation'
      } sent${skipped.length
        ? `. Failed for: \n${skipped.join('\n')}`
        : ''}`,
    });
  } catch (err: any) {
    console.error('[user.controller.createContractorRoleUserHandler]', err);

    return res.status(500).json({
      message: 'Error occurred, please try again later',
    });
  }
};

export const joinUserHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const { user } = res.locals;
    const { role, inviteCode } = req.body;

    const errorMessageWrongLink = '\'Invitation link is incorrect\'';
    const errorMessageInviteSelf = 'You can\'t invite yourself';

    let exUser;

    if (role === RoleEnumType.COMPANY) {
      exUser = await getUserById(inviteCode);

      if (!exUser) {
        return res.status(400).json({
          message: errorMessageWrongLink,
        });
      }

      if (exUser.email === user.email) {
        return res.status(400).json({
          message: errorMessageInviteSelf,
        });
      }

      const team = user?.team ?? await createEmptyTeam(user);

      await addUserToTeam(team, exUser.id);
    } else {
      const team = await getTeamById(inviteCode);

      if (!team) {
        return res.status(400).json({
          message: errorMessageWrongLink,
        });
      }

      exUser = team.owner;

      if (exUser.email === user.email) {
        return res.status(400).json({
          message: errorMessageInviteSelf,
        });
      }

      await addUserToTeam(team, user.id);
    }

    await addUserRelations(user, exUser);

    return res.status(200).json({
      data: {
        user,
      },
    });
  } catch (err: any) {
    console.error('[user.controller.joinUserHandler]', err);

    return res.status(500).json({
      message: 'Error occurred, please try again later',
    });
  }
};

export const nearWalletHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const { user } = res.locals;
    const { walletAccount } = req.body;

    if (user.role === RoleEnumType.CONTRACTOR) {
      const isSuccess = await nearDrop(walletAccount);
      if (!isSuccess) {
        return res.status(400).json({
          message: invalidAccountIdMessage,
        });
      }

      await user.save();
    }

    return res.status(200).json();
  } catch (err: any) {
    console.error('[user.controller.nearWalletHandler]', err);

    return res.status(500).json({
      message: 'Error occurred, please try again later',
    });
  }
};

export const updateUserAccountIdHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { accountId, protocol, wallet, type } = req.body;

    user.protocol = protocol;
    // @todo think of getting rid of this
    user.account_id = accountId;

    await user.save();

    const userWallet = await getUserWallet({
      user: {
        id: user.id,
      },
      account: accountId,
    });

    // 21-11-2023 Deleted functionality for updating existing wallet
    // @todo once adding existing inactive wallet ask if you want to activate it
    if (!userWallet) {
      const newWallet = new Wallet();
      const number = await getUserWalletTypeCount({
        user: {
          id: user.id,
        },
        type: wallet as WalletEnumType,
      });
      const walletCount = number ? ` #${number + 1}` : '';

      newWallet.name = user.name ? `${user.name}'s ${wallet}${walletCount}` : `${wallet}${walletCount}`;
      newWallet.account = accountId as string;
      newWallet.user = user as User;
      newWallet.type = wallet as WalletEnumType;
      newWallet.protocol = protocol as ProtocolEnumType;

      if (type) {
        newWallet.transactionRole = type as WalletTransactionRoleEnumType;
      }

      await newWallet.save();

      sendGtagEvent(req, 'wallet_connected', { role: user.role });
    }

    // TODO: check if user registered already
    void registerUserByProtocol(protocol, accountId, user.role === RoleEnumType.CONTRACTOR)
      .catch(() => {
        // Something goes wrong or user already registered, ignore for now
      });

    // Send email for invoice sender when contractor connects wallet
    const pendingInvoices = await getMyInvoices({
      where: {
        receiver: {
          id: user.id,
        },
        status: InvoiceStatus.PENDING,
        token: In(getTokensByProtocol(protocol)),
      },
      order: { created_at: 'asc' },
      relations: { sender: true },
    });

    for (const invoice of pendingInvoices) {
      const invoiceLink = generateUrl(`invoice/${invoice.id}`);
      const email = new Email(invoice.sender, invoiceLink, '14');

      invoice.status = InvoiceStatus.READY_TO_PAY;
      invoice.receiver_account_id = accountId;

      await Promise.all([
        invoice.save(),
        createInvoiceChangelog(user, invoice, InvoiceChangelogType.UPDATED, invoice.status),
        email.sendContractorWalletConnected(user),
      ])
        .catch(err => {
          console.error(err);
        });
    }

    res.status(200).json({
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const resendInvitationHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const { user } = res.locals;
    const { email } = req.body;
    const contractor = await getUserByEmail(email);

    if (contractor?.verificationCodeExpires) {
      const currentDate = new Date();

      if (contractor.verificationCodeExpires < currentDate) {
        const { hashedVerificationCode, verificationCode }
          = User.createVerificationCode();
        const redirectUrl = generateUrl(`auth/updateuser/${verificationCode}`);

        contractor.verificationCode = hashedVerificationCode;
        contractor.verificationCodeExpires = addOrSubtractDays(new Date(), 7, true);

        await new Email(contractor, redirectUrl, '3').sendInviteLink(user);

        await contractor.save();

        return res.status(200).json({
          message: 'Invitation sent',
        });
      }

      const hours = Math.floor(
        Math.abs(contractor.verificationCodeExpires.getTime() - currentDate.getTime()) / 36e5,
      );

      return res.status(400).json({
        message: `You can resend the invitation after ${hours} hour${hours > 1 ? 's' : ''}`,
      });
    }

    return res.status(400).json({
      message: 'Invitation might be already accepted',
    });
  } catch (err: any) {
    return res.status(500).json({
      message: 'Something went wrong',
    });
  }
};

export const revokeInvitationHandler = async (
  req: Request,
  res: Response,
) => {
  try {
    const { email } = req.body;
    const contractor = await getUserByEmail(email);

    if (contractor?.verificationCodeExpires && !contractor.name) {
      await contractor.remove();

      return res.status(200).json({
        message: 'Invitation revoked',
      });
    }

    return res.status(400).json({
      message: 'Invitation might be already accepted',
    });
  } catch (err: any) {
    return res.status(500).json({
      message: 'Something went wrong',
    });
  }
};

export const getUserWalletsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    const wallets = await getUserWallets({
      user: {
        id: user.id,
      },
    }, {
      created_at: 'desc',
    });

    res.status(200).json(wallets);
  } catch (err: any) {
    next(err);
  }
};

export const getUserWalletById = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { id } = req.params;

    const wallet = await getUserWallet({
      id,
      user: {
        id: user.id,
      },
    });

    if (wallet) {
      return res.status(200).json({
        wallet,
      });
    }

    res.status(401).json({
      message: 'Wallet not found',
    })
  } catch (err: any) {
    next(err);
  }
};

export const updateUserWallet = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { name, active, type } = req.body;
    const { id } = req.params;

    const wallet = await getUserWallet({
      id,
      user: {
        id: user.id,
      },
    });

    if (wallet) {
      if (active !== undefined) {
        wallet.isActive = Boolean(active);
      }

      if (name) {
        wallet.name = name;
      }

      if (type !== undefined && Object.values(WalletTransactionRoleEnumType).includes(type))

      wallet.transactionRole = type;

      await wallet.save();

      return res.status(200).json({
        wallet,
        message: 'Wallet updated',
      });
    }

    res.status(401).json({
      message: 'Wallet not found',
    })
  } catch (err: any) {
    next(err);
  }
};

export const deleteUserWallet = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { id } = req.params;

    const wallet = await getUserWallet({
      id,
      user: {
        id: user.id,
      },
    });

    if (wallet) {
      if (user.account_id && user.account_id === wallet.account) {
        user.account_id = null;

        await user.save()
      }

      await wallet.remove();

      return res.status(200).json({
        message: 'Wallet deleted',
      });
    }

    res.status(401).json({
      message: 'Wallet not found',
    })
  } catch (err: any) {
    next(err);
  }
};
