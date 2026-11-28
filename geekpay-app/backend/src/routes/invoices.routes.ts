import express from 'express';
import {
  createInvoiceHandler,
  updateInvoice,
  getInvoiceHandler,
  deleteInvoiceHandler,
  prepareInvoiceForPaymentHandler,
  approveInvoiceWithdrawalHandler,
  cloneInvoice,
  exportInvoicePdfHandler,
  updateInvoicesReadyToPay,
  searchTagHandler,
  createTagHandler,
  updateTagHandler,
  deleteTagHandler,
  getInvoiceReviewsHandler,
  reviewInvoiceHandler,
  getInvoiceChangelogsHandler,
  archiveInvoice,
  contractorWithdrawReminderHandler,
  getInvoicesForCheckoutHandler,
  uploadDocumentHandler,
  deleteDocumentHandler,
  downloadDocumentHandler,
  updateInvoicesAccount,
} from '../controllers/invoice.controller';
import {
  getIntentsStatusHandler,
  getIntentsTokensHandler,
  requestIntentsQuoteHandler,
  submitIntentsDepositHandler,
} from '../controllers/near-intent.controller';
import { deserializeUser } from '../middleware/deserializeUser';
import { requireUser } from '../middleware/requireUser';
import { validate } from '../middleware/validate';
import {
  invoiceSchema,
  createInvoiceSchema,
  getInvoiceByIdSchema,
  updateInvoiceSchema,
  updateInvoicesReadyToPaySchema,
  updateInvoiceWithdrawalSchema,
  bulkUpdateInvoiceSchema,
  searchTagSchema,
  createTagSchema,
  deleteTagSchema,
  updateTagSchema,
  reviewInvoiceSchema,
  documentSchema,
  updateInvoicesAccountIdSchema,
  intentsQuoteSchema,
  intentsStatusSchema,
  intentsDepositSchema,
} from '../schemas/invoice.schema';
import { requireTeamOwnerOrApprover } from '../middleware/requireTeamOwnerOrApprover';

const router = express.Router();

router.get('/contractor-withdraw-reminder', contractorWithdrawReminderHandler);

router.use(deserializeUser, requireUser);

router.get('/get-invoice/:id', validate(getInvoiceByIdSchema), getInvoiceHandler);

router.get('/get-invoice-reviews/:id', validate(getInvoiceByIdSchema), getInvoiceReviewsHandler);

router.get('/get-invoice-changelogs/:id', validate(getInvoiceByIdSchema), getInvoiceChangelogsHandler);

router.post('/create-invoice', validate(createInvoiceSchema), createInvoiceHandler);

router.post('/update-invoice', validate(updateInvoiceSchema), updateInvoice);

router.post('/update-invoices-ready-to-pay', validate(updateInvoicesReadyToPaySchema), updateInvoicesReadyToPay);

router.post('/update-invoices-account', validate(updateInvoicesAccountIdSchema), updateInvoicesAccount);

router.post('/clone-invoice', validate(bulkUpdateInvoiceSchema), cloneInvoice);

router.post('/archive-invoice', validate(bulkUpdateInvoiceSchema), archiveInvoice);

router.post('/delete-invoice', validate(bulkUpdateInvoiceSchema), deleteInvoiceHandler);

router.post('/get-checkout-invoices', validate(bulkUpdateInvoiceSchema), getInvoicesForCheckoutHandler);

// NEAR Intents - one API set for every intent purpose (invoice payments and user swaps);
// the quote body decides which, see near-intent.controller.ts. The frontend never talks to
// 1Click directly.
router.post('/intents/tokens', getIntentsTokensHandler);

router.post('/intents/quote', validate(intentsQuoteSchema), requestIntentsQuoteHandler);

router.post('/intents/status', validate(intentsStatusSchema), getIntentsStatusHandler);

router.post('/intents/deposit', validate(intentsDepositSchema), submitIntentsDepositHandler);

router.post('/review-invoice', validate(reviewInvoiceSchema), requireTeamOwnerOrApprover, reviewInvoiceHandler);

router.post('/prepare-invoice-for-payment', validate(updateInvoicesReadyToPaySchema), prepareInvoiceForPaymentHandler);

router.post('/approve-invoice-withdrawal', validate(updateInvoiceWithdrawalSchema), approveInvoiceWithdrawalHandler);

router.post('/export-invoice/pdf', validate(invoiceSchema), exportInvoicePdfHandler);

router.post('/tag/search', validate(searchTagSchema), searchTagHandler);

router.post('/tag/create', validate(createTagSchema), createTagHandler);

router.post('/tag/update', validate(updateTagSchema), updateTagHandler);

router.post('/tag/delete', validate(deleteTagSchema), deleteTagHandler);

router.post('/upload-document', uploadDocumentHandler);

router.post('/delete-document', validate(documentSchema), deleteDocumentHandler);

router.post('/download-document', validate(documentSchema), downloadDocumentHandler);

export default router;
