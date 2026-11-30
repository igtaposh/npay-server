import { pool } from "../../config/db.js";

export const create_distributor_commission_slab = async (req, res) => {
  const { id } = req.params;
  const { operator_id, rate, is_active = true } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid distributor ID.",
      });
    }

    if (
      typeof operator_id !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operator_id)
    ) {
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
        message:
          "Rate must be between 0 and 100 and have at most four decimal places.",
      });
    }

    if (typeof is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active must be true or false.",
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
      `INSERT INTO distributor_commission_slabs (distributor_id, operator_id, rate, is_active)
       VALUES ($1, $2, $3, $4)
       RETURNING id, distributor_id, operator_id, rate, is_active, created_at, updated_at`,
      [id, operator_id, rate, is_active],
    );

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
        message: "Distributor or operator not found.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const update_distributor_commission_slab = async (req, res) => {
  const { id, operator_id } = req.params;
  const { rate, is_active } = req.body ?? {};

  let client;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid distributor ID.",
      });
    }

    if (
      typeof operator_id !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operator_id)
    ) {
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
        message:
          "Rate must be between 0 and 100 and have at most four decimal places.",
      });
    }

    if (is_active !== undefined && typeof is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active must be true or false.",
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

    client = await pool.connect();
    await client.query("BEGIN");

    // Lock the distributor slab before checking retailer rates.
    const slab = await client.query(
      `SELECT id FROM distributor_commission_slabs
       WHERE distributor_id = $1 AND operator_id = $2 FOR UPDATE`,
      [id, operator_id],
    );

    if (slab.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Commission slab not found.",
      });
    }

    if (rate !== undefined) {
      const retailer_slabs = await client.query(
        `SELECT id FROM retailer_commission_slabs
         WHERE retailer_id IN (SELECT id FROM retailers WHERE distributor_id = $1)
           AND operator_id = $2 AND rate >= $3
         LIMIT 1`,
        [id, operator_id, rate],
      );

      if (retailer_slabs.rowCount > 0) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "The distributor rate must stay above all assigned retailer rates for this operator.",
        });
      }
    }

    const { rows } = await client.query(
      `UPDATE distributor_commission_slabs
       SET rate = COALESCE($3, rate),
           is_active = COALESCE($4, is_active),
           updated_at = NOW()
       WHERE distributor_id = $1 AND operator_id = $2
       RETURNING id, distributor_id, operator_id, rate, is_active, created_at, updated_at`,
      [id, operator_id, rate ?? null, is_active ?? null],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Commission slab updated successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};

export const delete_distributor_commission_slab = async (req, res) => {
  const { id, operator_id } = req.params;

  let client;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid distributor ID.",
      });
    }

    if (
      typeof operator_id !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operator_id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator ID.",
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

    client = await pool.connect();
    await client.query("BEGIN");

    // Lock the distributor slab before checking retailer rates.
    const slab = await client.query(
      `SELECT id FROM distributor_commission_slabs
       WHERE distributor_id = $1 AND operator_id = $2 FOR UPDATE`,
      [id, operator_id],
    );

    if (slab.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Commission slab not found.",
      });
    }

    const retailer_slabs = await client.query(
      `SELECT id FROM retailer_commission_slabs
       WHERE retailer_id IN (SELECT id FROM retailers WHERE distributor_id = $1)
         AND operator_id = $2
       LIMIT 1`,
      [id, operator_id],
    );

    if (retailer_slabs.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "This commission is still assigned to retailers.",
      });
    }

    const { rows } = await client.query(
      `DELETE FROM distributor_commission_slabs
       WHERE distributor_id = $1 AND operator_id = $2
       RETURNING id, distributor_id, operator_id, rate, is_active, created_at, updated_at`,
      [id, operator_id],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Commission slab deleted successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};

