import {
  read_operator_logo,
  read_profile_picture,
} from "../../middlewares/profile_picture.js";
import { Router } from "express";
import { pool } from "../../config/db.js";
import {
  admin_login,
  admin_logout,
  change_admin_email,
  get_admin_profile,
  sent_admin_verify_otp,
  verify_admin_email_otp,
  reset_admin_password,
  sent_admin_reset_otp,
  update_admin,
  update_admin_password,
  verify_admin_reset_otp,
} from "../../controllers/admin/auth.js";
import { admin_route_protector } from "../../middlewares/route_protector.js";

import {
  list_admin_transactions,
  get_admin_transaction,
} from "../../controllers/admin/transactions.js";

import {
  get_admin_distributor_wallet,
  list_admin_distributor_wallet_ledger,
  get_admin_retailer_wallet,
  list_admin_retailer_wallet_ledger,
} from "../../controllers/admin/wallets.js";

import {
  list_admin_distributor_commission_history,
  list_distributor_commission_slabs,
  list_admin_retailer_commission_history,
  list_retailer_commission_slabs,
  create_distributor_commission_slab,
  update_distributor_commission_slab,
  delete_distributor_commission_slab,
  create_retailer_commission_slab,
  update_retailer_commission_slab,
  list_all_distributor_commission_slabs,
  list_all_retailer_commission_slabs,
} from "../../controllers/admin/commissions.js";

import {
  list_admin_operators,
  list_admin_circles,
  list_admin_plans,
  fetch_plans,
} from "../../controllers/admin/catalog.js";

import {
  get_operator,
  get_circle,
  get_plan,
  create_operator,
  update_operator,
  delete_operator,
  create_circle,
  update_circle,
  delete_circle,
  create_plan,
  update_plan,
  delete_plan,
} from "../../controllers/admin/catalog.js";

import {
  list_admin_retailers,
  create_admin_retailer,
  get_admin_retailer,
  update_admin_retailer_status,
  list_admin_retailer_update_requests,
  get_admin_retailer_update_request,
  approve_admin_retailer_update_request,
  reject_admin_retailer_update_request,
} from "../../controllers/admin/retailers.js";

import {
  list_admin_faqs,
  list_admin_privacy_policies,
  list_admin_company_details,
  list_admin_team_contacts,
  list_admin_developer_details,
} from "../../controllers/admin/content.js";

import {
  create_faq,
  update_faq,
  create_privacy_policy,
  update_privacy_policy,
  create_company_details,
  update_company_details,
  create_team_contact,
  update_team_contact,
  create_developer_details,
  update_developer_details,
  delete_faq,
  delete_privacy_policy,
  delete_company_details,
  delete_team_contact,
  delete_developer_details,
} from "../../controllers/admin/content.js";

import {
  list_admin_bank_accounts,
  get_admin_bank_account,
  list_withdrawals,
  get_withdrawal,
  update_withdrawal_status,
  create_distributor,
  update_distributor_status,
  update_bank_account_status,
  list_distributors,
  get_distributor,
  list_distributor_update_requests_for_review,
  view_distributor_update_request_for_review,
  approve_distributor_update_request,
  reject_distributor_update_request,
} from "../../controllers/admin/distributor.js";

const router = Router();

router.post("/login", admin_login);
router.post("/logout", admin_logout);
router.post("/send/otp", sent_admin_reset_otp);
router.post("/verify/otp", verify_admin_reset_otp);
router.post("/reset/password", reset_admin_password);
router.get("/profile", admin_route_protector, get_admin_profile);
router.post("/email/send/otp", admin_route_protector, sent_admin_verify_otp);
router.post("/email/verify/otp", admin_route_protector, verify_admin_email_otp);
router.post(
  "/update/profile",
  admin_route_protector,
  read_profile_picture,
  update_admin,
);
router.post("/update/password", admin_route_protector, update_admin_password);
router.post("/update/email", admin_route_protector, change_admin_email);

router.post(
  "/distributors",
  admin_route_protector,
  read_profile_picture,
  create_distributor,
);
router.patch(
  "/distributors/:id/status",
  admin_route_protector,
  update_distributor_status,
);

const active_admin = async (req, res, next) => {
  const admin = await pool.query(
    `SELECT id FROM admins WHERE id = $1 AND status = 'active'`,
    [req.admin.id],
  );

  if (admin.rowCount === 0) {
    return res
      .status(403)
      .json({ success: false, message: "Permission denied." });
  }

  next();
};

router.use("/distributor-update-requests", admin_route_protector, active_admin);
router.get(
  "/distributor-update-requests",
  list_distributor_update_requests_for_review,
);
router.get(
  "/distributor-update-requests/:id",
  view_distributor_update_request_for_review,
);
router.patch(
  "/distributor-update-requests/:id/approve",
  approve_distributor_update_request,
);
router.patch(
  "/distributor-update-requests/:id/reject",
  reject_distributor_update_request,
);

router.get("/transactions", admin_route_protector, list_admin_transactions);
router.get("/transactions/:id", admin_route_protector, get_admin_transaction);

router.get(
  "/distributors/:id/wallet",
  admin_route_protector,
  get_admin_distributor_wallet,
);
router.get(
  "/distributors/:id/wallet/ledger",
  admin_route_protector,
  list_admin_distributor_wallet_ledger,
);
router.get(
  "/retailers/:id/wallet",
  admin_route_protector,
  get_admin_retailer_wallet,
);
router.get(
  "/retailers/:id/wallet/ledger",
  admin_route_protector,
  list_admin_retailer_wallet_ledger,
);

