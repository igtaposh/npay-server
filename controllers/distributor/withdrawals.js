import { pool } from "../../config/db.js";

export const list_distributor_bank_accounts = async (req, res) => {
  const { status, page = "1", limit = "25" } = req.query;

  try {
    if (status !== undefined && !["pending", "verified", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status.",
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
      `SELECT id, distributor_id, bank_account_holder, bank_name,
              RIGHT(bank_account_number, 4) AS account_last_four, bank_ifsc, status, remark, created_at
       FROM ditributor_accounts
       WHERE distributor_id = $1
         AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC, id DESC
       LIMIT $3 OFFSET $4`,
      [req.distributor.id, status ?? null, Number(limit), offset],
    );

    return res.status(200).json({
      success: true,
      message: "Records retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_distributor_bank_account = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, distributor_id, bank_account_holder, bank_name,
              RIGHT(bank_account_number, 4) AS account_last_four, bank_ifsc, status, remark, created_at
       FROM ditributor_accounts
       WHERE id = $1 AND distributor_id = $2`,
      [id, req.distributor.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Record retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_distributor_withdrawals = async (req, res) => {
  const { status, page = "1", limit = "25" } = req.query;

  try {
    if (status !== undefined && !["pending", "successfull", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status.",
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
      `SELECT id, distributor_id, account_id, amount, status, remark, created_at, updated_at
       FROM ditributor_withrawal_requests
       WHERE distributor_id = $1
         AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC, id DESC
       LIMIT $3 OFFSET $4`,
      [req.distributor.id, status ?? null, Number(limit), offset],
    );

    return res.status(200).json({
      success: true,
      message: "Records retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_distributor_withdrawal = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, distributor_id, account_id, amount, status, remark, created_at, updated_at
       FROM ditributor_withrawal_requests
       WHERE id = $1 AND distributor_id = $2`,
      [id, req.distributor.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Record retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const create_distributor_withdrawal = async (req, res) => {
  const { account_id, amount } = req.body ?? {};
  let client;

  try {
    if (
      typeof account_id !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(account_id)
    ) {
      return res.status(400).json({ success: false, message: "Invalid bank account ID." });
    }

    if (
      (typeof amount !== "number" && typeof amount !== "string") ||
      !/^\d{1,12}(\.\d{1,2})?$/.test(String(amount)) ||
      Number(amount) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than zero and have at most two decimal places.",
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");

    const account = await client.query(
      `SELECT status FROM ditributor_accounts
       WHERE id = $1 AND distributor_id = $2 FOR SHARE`,
      [account_id, req.distributor.id],
    );

    if (account.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Bank account not found." });
    }

    if (account.rows[0].status !== "verified") {
      await client.query("ROLLBACK");
      return res.status(409).json({ success: false, message: "The bank account must be verified." });
    }

    // Lock the wallet before checking pending amounts so requests cannot reserve the same funds.
    const wallet = await client.query(
      `SELECT balance FROM distributor_wallets WHERE distributor_id = $1 FOR UPDATE`,
      [req.distributor.id],
    );

    if (wallet.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Wallet not found." });
    }

    const available = await client.query(
      `SELECT $1::numeric >= $2::numeric + COALESCE(SUM(amount), 0) AS enough
       FROM ditributor_withrawal_requests
       WHERE distributor_id = $3 AND status = 'pending'`,
      [wallet.rows[0].balance, amount, req.distributor.id],
    );

    if (!available.rows[0].enough) {
      await client.query("ROLLBACK");
      return res.status(409).json({ success: false, message: "Insufficient available wallet balance." });
    }

    const request = await client.query(
      `INSERT INTO ditributor_withrawal_requests (distributor_id, account_id, amount)
       VALUES ($1, $2, $3)
       RETURNING id, distributor_id, account_id, amount, status, remark, created_at, updated_at`,
      [req.distributor.id, account_id, amount],
    );

    await client.query("COMMIT");
    return res.status(201).json({
      success: true,
      message: "Withdrawal request created successfully.",
      data: request.rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }
    return res.status(500).json({ success: false, message: "Internal server error (500)." });
  } finally {
    if (client) {
      client.release();
    }
  }
};
