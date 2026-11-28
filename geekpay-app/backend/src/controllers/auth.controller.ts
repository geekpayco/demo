import bcrypt from 'bcryptjs';
import config from 'config';
import crypto from 'crypto';
import { type NextFunction, type Request, type Response } from 'express';

import speakeasy from 'speakeasy';
import { PromoCampaignEnumType, RoleEnumType, SubscriptionEnumType } from '../entities/model.entity';
import User from '../entities/user.entity';
import {
  type CreateUserInput,
  type LoginUserInput,
  type SingleSignOnInput,
  type UpdateUserSchema,
  type VerifyEmailInput,
} from '../schemas/user.schema';
import {
  comparePasswords,
  createEmptyTeam,
  createRoleUser,
  getAccessToken,
  getInviterByUserId,
  getUser,
  getUserByEmail,
  getUserByGoogleId,
  getUserByLinkedinId,
} from '../services/user.service';
import Email, { generateUrl } from '../utils/email';
import { addOrSubtractDays, getRequest, sendGtagEvent } from '../utils/helpers';
import { getViewFunctionResult, isAccountValid, sendNearDrop, sendStorageDeposit } from '../utils/protocols/near';
import SlackNotifier from '../services/notifiers/slack-notifier';

type SingleSignOnUserType = {
  id?: string | null;
  name?: string | null;
  surname?: string | null;
  email?: string | null;
  avatar?: string | null;
};

const slackNotifier = new SlackNotifier();

const successMessage = 'Sign up successful. Connect your wallet to receive payments';

export const invalidAccountIdMessage = 'Provided Near account is not valid';

const getSingleSignOnUser = async (provider: string, access_token: string): Promise<SingleSignOnUserType> => {
  if (provider === 'google') {
    const res: any = await getRequest('https://www.googleapis.com/oauth2/v2/userinfo', {
      Authorization: `Bearer ${access_token}`,
    });

    return {
      id: res.id,
      name: res.given_name,
      surname: res.family_name,
      email: res.email,
      avatar: res.picture,
    };
  }

  // Linkedin
  const [res1, res2]: [any, any] = await Promise.all([
    getRequest(`https://api.linkedin.com/v2/me?oauth2_access_token=${access_token}&projection=(id,profilePicture(displayImage~digitalmediaAsset:playableStreams),localizedLastName,localizedFirstName)`),
    getRequest(`https://api.linkedin.com/v2/emailAddress?oauth2_access_token=${access_token}&q=members&projection=(elements*(handle~))`),
  ]);

  let avatar = null;
  try {
    avatar = res1.profilePicture['displayImage~'].elements[0].identifiers[0].identifier;
  } catch (e) {}

  return {
    id: res1.id,
    name: res1.localizedFirstName,
    surname: res1.localizedLastName,
    email: res2?.elements[0]['handle~'].emailAddress,
    avatar,
  };
};

export const nearDrop = async (walletAccount: string) => {
  const nearSigner = config.get<string>('nearSigner');
  const nearContract = config.get<string>('nearContract');

  const nearTokenUSDT = config.get<string>('nearTokenUSDT');
  const nearTokenUSDTT = config.get<string>('nearTokenUSDTT');
  const nearTokenUSDC = config.get<string>('nearTokenUSDC');
  const nearToken = config.get<string>('nearToken');

  if ([nearContract, nearSigner].includes(walletAccount)) {
    return false;
  }

  const isNearAccountValid = await isAccountValid(walletAccount);

  if (!isNearAccountValid) {
    const dropResult = await sendNearDrop(walletAccount);

    if (dropResult === null) {
      return false;
    }
  }

  const [
    storageBalanceUSDT,
    storageBalanceUSDTT,
    storageBalanceUSDC,
    storageBalanceNear,
  ] = await Promise.all([
    getViewFunctionResult(
      'storage_balance_of',
      walletAccount,
      nearTokenUSDT,
    ),
    getViewFunctionResult(
      'storage_balance_of',
      walletAccount,
      nearTokenUSDTT,
    ),
    getViewFunctionResult(
      'storage_balance_of',
      walletAccount,
      nearTokenUSDC,
    ),
    getViewFunctionResult(
      'storage_balance_of',
      walletAccount,
      nearToken,
    ),
  ]);

  await Promise.all([
    storageBalanceUSDT === null ? sendStorageDeposit(walletAccount, nearTokenUSDT) : Promise.resolve(),
    storageBalanceUSDTT === null ? sendStorageDeposit(walletAccount, nearTokenUSDTT) : Promise.resolve(),
    storageBalanceUSDC === null ? sendStorageDeposit(walletAccount, nearTokenUSDC) : Promise.resolve(),
    storageBalanceNear === null ? sendStorageDeposit(walletAccount, nearToken) : Promise.resolve(),
  ]);

  return true;
};

