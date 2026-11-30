import { pool } from "../../config/db.js";
import bcrypt from "bcrypt";

export const create_retailer_update_request = async (req, res) => {
  const { requested_data, password } = req.body ?? {};

  const field_limits = {
    name: 254,
    business_name: 150,
    business_address: 2000,
    email: 255,
    phone: 10,
    pan: 10,
    adhar: 12,
    gst: 15,
    retailer_image_link: 2048,
    retailer_slug: 100,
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
    if (value === null && (field === "gst" || field === "retailer_image_link")) {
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
      (field === "retailer_slug" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text)) ||
      (field === "retailer_image_link" && !/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/i.test(text))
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
      `SELECT * FROM retailers
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2 FOR UPDATE`,
      [req.retailer.id, req.retailer.credentials_changed_at],
    );
    const retailer = rows[0];

    if (!retailer) {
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
      if (value !== retailer[field]) {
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

      const is_match_password = retailer.password_hash &&
        await bcrypt.compare(password, retailer.password_hash);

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
           WHEN retailer_slug = $6 THEN 'retailer_slug'
         END AS field
       FROM retailers
       WHERE id <> $7
         AND (LOWER(email) = $1
           OR phone = $2
           OR pan = $3
           OR adhar = $4
           OR gst = $5
           OR retailer_slug = $6)
       LIMIT 1`,
      [
        changes.email,
        changes.phone,
        changes.pan,
        changes.adhar,
        changes.gst,
        changes.retailer_slug,
        retailer.id,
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
      `SELECT id FROM retailer_update_requests
       WHERE retailer_id = $1 AND status = 'pending'`,
      [retailer.id],
    );

    if (pending_requests.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "You already have a pending profile update request.",
      });
    }

    const request = await client.query(
      `INSERT INTO retailer_update_requests (retailer_id, requested_data)
       VALUES ($1, $2)
       RETURNING *`,
      [retailer.id, JSON.stringify(changes)],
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

export const change_retailer_email = async (req, res) => {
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
      `SELECT id, email, password_hash FROM retailers
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2
       FOR UPDATE`,
      [req.retailer.id, req.retailer.credentials_changed_at],
    );

    if (rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
      });
    }

    const retailer = rows[0];

    if (email === retailer.email) {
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

    const is_match_password = retailer.password_hash &&
      await bcrypt.compare(password, retailer.password_hash);

    if (!is_match_password) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Incorrect current password.",
      });
    }

    const existing_email = await client.query(
      `SELECT id FROM retailers WHERE LOWER(email) = $1 AND id <> $2`,
      [email, retailer.id],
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
      `SELECT id FROM retailer_update_requests
       WHERE retailer_id = $1 AND status = 'pending'`,
      [retailer.id],
    );

    if (pending_requests.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "You already have a pending profile update request.",
      });
    }

    const request = await client.query(
      `INSERT INTO retailer_update_requests (retailer_id, requested_data)
       VALUES ($1, $2)
       RETURNING *`,
      [retailer.id, JSON.stringify(changes)],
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

export const list_retailer_update_requests = async (req, res) => {
  const { status } = req.query;

  if (status !== undefined && !["pending", "accepted", "rejected"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request status.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM retailer_update_requests
       WHERE retailer_id = $1
       AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC, id DESC`,
      [req.retailer.id, status ?? null],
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

export const view_retailer_update_request = async (req, res) => {
  const { id } = req.params;
  const { status } = req.query;

  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request ID.",
    });
  }

  if (status !== undefined && !["pending", "accepted", "rejected"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request status.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM retailer_update_requests
       WHERE retailer_id = $1
       AND id = $2
       AND ($3::text IS NULL OR status = $3)`,
      [req.retailer.id, id, status ?? null],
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

export const list_retailer_update_requests_for_review = async (req, res) => {
  const { status } = req.query;

  if (status !== undefined && !["pending", "accepted", "rejected"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request status.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT requests.* FROM retailer_update_requests requests
       JOIN retailers ON retailers.id = requests.retailer_id
       WHERE retailers.distributor_id = $1
       AND ($2::text IS NULL OR requests.status = $2)
       ORDER BY requests.created_at DESC, requests.id DESC`,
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

export const view_retailer_update_request_for_review = async (req, res) => {
  const { id } = req.params;
  const { status } = req.query;

  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request ID.",
    });
  }

  if (status !== undefined && !["pending", "accepted", "rejected"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request status.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT requests.* FROM retailer_update_requests requests
       JOIN retailers ON retailers.id = requests.retailer_id
       WHERE retailers.distributor_id = $1
       AND requests.id = $2
       AND ($3::text IS NULL OR requests.status = $3)`,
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

export const approve_retailer_update_request = async (req, res) => {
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
    (typeof remark !== "string" || remark.length > 2000 || remark.includes("\u0000"))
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
      `SELECT requests.*, retailers.email, retailers.phone
       FROM retailer_update_requests requests
       JOIN retailers ON retailers.id = requests.retailer_id
       WHERE requests.id = $1 AND retailers.distributor_id = $2
       FOR UPDATE OF requests, retailers`,
      [id, req.distributor.id],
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
      name: 254,
      business_name: 150,
      business_address: 2000,
      email: 255,
      phone: 10,
      pan: 10,
      adhar: 12,
      gst: 15,
      retailer_image_link: 2048,
      retailer_slug: 100,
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
        message: "Please provide requested_data with at least one profile field.",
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
      if (value === null && (field === "gst" || field === "retailer_image_link")) {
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
        (field === "gst" && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/i.test(text)) ||
        (field === "retailer_slug" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text)) ||
        (field === "retailer_image_link" && !/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/i.test(text))
      ) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Invalid ${field}.`,
        });
      }
    }

    const email_changed =
      requested_data.email !== undefined && requested_data.email !== request.email;
    const phone_changed =
      requested_data.phone !== undefined && requested_data.phone !== request.phone;

    if (email_changed) {
      const existing_email = await client.query(
        `SELECT id FROM retailers WHERE LOWER(email) = LOWER($1) AND id <> $2`,
        [requested_data.email, request.retailer_id],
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
        `DELETE FROM retailer_otps WHERE email = $1 AND phone = $2`,
        [request.email, request.phone],
      );
    }

    // COALESCE keeps the old value when a field was omitted.
    // The CASE for nullable fields lets an explicit null clear the old value.
    await client.query(
      `UPDATE retailers
       SET name = COALESCE($1, name),
           business_name = COALESCE($2, business_name),
           business_address = COALESCE($3, business_address),
           email = COALESCE($4, email),
           phone = COALESCE($5, phone),
           pan = COALESCE($6, pan),
           adhar = COALESCE($7, adhar),
           gst = CASE WHEN $8 THEN $9 ELSE gst END,
           retailer_image_link = CASE WHEN $10 THEN $11 ELSE retailer_image_link END,
           retailer_slug = COALESCE($12, retailer_slug),
           is_email_verified = CASE WHEN $13 THEN FALSE ELSE is_email_verified END,
           is_phone_verified = CASE WHEN $14 THEN FALSE ELSE is_phone_verified END,
           credentials_changed_at = CASE
             WHEN $13 OR $14 THEN clock_timestamp()
             ELSE credentials_changed_at
           END,
           updated_at = NOW()
       WHERE id = $15`,
      [
        requested_data.name,
        requested_data.business_name,
        requested_data.business_address,
        requested_data.email,
        requested_data.phone,
        requested_data.pan,
        requested_data.adhar,
        Object.hasOwn(requested_data, "gst"),
        requested_data.gst,
        Object.hasOwn(requested_data, "retailer_image_link"),
        requested_data.retailer_image_link,
        requested_data.retailer_slug,
        email_changed,
        phone_changed,
        request.retailer_id,
      ],
    );

    const updated_request = await client.query(
      `UPDATE retailer_update_requests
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

export const reject_retailer_update_request = async (req, res) => {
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
    (typeof remark !== "string" || remark.length > 2000 || remark.includes("\u0000"))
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
       FROM retailer_update_requests requests
       JOIN retailers ON retailers.id = requests.retailer_id
       WHERE requests.id = $1 AND retailers.distributor_id = $2
       FOR UPDATE OF requests, retailers`,
      [id, req.distributor.id],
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
      `UPDATE retailer_update_requests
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
