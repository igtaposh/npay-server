import { pool } from "../../config/db.js";

export const create_operator = async (req, res) => {
  const {
    code,
    name,
    service,
    logo_url,
    account_label,
    account_digits,
    min_amount = 1,
    max_amount = 100000,
    is_active = true,
  } = req.body ?? {};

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
      logo_url != null &&
      (typeof logo_url !== "string" ||
        logo_url.includes("\u0000") ||
        logo_url.trim().length > 2048)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid logo url.",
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

    const { rows } = await pool.query(
      `INSERT INTO service_operators (
         code, name, service, logo_url, account_label, account_digits,
         min_amount, max_amount, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        code.trim(),
        name.trim(),
        service,
        logo_url?.trim() ?? null,
        account_label?.trim() ?? null,
        account_digits ?? null,
        min_amount,
        max_amount,
        is_active,
      ],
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

export const update_operator = async (req, res) => {
  const { id } = req.params;
  const {
    code,
    name,
    service,
    logo_url,
    account_label,
    account_digits,
    min_amount = 1,
    max_amount = 100000,
    is_active = true,
  } = req.body ?? {};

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
      logo_url != null &&
      (typeof logo_url !== "string" ||
        logo_url.includes("\u0000") ||
        logo_url.trim().length > 2048)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid logo url.",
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

    const { rows } = await pool.query(
      `UPDATE service_operators
       SET code = $1,
           name = $2,
           service = $3,
           logo_url = $4,
           account_label = $5,
           account_digits = $6,
           min_amount = $7,
           max_amount = $8,
           is_active = $9,
           updated_at = NOW()
       WHERE id = $10
       RETURNING *`,
      [
        code.trim(),
        name.trim(),
        service,
        logo_url?.trim() ?? null,
        account_label?.trim() ?? null,
        account_digits ?? null,
        min_amount,
        max_amount,
        is_active,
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
      `DELETE FROM service_operators WHERE id = $1 RETURNING id`,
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
      message: "Operator deleted successfully.",
      data: rows[0],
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
      `SELECT * FROM service_operators WHERE id = $1`,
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

export const create_plan = async (req, res) => {
  const {
    operator_id,
    circle_id,
    code,
    name,
    category,
    amount,
    data_allowance,
    validity,
    channels,
    description,
    tag,
    is_active = true,
  } = req.body ?? {};

  try {
    if (
      typeof code !== "string" ||
      !code.trim() ||
      code.includes("\u0000") ||
      code.trim().length > 100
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
      name.trim().length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
      });
    }

    if (
      data_allowance != null &&
      (typeof data_allowance !== "string" ||
        data_allowance.includes("\u0000") ||
        data_allowance.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid data allowance.",
      });
    }

    if (
      validity != null &&
      (typeof validity !== "string" ||
        validity.includes("\u0000") ||
        validity.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid validity.",
      });
    }

    if (
      channels != null &&
      (typeof channels !== "string" ||
        channels.includes("\u0000") ||
        channels.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid channels.",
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

    if (
      tag != null &&
      (typeof tag !== "string" ||
        tag.includes("\u0000") ||
        tag.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid tag.",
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

    if (
      ![
        "popular",
        "unlimited",
        "data",
        "talktime",
        "isd",
        "topup",
        "dth",
        "gift-code",
      ].includes(category)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan category.",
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
      `INSERT INTO prepaid_plans (
         operator_id, circle_id, code, name, category, amount, data_allowance,
         validity, channels, description, tag, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        operator_id,
        circle_id ?? null,
        code.trim(),
        name.trim(),
        category,
        amount,
        data_allowance?.trim() ?? null,
        validity?.trim() ?? null,
        channels?.trim() ?? null,
        description?.trim() ?? null,
        tag?.trim() ?? null,
        is_active,
      ],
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

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Operator or circle does not exist.",
      });
    }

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
    code,
    name,
    category,
    amount,
    data_allowance,
    validity,
    channels,
    description,
    tag,
    is_active = true,
  } = req.body ?? {};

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
      code.trim().length > 100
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
      name.trim().length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
      });
    }

    if (
      data_allowance != null &&
      (typeof data_allowance !== "string" ||
        data_allowance.includes("\u0000") ||
        data_allowance.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid data allowance.",
      });
    }

    if (
      validity != null &&
      (typeof validity !== "string" ||
        validity.includes("\u0000") ||
        validity.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid validity.",
      });
    }

    if (
      channels != null &&
      (typeof channels !== "string" ||
        channels.includes("\u0000") ||
        channels.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid channels.",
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

    if (
      tag != null &&
      (typeof tag !== "string" ||
        tag.includes("\u0000") ||
        tag.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid tag.",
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

    if (
      ![
        "popular",
        "unlimited",
        "data",
        "talktime",
        "isd",
        "topup",
        "dth",
        "gift-code",
      ].includes(category)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan category.",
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
      `UPDATE prepaid_plans
       SET operator_id = $1,
           circle_id = $2,
           code = $3,
           name = $4,
           category = $5,
           amount = $6,
           data_allowance = $7,
           validity = $8,
           channels = $9,
           description = $10,
           tag = $11,
           is_active = $12,
           updated_at = NOW()
       WHERE id = $13
       RETURNING *`,
      [
        operator_id,
        circle_id ?? null,
        code.trim(),
        name.trim(),
        category,
        amount,
        data_allowance?.trim() ?? null,
        validity?.trim() ?? null,
        channels?.trim() ?? null,
        description?.trim() ?? null,
        tag?.trim() ?? null,
        is_active,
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
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A record with this code or name already exists.",
      });
    }

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Operator or circle does not exist.",
      });
    }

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
      `SELECT id, code, name, service, logo_url, account_label, account_digits,
              min_amount, max_amount, is_active, created_at, updated_at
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
      `SELECT plans.id, plans.operator_id, plans.circle_id, plans.code, plans.name,
              plans.category, plans.amount, plans.data_allowance, plans.validity,
              plans.channels, plans.description, plans.tag, plans.is_active,
              plans.created_at, plans.updated_at
       FROM prepaid_plans plans
       WHERE ($1::uuid IS NULL OR plans.operator_id = $1)
         AND ($2::uuid IS NULL OR plans.circle_id = $2)
       ORDER BY plans.name, plans.id`,
      [operator_id ?? null, circle_id ?? null],
    );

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
