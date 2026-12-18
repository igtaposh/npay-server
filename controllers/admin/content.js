import { randomUUID } from "node:crypto";
import {
  PictureError,
  upload_profile_picture,
  delete_profile_picture,
} from "../../utils/profile_picture.js";
import { pool } from "../../config/db.js";

export const create_faq = async (req, res) => {
  const { question, answer } = req.body ?? {};

  try {
    if (
      typeof question !== "string" ||
      !question.trim() ||
      question.includes("\u0000") ||
      question.trim().length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid question.",
      });
    }

    if (
      typeof answer !== "string" ||
      !answer.trim() ||
      answer.includes("\u0000")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid answer.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO faq (
         question, answer
       )
       VALUES ($1, $2)
       RETURNING *`,
      [question.trim(), answer.trim()],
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

export const update_faq = async (req, res) => {
  const { id } = req.params;
  const { question, answer } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    if (
      typeof question !== "string" ||
      !question.trim() ||
      question.includes("\u0000") ||
      question.trim().length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid question.",
      });
    }

    if (
      typeof answer !== "string" ||
      !answer.trim() ||
      answer.includes("\u0000")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid answer.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `UPDATE faq
       SET question = $1,
           answer = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [question.trim(), answer.trim(), id],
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

export const delete_faq = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `DELETE FROM faq WHERE id = $1 RETURNING id`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "FAQ not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "FAQ deleted successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const create_privacy_policy = async (req, res) => {
  const { title, text } = req.body ?? {};

  try {
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.includes("\u0000") ||
      title.trim().length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid title.",
      });
    }

    if (typeof text !== "string" || !text.trim() || text.includes("\u0000")) {
      return res.status(400).json({
        success: false,
        message: "Invalid text.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO privacy_policy (
         title, text
       )
       VALUES ($1, $2)
       RETURNING *`,
      [title.trim(), text.trim()],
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

export const update_privacy_policy = async (req, res) => {
  const { id } = req.params;
  const { title, text } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.includes("\u0000") ||
      title.trim().length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid title.",
      });
    }

    if (typeof text !== "string" || !text.trim() || text.includes("\u0000")) {
      return res.status(400).json({
        success: false,
        message: "Invalid text.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `UPDATE privacy_policy
       SET title = $1,
           text = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [title.trim(), text.trim(), id],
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

export const delete_privacy_policy = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `DELETE FROM privacy_policy WHERE id = $1 RETURNING id`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Privacy policy not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Privacy policy deleted successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const create_company_details = async (req, res) => {
  const { head_office, sub_office, email, phone, whatsapp, work_hours } =
    req.body ?? {};

  try {
    if (
      typeof head_office !== "string" ||
      !head_office.trim() ||
      head_office.includes("\u0000")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid head office.",
      });
    }

    if (
      work_hours != null &&
      (typeof work_hours !== "string" ||
        work_hours.includes("\u0000") ||
        work_hours.trim().length > 150)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid work hours.",
      });
    }

    if (sub_office != null && typeof sub_office !== "object") {
      return res.status(400).json({
        success: false,
        message: "Sub office must be a JSON object or array.",
      });
    }

    if (
      typeof email !== "string" ||
      email.trim().length > 255 ||
      !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid company email.",
      });
    }

    if (typeof phone !== "string" || !/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Invalid company phone.",
      });
    }

    if (
      whatsapp != null &&
      (typeof whatsapp !== "string" || !/^[6-9]\d{9}$/.test(whatsapp))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid WhatsApp number.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO company_details (
         head_office, sub_office, email, phone, whatsapp, work_hours
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        head_office.trim(),
        sub_office == null ? null : JSON.stringify(sub_office),
        email.trim().toLowerCase(),
        phone,
        whatsapp ?? null,
        work_hours?.trim() ?? null,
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

export const update_company_details = async (req, res) => {
  const { id } = req.params;
  const { head_office, sub_office, email, phone, whatsapp, work_hours } =
    req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    if (
      typeof head_office !== "string" ||
      !head_office.trim() ||
      head_office.includes("\u0000")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid head office.",
      });
    }

    if (
      work_hours != null &&
      (typeof work_hours !== "string" ||
        work_hours.includes("\u0000") ||
        work_hours.trim().length > 150)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid work hours.",
      });
    }

    if (sub_office != null && typeof sub_office !== "object") {
      return res.status(400).json({
        success: false,
        message: "Sub office must be a JSON object or array.",
      });
    }

    if (
      typeof email !== "string" ||
      email.trim().length > 255 ||
      !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid company email.",
      });
    }

    if (typeof phone !== "string" || !/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Invalid company phone.",
      });
    }

    if (
      whatsapp != null &&
      (typeof whatsapp !== "string" || !/^[6-9]\d{9}$/.test(whatsapp))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid WhatsApp number.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `UPDATE company_details
       SET head_office = $1,
           sub_office = $2,
           email = $3,
           phone = $4,
           whatsapp = $5,
           work_hours = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        head_office.trim(),
        sub_office == null ? null : JSON.stringify(sub_office),
        email.trim().toLowerCase(),
        phone,
        whatsapp ?? null,
        work_hours?.trim() ?? null,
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

export const delete_company_details = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `DELETE FROM company_details WHERE id = $1 RETURNING id`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Company details record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Company details record deleted successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

// Multipart fields arrive as strings. Keep the JSON validation below unchanged.
function team_contact_fields(req) {
  const body = { ...req.body };
  if (req.is("multipart/form-data")) {
    if (typeof body.sort_order === "string" && /^-?\d+$/.test(body.sort_order)) {
      body.sort_order = Number(body.sort_order);
    }
    if (body.is_active === "true") body.is_active = true;
    if (body.is_active === "false") body.is_active = false;
  }
  return body;
}

export const create_team_contact = async (req, res) => {
  const {
    role,
    role_full,
    name,
    phone,
    whatsapp,
    image_url,
    remove_picture = false,
    sort_order = 0,
    is_active = true,
  } = team_contact_fields(req);
  let picture;

  try {
    if (
      typeof role !== "string" ||
      !role.trim() ||
      role.includes("\u0000") ||
      role.trim().length > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid role.",
      });
    }

    if (
      typeof role_full !== "string" ||
      !role_full.trim() ||
      role_full.includes("\u0000") ||
      role_full.trim().length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid role full.",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.includes("\u0000") ||
      name.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
      });
    }

    if (
      typeof phone !== "string" ||
      !phone.trim() ||
      phone.includes("\u0000") ||
      phone.trim().length > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid phone.",
      });
    }

    if (
      whatsapp != null &&
      (typeof whatsapp !== "string" ||
        whatsapp.includes("\u0000") ||
        whatsapp.trim().length > 20)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid whatsapp.",
      });
    }

    if (
      image_url !== undefined ||
      typeof remove_picture !== "boolean" ||
      (remove_picture && req.file)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please upload a photo or remove the current one.",
      });
    }

    if (
      !Number.isInteger(sort_order) ||
      sort_order < -2147483648 ||
      sort_order > 2147483647
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid sort order.",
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
    if (req.file) {
      picture = await upload_profile_picture(req.file, id, "team-contact");
    }

    const { rows } = await pool.query(
      `INSERT INTO team_contacts (
         role, role_full, name, phone, whatsapp, image_url, sort_order, is_active,
         id, imagekit_file_id, avatar_thumbnail
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id, role, role_full, name, phone, whatsapp, image_url, avatar_thumbnail,
                 sort_order, is_active, created_at, updated_at`,
      [
        role.trim(),
        role_full.trim(),
        name.trim(),
        phone.trim(),
        whatsapp?.trim() ?? null,
        picture?.url ?? null,
        sort_order,
        is_active,
        id,
        picture?.fileId,
        picture?.thumbnail,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Record created successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (error instanceof PictureError) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    if (picture && error.severity === "ERROR") await delete_profile_picture(picture.fileId);
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const update_team_contact = async (req, res) => {
  const { id } = req.params;
  const {
    role,
    role_full,
    name,
    phone,
    whatsapp,
    image_url,
    remove_picture = false,
    sort_order = 0,
    is_active = true,
  } = team_contact_fields(req);
  let picture;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    if (
      typeof role !== "string" ||
      !role.trim() ||
      role.includes("\u0000") ||
      role.trim().length > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid role.",
      });
    }

    if (
      typeof role_full !== "string" ||
      !role_full.trim() ||
      role_full.includes("\u0000") ||
      role_full.trim().length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid role full.",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.includes("\u0000") ||
      name.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
      });
    }

    if (
      typeof phone !== "string" ||
      !phone.trim() ||
      phone.includes("\u0000") ||
      phone.trim().length > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid phone.",
      });
    }

    if (
      whatsapp != null &&
      (typeof whatsapp !== "string" ||
        whatsapp.includes("\u0000") ||
        whatsapp.trim().length > 20)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid whatsapp.",
      });
    }

    if (
      image_url !== undefined ||
      typeof remove_picture !== "boolean" ||
      (remove_picture && req.file)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please upload a photo or remove the current one.",
      });
    }

    if (
      !Number.isInteger(sort_order) ||
      sort_order < -2147483648 ||
      sort_order > 2147483647
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid sort order.",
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

    const change_picture = Boolean(req.file || remove_picture);
    let previous_file_id;
    if (change_picture) {
      const current = await pool.query(
        "SELECT imagekit_file_id FROM team_contacts WHERE id = $1",
        [id],
      );
      if (!current.rowCount) {
        return res.status(404).json({ success: false, message: "Record not found." });
      }
      previous_file_id = current.rows[0].imagekit_file_id;
      if (req.file) {
        picture = await upload_profile_picture(req.file, id, "team-contact");
      }
    }

    const { rows } = await pool.query(
      `UPDATE team_contacts
       SET role = $1,
           role_full = $2,
           name = $3,
           phone = $4,
           whatsapp = $5,
           image_url = CASE WHEN $10 THEN $6 ELSE image_url END,
           imagekit_file_id = CASE WHEN $10 THEN $11 ELSE imagekit_file_id END,
           avatar_thumbnail = CASE WHEN $10 THEN $12 ELSE avatar_thumbnail END,
           sort_order = $7,
           is_active = $8,
           updated_at = NOW()
       WHERE id = $9 AND (NOT $10 OR imagekit_file_id IS NOT DISTINCT FROM $13)
       RETURNING id, role, role_full, name, phone, whatsapp, image_url, avatar_thumbnail,
                 sort_order, is_active, created_at, updated_at`,
      [
        role.trim(),
        role_full.trim(),
        name.trim(),
        phone.trim(),
        whatsapp?.trim() ?? null,
        picture?.url ?? null,
        sort_order,
        is_active,
        id,
        change_picture,
        picture?.fileId,
        picture?.thumbnail,
        previous_file_id,
      ],
    );

    if (rows.length === 0 && change_picture) {
      await delete_profile_picture(picture?.fileId);
      return res.status(409).json({
        success: false,
        message: "Contact changed. Reopen the contact and try again.",
      });
    }

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Record not found.",
      });
    }

    if (change_picture) await delete_profile_picture(previous_file_id);

    return res.status(200).json({
      success: true,
      message: "Record updated successfully.",
      data: rows[0],
    });
  } catch (error) {
    if (error instanceof PictureError) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    if (picture && error.severity === "ERROR") await delete_profile_picture(picture.fileId);
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const delete_team_contact = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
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
      `DELETE FROM team_contacts WHERE id = $1 RETURNING id, imagekit_file_id`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Team contact not found.",
      });
    }

    await delete_profile_picture(rows[0].imagekit_file_id);
    return res.status(200).json({
      success: true,
      message: "Team contact deleted successfully.",
      data: { id: rows[0].id },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const create_developer_details = async (req, res) => {
  const { name, company, role, github, instagram } = req.body ?? {};

  try {
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.includes("\u0000") ||
      name.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
      });
    }

    if (
      typeof company !== "string" ||
      !company.trim() ||
      company.includes("\u0000") ||
      company.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid company.",
      });
    }

    if (
      typeof role !== "string" ||
      !role.trim() ||
      role.includes("\u0000") ||
      role.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid role.",
      });
    }

    if (
      github != null &&
      (typeof github !== "string" ||
        github.includes("\u0000") ||
        github.trim().length > 150)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid github.",
      });
    }

    if (
      instagram != null &&
      (typeof instagram !== "string" ||
        instagram.includes("\u0000") ||
        instagram.trim().length > 150)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid instagram.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO developer_details (
         name, company, role, github, instagram
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        name.trim(),
        company.trim(),
        role.trim(),
        github?.trim() ?? null,
        instagram?.trim() ?? null,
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

export const update_developer_details = async (req, res) => {
  const { id } = req.params;
  const { name, company, role, github, instagram } = req.body ?? {};

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.includes("\u0000") ||
      name.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
      });
    }

    if (
      typeof company !== "string" ||
      !company.trim() ||
      company.includes("\u0000") ||
      company.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid company.",
      });
    }

    if (
      typeof role !== "string" ||
      !role.trim() ||
      role.includes("\u0000") ||
      role.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid role.",
      });
    }

    if (
      github != null &&
      (typeof github !== "string" ||
        github.includes("\u0000") ||
        github.trim().length > 150)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid github.",
      });
    }

    if (
      instagram != null &&
      (typeof instagram !== "string" ||
        instagram.includes("\u0000") ||
        instagram.trim().length > 150)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid instagram.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `UPDATE developer_details
       SET name = $1,
           company = $2,
           role = $3,
           github = $4,
           instagram = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        name.trim(),
        company.trim(),
        role.trim(),
        github?.trim() ?? null,
        instagram?.trim() ?? null,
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

export const delete_developer_details = async (req, res) => {
  const { id } = req.params;

  try {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid record ID.",
      });
    }

    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `DELETE FROM developer_details WHERE id = $1 RETURNING id`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Developer details record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Developer details record deleted successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const list_admin_faqs = async (req, res) => {
  try {
    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, question, answer, updated_at
       FROM faq
       ORDER BY created_at, id`,
      [],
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

export const list_admin_privacy_policies = async (req, res) => {
  try {
    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, title, text, updated_at
       FROM privacy_policy
       ORDER BY created_at DESC, id`,
      [],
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

export const list_admin_company_details = async (req, res) => {
  try {
    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, head_office, sub_office, email, phone, whatsapp, work_hours, updated_at
       FROM company_details
       ORDER BY created_at, id`,
      [],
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

export const list_admin_team_contacts = async (req, res) => {
  try {
    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, role, role_full, name, phone, whatsapp, image_url, avatar_thumbnail, sort_order, is_active
       FROM team_contacts
       ORDER BY sort_order, id`,
      [],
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

export const list_admin_developer_details = async (req, res) => {
  try {
    const admin = await pool.query(
      `SELECT id FROM admins WHERE id = $1`,
      [req.admin.id],
    );

    if (admin.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, name, company, role, github, instagram, updated_at
       FROM developer_details
       ORDER BY created_at, id`,
      [],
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
