import { pool } from "../../config/db.js";

import { randomUUID } from "node:crypto";
import {
  PictureError,
  upload_profile_picture,
  delete_profile_picture,
} from "../../utils/profile_picture.js";
import axios from "axios";

function operator_fields(req) {
  const body = { ...req.body };
  if (req.is("multipart/form-data")) {
    if (
      typeof body.account_digits === "string" &&
      /^\d+$/.test(body.account_digits)
    ) {
      body.account_digits = Number(body.account_digits);
    }
    if (body.is_active === "true") body.is_active = true;
    if (body.is_active === "false") body.is_active = false;
  }
  return body;
}

const operator_columns = `id, code, name, service, logo_url, logo_thumbnail,
  account_label, account_digits, min_amount, max_amount, is_active, created_at, updated_at`;

export const create_operator = async (req, res) => {
  const {
    code,
    name,
    service,
    logo_url,
    remove_picture = false,
    account_label,
    account_digits,
    min_amount = 1,
    max_amount = 100000,
    is_active = true,
  } = operator_fields(req);
  let logo;

  try {
    if (
      typeof code !== "string" ||
      !code.trim() ||
      code.includes("\u0000") ||
      code.trim().length > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid code.",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.includes("\u0000") ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
      });
    }

    if (
      logo_url !== undefined ||
      typeof remove_picture !== "boolean" ||
      (remove_picture && req.file)
    ) {
      return res.status(400).json({
        success: false,
        message: "Upload a logo or remove the current one.",
      });
    }

    if (
      account_label != null &&
      (typeof account_label !== "string" ||
        account_label.includes("\u0000") ||
        account_label.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid account label.",
      });
    }

    if (!["prepaid", "dth", "google-play"].includes(service)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service.",
      });
    }

    if (
      account_digits != null &&
      (!Number.isInteger(account_digits) ||
        account_digits < 1 ||
        account_digits > 30)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid account digits.",
      });
    }

    if (
      (typeof min_amount !== "string" && typeof min_amount !== "number") ||
      !/^\d{1,12}(\.\d{1,2})?$/.test(String(min_amount)) ||
      Number(min_amount) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid minimum amount.",
      });
    }

    if (
      (typeof max_amount !== "string" && typeof max_amount !== "number") ||
      !/^\d{1,12}(\.\d{1,2})?$/.test(String(max_amount)) ||
      Number(max_amount) < Number(min_amount)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid maximum amount.",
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

    const id = randomUUID();
    if (req.file) logo = await upload_profile_picture(req.file, id, "operator");

    const { rows } = await pool.query(
      `INSERT INTO service_operators (
         code, name, service, logo_url, account_label, account_digits,
         min_amount, max_amount, is_active, id, imagekit_file_id, logo_thumbnail
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING ${operator_columns}`,
      [
        code.trim(),
        name.trim(),
        service,
        logo?.url ?? null,
        account_label?.trim() ?? null,
        account_digits ?? null,
        min_amount,
        max_amount,
        is_active,
        id,
        logo?.fileId,
        logo?.thumbnail,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Record created successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (error instanceof PictureError) {
      return res
        .status(error.status)
        .json({ success: false, message: error.message });
    }
    if (logo && error.severity === "ERROR")
      await delete_profile_picture(logo.fileId);
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A record with this code or name already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const update_operator = async (req, res) => {
  const { id } = req.params;
  const {
    code,
    name,
    service,
    logo_url,
    remove_picture = false,
    account_label,
    account_digits,
    min_amount = 1,
    max_amount = 100000,
    is_active = true,
  } = operator_fields(req);
  let logo;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    if (
      typeof code !== "string" ||
      !code.trim() ||
      code.includes("\u0000") ||
      code.trim().length > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid code.",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.includes("\u0000") ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
      });
    }

    if (
      logo_url !== undefined ||
      typeof remove_picture !== "boolean" ||
      (remove_picture && req.file)
    ) {
      return res.status(400).json({
        success: false,
        message: "Upload a logo or remove the current one.",
      });
    }

    if (
      account_label != null &&
      (typeof account_label !== "string" ||
        account_label.includes("\u0000") ||
        account_label.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid account label.",
      });
    }

    if (!["prepaid", "dth", "google-play"].includes(service)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service.",
      });
    }

    if (
      account_digits != null &&
      (!Number.isInteger(account_digits) ||
        account_digits < 1 ||
        account_digits > 30)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid account digits.",
      });
    }

    if (
      (typeof min_amount !== "string" && typeof min_amount !== "number") ||
      !/^\d{1,12}(\.\d{1,2})?$/.test(String(min_amount)) ||
      Number(min_amount) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid minimum amount.",
      });
    }

    if (
      (typeof max_amount !== "string" && typeof max_amount !== "number") ||
      !/^\d{1,12}(\.\d{1,2})?$/.test(String(max_amount)) ||
      Number(max_amount) < Number(min_amount)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid maximum amount.",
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

    const change_logo = Boolean(req.file || remove_picture);
    let previous_file_id;
    if (change_logo) {
      const current = await pool.query(
        "SELECT imagekit_file_id FROM service_operators WHERE id = $1",
        [id],
      );
      if (!current.rowCount) {
        return res
          .status(404)
          .json({ success: false, message: "Operator not found." });
      }
      previous_file_id = current.rows[0].imagekit_file_id;
      if (req.file)
        logo = await upload_profile_picture(req.file, id, "operator");
    }

    const { rows } = await pool.query(
      `UPDATE service_operators
       SET code = $1,
           name = $2,
           service = $3,
           logo_url = CASE WHEN $11 THEN $4 ELSE logo_url END,
           imagekit_file_id = CASE WHEN $11 THEN $12 ELSE imagekit_file_id END,
           logo_thumbnail = CASE WHEN $11 THEN $13 ELSE logo_thumbnail END,
           account_label = $5,
           account_digits = $6,
           min_amount = $7,
           max_amount = $8,
           is_active = $9,
           updated_at = NOW()
       WHERE id = $10 AND (NOT $11 OR imagekit_file_id IS NOT DISTINCT FROM $14)
       RETURNING ${operator_columns}`,
      [
        code.trim(),
        name.trim(),
        service,
        logo?.url ?? null,
        account_label?.trim() ?? null,
        account_digits ?? null,
        min_amount,
        max_amount,
        is_active,
        id,
        change_logo,
        logo?.fileId,
        logo?.thumbnail,
        previous_file_id,
      ],
    );

    if (!rows.length && change_logo) {
      await delete_profile_picture(logo?.fileId);
      return res.status(409).json({
        success: false,
        message: "Operator changed. Reopen the operator and try again.",
      });
    }

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Record not found.",
      });
    }

    if (change_logo) await delete_profile_picture(previous_file_id);

    return res.status(200).json({
      success: true,
      message: "Record updated successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (error instanceof PictureError) {
      return res
        .status(error.status)
        .json({ success: false, message: error.message });
    }
    if (logo && error.severity === "ERROR")
      await delete_profile_picture(logo.fileId);
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A record with this code or name already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const delete_operator = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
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

    const { rows } = await pool.query(
      `DELETE FROM service_operators WHERE id = $1 RETURNING id, imagekit_file_id`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Operator not found.",
      });
    }

    await delete_profile_picture(rows[0].imagekit_file_id);
    return res.status(200).json({
      success: true,
      message: "Operator deleted successfully.",
      data: { id: rows[0].id },
    });
  } catch (error) {
    if (error.code === "23503") {
      return res.status(409).json({
        success: false,
        message:
          "This operator is used by another record, such as a plan or commission slab.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_operator = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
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

    const { rows } = await pool.query(
      `SELECT ${operator_columns} FROM service_operators WHERE id = $1`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Operator not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Operator retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const create_circle = async (req, res) => {
  const { code, name, is_active = true } = req.body ?? {};

  try {
    if (
      typeof code !== "string" ||
      !code.trim() ||
      code.includes("\u0000") ||
      code.trim().length > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid code.",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.includes("\u0000") ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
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
      `INSERT INTO telecom_circles (
         code, name, is_active
       )
       VALUES ($1, $2, $3)
       RETURNING *`,
      [code.trim(), name.trim(), is_active],
    );

    return res.status(201).json({
      success: true,
      message: "Record created successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A record with this code or name already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const update_circle = async (req, res) => {
  const { id } = req.params;
  const { code, name, is_active = true } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    if (
      typeof code !== "string" ||
      !code.trim() ||
      code.includes("\u0000") ||
      code.trim().length > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid code.",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.includes("\u0000") ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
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
      `UPDATE telecom_circles
       SET code = $1,
           name = $2,
           is_active = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [code.trim(), name.trim(), is_active, id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Record updated successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A record with this code or name already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const delete_circle = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid circle ID.",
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
      `DELETE FROM telecom_circles WHERE id = $1 RETURNING id`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Circle not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Circle deleted successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (error.code === "23503") {
      return res.status(409).json({
        success: false,
        message: "This circle is used by another record, such as a plan.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_circle = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid circle ID.",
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
      `SELECT * FROM telecom_circles WHERE id = $1`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Circle not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Circle retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const fetch_plans = async (req, res) => {
  const client = await pool.connect();

  try {
    const operators = await pool.query(
      `SELECT code, id FROM service_operators WHERE service = 'prepaid' AND is_active = true`,
    );

    const circles = await pool.query(
      `SELECT code, id FROM telecom_circles WHERE is_active = true`,
    );

    for (const o of operators.rows) {
      for (const c of circles.rows) {
        const plans_data = await axios.post(
          "https://app.way2api.com/api/v1/mobile/recharge-plans",
          {
            operator: o.code,
            circle: c.code,
          },
          {
            headers: {
              Authorization: `Bearer ${process.env.WAY2API_TOKEN}`,
              "Content-Type": "application/json",
            },
          },
        );

        const plans = plans_data.data?.data?.result?.plans;
        console.log(plans);

        if (!Array.isArray(plans) || plans.length === 0) {
          continue;
        }

        await client.query("BEGIN");

        await client.query(
          `DELETE FROM prepaid_plans
         WHERE operator_id = $1 AND circle_id = $2`,
          [o.id, c.id],
        );

        for (const plan of plans) {
          await client.query(
            `INSERT INTO prepaid_plans (
            operator_id,
            circle_id,
            category,
            amount,
            validity_days,
            description,
            is_active
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              o.id,
              c.id,

              plan.category,
              plan.amount,
              plan.validity_days,
              plan.description,
              plan.status == "active" ? true : false,
            ],
          );
        }

        await client.query("COMMIT");
      }
    }

    return res.status(200).json({
      success: true,
      message: "Recharge plans updated successfully.",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to update recharge plans.",
    });
  } finally {
    client.release();
  }
};

export const create_plan = async (req, res) => {
  const {
    operator_id,
    circle_id,
    category,
    amount,
    validity_days,
    description,
  } = req.body ?? {};

  try {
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
      circle_id != null &&
      (typeof circle_id !== "string" ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(circle_id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid circle ID.",
      });
    }
    if (validity_days != null && typeof validity_days !== "number") {
      return res.status(400).json({
        success: false,
        message: "Invalid validity.",
      });
    }
    if (category != null && typeof category !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid category.",
      });
    }

    if (
      (typeof amount !== "string" && typeof amount !== "number") ||
      !/^\d{1,12}(\.\d{1,2})?$/.test(String(amount)) ||
      Number(amount) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan amount.",
      });
    }

    if (
      description != null &&
      (typeof description !== "string" || description.includes("\u0000"))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid description.",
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
      `INSERT INTO prepaid_plans (
         operator_id, circle_id, category, amount, validity_days, description
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        operator_id,
        circle_id ?? null,
        category,
        amount,
        validity_days,
        description?.trim() ?? null,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Record created successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const update_plan = async (req, res) => {
  const { id } = req.params;
  const {
    operator_id,
    circle_id,
    category,
    amount,
    validity_days,
    description,
  } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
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
      circle_id != null &&
      (typeof circle_id !== "string" ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(circle_id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid circle ID.",
      });
    }

    if (typeof category !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid category.",
      });
    }

    if (
      (typeof amount !== "string" && typeof amount !== "number") ||
      !/^\d{1,12}(\.\d{1,2})?$/.test(String(amount)) ||
      Number(amount) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan amount.",
      });
    }

    if (validity_days != null && typeof validity_days !== Number) {
      return res.status(400).json({
        success: false,
        message: "Invalid validity days.",
      });
    }

    if (
      description != null &&
      (typeof description !== "string" || description.includes("\u0000"))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid description.",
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
      `UPDATE prepaid_plans
       SET operator_id = $1,
           circle_id = $2,
           category = $3,
           amount = $4,
           validity = $5,
           description = $6,
       WHERE id = $7
       RETURNING *`,
      [
        operator_id,
        circle_id,
        category,
        amount,
        validity_days,
        description,
        id,
      ],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Record updated successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const delete_plan = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID.",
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
      `DELETE FROM prepaid_plans WHERE id = $1 RETURNING id`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Plan not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plan deleted successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (error.code === "23503") {
      return res.status(409).json({
        success: false,
        message: "This plan is used by another record.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_plan = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID.",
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
      `SELECT * FROM prepaid_plans WHERE id = $1`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Plan not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plan retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_admin_operators = async (req, res) => {
  const { service } = req.query;

  try {
    if (
      service !== undefined &&
      !["prepaid", "dth", "google-play"].includes(service)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid service.",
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
      `SELECT ${operator_columns}
       FROM service_operators
       WHERE ($1::text IS NULL OR service = $1)
       ORDER BY name, id`,
      [service ?? null],
    );

    return res.status(200).json({
      success: true,
      message: "Operators retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_admin_circles = async (req, res) => {
  try {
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
      `SELECT id, code, name, is_active, created_at, updated_at
       FROM telecom_circles
       ORDER BY name, id`,
      [],
    );

    return res.status(200).json({
      success: true,
      message: "Circles retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_admin_plans = async (req, res) => {
  const { operator_id, circle_id } = req.query;

  try {
    if (
      operator_id !== undefined &&
      (typeof operator_id !== "string" ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operator_id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator id.",
      });
    }

    if (
      circle_id !== undefined &&
      (typeof circle_id !== "string" ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(circle_id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid circle id.",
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
      `SELECT
      plans.*,
      o.name AS operator_name,
      c.name AS circle_name
   FROM prepaid_plans plans
   LEFT JOIN service_operators o ON o.id = plans.operator_id
   LEFT JOIN telecom_circles c ON c.id = plans.circle_id
   WHERE ($1::uuid IS NULL OR plans.operator_id = $1)
     AND ($2::uuid IS NULL OR plans.circle_id = $2)
   ORDER BY plans.id`,
      [operator_id ?? null, circle_id ?? null],
    );
    console.log(rows);
    return res.status(200).json({
      success: true,
      message: "Plans retrieved successfully.",
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};
