import { type NextFunction, type Request, type Response } from 'express';
import { type SubscriptionItemEnumType } from '../entities/model.entity';
import { hasCurrentSubscriptionItem } from '../services/user.service';

export const requireSubscription = (
  subscriptionItem: SubscriptionItemEnumType,
) => (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const isAllowed = hasCurrentSubscriptionItem(user, subscriptionItem);

    if (isAllowed) {
      next();

      return;
    }

    return res.status(403).json({
      message: 'Action not allowed',
    });
  } catch (err: any) {
    next(err);
  }
};