const sendInvitationWasAccepted = async (user: User) => {
  const inviter = await getInviterByUserId(user.id);

  if (inviter?.email) {
    await new Email(inviter, '', '4')
      .sendInvitationWasAccepted();
  }
};

const getSubscriptionFromRequest = (req: Request) =>
  Object.values(SubscriptionEnumType).includes(req.body?.packageType)
    ? req.body?.packageType
    : SubscriptionEnumType.ESCROW

const sendVerificationCode = async (
  res: Response,
  user: User,
) => {
  const { hashedVerificationCode, verificationCode }
    = User.createVerificationCode();
  user.verificationCode = hashedVerificationCode;
  user.verificationCodeExpires = addOrSubtractDays(new Date(), 7, true);

  // Send Verification Email
  const redirectUrl = generateUrl(`auth/verifyemail/${verificationCode}`);

  try {
    await user.save();

    await new Email(user, redirectUrl, '6').sendVerificationCode();

    return res.status(201).json({
      email: user.email,
      message:
        'An email with a verification code has been sent to your email',
    });
  } catch (error) {
    user.verificationCode = null;
    await user.save();

    return res.status(500).json({
      message: 'There was an error sending email',
    });
  }
};

export const updatePasswordHandler = async (
  req: Request,
  res: Response,
  next: NextFunction) => {
  try {
    const { user } = res.locals;
    user.password = await bcrypt.hash(req.body.password, 12);

    if (!user.verified) {
      user.verified = true;
      user.verificationCode = null;

      await new Email(user, '', '1').sendWelcome();
    }

    await user.save();

    return res.status(200).json({
      message: 'Password updated',
    });
  } catch (err: any) {
    next(err);
  }
};

export const refreshPasswordHandle = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;
    const { hashedVerificationCode, verificationCode }
      = User.createVerificationCode();

    user.verificationCode = hashedVerificationCode;
    user.verificationCodeExpires = addOrSubtractDays(new Date(), 7, true);

    await user.save();

    const redirectUrl = generateUrl(`auth/updatePassword/${verificationCode}`);
    try {
      await new Email(user, redirectUrl, '2').sendPasswordResetToken();

      res.status(200).json({
        message: 'Password reset link sent to your email',
      });
    } catch (err) {
      next(err);
    }
  } catch (error) {
    next(error);
  }
};

export const registerUserHandler = async (
  req: Request<CreateUserInput>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { name, password, email, surname, role, protocol, campaign } = req.body;
    const newUser = await createRoleUser({
      name,
      surname,
      email: email.toLowerCase(),
      password,
      protocol,
      role,
      campaign,
    });

    const subscription = getSubscriptionFromRequest(req);

    if (role === RoleEnumType.COMPANY) {
      await createEmptyTeam(newUser, subscription);
    }

    // Slack notification
    void slackNotifier.sendNotification(
      `*${newUser.name} ${newUser.surname}* registered as a *${newUser.role}* using sign up form.
      \nUser Id: *${newUser.id}*
      \nEmail: *${newUser.email}*
      \nSubscription: *${subscription}*`,
    ).catch();

    return await sendVerificationCode(res, newUser);
  } catch (err: any) {
    if (err.code === '23505') {
      return res.status(409).json({
        message: 'Company with that email already exist',
      });
    }

    next(err);
  }
};

export const loginUserHandler = async (
  req: Request<Record<string, unknown>, Record<string, unknown>, LoginUserInput>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, password } = req.body;
    const user = await getUserByEmail(email);

    // Check if user exist
    if (!user) {
      return res.status(400).json({
        message: 'Invalid email or password',
      });
    }

    // Check if user is verified
    if (!user.verified) {
      return res.status(400).json({
        message: 'You are not verified, check your email to verify your account',
      });
    }

    // Check if password is valid
    if (!user.password || !(await comparePasswords(password, user.password))) {
      return res.status(400).json({
        message: 'Invalid email or password',
      });
    }

    // Is OTP required?
    if (user.otp_enabled && user.otp_verified) {
      return res.status(200).json({
        message: 'Provide one-time password from your two-factor authentication app',
        is_otp_required: true,
      });
    }

    // Sign Access and Refresh Tokens
    const accessToken = await getAccessToken(user);

    // Logging in
    return res.status(200).json({
      is_otp_required: false,
      access_token: accessToken,
    });
  } catch (e: any) {
    next(e);
  }
};

