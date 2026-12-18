import { randomUUID } from "node:crypto";
import {
  PictureError,
  upload_profile_picture,
  delete_profile_picture,
} from "../../utils/profile_picture.js";
import { pool } from "../../config/db.js";
import bcrypt from "bcrypt";
import { generate_slug } from "../../utils/generate_slug.js";

export const create_distributor = async (req, res) => {
  const {
    distributor_name,
    business_name,
    phone,
    email,
    business_address,
    pan,
    adhar,
    gst,
    distributor_image_link,
    password,
  } = req.body ?? {};

  let client;
  let picture;
  let committing = false;

  try {
    if (
      typeof distributor_name !== "string" ||
      !distributor_name.trim() ||
      distributor_name.trim().length > 150 ||
      distributor_name.includes("\u0000")
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid distributor name.",
      });
    }

    if (
      typeof business_name !== "string" ||
      !business_name.trim() ||
      business_name.trim().length > 150 ||
      business_name.includes("\u0000")
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid business name.",
      });
    }

    if (
      typeof business_address !== "string" ||
      !business_address.trim() ||
      business_address.includes("\u0000")
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid business address.",
      });
    }

    if (
      typeof email !== "string" ||
      email.trim().length > 255 ||
      email.includes("\u0000") ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email ID.",
      });
    }

    if (typeof phone !== "string" || !/^[6-9]\d{9}$/.test(phone.trim())) {
      return res.status(400).json({
        success: false,
        message: "Invalid phone number.",
      });
    }

    if (typeof pan !== "string" || !/^[A-Z]{5}\d{4}[A-Z]$/i.test(pan.trim())) {
      return res.status(400).json({
        success: false,
        message: "Invalid PAN number.",
      });
    }

    if (typeof adhar !== "string" || !/^\d{12}$/.test(adhar.trim())) {
      return res.status(400).json({
        success: false,
        message: "Invalid Aadhaar number.",
      });
    }

    if (
      gst != null &&
      (typeof gst !== "string" ||
        !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/i.test(gst.trim()))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid GST number.",
      });
    }

    if (distributor_image_link !== undefined || !req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a distributor photo instead of an image link.",
      });
    }

    if (
      typeof password !== "string" ||
      !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,72}$/.test(
        password,
      ) ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Password must contain at least 8 characters, uppercase, lowercase, number and special character.",
      });
    }

    const admin = await pool.query(`SELECT id FROM admins WHERE id = $1 AND status = 'active'`, [
      req.admin.id,
    ]);

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const distributor_email = email.trim().toLowerCase();
    const distributor_phone = phone.trim();

    const existing_distributor = await pool.query(
      `SELECT id FROM distributors WHERE LOWER(email) = $1 OR phone = $2`,
      [distributor_email, distributor_phone],
    );

    if (existing_distributor.rowCount > 0) {
      return res.status(409).json({
        success: false,
        message: "Email address or phone number already exists.",
      });
    }

    const password_hash = await bcrypt.hash(password, 12);

    const slug = await generate_slug(distributor_name, "distributor");

    client = await pool.connect();
    await client.query("BEGIN");

    const account_id = randomUUID();
    if (req.file) {
      picture = await upload_profile_picture(req.file, account_id, "distributor");
    }

    const distributor = await client.query(
      `INSERT INTO distributors (
         id, imagekit_file_id, avatar_thumbnail,
         distributor_name, business_name, phone, email, business_address,
         pan, adhar, gst, distributor_image_link, distributor_slug, password_hash
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING id, distributor_name, business_name, email, phone, status, updated_at`,
      [
        account_id,
        picture?.fileId,
        picture?.thumbnail,
        distributor_name.trim(),
        business_name.trim(),
        distributor_phone,
        distributor_email,
        business_address.trim(),
        pan.trim().toUpperCase(),
        adhar.trim(),
        gst?.trim().toUpperCase() ?? null,
        picture.url,
        slug,
        password_hash,
      ],
    );

    await client.query(
      `INSERT INTO distributor_wallets (distributor_id) VALUES ($1)`,
      [distributor.rows[0].id],
    );

    committing = true;
    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Distributor and wallet created successfully.",
      data: distributor.rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    // A lost COMMIT response may still mean the account was saved.
    if (picture && (!committing || error.severity === "ERROR")) {
      await delete_profile_picture(picture.fileId);
    }
    if (error instanceof PictureError) {
      return res.status(error.status).json({ success: false, message: error.message });
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email, phone, PAN, Aadhaar, GST or slug already exists.",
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

export const update_bank_account_status = async (req, res) => {
  const { id } = req.params;
  const { status, remark } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid bank account ID." });
    }

    if (!["verified", "rejected"].includes(status)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid bank account status." });
    }

    if (
      remark != null &&
      (typeof remark !== "string" || remark.includes("\u0000"))
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid remark." });
    }

    const admin = await pool.query(`SELECT id FROM admins WHERE id = $1`, [
      req.admin.id,
    ]);

    if (admin.rowCount === 0) {
      return res
        .status(403)
        .json({ success: false, message: "Permission denied." });
    }

    const account = await pool.query(
      `UPDATE ditributor_accounts SET status = $1, remark = $2
       WHERE id = $3 AND status = 'pending'
       RETURNING id, distributor_id, status, remark`,
      [status, remark?.trim() || null, id],
    );

    if (account.rowCount === 0) {
      const existing = await pool.query(
        `SELECT id FROM ditributor_accounts WHERE id = $1`,
        [id],
      );

      if (existing.rowCount === 0) {
        return res
          .status(404)
          .json({ success: false, message: "Bank account not found." });
      }

      return res
        .status(409)
        .json({ success: false, message: "Bank account is already reviewed." });
    }

    return res.status(200).json({
      success: true,
      message: "Bank account status updated successfully.",
      data: account.rows[0],
    });
  } catch (error) {
    return res
      .status(500)
      .json({ success: false, message: "Internal server error (500)." });
  }
};

