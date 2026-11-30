import { pool } from "../../config/db.js";

export const create_retailer_commission_slab = async (req, res) => {
  const { id } = req.params;
  const { operator_id, rate, is_active = true } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer ID.",
      });
    }

    if (typeof operator_id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operator_id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator ID.",
      });
    }

    if (
      (typeof rate !== "string" && typeof rate !== "number") ||
      !/^\d{1,3}(\.\d{1,4})?$/.test(String(rate)) ||
      Number(rate) > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Rate must be between 0 and 100 and have at most four decimal places.",
      });
    }

    if (typeof is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active must be true or false.",
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO retailer_commission_slabs (retailer_id, operator_id, rate, is_active)
       SELECT id, $2, $3, $4
       FROM retailers
       WHERE id = $1 AND distributor_id = $5
       FOR SHARE
       RETURNING id, retailer_id, operator_id, rate, is_active, created_at, updated_at`,
      [id, operator_id, rate, is_active, req.distributor.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Retailer not found.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Commission slab created successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A commission slab already exists for this operator.",
      });
    }

    if (error.code === "23503") {
      return res.status(404).json({
        success: false,
        message: "Operator not found.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const update_retailer_commission_slab = async (req, res) => {
  const { id, operator_id } = req.params;
  const { rate, is_active } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer ID.",
      });
    }

    if (typeof operator_id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operator_id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator ID.",
      });
    }

    if (rate === undefined && is_active === undefined) {
      return res.status(400).json({
        success: false,
        message: "Provide rate or is_active to update.",
      });
    }

    if (
      rate !== undefined &&
      ((typeof rate !== "string" && typeof rate !== "number") ||
        !/^\d{1,3}(\.\d{1,4})?$/.test(String(rate)) ||
        Number(rate) > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Rate must be between 0 and 100 and have at most four decimal places.",
      });
    }

    if (is_active !== undefined && typeof is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active must be true or false.",
      });
    }

    const { rows } = await pool.query(
      `UPDATE retailer_commission_slabs
       SET rate = COALESCE($3, rate),
           is_active = COALESCE($4, is_active),
           updated_at = NOW()
       WHERE retailer_id = $1 AND operator_id = $2
         AND retailer_id IN (SELECT id FROM retailers WHERE distributor_id = $5)
       RETURNING id, retailer_id, operator_id, rate, is_active, created_at, updated_at`,
      [id, operator_id, rate ?? null, is_active ?? null, req.distributor.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Commission slab not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Commission slab updated successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const delete_retailer_commission_slab = async (req, res) => {
  const { id, operator_id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer ID.",
      });
    }

    if (typeof operator_id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operator_id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator ID.",
      });
    }

    const { rows } = await pool.query(
      `DELETE FROM retailer_commission_slabs
       WHERE retailer_id = $1 AND operator_id = $2
         AND retailer_id IN (SELECT id FROM retailers WHERE distributor_id = $3)
       RETURNING id, retailer_id, operator_id, rate, is_active, created_at, updated_at`,
      [id, operator_id, req.distributor.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Commission slab not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Commission slab deleted successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};
