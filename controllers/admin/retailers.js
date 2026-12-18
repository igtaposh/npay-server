import { randomUUID } from "node:crypto";
import {
  PictureError,
  upload_profile_picture,
  delete_profile_picture,
} from "../../utils/profile_picture.js";
import { pool } from "../../config/db.js";
import bcrypt from "bcrypt";
import { generate_slug } from "../../utils/generate_slug.js";

export const list_admin_retailers = async (req, res) => {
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
      `SELECT id, name, retailer_slug, distributor_id, business_name, email, phone, status, created_at, updated_at
       FROM retailers
       WHERE ($1::text IS NULL OR status = $1)
       ORDER BY created_at DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [status ?? null, Number(limit), offset],
    );

    return res.status(200).json({
      success: true,
      message: "Retailer accounts retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_admin_retailer = async (req, res) => {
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
      `SELECT id, name, retailer_slug, distributor_id, business_name, email, phone, status, created_at, updated_at, business_address, is_email_verified, is_phone_verified, avatar_thumbnail
       FROM retailers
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
      message: "Retailer account retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const update_admin_retailer_status = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer ID.",
      });
    }

    if (!["pending", "active", "suspended", "closed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer status.",
      });
    }

    const retailer = await pool.query(
      `UPDATE retailers
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, distributor_id, status, updated_at`,
      [status, id],
    );

    if (retailer.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Retailer not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Retailer status updated successfully.",
      data: retailer.rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_admin_retailer_update_requests = async (req, res) => {
  const { status } = req.query;

  if (
    status !== undefined &&
    !["pending", "accepted", "rejected"].includes(status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid request status.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM retailer_update_requests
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

export const get_admin_retailer_update_request = async (req, res) => {
  const { id } = req.params;

  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid request ID.",
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM retailer_update_requests
       WHERE id = $1`,
      [id],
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

export const approve_admin_retailer_update_request = async (req, res) => {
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

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT requests.*, retailers.email, retailers.phone
       FROM retailer_update_requests requests
       JOIN retailers ON retailers.id = requests.retailer_id
       WHERE requests.id = $1
       FOR UPDATE OF requests, retailers`,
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
      name: 254,
      business_name: 150,
      business_address: 2000,
      email: 255,
      phone: 10,
      pan: 10,
      adhar: 12,
      gst: 15,
      retailer_image_link: 2048,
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
      if (
        value === null &&
        (field === "gst" || field === "retailer_image_link")
      ) {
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
        (field === "retailer_image_link" &&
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

    const slug = await generate_slug(requested_data.name, "retailer");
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
           avatar_thumbnail = CASE WHEN NOT $10 OR $11 = retailer_image_link THEN avatar_thumbnail END,
           imagekit_file_id = CASE WHEN NOT $10 OR $11 = retailer_image_link THEN imagekit_file_id END,
           retailer_image_link = CASE WHEN $10 THEN $11 ELSE retailer_image_link END,
           retailer_slug = COALESCE($12, name),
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
        slug,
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
    if (client) {
      await client.query("ROLLBACK");
    }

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
    if (client) {
      client.release();
    }
  }
};

export const reject_admin_retailer_update_request = async (req, res) => {
  const { id } = req.params;
  const { remark } = req.body ?? {};

  try {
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

    const request = await pool.query(
      `UPDATE retailer_update_requests
       SET status = 'rejected',
           remark = $1,
           updated_at = NOW(),
           rejected_at = NOW()
       WHERE id = $2 AND status = 'pending'
       RETURNING *`,
      [remark?.trim() || null, id],
    );

    if (request.rowCount === 0) {
      const existing = await pool.query(
        `SELECT id FROM retailer_update_requests WHERE id = $1`,
        [id],
      );

      if (existing.rowCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Profile update request not found.",
        });
      }

      return res.status(409).json({
        success: false,
        message: "This profile update request has already been reviewed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile update request rejected.",
      data: request.rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const create_admin_retailer = async (req, res) => {
  const {
    distributor_id,
    name,
    business_name,
    phone,
    email,
    business_address,
    pan,
    adhar,
    gst,
    retailer_image_link,
    password,
  } = req.body ?? {};

  let client;
  let picture;
  let committing = false;

  try {
    if (
      typeof distributor_id !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(distributor_id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid distributor ID.",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 254 ||
      name.includes("\u0000")
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid retailer name.",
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

    if (retailer_image_link !== undefined) {
      return res.status(400).json({
        success: false,
        message: "Please upload a retailer photo instead of an image link.",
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

    const retailer_email = email.trim().toLowerCase();
    const retailer_phone = phone.trim();

    const existing_retailer = await pool.query(
      `SELECT id FROM retailers WHERE LOWER(email) = $1 OR phone = $2`,
      [retailer_email, retailer_phone],
    );

    if (existing_retailer.rowCount > 0) {
      return res.status(409).json({
        success: false,
        message: "Email address or phone number already exists.",
      });
    }

    const password_hash = await bcrypt.hash(password, 12);

    const slug = await generate_slug(name, "retailers");
    client = await pool.connect();
    await client.query("BEGIN");

    const distributor = await client.query(
      `SELECT id FROM distributors WHERE id = $1 FOR SHARE`,
      [distributor_id],
    );

    if (distributor.rowCount === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Distributor not found.",
      });
    }

    const account_id = randomUUID();
    if (req.file) {
      picture = await upload_profile_picture(req.file, account_id, "retailer");
    }

    const retailer = await client.query(
      `INSERT INTO retailers (
         id, imagekit_file_id, avatar_thumbnail,
         name, business_name, phone, email, business_address,
         pan, adhar, gst, retailer_image_link, retailer_slug, password_hash, distributor_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       RETURNING id, name, business_name, email, phone, distributor_id, status, updated_at`,
      [
        account_id,
        picture?.fileId,
        picture?.thumbnail,
        name.trim(),
        business_name.trim(),
        retailer_phone,
        retailer_email,
        business_address.trim(),
        pan.trim().toUpperCase(),
        adhar.trim(),
        gst?.trim().toUpperCase() ?? null,
        picture?.url ?? null,
        slug,
        password_hash,
        distributor_id,
      ],
    );

    await client.query(
      `INSERT INTO retailer_wallets (retailer_id) VALUES ($1)`,
      [retailer.rows[0].id],
    );

    committing = true;
    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Retailer and wallet created successfully.",
      data: retailer.rows[0],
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
        message: "Email, phone, PAN, Aadhaar OR GST already exists.",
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
