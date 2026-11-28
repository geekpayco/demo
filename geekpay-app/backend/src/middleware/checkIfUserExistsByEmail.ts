import { type NextFunction, type Request, type Response } from 'express';
import type User from '../entities/user.entity';
import {
  getUserByEmail,
} from '../services/user.service';

export const checkIfUserExistsByEmail = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await getUserByEmail(req.body.email);
    if (!user) {
      return res.status(400).json({
        message: 'User doesn\'t exist or wrong email',
      });
    }

    res.locals.user = user;
    next();
  } catch (err: any) {
    next(err);
  }
};

export const checkIfUserExistsByEmailAndThrowErrorIfExist = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user: User | null = await getUserByEmail(req.body.email);
    if (user) {
      return res.status(400).json({
        message: 'User already exists',
      });
    }

    res.locals.user = user;
    next();
  } catch (err: any) {
    next(err);
  }
};
