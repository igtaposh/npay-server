import { pool } from "../../config/db.js";
import bcrypt from "bcrypt";

export const create_retailer = async (req, res) => {
  const {
    name,
    business_name,
    phone,
    email,
    business_address,
    pan,
    adhar,
    gst,
    retailer_image_link,
    retailer_slug,
    password,
  } = req.body ?? {};

  let client;

  try {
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

    if (
      retailer_image_link != null &&
      (typeof retailer_image_link !== "string" ||
        retailer_image_link.includes("\u0000") ||
        !/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/i.test(retailer_image_link.trim()))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer image link.",
      });
    }

    if (
      typeof retailer_slug !== "string" ||
      retailer_slug.trim().length > 100 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(retailer_slug.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid retailer slug.",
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

    client = await pool.connect();
    await client.query("BEGIN");

    // The retailer belongs to the distributor who is signed in.
    const distributor = await client.query(
      `SELECT id FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2
         AND is_email_verified = TRUE AND is_phone_verified = TRUE
       FOR SHARE`,
      [req.distributor.id, req.distributor.credentials_changed_at],
    );

    if (distributor.rowCount === 0) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const retailer = await client.query(
      `INSERT INTO retailers (
         name, business_name, phone, email, business_address,
         pan, adhar, gst, retailer_image_link, retailer_slug, password_hash, distributor_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, name, business_name, email, phone, distributor_id, status, updated_at`,
      [
        name.trim(),
        business_name.trim(),
        retailer_phone,
        retailer_email,
        business_address.trim(),
        pan.trim().toUpperCase(),
        adhar.trim(),
        gst?.trim().toUpperCase() ?? null,
        retailer_image_link?.trim() ?? null,
        retailer_slug.trim(),
        password_hash,
        req.distributor.id,
      ],
    );

    await client.query(
      `INSERT INTO retailer_wallets (retailer_id) VALUES ($1)`,
      [retailer.rows[0].id],
    );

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

export const list_retailers = async (req, res) => {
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

    const { rows } = await pool.query(
      `SELECT id, name, retailer_slug, distributor_id, business_name, email, phone, status, created_at, updated_at
       FROM retailers
       WHERE distributor_id = $1 AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC, id DESC
       LIMIT $3 OFFSET $4`,
      [req.distributor.id, status ?? null, Number(limit), offset],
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

export const get_retailer = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account ID.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, name, retailer_slug, distributor_id, business_name, email, phone, status, created_at, updated_at, business_address, is_email_verified, is_phone_verified
       FROM retailers
       WHERE id = $2 AND distributor_id = $1`,
      [req.distributor.id, id],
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

export const update_retailer_status = async (req, res) => {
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
       WHERE id = $2 AND distributor_id = $3
       RETURNING id, distributor_id, status, updated_at`,
      [status, id, req.distributor.id],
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
