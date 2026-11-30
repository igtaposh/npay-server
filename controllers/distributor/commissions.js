import { pool } from "../../config/db.js";

export const list_distributor_commission_slabs = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT slabs.id, slabs.distributor_id, slabs.operator_id, operators.code,
              operators.name, operators.service, slabs.rate, slabs.is_active, slabs.updated_at
       FROM distributor_commission_slabs slabs
       JOIN service_operators operators ON operators.id = slabs.operator_id
       WHERE slabs.distributor_id = $1
       ORDER BY operators.name, slabs.id`,
      [req.distributor.id],
    );

    return res.status(200).json({
      success: true,
      message: "Commission slabs retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_retailer_commission_slabs = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer ID.",
      });
    }

    const { rows } = await pool.query(
      `SELECT slabs.id, slabs.retailer_id, slabs.operator_id, operators.code,
              operators.name, operators.service, slabs.rate, slabs.is_active, slabs.updated_at
       FROM retailer_commission_slabs slabs
       JOIN service_operators operators ON operators.id = slabs.operator_id
       WHERE slabs.retailer_id = $1
         AND retailer_id IN (SELECT id FROM retailers WHERE distributor_id = $2)
       ORDER BY operators.name, slabs.id`,
      [id, req.distributor.id],
    );

    return res.status(200).json({
      success: true,
      message: "Commission slabs retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_distributor_distributor_commission_history = async (req, res) => {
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
      `SELECT id, distributor_id, transaction_id, type, purpose, amount,
              opening_balance, closing_balance, description, created_at
       FROM distributor_wallet_ledger
       WHERE distributor_id = $1
         AND purpose IN ('commission', 'commission_reversal')
       ORDER BY created_at DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [req.distributor.id, Number(limit), offset],
    );

    return res.status(200).json({
      success: true,
      message: "Commission history retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_distributor_retailer_commission_history = async (req, res) => {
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

    const { rows } = await pool.query(
      `SELECT id, retailer_id, transaction_id, type, purpose, amount,
              opening_balance, closing_balance, description, created_at
       FROM wallet_ledger
       WHERE retailer_id = $1
         AND retailer_id IN (SELECT id FROM retailers WHERE distributor_id = $2)
         AND purpose IN ('commission', 'commission_reversal')
       ORDER BY created_at DESC, id DESC
       LIMIT $3 OFFSET $4`,
      [id, req.distributor.id, Number(limit), offset],
    );

    return res.status(200).json({
      success: true,
      message: "Commission history retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};
