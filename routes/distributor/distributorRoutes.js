import { Router } from "express";
import {
  distributor_login,
  distributor_logout,
  sent_distributor_reset_otp,
  verify_distributor_reset_otp,
  reset_distributor_password,
} from "../../controllers/distributor/auth.js";
import {
  get_distributor_profile,
  change_distributor_password,
  sent_distributor_email_otp,
  verify_distributor_email_otp,
  sent_distributor_phone_otp,
  verify_distributor_phone_otp,
} from "../../controllers/distributor/auth.js";
import {
  change_distributor_email,
  create_distributor_update_request,
  list_distributor_update_requests,
  view_distributor_update_request,
  cancel_distributor_update_request,
} from "../../controllers/distributor/update.js";
import {
  list_retailer_update_requests_for_review,
  view_retailer_update_request_for_review,
  approve_retailer_update_request,
  reject_retailer_update_request,
} from "../../controllers/retailer/profile_update_requests.js";
import { distributor_account_protector, distributor_route_protector } from "../../middlewares/route_protector.js";

import {
  list_distributor_transactions,
  get_distributor_transaction,
} from "../../controllers/distributor/transactions.js";

import {
  get_distributor_distributor_wallet,
  list_distributor_distributor_wallet_ledger,
  get_distributor_retailer_wallet,
  list_distributor_retailer_wallet_ledger,
} from "../../controllers/distributor/wallets.js";

import {
  list_distributor_distributor_commission_history,
  list_distributor_commission_slabs,
  list_distributor_retailer_commission_history,
  list_retailer_commission_slabs,
} from "../../controllers/distributor/commissions.js";

import {
  list_operators,
  list_circles,
  list_plans,
} from "../../controllers/shared/catalog.js";

import {
  create_retailer,
  update_retailer_status,
  list_retailers,
  get_retailer,
} from "../../controllers/distributor/retailers.js";

import {
  list_faqs,
  list_privacy_policies,
  list_company_details,
  list_team_contacts,
  list_developer_details,
} from "../../controllers/shared/content.js";

import {
  list_distributor_bank_accounts,
  get_distributor_bank_account,
  list_distributor_withdrawals,
  create_distributor_withdrawal,
  get_distributor_withdrawal,
} from "../../controllers/distributor/withdrawals.js";

import { create_distributor_bank_account } from "../../controllers/distributor/create_bank_account.js";

const router = Router();

router.post("/login", distributor_login);
router.post("/logout", distributor_logout);
router.post("/forgot-password", sent_distributor_reset_otp);
router.post("/verify-reset-otp", verify_distributor_reset_otp);
router.post("/reset-password", reset_distributor_password);

router.post("/retailers", distributor_route_protector, create_retailer);
router.patch(
  "/retailers/:id/status",
  distributor_route_protector,
  update_retailer_status,
);

router.use("/retailer-update-requests", distributor_route_protector);
router.get("/retailer-update-requests", list_retailer_update_requests_for_review);
router.get("/retailer-update-requests/:id", view_retailer_update_request_for_review);
router.patch("/retailer-update-requests/:id/approve", approve_retailer_update_request);
router.patch("/retailer-update-requests/:id/reject", reject_retailer_update_request);

router.get("/transactions", distributor_route_protector, list_distributor_transactions);
router.get("/transactions/:id", distributor_route_protector, get_distributor_transaction);

router.get("/wallet", distributor_route_protector, get_distributor_distributor_wallet);
router.get("/wallet/ledger", distributor_route_protector, list_distributor_distributor_wallet_ledger);
router.get("/retailers/:id/wallet", distributor_route_protector, get_distributor_retailer_wallet);
router.get("/retailers/:id/wallet/ledger", distributor_route_protector, list_distributor_retailer_wallet_ledger);

router.get("/commissions/history", distributor_route_protector, list_distributor_distributor_commission_history);
router.get("/commissions", distributor_route_protector, list_distributor_commission_slabs);
router.get("/retailers/:id/commissions/history", distributor_route_protector, list_distributor_retailer_commission_history);
router.get("/retailers/:id/commissions", distributor_route_protector, list_retailer_commission_slabs);

router.get("/operators", distributor_account_protector, list_operators);
router.get("/circles", distributor_account_protector, list_circles);
router.get("/plans", distributor_account_protector, list_plans);

router.get("/retailers", distributor_route_protector, list_retailers);
router.get("/retailers/:id", distributor_route_protector, get_retailer);

router.get("/faqs", distributor_route_protector, list_faqs);
router.get("/privacy-policies", distributor_route_protector, list_privacy_policies);
router.get("/company-details", distributor_route_protector, list_company_details);
router.get("/team-contacts", distributor_route_protector, list_team_contacts);
router.get("/developer-details", distributor_route_protector, list_developer_details);

router.post("/bank-accounts", distributor_route_protector, create_distributor_bank_account);
router.get("/bank-accounts", distributor_route_protector, list_distributor_bank_accounts);
router.get("/bank-accounts/:id", distributor_route_protector, get_distributor_bank_account);
router.get("/withdrawals", distributor_route_protector, list_distributor_withdrawals);
router.post("/withdrawals", distributor_route_protector, create_distributor_withdrawal);
router.get("/withdrawals/:id", distributor_route_protector, get_distributor_withdrawal);

router.use(distributor_account_protector);
router.get("/profile", get_distributor_profile);
router.post("/password", change_distributor_password);
router.post("/change-email", change_distributor_email);
router.post("/send-email-otp", sent_distributor_email_otp);
router.post("/verify-email-otp", verify_distributor_email_otp);
router.post("/send-phone-otp", sent_distributor_phone_otp);
router.post("/verify-phone-otp", verify_distributor_phone_otp);
router.post("/profile-update-requests", create_distributor_update_request);
router.get("/profile-update-requests", list_distributor_update_requests);
router.get("/profile-update-requests/:id", view_distributor_update_request);

router.patch("/profile-update-requests/:id/cancel", cancel_distributor_update_request);

export default router;