export const ssoHandler = async (
  req: Request<SingleSignOnInput>,
  res: Response,
  next: NextFunction,
) => {
  let { user } = res.locals;

  try {
    const {
      access_token,
      provider,
      form_type,
      verificationCode,
      protocol,
      campaign,
    } = req.body;

    const role = form_type === 'contractorSignUp'
      ? RoleEnumType.CONTRACTOR
      : req.body.role;
    const isContractorSignUp = role === RoleEnumType.CONTRACTOR
      && Boolean(verificationCode)
      && form_type === 'contractorSignUp';

    if (isContractorSignUp) {
      if (!user) {
        return res.status(403).json({
          message: 'Verification code is invalid',
        });
      }

      if (Boolean(user.verificationCodeExpires) && user.verificationCodeExpires < new Date()) {
        return res.status(400).json({
          message: 'Verification code expired',
        });
      }
    }

    const ssoUser = await getSingleSignOnUser(provider, access_token);

    if (!ssoUser.id || !ssoUser.email) {
      return res.status(400).json({
        message: 'Email address is required but not returned from provider',
      });
    }

    if (!isContractorSignUp) {
      if (provider === 'google') {
        user = await getUserByGoogleId(ssoUser.id);
      } else {
        user = await getUserByLinkedinId(ssoUser.id);
      }

      if (!user) {
        user = await getUserByEmail(ssoUser.email);
      }
    }

    if (user) {
      user[provider === 'google' ? 'google_id' : 'linkedin_id'] = ssoUser.id;

      if (isContractorSignUp) {
        if (ssoUser.email !== user.email) {
          return res.status(400).json({
            message: 'Email address does not match with the one from provider',
          });
        }

        user.name = ssoUser.name ?? '';
        user.surname = ssoUser.surname ?? '';
        user.avatar = ssoUser.avatar;

        user.verified = true;
        user.verificationCode = null;

        await sendInvitationWasAccepted(user);

        void new Email(user, '', '18')
          .scheduleFollowUpAfterRegistration();
      } else {
        user.verified = true;
        user.verificationCode = null;

        user.name = user.name ?? ssoUser.name ?? '';
        user.surname = user.surname ?? ssoUser.surname ?? '';
        user.avatar = user.avatar ?? ssoUser.avatar;
      }

      await user.save();
    } else {
      user = await createRoleUser({
        name: ssoUser.name ?? '',
        surname: ssoUser.surname ?? '',
        email: ssoUser.email,
        avatar: ssoUser.avatar,
        [provider === 'google' ? 'google_id' : 'linkedin_id']: ssoUser.id,
        verified: true,
        role,
        protocol,
        campaign,
      });

      const subscription = getSubscriptionFromRequest(req);

      if (role === RoleEnumType.COMPANY) {
        await createEmptyTeam(user, subscription);
      }

      void new Email(user, '', '18')
        .scheduleFollowUpAfterRegistration();

      // Slack notification
      void slackNotifier.sendNotification(
        `*${user.name} ${user.surname}* registered as a *${user.role}* using single sign-on.
        \nUser Id: *${user.id}*
        \nEmail: *${user.email}*
        \nSubscription: *${subscription}*`,
      ).catch();

      sendGtagEvent(req, 'sign_up', {
        method: 'sso',
        role: user.role,
        protocol,
        packageType: subscription,
        campaign: campaign ?? PromoCampaignEnumType.NO_CAMPAIGN,
      });
    }

    // Is OTP required?
    if (user.otp_enabled && user.otp_verified) {
      return res.status(200).json({
        message: 'Provide one-time password from your two-factor authentication app',
        is_otp_required: true,
        sso_user_id: ssoUser.id,
        provider,
      });
    }

    // Sign Access and Refresh Tokens
    const accessToken = await getAccessToken(user);

    // Logging in
    return res.status(200).json({
      is_otp_required: false,
      access_token: accessToken,
      message: user.verificationCode ? successMessage : null,
    });
  } catch (e: any) {
    next(e);
  }
};

