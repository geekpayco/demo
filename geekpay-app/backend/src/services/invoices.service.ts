import {
  InvoiceChangelogType,
  InvoicePaymentMethodEnumType,
  InvoiceReviewStatus,
  InvoiceStatus,
  RoleEnumType,
  TeamRoleEnumType,
  type WalletAccountBalanceToken,
} from '../entities/model.entity';
import { AppDataSource } from '../utils/data-source';
import { type InvoiceInput } from '../types/input/invoice';
import Invoice from '../entities/invoice.entity';
import Tag from '../entities/tag.entity';
import type User from '../entities/user.entity';
import InvoiceReview from '../entities/invoice-review.entity';

import { type FindOptionsWhere, In } from 'typeorm';
import type Team from '../entities/team.entity';
import { getTeamRoles, getUserWallet, hasUserTeamRoles } from './user.service';
import InvoiceChangelog from '../entities/invoice-changelog.entity';
import { ERC20Protocols, getProtocolByToken } from '../utils/helpers';
import Document from '../entities/document.entity';

const invoiceRepository = AppDataSource.getRepository(Invoice);
const invoiceReviewRepository = AppDataSource.getRepository(InvoiceReview);
const invoiceChangelogRepository = AppDataSource.getRepository(InvoiceChangelog);
const invoiceDocumentRepository = AppDataSource.getRepository(Document);
const tagRepository = AppDataSource.getRepository(Tag);

export const createInvoice = async (invoice: InvoiceInput, author: string): Promise<Invoice> => {
  const invoicesCount = await countInvoicesBy({
    sender: { id: invoice.sender.id },
  });
  const nextInvoiceId = invoicesCount + 1;
  const receiverAccountId = await findInvoiceReceiverAccount(invoice as any)

  return AppDataSource.manager.save(
    AppDataSource.manager.create(Invoice, {
      sender: invoice.sender,
      receiver: invoice.receiver,
      team: invoice?.team ?? undefined,
      tokens: invoice.tokens,
      comment: invoice.comment ? invoice.comment : '',
      status: invoice.status as InvoiceStatus,
      token: invoice.token as WalletAccountBalanceToken,
      payment_method: invoice.payment_method ?? InvoicePaymentMethodEnumType.SMART_CONTRACT,
      total_amount: invoice.total_amount ? invoice.total_amount : 0,
      invoice_id: nextInvoiceId,
      custom_invoice_id: invoice.custom_invoice_id ? invoice.custom_invoice_id : null,
      receiver_account_id: receiverAccountId,
      tags: invoice?.tags,
      author,
    }),
  );
};

export const createInvoiceChangelog = async (
  user: User,
  invoice: Invoice,
  type: InvoiceChangelogType,
  status: InvoiceStatus,
  reviewStatus: InvoiceReviewStatus | null = null,
  comment: string | null = null,
): Promise<InvoiceChangelog> => AppDataSource.manager.save(
  AppDataSource.manager.create(InvoiceChangelog, {
    user,
    invoice,
    type,
    status,
    reviewStatus,
    comment,
  }),
);

export const findInvoice = async (query: any) => invoiceRepository.findOne(query);
export const findInvoices = async (query: any) => invoiceRepository.find(query);
export const countInvoicesBy = async (where: FindOptionsWhere<Invoice> = {}) => invoiceRepository.countBy(where);

export const findInvoiceReview = async (where: any) => invoiceReviewRepository.findOneBy(where);
export const getInvoiceApprovalsCount = async (where: any) => invoiceReviewRepository.countBy(where);
export const findInvoiceReviewsBy = async (where: any) => invoiceReviewRepository.findBy(where);
export const findInvoiceReviews = async (query: any) => invoiceReviewRepository.find(query);
export const findInvoiceReviewsCount = async (where: any) => invoiceReviewRepository.countBy(where);
export const findInvoiceChangelogs = async (query: any) => invoiceChangelogRepository.find(query);

export const findTag = async (query: any) => tagRepository.findOne(query);

export const findInvoiceDocument = async (query: any) => invoiceDocumentRepository.findOne(query);

export const findTagByTitle = async (title: string, user: User) => {
  const qb = tagRepository.createQueryBuilder('tag')
    .where('tag.title = :title', {
      title,
    });

  if (user.team) {
    qb.andWhere('tag.team = :teamId', {
      teamId: user.team.id,
    });
  } else {
    qb.andWhere('tag.user = :userId and tag.team is NULL', {
      userId: user.id,
    });
  }

  return qb.getOne();
};

