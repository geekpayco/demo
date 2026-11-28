import express from 'express';
import { filterInvoicesSchema } from '../schemas/invoice.schema';
import {
	getUserHandler,
	inviteUserHandler,
	getMyUsersHandler,
	getMyUserHandler,
	updateTeamProfileHandler,
	discardWelcomeStepsHandler,
	getMyInvoicesHandler,
	updateUserAccountIdHandler,
	resendInvitationHandler,
	updateProfileHandler,
	revokeInvitationHandler,
	changePasswordHandler,
	getMyInvoiceReports,
	joinUserHandler,
	nearWalletHandler,
	deleteAvatarHandler,
	uploadAvatarHandler,
	uploadTeamLogoHandler,
	inviteTeamMemberHandler,
	getMyTeamMembersHandler,
	triggerTeamMemberRoleHandler,
	deleteTeamLogoHandler,
	getMyTeamDefaultApproversHandler,
	updateTeamApprovalSettingsHandler,
	updateTeamSubscriptionHandler,
	getMyInvoicesReadyToPayHandler,
	deleteMyUserHandler,
	deleteTeamMemberHandler,
	updateTeamHandler,
	createTeamHandler,
	getUserWalletsHandler, getUserWalletById,
	updateUserWallet, deleteUserWallet,
} from '../controllers/user.controller';
import { deserializeUser } from '../middleware/deserializeUser';
import { requireUser } from '../middleware/requireUser';
import { validate } from '../middleware/validate';
import {
	inviteUserSchema,
	updateUserInfo,
	updateUserAccountId,
	updateUserProfile,
	changePasswordSchema,
	revokeResendInviteSchema,
	joinUserSchema,
	nearWalletSchema,
	triggerTeamMemberRole,
	updateTeamSubscription,
	requireIdSchema, updateWallet,
} from '../schemas/user.schema';
import { requireTeamOwnerOrAdmin } from '../middleware/requireTeamOwnerOrAdmin';
import { requireSubscription } from '../middleware/requireSubscription';
import { SubscriptionItemEnumType } from '../entities/model.entity';

const router = express.Router();

router.use(deserializeUser, requireUser);
// Get logged used
router.get('/get-user', getUserHandler);
// Get related users
router.get('/get-my-users', getMyUsersHandler);
// Get related team members
router.get('/get-my-members', getMyTeamMembersHandler);
// Get related team default approvers
router.get('/get-my-team-default-approvers', requireSubscription(SubscriptionItemEnumType.APPROVALS), getMyTeamDefaultApproversHandler);
// Get related user
router.get('/get-my-user/:id', getMyUserHandler);
// Delete related user
router.post('/delete-my-user', validate(requireIdSchema), deleteMyUserHandler);
// Delete related team member
router.post('/delete-team-member', validate(requireIdSchema), requireTeamOwnerOrAdmin, deleteTeamMemberHandler);
// Get my invoices
router.post('/get-my-invoices', validate(filterInvoicesSchema), getMyInvoicesHandler);
// Get my invoices ready to pay
router.post('/get-my-invoices-ready-to-pay', getMyInvoicesReadyToPayHandler);
// Get my invoice reports
router.post('/get-my-invoice-reports', validate(filterInvoicesSchema), getMyInvoiceReports);
// Join user by invite
router.post('/join', validate(joinUserSchema), joinUserHandler);
// Near wallet connection
router.post('/connect-near-wallet', validate(nearWalletSchema), nearWalletHandler);
// Invite users
router.post('/invite', validate(inviteUserSchema), inviteUserHandler);
// Invite team members
router.post('/invite-members', validate(inviteUserSchema), requireTeamOwnerOrAdmin, requireSubscription(SubscriptionItemEnumType.MEMBERS), inviteTeamMemberHandler);
// Resend invite
router.post('/resend-invite', validate(revokeResendInviteSchema), resendInvitationHandler);
// Revoke invite
router.post('/revoke-invite', validate(revokeResendInviteSchema), revokeInvitationHandler);
// Update team profile
router.post('/update-team-profile', validate(updateUserInfo), requireTeamOwnerOrAdmin, updateTeamProfileHandler);
// Create new team
router.post('/create-team', validate(updateUserInfo), createTeamHandler);
// Update team approval settings
router.post('/update-team-approval-settings', requireTeamOwnerOrAdmin, requireSubscription(SubscriptionItemEnumType.APPROVALS), updateTeamApprovalSettingsHandler);
// Update team subscription
router.post('/update-team-subscription', validate(updateTeamSubscription), requireTeamOwnerOrAdmin, updateTeamSubscriptionHandler);
// Update profile
router.post('/update-profile', validate(updateUserProfile), updateProfileHandler);
// Update team
router.post('/update-team', validate(requireIdSchema), updateTeamHandler);
// Delete user avatar
router.post('/delete-avatar', deleteAvatarHandler);
// Delete team logo
router.post('/delete-team-logo', requireTeamOwnerOrAdmin, deleteTeamLogoHandler);
// Upload user avatar
router.post('/upload-avatar', uploadAvatarHandler);
// Upload team logo
router.post('/upload-team-logo', requireTeamOwnerOrAdmin, uploadTeamLogoHandler);
// Change user account password
router.post('/change-password', validate(changePasswordSchema), changePasswordHandler);
// Update user account
router.post('/update-user-account', validate(updateUserAccountId), updateUserAccountIdHandler);
// Discard welcome steps
router.post('/discard-welcome-steps', discardWelcomeStepsHandler);
// Trigger team member role
router.post('/trigger-team-member-role', validate(triggerTeamMemberRole), requireTeamOwnerOrAdmin, requireSubscription(SubscriptionItemEnumType.MEMBERS), triggerTeamMemberRoleHandler);
// Get wallets for user
router.get('/get-wallets', getUserWalletsHandler);
// Get wallet for user
router.get('/get-wallet/:id', getUserWalletById);
// Update wallet for user
router.post('/update-wallet/:id', validate(updateWallet), updateUserWallet);
// Delete wallet for user
router.post('/delete-wallet/:id', deleteUserWallet);

export default router;
