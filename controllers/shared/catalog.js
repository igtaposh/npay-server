import { pool } from "../../config/db.js";

export const list_operators = async (req, res) => {
  const { service } = req.query;

  try {
    if (service !== undefined && !["prepaid", "dth", "google-play"].includes(service)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, code, name, service, logo_url, account_label, account_digits,
              min_amount, max_amount, is_active
       FROM service_operators
       WHERE is_active = TRUE
         AND ($1::text IS NULL OR service = $1)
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

export const list_circles = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, code, name, is_active
       FROM telecom_circles
       WHERE is_active = TRUE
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

export const list_plans = async (req, res) => {
  const { operator_id, circle_id } = req.query;

  try {
    if (operator_id !== undefined && (typeof operator_id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operator_id))) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator id.",
      });
    }

    if (circle_id !== undefined && (typeof circle_id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(circle_id))) {
      return res.status(400).json({
        success: false,
        message: "Invalid circle id.",
      });
    }

    const { rows } = await pool.query(
      `SELECT plans.id, plans.operator_id, plans.circle_id, plans.code, plans.name,
              plans.category, plans.amount, plans.data_allowance, plans.validity,
              plans.channels, plans.description, plans.tag, plans.is_active
       FROM prepaid_plans plans
       JOIN service_operators operators ON operators.id = plans.operator_id
       LEFT JOIN telecom_circles circles ON circles.id = plans.circle_id
       WHERE plans.is_active = TRUE
         AND operators.is_active = TRUE
         AND (plans.circle_id IS NULL OR circles.is_active = TRUE)
         AND ($1::uuid IS NULL OR plans.operator_id = $1)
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

