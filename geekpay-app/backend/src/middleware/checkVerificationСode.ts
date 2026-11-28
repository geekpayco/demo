import { getUser } from '../services/user.service';
import { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';

export const requireByVerificationCode = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    res.locals.user = null;

    if (req.body?.verificationCode) {
      const verificationCode = crypto
        .createHash('sha256')
        .update(req.body.verificationCode)
        .digest('hex');

      res.locals.user = await getUser({ verificationCode });
    }

    next();
  } catch (err: any) {
    next(err);
  }
};

export const checkVerificationCode = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const verificationCode = crypto
      .createHash('sha256')
      .update(req.body.verificationCode)
      .digest('hex');

    const user = await getUser({ verificationCode });
    if (!user) {
      return res.status(400).json({
        message: 'Verification code is invalid or has expired',
      });
    }

    res.locals.user = user;
    next();
  } catch (err: any) {
    next(err);
  }
};
