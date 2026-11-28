import express from 'express';
import {
  loginUserHandler,
  registerUserHandler,
  verifyEmailHandler,
  updateUserHandler,
  refreshPasswordHandle,
  updatePasswordHandler,
  generateOtpHandler,
  verifyOtpHandler,
  validateOtpHandler,
  disableOtpHandler,
  ssoHandler,
} from '../controllers/auth.controller';
import { deserializeUser } from '../middleware/deserializeUser';
import { requireUser } from '../middleware/requireUser';
import { validate } from '../middleware/validate';
import { requireByVerificationCode, checkVerificationCode } from '../middleware/checkVerificationСode';
import {
  createUserSchema,
  loginUserSchema,
  verifyEmailSchema,
  refreshPasswordSchema,
  updatePasswordSchema,
  ssoSchema,
} from '../schemas/user.schema';
import { checkIfUserExistsByEmail, checkIfUserExistsByEmailAndThrowErrorIfExist } from '../middleware/checkIfUserExistsByEmail';

const router = express.Router();

// Register user
router.post('/register', validate(createUserSchema), checkIfUserExistsByEmailAndThrowErrorIfExist, registerUserHandler);

// Login user
router.post('/login', validate(loginUserSchema), loginUserHandler);

// Single sign on
router.post('/sso', validate(ssoSchema), requireByVerificationCode, ssoHandler);

// Get change password link
router.post('/forgot-password', validate(refreshPasswordSchema), checkIfUserExistsByEmail, refreshPasswordHandle);

// Change user password
router.post('/change-password', validate(updatePasswordSchema), checkVerificationCode, updatePasswordHandler);

// Verify Email Address
router.get(
  '/verifyemail/:verificationCode',
  validate(verifyEmailSchema),
  verifyEmailHandler,
);

// Update contractor
router.post('/update-contractor', requireByVerificationCode, updateUserHandler); // Middleware to check if verification code is legit, code in body

// OTP 2FA
router.post('/otp/validate', validateOtpHandler); // Validates OTP
router.post('/otp/generate', deserializeUser, requireUser, generateOtpHandler); // Generates OTP
router.post('/otp/verify', deserializeUser, requireUser, verifyOtpHandler); // Verifies OTP
router.post('/otp/disable', deserializeUser, requireUser, disableOtpHandler); // Disable OTP

export default router;
