import { type NextFunction, type Request, type Response } from 'express';

export const requireUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    if (!user) {
      return res.status(400).json({
        message: 'Session has expired or user doesn\'t exist',
      });
    }

    next();
  } catch (err: any) {
    next(err);
  }
};
