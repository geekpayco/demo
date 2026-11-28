import { type NextFunction, type Request, type Response } from 'express';
import { getUserById } from '../services/user.service';
import { verifyJwt } from '../utils/jwt';

export const deserializeUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    let access_token = '';
    if (req.headers.authorization?.startsWith('Bearer')) {
      access_token = req.headers.authorization.split(' ')[1];
    }

    if (!access_token) {
      return res.status(401).json({
        message: 'You are not logged in',
      });
    }

    // Validate the access token
    const decoded = verifyJwt<{ sub: string }>(
      access_token,
      'accessTokenPublicKey',
    );

    if (!decoded) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid token or user doesn\'t exist',
      });
    }

    // Check if the user still exist
    const user = await getUserById(decoded.sub);

    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid token or session has expired',
      });
    }

    // Add user to res.locals
    res.locals.user = user;

    next();
  } catch (err: any) {
    next(err);
  }
};