export const verifyEmailHandler = async (
  req: Request<VerifyEmailInput>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const verificationCode = crypto
      .createHash('sha256')
      .update(req.params.verificationCode)
      .digest('hex');
    const user = await getUser({ verificationCode });

    if (!user) {
      return res.status(400).json({
        message: 'Could not verify email',
      });
    }

    if (user.verificationCodeExpires && user.verificationCodeExpires < new Date()) {
      if (req.query.resend) {
        return await sendVerificationCode(res, user);
      }

      return res.status(200).json({
        message: 'Verification code has been expired',
      });
    }

    user.verified = true;
    user.verificationCode = null;

    await user.save();

    await new Email(user, '', '1').sendWelcome();

    void new Email(user, '', '18')
      .scheduleFollowUpAfterRegistration();

    // Logging in implicitly (todo: possible security issue?)
    const accessToken = await getAccessToken(user);

    return res.status(200).json({
      message: 'Sign up successful',
      access_token: accessToken,
    });
  } catch (err: any) {
    next(err);
  }
};

export const updateUserHandler = async (
  req: Request<UpdateUserSchema>,
  res: Response,
  next: NextFunction,
) => {
  const { user } = res.locals;

  try {
    if (!user) {
      return res.status(403).json({
        message: 'Verification code is invalid',
      });
    }

    if (Boolean(user.verificationCodeExpires) && user.verificationCodeExpires < new Date()) {
      return res.status(400).json({
        message: 'Verification code expired',
      });
    }

    if (user.verified) {
      const accessToken = await getAccessToken(user);

      return res.status(200).json({
        access_token: accessToken,
      });
    }

    const newPassHashed = await bcrypt.hash(req.body.password, 12);

    user.name = req.body.name ? req.body.name : user.name;
    user.name = user.name ?? '';

    user.surname = req.body.surname ? req.body.surname : user.surname;
    user.surname = user.surname ?? '';

    user.password = newPassHashed;
    user.verified = true;
    user.verificationCode = null;

    await user.save();

    await sendInvitationWasAccepted(user);

    void new Email(user, '', '18')
      .scheduleFollowUpAfterRegistration();

    const accessToken = await getAccessToken(user);

    res.status(200).json({
      access_token: accessToken,
    });
  } catch (err: any) {
    next(err);
  }
};

export const generateOtpHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    const { ascii, hex, base32, otpauth_url } = speakeasy.generateSecret({
      issuer: config.get<string>('otpSigner'),
      name: user.email,
      length: 16,
    });

    user.otp_ascii = ascii;
    user.otp_hex = hex;
    user.otp_base32 = base32;
    user.otp_auth_url = otpauth_url;

    await user.save();

    return res.status(200).json({

      data: {
        base32,
        otpauth_url,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const verifyOtpHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { otpToken } = req.body;
    const { user } = res.locals;

    const verified = speakeasy.totp.verify({
      secret: user.otp_base32!,
      encoding: 'base32',
      token: otpToken,
    });

    if (!verified) {
      return res.status(400).json({
        message: 'Token is invalid',
      });
    }

    user.otp_verified = true;
    user.otp_enabled = true;

    await user.save();

    return res.status(200).json({
      type: 'success',
      message: 'Two-factor authentication enabled',
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};

export const validateOtpHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, password, otpToken, provider, ssoUserId } = req.body;
    let user: User | null;

    if (provider && ssoUserId) {
      if (provider === 'google') {
        user = await getUserByGoogleId(ssoUserId);
      } else {
        user = await getUserByLinkedinId(ssoUserId);
      }

      if (!user) {
        return res.status(400).json({
          message: 'User not found by provider ID',
        });
      }
    } else {
      user = await getUserByEmail(email);

      if (!user?.password || !(await comparePasswords(password, user.password))) {
        return res.status(400).json({
          message: 'Invalid email or password',
        });
      }
    }

    const verified = speakeasy.totp.verify({
      secret: user.otp_base32!,
      encoding: 'base32',
      token: otpToken,
      window: 1,
    });

    if (!verified) {
      return res.status(400).json({
        message: 'Token is invalid',
      });
    }

    const accessToken = await getAccessToken(user);

    return res.status(200).json({
      access_token: accessToken,
    });
  } catch (err: any) {
    next(err);
  }
};

export const disableOtpHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { user } = res.locals;

    user.otp_enabled = false;
    user.otp_verified = false;
    user.otp_ascii = null;
    user.otp_hex = null;
    user.otp_base32 = null;
    user.otp_auth_url = null;

    await user.save();

    return res.status(200).json({
      type: 'success',
      message: 'Two-factor authentication disabled',
      data: {
        user,
      },
    });
  } catch (err: any) {
    next(err);
  }
};