export const update_distributor_status = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid distributor ID.",
      });
    }

    if (!["pending", "active", "suspended", "closed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid distributor status.",
      });
    }

    const admin = await pool.query(`SELECT id FROM admins WHERE id = $1`, [
      req.admin.id,
    ]);

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const distributor = await pool.query(
      `UPDATE distributors
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, status, updated_at`,
      [status, id],
    );

    if (distributor.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Distributor not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Distributor status updated successfully.",
      data: distributor.rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_admin_bank_account = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    const admin = await pool.query(`SELECT id FROM admins WHERE id = $1`, [
      req.admin.id,
    ]);

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, distributor_id, bank_account_holder, bank_name,
              bank_account_number, bank_ifsc, status, remark, created_at
       FROM ditributor_accounts
       WHERE id = $1`,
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

export const list_withdrawals = async (req, res) => {
  const { distributor_id, status, page = "1", limit = "25" } = req.query;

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
      status !== undefined &&
      !["pending", "successfull", "rejected"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid status.",
      });
    }

    if (
      typeof page !== "string" ||
      !/^[1-9]\d{0,5}$/.test(page) ||
      typeof limit !== "string" ||
      !/^[1-9]\d?$|^100$/.test(limit)
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be positive and limit must be between 1 and 100.",
      });
    }

    const offset = (Number(page) - 1) * Number(limit);

    const admin = await pool.query(`SELECT id FROM admins WHERE id = $1`, [
      req.admin.id,
    ]);

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, distributor_id, account_id, amount, status, remark, created_at, updated_at
       FROM ditributor_withrawal_requests
       WHERE ($1::uuid IS NULL OR distributor_id = $1)
         AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC, id DESC
       LIMIT $3 OFFSET $4`,
      [distributor_id ?? null, status ?? null, Number(limit), offset],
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

export const get_withdrawal = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    const admin = await pool.query(`SELECT id FROM admins WHERE id = $1`, [
      req.admin.id,
    ]);

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, distributor_id, account_id, amount, status, remark, created_at, updated_at
       FROM ditributor_withrawal_requests
       WHERE id = $1`,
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

export const list_admin_bank_accounts = async (req, res) => {
  const { distributor_id, status, page = "1", limit = "25" } = req.query;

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
      status !== undefined &&
      !["pending", "verified", "rejected"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid status.",
      });
    }

    if (
      typeof page !== "string" ||
      !/^[1-9]\d{0,5}$/.test(page) ||
      typeof limit !== "string" ||
      !/^[1-9]\d?$|^100$/.test(limit)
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
      `SELECT id, distributor_id, bank_account_holder, bank_name,
              RIGHT(bank_account_number, 4) AS account_last_four, bank_ifsc, status, remark, created_at
       FROM ditributor_accounts
       WHERE ($1::uuid IS NULL OR distributor_id = $1)
         AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC, id DESC
       LIMIT $3 OFFSET $4`,
      [distributor_id ?? null, status ?? null, Number(limit), offset],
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

export const update_withdrawal_status = async (req, res) => {
  const { id } = req.params;
  const { status, remark } = req.body ?? {};

  let client;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid withdrawal request ID.",
      });
    }

    if (!["successfull", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Withdrawal status must be successfull or rejected.",
      });
    }

    if (
      remark != null &&
      (typeof remark !== "string" || remark.includes("\u0000"))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid remark.",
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

    const withdrawal = await client.query(
      `SELECT distributor_id, account_id, amount, status
       FROM ditributor_withrawal_requests WHERE id = $1 FOR UPDATE`,
      [id],
    );

    if (withdrawal.rowCount === 0) {
      await client.query("ROLLBACK");
      return res
        .status(404)
        .json({ success: false, message: "Withdrawal request not found." });
    }

    const request = withdrawal.rows[0];

    if (request.status !== "pending") {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "Withdrawal request has already been reviewed.",
      });
    }

    if (status === "successfull") {
      if (request.amount === null) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "This withdrawal has no recorded amount.",
        });
      }

      const account = await client.query(
        `SELECT id FROM ditributor_accounts
         WHERE id = $1 AND distributor_id = $2 AND status = 'verified' FOR SHARE`,
        [request.account_id, request.distributor_id],
      );

      if (account.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "The bank account must be verified.",
        });
      }

      // PostgreSQL subtracts the exact decimal amount and rejects insufficient funds.
      const wallet = await client.query(
        `UPDATE distributor_wallets
         SET balance = balance - $1::numeric, updated_at = NOW()
         WHERE distributor_id = $2 AND balance >= $1::numeric
         RETURNING balance AS closing_balance, balance + $1::numeric AS opening_balance`,
        [request.amount, request.distributor_id],
      );

      if (wallet.rowCount === 0) {
        await client.query("ROLLBACK");
        return res
          .status(409)
          .json({ success: false, message: "Insufficient wallet balance." });
      }

      await client.query(
        `INSERT INTO distributor_wallet_ledger
         (distributor_id, type, purpose, amount, opening_balance, closing_balance, description)
         VALUES ($1, 'debit', 'withdrawal', $2, $3, $4, $5)`,
        [
          request.distributor_id,
          request.amount,
          wallet.rows[0].opening_balance,
          wallet.rows[0].closing_balance,
          `Withdrawal request ${id}`,
        ],
      );
    }

    const updated = await client.query(
      `UPDATE ditributor_withrawal_requests
       SET status = $1, remark = COALESCE($2, remark), updated_at = NOW()
       WHERE id = $3
       RETURNING id, distributor_id, account_id, amount, status, remark, created_at, updated_at`,
      [status, remark?.trim() ?? null, id],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Withdrawal status updated successfully.",
      data: updated.rows[0],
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

export const list_distributors = async (req, res) => {
  const { status, page = "1", limit = "25" } = req.query;

  try {
    if (
      status !== undefined &&
      !["pending", "active", "suspended", "closed"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid account status.",
      });
    }

    if (
      typeof page !== "string" ||
      !/^[1-9]\d{0,5}$/.test(page) ||
      typeof limit !== "string" ||
      !/^[1-9]\d?$|^100$/.test(limit)
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be positive and limit must be between 1 and 100.",
      });
    }

    const offset = (Number(page) - 1) * Number(limit);

    const admin = await pool.query(`SELECT id FROM admins WHERE id = $1`, [
      req.admin.id,
    ]);

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, distributor_name, distributor_slug, business_name, email, phone, status, created_at, updated_at
       FROM distributors
       WHERE ($1::text IS NULL OR status = $1)
       ORDER BY created_at DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [status ?? null, Number(limit), offset],
    );

    return res.status(200).json({
      success: true,
      message: "Distributor accounts retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_distributor = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID.",
      });
    }

    const admin = await pool.query(`SELECT id FROM admins WHERE id = $1`, [
      req.admin.id,
    ]);

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, distributor_name, distributor_slug, business_name, email, phone, status, created_at, updated_at, business_address, is_email_verified, is_phone_verified, avatar_thumbnail
       FROM distributors
       WHERE id = $1`,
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
      message: "Distributor account retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_distributor_update_requests_for_review = async (req, res) => {
  const { status } = req.query;

  if (
    status !== undefined &&
    !["pending", "accepted", "rejected", "cancelled"].includes(status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid request status.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM distributor_update_requests
       WHERE ($1::text IS NULL OR status = $1)
       ORDER BY created_at DESC, id DESC`,
      [status ?? null],
    );

    return res.status(200).json({
      success: true,
      message: "Profile update requests retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const view_distributor_update_request_for_review = async (req, res) => {
  const { id } = req.params;
  const { status } = req.query;

  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request ID.",
    });
  }

  if (
    status !== undefined &&
    !["pending", "accepted", "rejected", "cancelled"].includes(status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid request status.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM distributor_update_requests
       WHERE id = $1
       AND ($2::text IS NULL OR status = $2)`,
      [id, status ?? null],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Profile update request not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile update request retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const approve_distributor_update_request = async (req, res) => {
  const { id } = req.params;
  const { remark } = req.body ?? {};

  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request ID.",
    });
  }

  if (
    remark !== undefined &&
    (typeof remark !== "string" ||
      remark.length > 2000 ||
      remark.includes("\u0000"))
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid remark.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT requests.*, distributors.email, distributors.phone
       FROM distributor_update_requests requests
       JOIN distributors ON distributors.id = requests.distributor_id
       WHERE requests.id = $1
       FOR UPDATE OF requests, distributors`,
      [id],
    );

    if (rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Profile update request not found.",
      });
    }

    const request = rows[0];

    if (request.status !== "pending") {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "This profile update request has already been reviewed.",
      });
    }

    const requested_data = request.requested_data;

    const field_limits = {
      distributor_name: 150,
      business_name: 150,
      business_address: 2000,
      email: 255,
      phone: 10,
      pan: 10,
      adhar: 12,
      gst: 15,
      distributor_image_link: 2048,
    };

    if (
      !requested_data ||
      typeof requested_data !== "object" ||
      Array.isArray(requested_data) ||
      Object.keys(requested_data).length === 0
    ) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message:
          "Please provide requested_data with at least one profile field.",
      });
    }

    for (const [field, value] of Object.entries(requested_data)) {
      if (!Object.hasOwn(field_limits, field)) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Profile field cannot be changed: ${field}.`,
        });
      }
      if (value === null && field === "gst") {
        continue;
      }
      if (
        typeof value !== "string" ||
        !value.trim() ||
        value.trim().length > field_limits[field] ||
        value.includes("\u0000")
      ) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Invalid ${field}.`,
        });
      }

      const text = value.trim();
      if (
        (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) ||
        (field === "phone" && !/^[6-9]\d{9}$/.test(text)) ||
        (field === "pan" && !/^[A-Z]{5}\d{4}[A-Z]$/i.test(text)) ||
        (field === "adhar" && !/^\d{12}$/.test(text)) ||
        (field === "gst" &&
          !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/i.test(text)) ||
        (field === "distributor_image_link" &&
          !/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/i.test(text))
      ) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Invalid ${field}.`,
        });
      }
    }

    const email_changed =
      requested_data.email !== undefined &&
      requested_data.email !== request.email;
    const phone_changed =
      requested_data.phone !== undefined &&
      requested_data.phone !== request.phone;

    if (email_changed) {
      const existing_email = await client.query(
        `SELECT id FROM distributors WHERE LOWER(email) = LOWER($1) AND id <> $2`,
        [requested_data.email, request.distributor_id],
      );

      if (existing_email.rowCount > 0) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "The requested email is already in use.",
        });
      }
    }

    if (email_changed || phone_changed) {
      await client.query(
        `DELETE FROM distributors_otps WHERE email = $1 AND phone = $2`,
        [request.email, request.phone],
      );
    }

    // COALESCE keeps the old value when a field was omitted.
    // The CASE for nullable fields lets an explicit null clear the old value.

    const slug = await generate_slug(
      requested_data.distributor_name,
      "distributor",
    );
    await client.query(
      `UPDATE distributors
       SET distributor_name = COALESCE($1, distributor_name),
           business_name = COALESCE($2, business_name),
           business_address = COALESCE($3, business_address),
           email = COALESCE($4, email),
           phone = COALESCE($5, phone),
           pan = COALESCE($6, pan),
           adhar = COALESCE($7, adhar),
           gst = CASE WHEN $8 THEN $9 ELSE gst END,
           avatar_thumbnail = CASE WHEN $10::text IS NULL OR $10 = distributor_image_link THEN avatar_thumbnail END,
           imagekit_file_id = CASE WHEN $10::text IS NULL OR $10 = distributor_image_link THEN imagekit_file_id END,
           distributor_image_link = COALESCE($10, distributor_image_link),
           distributor_slug = COALESCE($11, distributor_name),
           is_email_verified = CASE WHEN $12 THEN FALSE ELSE is_email_verified END,
           is_phone_verified = CASE WHEN $13 THEN FALSE ELSE is_phone_verified END,
           credentials_changed_at = CASE
             WHEN $12 OR $13 THEN clock_timestamp()
             ELSE credentials_changed_at
           END,
           updated_at = NOW()
       WHERE id = $14`,
      [
        requested_data.distributor_name,
        requested_data.business_name,
        requested_data.business_address,
        requested_data.email,
        requested_data.phone,
        requested_data.pan,
        requested_data.adhar,
        Object.hasOwn(requested_data, "gst"),
        requested_data.gst,
        requested_data.distributor_image_link,
        slug,
        email_changed,
        phone_changed,
        request.distributor_id,
      ],
    );

    const updated_request = await client.query(
      `UPDATE distributor_update_requests
       SET status = 'accepted',
           remark = $1,
           updated_at = NOW(),
           rejected_at = NULL
       WHERE id = $2
       RETURNING *`,
      [remark?.trim() || null, id],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Profile update request approved.",
      data: updated_request.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "One or more requested profile values are already in use.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  } finally {
    client.release();
  }
};

export const reject_distributor_update_request = async (req, res) => {
  const { id } = req.params;
  const { remark } = req.body ?? {};

  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request ID.",
    });
  }

  if (
    remark !== undefined &&
    (typeof remark !== "string" ||
      remark.length > 2000 ||
      remark.includes("\u0000"))
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid remark.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT requests.*
       FROM distributor_update_requests requests
       JOIN distributors ON distributors.id = requests.distributor_id
       WHERE requests.id = $1
       FOR UPDATE OF requests, distributors`,
      [id],
    );

    if (rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Profile update request not found.",
      });
    }

    const request = rows[0];

    if (request.status !== "pending") {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "This profile update request has already been reviewed.",
      });
    }

    const updated_request = await client.query(
      `UPDATE distributor_update_requests
       SET status = 'rejected',
           remark = $1,
           updated_at = NOW(),
           rejected_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [remark?.trim() || null, id],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Profile update request rejected.",
      data: updated_request.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  } finally {
    client.release();
  }
};
