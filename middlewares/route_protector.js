import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

export const admin_route_protector = (req, res, next) => {
  try {
    const token =
      req.cookies?.token || req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    req.admin = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }
};

const account_route_protector = (role, require_verification) => {
  const table = role === "distributor" ? "distributors" : "retailers";

  return async (req, res, next) => {
    let decoded;

    try {
      const token =
        req.cookies?.token || req.headers.authorization?.split(" ")[1];

      if (!token) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token.",
      });
    }

    if (decoded.role !== role) {
      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    try {
      const { rows } = await pool.query(
        `SELECT id, status, is_email_verified, is_phone_verified
         FROM ${table}
         WHERE id = $1 AND credentials_changed_at = $2`,
        [decoded.id, decoded.credentials_changed_at],
      );

      const account = rows[0];

      if (!account) {
        return res.status(401).json({
          success: false,
          message: "Your session has expired. Please log in again.",
        });
      }

      if (account.status !== "active") {
        return res.status(403).json({
          success: false,
          message: "Your account is inactive.",
        });
      }

      if (require_verification && !account.is_email_verified) {
        return res.status(403).json({
          success: false,
          message: "Your email is not verified. Please verify it first.",
        });
      }

      if (require_verification && !account.is_phone_verified) {
        return res.status(403).json({
          success: false,
          message: "Your phone is not verified. Please verify it first.",
        });
      }

      req[role] = decoded;
      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Internal server error (500).",
      });
    }
  };
};

export const distributor_route_protector = account_route_protector("distributor", true);
export const retailer_route_protector = account_route_protector("retailer", true);
export const distributor_account_protector = account_route_protector("distributor", false);
export const retailer_account_protector = account_route_protector("retailer", false);