export const findTagsByTitle = async (title: string, user: User) => {
  const qb = tagRepository.createQueryBuilder('tag')
    .where('tag.title like :title', {
      title: `%${title}%`,
    });

  if (user.team) {
    qb.andWhere('tag.team = :teamId', {
      teamId: user.team.id,
    });
  } else {
    qb.andWhere('tag.user = :userId and tag.team is NULL', {
      userId: user.id,
    });
  }

  return qb
    .orderBy({ 'tag.created_at': 'DESC' })
    .limit(5)
    .getMany();
};

export const findInvoicesByTagIds = async (ids: string[]) => {
  const tags = await tagRepository.find({
    where: {
      id: In(ids),
    },
    relations: {
      invoices: true,
    },
  });

  const invoiceIds = [];
  for (const tag of tags) {
    if (tag.invoices?.length) {
      invoiceIds.push(
        ...tag.invoices.map(invoice => invoice.id),
      );
    }
  }

  return invoiceIds;
};

export const findTransactionsByInvoiceIds = async (ids: string[], userField: string, userId: string) => {
  const invoices = await invoiceRepository.find({
    where: {
      id: In(ids),
      [userField]: {
        id: userId,
      },
    },
    relations: {
      transactions: true,
    },
  });

  const transactionIds = [];
  for (const invoice of invoices) {
    if (invoice.transactions?.length) {
      transactionIds.push(
        ...invoice.transactions.map(transaction => transaction.id),
      );
    }
  }

  return transactionIds;
};

export const addTagRelation = async (tagId: string, invoice: Invoice): Promise<Tag> => {
  const tag = await findTag({
    where: {
      id: tagId,
    },
    relations: {
      invoices: true,
    },
  });

  if (!tag) {
    throw new Error('Tag not found');
  }

  if (tag.invoices?.length) {
    tag.invoices.push(invoice);
  } else {
    tag.invoices = [invoice];
  }

  await AppDataSource.manager.save(tag);

  return tag;
};

export const removeTagRelation = async (tagId: string, invoice: Invoice) => {
  const tag = await findTag({
    where: {
      id: tagId,
    },
    relations: {
      invoices: true,
    },
  });

  if (!tag) {
    throw new Error('Tag not found');
  }

  if (tag.invoices?.length) {
    tag.invoices = tag.invoices.filter(({ id }) => id !== invoice.id);
  }

  if (tag.invoices?.length) {
    await AppDataSource.manager.save(tag);
  } else {
    await AppDataSource.manager.remove(tag);
  }
};

export const createTag = async (user: User, invoice: Invoice, title: string): Promise<Tag> => {
  let tag = await findTagByTitle(title, user);

  if (!tag) {
    tag = await AppDataSource.manager.save(
      AppDataSource.manager.create(Tag, {
        title,
        user,
        team: user?.team,
      }),
    );
  }

  await addTagRelation(tag.id, invoice);

  return tag;
};

export const getInvoiceSearchParams = (user: User) => {
  if (user.role === RoleEnumType.CONTRACTOR) {
    return {
      receiver: {
        id: user.id,
      },
    };
  }

  // A company user only ever sees their own team's invoices, so with no team they see
  // none — In([]) matches nothing. This previously passed the raw `user.team?.id`, and an
  // undefined id made TypeORM drop the team filter entirely, returning every invoice in
  // the database. users.teamId is nullable with ON DELETE SET NULL, so a company user
  // whose team is removed lands in exactly that state.
  return {
    team: {
      id: user.team?.id ?? In([]),
    },
  };
};

export const createInvoiceDefaultReviewers = async (user: User, invoice: Invoice, team: Team) => {
  const teamRoles = await getTeamRoles(
    [TeamRoleEnumType.TEAM_APPROVER, TeamRoleEnumType.TEAM_OWNER],
    null,
    team.id,
    true,
  );

  for (const teamRole of teamRoles) {
    if (teamRole.user.id === user.id) {
      continue;
    }

    const invoiceReview = new InvoiceReview();

    invoiceReview.invoice = invoice;
    invoiceReview.reviewer = teamRole.user;

    await invoiceReview.save();
  }
};

export const isInvoiceApproved = async (invoiceId: string, team: Team | undefined) => {
  const approvalsCount = await getInvoiceApprovalsCount({
    invoice: {
      id: invoiceId,
    },
    status: InvoiceReviewStatus.APPROVED,
  });
  const rejectsCount = await getInvoiceApprovalsCount({
    invoice: {
      id: invoiceId,
    },
    status: InvoiceReviewStatus.REJECTED,
  });

  return approvalsCount >= (team?.approvalsRequired ?? 0) && rejectsCount === 0;
};

