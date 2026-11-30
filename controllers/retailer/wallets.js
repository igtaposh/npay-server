import { pool } from "../../config/db.js";

export const get_retailer_retailer_wallet = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT retailer_id, balance, updated_at FROM retailer_wallets
       WHERE retailer_id = $1`,
      [req.retailer.id],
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

export const list_retailer_retailer_wallet_ledger = async (req, res) => {
  const { page = "1", limit = "25" } = req.query;

  try {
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

    const { rows } = await pool.query(
      `SELECT id, retailer_id, transaction_id, type, purpose, amount,
              opening_balance, closing_balance, description, created_at
       FROM wallet_ledger
       WHERE retailer_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [req.retailer.id, Number(limit), offset],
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