router.get(
  "/distributors/:id/commissions/history",
  admin_route_protector,
  list_admin_distributor_commission_history,
);
router.get(
  "/distributors/:id/commissions",
  admin_route_protector,
  list_distributor_commission_slabs,
);
router.get(
  "/retailers/:id/commissions/history",
  admin_route_protector,
  list_admin_retailer_commission_history,
);
router.get(
  "/retailers/:id/commissions",
  admin_route_protector,
  list_retailer_commission_slabs,
);

router.get("/operators", admin_route_protector, list_admin_operators);
router.get("/operators/:id", admin_route_protector, get_operator);
router.get("/circles", admin_route_protector, list_admin_circles);
router.get("/circles/:id", admin_route_protector, get_circle);
router.get("/plans", admin_route_protector, list_admin_plans);
router.get("/plans/:id", admin_route_protector, get_plan);

router.get("/distributors", admin_route_protector, list_distributors);
router.get("/distributors/:id", admin_route_protector, get_distributor);
router.get("/retailers", admin_route_protector, list_admin_retailers);
router.post(
  "/retailers",
  admin_route_protector,
  active_admin,
  read_profile_picture,
  create_admin_retailer,
);
router.get("/retailers/:id", admin_route_protector, get_admin_retailer);
router.patch(
  "/retailers/:id/status",
  admin_route_protector,
  active_admin,
  update_admin_retailer_status,
);

router.use("/retailer-update-requests", admin_route_protector, active_admin);
router.get("/retailer-update-requests", list_admin_retailer_update_requests);
router.get("/retailer-update-requests/:id", get_admin_retailer_update_request);
router.patch(
  "/retailer-update-requests/:id/approve",
  approve_admin_retailer_update_request,
);
router.patch(
  "/retailer-update-requests/:id/reject",
  reject_admin_retailer_update_request,
);

router.get("/faqs", admin_route_protector, list_admin_faqs);
router.get(
  "/privacy-policies",
  admin_route_protector,
  list_admin_privacy_policies,
);
router.get(
  "/company-details",
  admin_route_protector,
  list_admin_company_details,
);
router.get("/team-contacts", admin_route_protector, list_admin_team_contacts);
router.get(
  "/developer-details",
  admin_route_protector,
  list_admin_developer_details,
);

router.patch(
  "/bank-accounts/:id/status",
  admin_route_protector,
  active_admin,
  update_bank_account_status,
);
router.get("/bank-accounts", admin_route_protector, list_admin_bank_accounts);
router.get(
  "/bank-accounts/:id",
  admin_route_protector,
  active_admin,
  get_admin_bank_account,
);
router.get(
  "/withdrawals",
  admin_route_protector,
  active_admin,
  list_withdrawals,
);
router.get(
  "/withdrawals/:id",
  admin_route_protector,
  active_admin,
  get_withdrawal,
);
router.patch(
  "/withdrawals/:id/status",
  admin_route_protector,
  update_withdrawal_status,
);

router.get(
  "/distributor-commissions",
  admin_route_protector,
  active_admin,
  list_all_distributor_commission_slabs,
);
router.get(
  "/retailer-commissions",
  admin_route_protector,
  active_admin,
  list_all_retailer_commission_slabs,
);
router.post(
  "/retailers/:id/commissions",
  admin_route_protector,
  active_admin,
  create_retailer_commission_slab,
);
router.patch(
  "/retailers/:id/commissions/:operator_id",
  admin_route_protector,
  active_admin,
  update_retailer_commission_slab,
);

router.post(
  "/distributors/:id/commissions",
  admin_route_protector,
  create_distributor_commission_slab,
);
router.patch(
  "/distributors/:id/commissions/:operator_id",
  admin_route_protector,
  update_distributor_commission_slab,
);
router.delete(
  "/distributors/:id/commissions/:operator_id",
  admin_route_protector,
  delete_distributor_commission_slab,
);

router.post(
  "/operators",
  admin_route_protector,
  read_operator_logo,
  create_operator,
);
router.put(
  "/operators/:id",
  admin_route_protector,
  read_operator_logo,
  update_operator,
);
router.delete("/operators/:id", admin_route_protector, delete_operator);
router.post("/circles", admin_route_protector, create_circle);
router.put("/circles/:id", admin_route_protector, update_circle);
router.delete("/circles/:id", admin_route_protector, delete_circle);
router.post("/plans", admin_route_protector, create_plan);
router.post("/plans/sync", admin_route_protector, fetch_plans);
router.put("/plans/:id", admin_route_protector, update_plan);
router.delete("/plans/:id", admin_route_protector, delete_plan);

router.post("/faqs", admin_route_protector, create_faq);
router.put("/faqs/:id", admin_route_protector, update_faq);
router.delete("/faqs/:id", admin_route_protector, delete_faq);
router.post("/privacy-policies", admin_route_protector, create_privacy_policy);
router.put(
  "/privacy-policies/:id",
  admin_route_protector,
  update_privacy_policy,
);
router.delete(
  "/privacy-policies/:id",
  admin_route_protector,
  delete_privacy_policy,
);
router.post("/company-details", admin_route_protector, create_company_details);
router.put(
  "/company-details/:id",
  admin_route_protector,
  update_company_details,
);
router.delete(
  "/company-details/:id",
  admin_route_protector,
  delete_company_details,
);
router.post(
  "/team-contacts",
  admin_route_protector,
  read_profile_picture,
  create_team_contact,
);
router.put(
  "/team-contacts/:id",
  admin_route_protector,
  read_profile_picture,
  update_team_contact,
);
router.delete("/team-contacts/:id", admin_route_protector, delete_team_contact);
router.post(
  "/developer-details",
  admin_route_protector,
  create_developer_details,
);
router.put(
  "/developer-details/:id",
  admin_route_protector,
  update_developer_details,
);
router.delete(
  "/developer-details/:id",
  admin_route_protector,
  delete_developer_details,
);

export default router;
