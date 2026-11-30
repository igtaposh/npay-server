import { pool } from "../../config/db.js";

export const list_admin_transactions = async (req, res) => {
  const { distributor_id, retailer_id, status, service, page = "1", limit = "25" } = req.query;

  try {
    if (
      distributor_id !== undefined &&
      (typeof distributor_id !== "string" ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(distributor_id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid distributor ID.",
      });
    }

    if (
      retailer_id !== undefined &&
      (typeof retailer_id !== "string" ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(retailer_id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer ID.",
      });
    }

    if (status !== undefined && !["initiated", "pending", "success", "failed", "refunded"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction status.",
      });
    }

    if (service !== undefined && !["prepaid", "dth", "google_play"].includes(service)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service.",
      });
    }

    if (
      typeof page !== "string" || !/^[1-9]\d{0,5}$/.test(page) ||
      typeof limit !== "string" || !/^[1-9]\d?$|^100$/.test(limit)
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be positive and limit must be between 1 and 100.",
      });
    }

    const offset = (Number(page) - 1) * Number(limit);

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1 AND status = 'active'`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT t.id, t.order_id, t.retailer_id, t.distributor_id, t.service,
              t.amount, t.status, t.created_at, t.updated_at, t.completed_at
       FROM transactions t
       WHERE ($1::text IS NULL OR t.status = $1)
         AND ($2::text IS NULL OR t.service = $2)
         AND ($3::uuid IS NULL OR t.distributor_id = $3)
         AND ($4::uuid IS NULL OR t.retailer_id = $4)
       ORDER BY t.created_at DESC, t.id DESC
       LIMIT $5 OFFSET $6`,
      [status ?? null, service ?? null, distributor_id ?? null, retailer_id ?? null, Number(limit), offset],
    );

    return res.status(200).json({
      success: true,
      message: "Transactions retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_admin_transaction = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1 AND status = 'active'`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT t.id, t.order_id, t.retailer_id, t.distributor_id, t.service,
              t.amount, t.status, t.created_at, t.updated_at, t.completed_at,
              t.provider, t.provider_transaction_id, t.operator_transaction_id,
              t.provider_commission, t.retailer_commission, t.distributor_commission,
              t.failure_reason,
              p.mobile_number AS prepaid_mobile_number, p.circle_code, p.circle_name,
              COALESCE(p.operator_id, d.operator_id) AS operator_id,
              COALESCE(p.operator_name, d.operator_name) AS operator_name,
              d.subscriber_id, d.customer_name,
              g.recipient_email, g.mobile_number AS google_play_mobile_number,
              g.serial_number, g.expires_at
       FROM transactions t
       LEFT JOIN prepaid_recharges p ON p.transaction_id = t.id
       LEFT JOIN dth_recharges d ON d.transaction_id = t.id
       LEFT JOIN google_play_recharges g ON g.transaction_id = t.id
       WHERE t.id = $1`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Transaction retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};
