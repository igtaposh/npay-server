import { pool } from "../../config/db.js";

export const list_faqs = async (req, res) => {
  try {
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

export const list_privacy_policies = async (req, res) => {
  try {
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

export const list_company_details = async (req, res) => {
  try {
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

export const list_team_contacts = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, role, role_full, name, phone, whatsapp, image_url, sort_order, is_active
       FROM team_contacts
       WHERE is_active = TRUE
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

export const list_developer_details = async (req, res) => {
  try {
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

