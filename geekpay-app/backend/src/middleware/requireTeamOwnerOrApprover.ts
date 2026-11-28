import { type NextFunction, type Request, type Response } from 'express';
import { TeamRoleEnumType } from '../entities/model.entity';
import { hasUserTeamRoles } from '../services/user.service';

export const requireTeamOwnerOrApprover = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const isAllowed = await hasUserTeamRoles(user, [TeamRoleEnumType.TEAM_OWNER, TeamRoleEnumType.TEAM_APPROVER]);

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
