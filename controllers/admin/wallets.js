import { pool } from "../../config/db.js";

export const get_admin_distributor_wallet = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid distributor ID.",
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
      `SELECT distributor_id, balance, updated_at FROM distributor_wallets
       WHERE distributor_id = $1`,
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
      message: "Wallet retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_admin_distributor_wallet_ledger = async (req, res) => {
  const { id } = req.params;
  const { page = "1", limit = "25" } = req.query;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid distributor ID.",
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
      `SELECT id, distributor_id, transaction_id, type, purpose, amount,
              opening_balance, closing_balance, description, created_at
       FROM distributor_wallet_ledger
       WHERE distributor_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [id, Number(limit), offset],
    );

    return res.status(200).json({
      success: true,
      message: "Wallet ledger retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_admin_retailer_wallet = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer ID.",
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
      `SELECT retailer_id, balance, updated_at FROM retailer_wallets
       WHERE retailer_id = $1`,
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
      message: "Wallet retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_admin_retailer_wallet_ledger = async (req, res) => {
  const { id } = req.params;
  const { page = "1", limit = "25" } = req.query;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer ID.",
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
      `SELECT id, retailer_id, transaction_id, type, purpose, amount,
              opening_balance, closing_balance, description, created_at
       FROM wallet_ledger
       WHERE retailer_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [id, Number(limit), offset],
    );

    return res.status(200).json({
      success: true,
      message: "Wallet ledger retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};
