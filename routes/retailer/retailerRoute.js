import { Router } from "express";
import {
  retailer_login,
  retailer_logout,
  sent_retailer_reset_otp,
  verify_retailer_reset_otp,
  reset_retailer_password,
} from "../../controllers/retailer/auth.js";
import {
  get_retailer_profile,
  change_retailer_password,
  sent_retailer_email_otp,
  verify_retailer_email_otp,
  sent_retailer_phone_otp,
  verify_retailer_phone_otp,
} from "../../controllers/retailer/auth.js";
import {
  change_retailer_email,
  create_retailer_update_request,
  list_retailer_update_requests,
  view_retailer_update_request,
} from "../../controllers/retailer/profile_update_requests.js";
import { retailer_account_protector, retailer_route_protector } from "../../middlewares/route_protector.js";

import {
  list_retailer_transactions,
  get_retailer_transaction,
} from "../../controllers/retailer/transactions.js";

import {
  get_retailer_retailer_wallet,
  list_retailer_retailer_wallet_ledger,
} from "../../controllers/retailer/wallets.js";

import {
  list_retailer_retailer_commission_history,
  list_retailer_retailer_commission_slabs,
} from "../../controllers/retailer/commissions.js";

import {
  list_operators,
  list_circles,
  list_plans,
} from "../../controllers/shared/catalog.js";

import { create_retailer_transaction } from "../../controllers/retailer/create_transaction.js";

import {
  list_faqs,
  list_privacy_policies,
  list_company_details,
  list_team_contacts,
  list_developer_details,
} from "../../controllers/shared/content.js";

const router = Router();

router.post("/login", retailer_login);
router.post("/logout", retailer_logout);
router.post("/forgot-password", sent_retailer_reset_otp);
router.post("/verify-reset-otp", verify_retailer_reset_otp);
router.post("/reset-password", reset_retailer_password);

router.post("/transactions", retailer_route_protector, create_retailer_transaction);
router.get("/transactions", retailer_route_protector, list_retailer_transactions);
router.get("/transactions/:id", retailer_route_protector, get_retailer_transaction);

router.get("/wallet", retailer_route_protector, get_retailer_retailer_wallet);
router.get("/wallet/ledger", retailer_route_protector, list_retailer_retailer_wallet_ledger);

router.get("/commissions/history", retailer_route_protector, list_retailer_retailer_commission_history);
router.get("/commissions", retailer_route_protector, list_retailer_retailer_commission_slabs);

router.get("/operators", retailer_account_protector, list_operators);
router.get("/circles", retailer_account_protector, list_circles);
router.get("/plans", retailer_account_protector, list_plans);

router.get("/faqs", retailer_route_protector, list_faqs);
router.get("/privacy-policies", retailer_route_protector, list_privacy_policies);
router.get("/company-details", retailer_route_protector, list_company_details);
router.get("/team-contacts", retailer_route_protector, list_team_contacts);
router.get("/developer-details", retailer_route_protector, list_developer_details);

router.use(retailer_account_protector);
router.get("/profile", get_retailer_profile);
router.post("/password", change_retailer_password);
router.post("/change-email", change_retailer_email);
router.post("/send-email-otp", sent_retailer_email_otp);
router.post("/verify-email-otp", verify_retailer_email_otp);
router.post("/send-phone-otp", sent_retailer_phone_otp);
router.post("/verify-phone-otp", verify_retailer_phone_otp);
router.post("/profile-update-requests", create_retailer_update_request);
router.get("/profile-update-requests", list_retailer_update_requests);
router.get("/profile-update-requests/:id", view_retailer_update_request);

export default router;
