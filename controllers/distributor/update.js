import { pool } from "../../config/db.js";
import bcrypt from "bcrypt";

export const create_distributor_update_request = async (req, res) => {
  const { requested_data, password } = req.body ?? {};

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
    distributor_slug: 100,
  };

  if (
    !requested_data ||
    typeof requested_data !== "object" ||
    Array.isArray(requested_data) ||
    Object.keys(requested_data).length === 0
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide requested_data with at least one profile field.",
    });
  }

  for (const [field, value] of Object.entries(requested_data)) {
    if (!Object.hasOwn(field_limits, field)) {
      return res.status(400).json({
        success: false,
        message: `Profile field cannot be changed: ${field}.`,
      });
    }
    if (value === null && (field === "gst")) {
      continue;
    }
    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.trim().length > field_limits[field] ||
      value.includes("\u0000")
    ) {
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
      (field === "gst" && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/i.test(text)) ||
      (field === "distributor_slug" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text)) ||
      (field === "distributor_image_link" && !/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/i.test(text))
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${field}.`,
      });
    }
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT * FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2 FOR UPDATE`,
      [req.distributor.id, req.distributor.credentials_changed_at],
    );
    const distributor = rows[0];

    if (!distributor) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
      });
    }

    const changes = {};

    for (let [field, value] of Object.entries(requested_data)) {
      if (typeof value === "string") {
        value = value.trim();
      }
      if (field === "email") {
        value = value.toLowerCase();
      }
      if ((field === "pan" || field === "gst") && value !== null) {
        value = value.toUpperCase();
      }
      if (value !== distributor[field]) {
        changes[field] = value;
      }
    }

    if (Object.keys(changes).length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Please provide a change to your current profile.",
      });
    }

    if (Object.hasOwn(changes, "email") || Object.hasOwn(changes, "phone")) {
      if (
        typeof password !== "string" ||
        password.length === 0 ||
        Buffer.byteLength(password, "utf8") > 72
      ) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: "Current password is required to change email or phone.",
        });
      }

      const is_match_password = distributor.password_hash &&
        await bcrypt.compare(password, distributor.password_hash);

      if (!is_match_password) {
        await client.query("ROLLBACK");
        return res.status(401).json({
          success: false,
          message: "Incorrect current password.",
        });
      }
    }

    const existing = await client.query(
      `SELECT CASE
           WHEN LOWER(email) = $1 THEN 'email'
           WHEN phone = $2 THEN 'phone'
           WHEN pan = $3 THEN 'pan'
           WHEN adhar = $4 THEN 'adhar'
           WHEN gst = $5 THEN 'gst'
           WHEN distributor_slug = $6 THEN 'distributor_slug'
         END AS field
       FROM distributors
       WHERE id <> $7
         AND (LOWER(email) = $1
           OR phone = $2
           OR pan = $3
           OR adhar = $4
           OR gst = $5
           OR distributor_slug = $6)
       LIMIT 1`,
      [
        changes.email,
        changes.phone,
        changes.pan,
        changes.adhar,
        changes.gst,
        changes.distributor_slug,
        distributor.id,
      ],
    );

    if (existing.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: `The requested ${existing.rows[0].field} is already in use.`,
      });
    }

    // The account row is locked until the new request is saved.
    const pending_requests = await client.query(
      `SELECT id FROM distributor_update_requests
       WHERE distributor_id = $1 AND status = 'pending'`,
      [distributor.id],
    );

    if (pending_requests.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "You already have a pending profile update request.",
      });
    }

    const request = await client.query(
      `INSERT INTO distributor_update_requests (distributor_id, requested_data)
       VALUES ($1, $2)
       RETURNING *`,
      [distributor.id, JSON.stringify(changes)],
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Profile update request submitted for approval.",
      data: request.rows[0],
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

export const change_distributor_email = async (req, res) => {
  const { new_email, password } = req.body ?? {};

  if (
    typeof new_email !== "string" ||
    new_email.trim().length > 255 ||
    new_email.includes("\u0000") ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(new_email.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid new email address.",
    });
  }

  const email = new_email.trim().toLowerCase();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT id, email, password_hash FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2
       FOR UPDATE`,
      [req.distributor.id, req.distributor.credentials_changed_at],
    );

    if (rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
      });
    }

    const distributor = rows[0];

    if (email === distributor.email) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Please provide a change to your current profile.",
      });
    }

    if (
      typeof password !== "string" ||
      password.length === 0 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Current password is required to change email or phone.",
      });
    }

    const is_match_password = distributor.password_hash &&
      await bcrypt.compare(password, distributor.password_hash);

    if (!is_match_password) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Incorrect current password.",
      });
    }

    const existing_email = await client.query(
      `SELECT id FROM distributors WHERE LOWER(email) = $1 AND id <> $2`,
      [email, distributor.id],
    );

    if (existing_email.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "The requested email is already in use.",
      });
    }

    const changes = { email };

    // The account row is locked until the new request is saved.
    const pending_requests = await client.query(
      `SELECT id FROM distributor_update_requests
       WHERE distributor_id = $1 AND status = 'pending'`,
      [distributor.id],
    );

    if (pending_requests.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "You already have a pending profile update request.",
      });
    }

    const request = await client.query(
      `INSERT INTO distributor_update_requests (distributor_id, requested_data)
       VALUES ($1, $2)
       RETURNING *`,
      [distributor.id, JSON.stringify(changes)],
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Profile update request submitted for approval.",
      data: request.rows[0],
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

export const view_distributor_update_request = async (req, res) => {
  const { id } = req.params;
  const { status } = req.query;

  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request ID.",
    });
  }

  if (status !== undefined && !["pending", "accepted", "rejected", "cancelled"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request status.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM distributor_update_requests
       WHERE distributor_id = $1
       AND id = $2
       AND ($3::text IS NULL OR status = $3)`,
      [req.distributor.id, id, status ?? null],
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

export const list_distributor_update_requests = async (req, res) => {
  const { status } = req.query;

  if (status !== undefined && !["pending", "accepted", "rejected", "cancelled"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request status.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM distributor_update_requests
       WHERE distributor_id = $1
       AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC, id DESC`,
      [req.distributor.id, status ?? null],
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

export const cancel_distributor_update_request = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request ID.",
      });
    }

    const request = await pool.query(
      `UPDATE distributor_update_requests
       SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1 AND distributor_id = $2 AND status = 'pending'
       RETURNING *`,
      [id, req.distributor.id],
    );

    if (request.rowCount === 0) {
      const existing = await pool.query(
        `SELECT id FROM distributor_update_requests WHERE id = $1 AND distributor_id = $2`,
        [id, req.distributor.id],
      );

      if (existing.rowCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Profile update request not found.",
        });
      }

      return res.status(409).json({
        success: false,
        message: "Only pending requests can be cancelled.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile update request cancelled.",
      data: request.rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};