export const getUserInvoiceReview = async (invoice: Invoice, user: User) => {
  if (invoice.status === InvoiceStatus.IN_REVIEW) {
    const invoiceReview = await findInvoiceReview({
      invoice: {
        id: invoice.id,
      },
      reviewer: {
        id: user.id,
      },
      status: In([InvoiceReviewStatus.APPROVED, InvoiceReviewStatus.REJECTED]),
    });

    return {
      isApproved: Boolean(invoiceReview && invoiceReview.status === InvoiceReviewStatus.APPROVED),
      isRejected: Boolean(invoiceReview && invoiceReview.status === InvoiceReviewStatus.REJECTED),
    };
  }

  return undefined;
};

export const getInvoicesUserReviews = async (invoiceIds: string[], user: User) => {
  if (!invoiceIds.length) {
    return undefined;
  }

  const invoiceReviews = await findInvoiceReviews({
    where: {
      invoice: {
        id: In(invoiceIds),
      },
      reviewer: {
        id: user.id,
      },
      status: In([InvoiceReviewStatus.APPROVED, InvoiceReviewStatus.REJECTED]),
    },
    relations: {
      invoice: true,
    },
  });

  if (invoiceReviews.length) {
    return {
      approvedIds: invoiceReviews
        .filter(invoiceReview => invoiceReview.status === InvoiceReviewStatus.APPROVED)
        .map(invoiceReview => invoiceReview.invoice.id),
      rejectedIds: invoiceReviews
        .filter(invoiceReview => invoiceReview.status === InvoiceReviewStatus.REJECTED)
        .map(invoiceReview => invoiceReview.invoice.id),
    };
  }

  return undefined;
};

export const getInvoicesUserReviewsCount = async (user: User) => findInvoiceReviewsCount({
  reviewer: {
    id: user.id,
  },
  status: In([InvoiceReviewStatus.APPROVED, InvoiceReviewStatus.REJECTED]),
  invoice: {
    status: InvoiceStatus.IN_REVIEW,
    archived_for_team: false,
  },
});

export const reviewInvoice = async (invoice: Invoice, user: User, status: InvoiceReviewStatus, comment: string | null = null) => {
  let invoiceReview = await findInvoiceReview({
    invoice: {
      id: invoice.id,
    },
    reviewer: {
      id: user.id,
    },
  });

  if (!invoiceReview) {
    invoiceReview = new InvoiceReview();

    invoiceReview.invoice = invoice;
    invoiceReview.reviewer = user;
  }

  invoiceReview.status = status;
  invoiceReview.comment = comment ?? null;

  await invoiceReview.save();
  await createInvoiceChangelog(
    user,
    invoice,
    InvoiceChangelogType.REVIEWED,
    invoice.status,
    invoiceReview.status,
    invoiceReview.comment,
  );

  if (await isInvoiceApproved(invoice.id, user.team)) {
    const receiverAccountId = await findInvoiceReceiverAccount(invoice);

    if (receiverAccountId) {
      invoice.receiver_account_id = receiverAccountId;
    }

    invoice.status = receiverAccountId
      ? InvoiceStatus.READY_TO_PAY
      : InvoiceStatus.PENDING;

    await invoice.save();
    await createInvoiceChangelog(user, invoice, InvoiceChangelogType.UPDATED, invoice.status);
  }
};

export const isTagRelated = (tag: Tag, user: User) => {
  if (user.team) {
    return tag.team?.id === user.team.id;
  }

  return tag.user.id === user.id;
};

export const findInvoiceReceiverAccount = async (invoice: Invoice): Promise<string | null> => {
  const protocol = getProtocolByToken(invoice.token);

  const receiverWallet = await getUserWallet({
    user: {
      id: invoice.receiver.id,
    },
    protocol: ERC20Protocols.includes(protocol)
      ? In(ERC20Protocols)
      : protocol,
    isActive: true,
  }, {
    created_at: 'desc',
  });

  if (receiverWallet) {
    return receiverWallet.account;
  }

  if (invoice.receiver.protocol === protocol && invoice.receiver.account_id) {
    return invoice.receiver.account_id;
  }

  return null;
};

export const isInvoiceEditable = async (
  invoice: Invoice,
  user: User,
) => [
  InvoiceStatus.DRAFT,
  InvoiceStatus.PENDING,
  InvoiceStatus.READY_TO_PAY,
  InvoiceStatus.IN_REVIEW,
].includes(invoice.status)
  && !invoice.created_on_blockchain
  && (invoice.author === user.id
    || (invoice.receiver?.id !== invoice.author
      // eslint-disable-next-line no-return-await
      && (await hasUserTeamRoles(user, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_ADMIN]))
    ));