export const list_distributor_commission_slabs = async (req, res) => {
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
      `SELECT slabs.id, slabs.distributor_id, slabs.operator_id, operators.code,
              operators.name, operators.service, slabs.rate, slabs.is_active, slabs.updated_at
       FROM distributor_commission_slabs slabs
       JOIN service_operators operators ON operators.id = slabs.operator_id
       WHERE slabs.distributor_id = $1
       ORDER BY operators.name, slabs.id`,
      [id],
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
      `SELECT slabs.id, slabs.retailer_id, slabs.operator_id, operators.code,
              operators.name, operators.service, slabs.rate, slabs.is_active, slabs.updated_at
       FROM retailer_commission_slabs slabs
       JOIN service_operators operators ON operators.id = slabs.operator_id
       WHERE slabs.retailer_id = $1
       ORDER BY operators.name, slabs.id`,
      [id],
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

export const list_admin_distributor_commission_history = async (req, res) => {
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
         AND purpose IN ('commission', 'commission_reversal')
       ORDER BY created_at DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [id, Number(limit), offset],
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

export const list_admin_retailer_commission_history = async (req, res) => {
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
         AND purpose IN ('commission', 'commission_reversal')
       ORDER BY created_at DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [id, Number(limit), offset],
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

export const create_retailer_commission_slab = async (req, res) => {
  const { id } = req.params;
  const { operator_id, rate, is_active = true } = req.body ?? {};

  let client;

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

    client = await pool.connect();
    await client.query("BEGIN");

    const retailer = await client.query(
      `SELECT distributor_id FROM retailers WHERE id = $1 FOR SHARE`,
      [id],
    );

    if (retailer.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Retailer not found.",
      });
    }

    // Use the same lock as distributor commission changes for this operator.
    const distributor_slab = await client.query(
      `SELECT rate FROM distributor_commission_slabs
       WHERE distributor_id = $1 AND operator_id = $2 FOR UPDATE`,
      [retailer.rows[0].distributor_id, operator_id],
    );

    if (distributor_slab.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "The distributor needs a commission slab for this operator first.",
      });
    }

    const retailer_rate = rate;

    if (Number(retailer_rate) >= Number(distributor_slab.rows[0].rate)) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "The retailer rate must be lower than the distributor rate.",
      });
    }

    const { rows } = await client.query(
      `INSERT INTO retailer_commission_slabs (retailer_id, operator_id, rate, is_active)
       VALUES ($1, $2, $3, $4)
       RETURNING id, retailer_id, operator_id, rate, is_active, created_at, updated_at`,
      [id, operator_id, rate, is_active],
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Commission slab created successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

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
  } finally {
    if (client) {
      client.release();
    }
  }
};

export const update_retailer_commission_slab = async (req, res) => {
  const { id, operator_id } = req.params;
  const { rate, is_active } = req.body ?? {};

  let client;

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

    client = await pool.connect();
    await client.query("BEGIN");

    const retailer = await client.query(
      `SELECT distributor_id FROM retailers WHERE id = $1 FOR SHARE`,
      [id],
    );

    if (retailer.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Retailer not found.",
      });
    }

    // Use the same lock as distributor commission changes for this operator.
    const distributor_slab = await client.query(
      `SELECT rate FROM distributor_commission_slabs
       WHERE distributor_id = $1 AND operator_id = $2 FOR UPDATE`,
      [retailer.rows[0].distributor_id, operator_id],
    );

    const existing = await client.query(
      `SELECT rate FROM retailer_commission_slabs
       WHERE retailer_id = $1 AND operator_id = $2 FOR UPDATE`,
      [id, operator_id],
    );

    if (existing.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Commission slab not found.",
      });
    }

    if (distributor_slab.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "The distributor needs a commission slab for this operator first.",
      });
    }

    const retailer_rate = rate ?? existing.rows[0].rate;

    if (Number(retailer_rate) >= Number(distributor_slab.rows[0].rate)) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "The retailer rate must be lower than the distributor rate.",
      });
    }

    const { rows } = await client.query(
      `UPDATE retailer_commission_slabs
       SET rate = COALESCE($3, rate),
           is_active = COALESCE($4, is_active),
           updated_at = NOW()
       WHERE retailer_id = $1 AND operator_id = $2
       RETURNING id, retailer_id, operator_id, rate, is_active, created_at, updated_at`,
      [id, operator_id, rate ?? null, is_active ?? null],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Commission slab updated successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};

export const list_all_distributor_commission_slabs = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT slabs.id, slabs.distributor_id, slabs.operator_id, operators.code,
              operators.name, operators.service, slabs.rate, slabs.is_active, slabs.updated_at
       FROM distributor_commission_slabs slabs
       JOIN service_operators operators ON operators.id = slabs.operator_id
       ORDER BY slabs.distributor_id, operators.name, slabs.id`,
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

export const list_all_retailer_commission_slabs = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT slabs.id, slabs.retailer_id, slabs.operator_id, operators.code,
              operators.name, operators.service, slabs.rate, slabs.is_active, slabs.updated_at
       FROM retailer_commission_slabs slabs
       JOIN service_operators operators ON operators.id = slabs.operator_id
       ORDER BY slabs.retailer_id, operators.name, slabs.id`,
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
