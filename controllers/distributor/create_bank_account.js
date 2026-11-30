import { pool } from "../../config/db.js";

export const create_distributor_bank_account = async (req, res) => {
  const { bank_account_holder, bank_name, bank_account_number, bank_ifsc } = req.body ?? {};
  let client;

  try {
    if (
      typeof bank_account_holder !== "string" ||
      !bank_account_holder.trim() ||
      bank_account_holder.trim().length > 150 ||
      bank_account_holder.includes("\u0000")
    ) {
      return res.status(400).json({ success: false, message: "Invalid account holder name." });
    }

    if (
      typeof bank_name !== "string" ||
      !bank_name.trim() ||
      bank_name.trim().length > 150 ||
      bank_name.includes("\u0000")
    ) {
      return res.status(400).json({ success: false, message: "Invalid bank name." });
    }

    if (typeof bank_account_number !== "string" || !/^\d{9,18}$/.test(bank_account_number)) {
      return res.status(400).json({ success: false, message: "Invalid bank account number." });
    }

    if (typeof bank_ifsc !== "string" || !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(bank_ifsc.trim())) {
      return res.status(400).json({ success: false, message: "Invalid bank IFSC." });
    }

    client = await pool.connect();
    await client.query("BEGIN");

    const distributor = await client.query(
      `SELECT id FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2
         AND is_email_verified = TRUE AND is_phone_verified = TRUE
       FOR UPDATE`,
      [req.distributor.id, req.distributor.credentials_changed_at],
    );

    if (distributor.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(403).json({ success: false, message: "Permission denied." });
    }

    const ifsc = bank_ifsc.trim().toUpperCase();
    const existing = await client.query(
      `SELECT id FROM ditributor_accounts
       WHERE distributor_id = $1 AND bank_account_number = $2 AND bank_ifsc = $3
         AND status IN ('pending', 'verified')`,
      [req.distributor.id, bank_account_number, ifsc],
    );

    if (existing.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ success: false, message: "Bank account already exists." });
    }

    const account = await client.query(
      `INSERT INTO ditributor_accounts
        (distributor_id, bank_account_holder, bank_name, bank_account_number, bank_ifsc)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, distributor_id, bank_account_holder, bank_name,
                 RIGHT(bank_account_number, 4) AS account_last_four, bank_ifsc, status, created_at`,
      [req.distributor.id, bank_account_holder.trim(), bank_name.trim(), bank_account_number, ifsc],
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Bank account submitted for review.",
      data: account.rows[0],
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
