import { pool } from "../../config/db.js";
import bcrypt from "bcrypt";
import { randomInt } from "node:crypto";
import { sent_email_otp } from "../../utils/sent_email_otp.js";
import { sent_phone_otp } from "../../utils/sent_phone_otp.js";
import { encrypt, decrypt } from "../../utils/crypto.js";
import jwt from "jsonwebtoken";

export const distributor_login = async (req, res) => {
  const { email, password } = req.body ?? {};

  try {
    if (
      typeof email !== "string" ||
      email.trim().length > 255 ||
      email.includes("\u0000") ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" ||
      password.length === 0 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email ID and password.",
      });
    }

    const { rows } = await pool.query(
      `SELECT * FROM distributors WHERE LOWER(email) = $1`,
      [email.trim().toLowerCase()],
    );

    const distributor = rows[0];

    if (rows.length !== 1 || !distributor.password_hash) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (distributor.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive.",
      });
    }

    if (distributor.login_locked_until > new Date()) {
      const minutes = Math.ceil(
        (distributor.login_locked_until - Date.now()) / 60000,
      );
      return res.status(423).json({
        success: false,
        message: `Your account is locked. Please try after ${minutes} minutes.`,
      });
    }

    const is_match_password = await bcrypt.compare(
      password,
      distributor.password_hash,
    );

    if (!is_match_password) {
      const { rows: attempts } = await pool.query(
        `UPDATE distributors
         SET failed_login_attempts = CASE WHEN login_locked_until <= NOW()
             THEN 1 ELSE failed_login_attempts + 1 END,
             login_locked_until = CASE WHEN login_locked_until <= NOW() THEN NULL
             WHEN failed_login_attempts + 1 >= 4 THEN NOW() + INTERVAL '30 minutes' END,
             updated_at = NOW()
         WHERE id = $1 AND status = 'active' AND password_hash = $2 AND email = $3
           AND (login_locked_until IS NULL OR login_locked_until <= NOW())
         RETURNING failed_login_attempts, login_locked_until`,
        [distributor.id, distributor.password_hash, distributor.email],
      );

      if (!attempts[0] || attempts[0].login_locked_until) {
        return res.status(423).json({
          success: false,
          message: "Login is temporarily unavailable. Please try again later.",
        });
      }

      return res.status(401).json({
        success: false,
        message: `Invalid email or password. You have ${4 - attempts[0].failed_login_attempts} attempts left.`,
      });
    }

    const { rows: logged_in } = await pool.query(
      `UPDATE distributors
       SET last_login_at = NOW(), updated_at = NOW(),
           login_locked_until = NULL, failed_login_attempts = 0
       WHERE id = $1 AND status = 'active' AND password_hash = $2 AND email = $3
         AND (login_locked_until IS NULL OR login_locked_until <= NOW())
       RETURNING credentials_changed_at::text, is_email_verified, is_phone_verified`,
      [distributor.id, distributor.password_hash, distributor.email],
    );

    if (!logged_in[0]) {
      return res.status(409).json({
        success: false,
        message: "Account details changed. Please try again.",
      });
    }

    const data = {
      is_email_verified: logged_in[0].is_email_verified,
      is_phone_verified: logged_in[0].is_phone_verified,
    };
    const token = jwt.sign(
      {
        id: distributor.id,
        role: "distributor",
        credentials_changed_at: logged_in[0].credentials_changed_at,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Logged in successfully.",
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const sent_distributor_reset_otp = async (req, res) => {
  const { email } = req.body ?? {};

  if (
    typeof email !== "string" ||
    email.trim().length > 255 ||
    email.includes("\u0000") ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid email address.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT id, email, phone FROM distributors
       WHERE LOWER(email) = $1 AND status = 'active'
       FOR UPDATE`,
      [email.trim().toLowerCase()],
    );

    if (rows.length !== 1) {
      await client.query("ROLLBACK");
      return res.status(200).json({
        success: true,
        message: "If the account exists, an OTP will be sent.",
      });
    }

    const distributor = rows[0];

    const otp = randomInt(100000, 1000000).toString();
    const hashed_otp = await bcrypt.hash(
      otp,
      Number(process.env.SALT_ROUNDS || 12),
    );

    const saved = await client.query(
      `INSERT INTO distributors_otps (email, phone, otp, purpose)
       VALUES ($1, $2, $3, 'reset')
       ON CONFLICT (email, purpose) DO UPDATE
       SET id = EXCLUDED.id, otp = EXCLUDED.otp, phone = EXCLUDED.phone,
           created_at = NOW(), expires_at = NOW() + INTERVAL '10 minutes',
           failed_attempts = 0, is_verified = FALSE
       WHERE distributors_otps.created_at <= NOW() - INTERVAL '1 minute'
       RETURNING id`,
      [distributor.email, distributor.phone, hashed_otp],
    );

    if (saved.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(200).json({
        success: true,
        message: "If the account exists, an OTP will be sent.",
      });
    }

    await sent_email_otp(distributor.email, otp, "distributor", "reset");

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "If the account exists, an OTP will be sent.",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Unable to send password reset OTP.");
    return res.status(200).json({
      success: true,
      message: "If the account exists, an OTP will be sent.",
    });
  } finally {
    client.release();
  }
};

export const verify_distributor_reset_otp = async (req, res) => {
  const { email, otp } = req.body ?? {};

  if (
    typeof email !== "string" ||
    email.trim().length > 255 ||
    email.includes("\u0000") ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid email address.",
    });
  }

  if (
    !["string", "number"].includes(typeof otp) ||
    !/^\d{6}$/.test(String(otp))
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid OTP.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT id, email, phone FROM distributors
       WHERE LOWER(email) = $1 AND status = 'active'
       FOR UPDATE`,
      [email.trim().toLowerCase()],
    );

    if (rows.length !== 1) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "OTP expired, invalid or attempts exceeded.",
      });
    }

    const distributor = rows[0];

    const { rows: codes } = await client.query(
      `SELECT id, otp FROM distributors_otps
       WHERE email = $1 AND phone = $2 AND purpose = 'reset'
         AND expires_at > clock_timestamp() AND failed_attempts < 5 AND is_verified = FALSE
       FOR UPDATE`,
      [distributor.email, distributor.phone],
    );

    if (!codes[0]) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "OTP expired, invalid or attempts exceeded.",
      });
    }

    const is_match_otp = await bcrypt.compare(String(otp), codes[0].otp);

    if (!is_match_otp) {
      await client.query(
        `UPDATE distributors_otps SET failed_attempts = failed_attempts + 1 WHERE id = $1`,
        [codes[0].id],
      );
      await client.query("COMMIT");
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
      });
    }

    const encrypted_email = encrypt(
      `distributor:${distributor.id}:${codes[0].id}`,
    );

    await client.query(
      `UPDATE distributors_otps SET is_verified = TRUE WHERE id = $1`,
      [codes[0].id],
    );
    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
      encrypted_email,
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

export const reset_distributor_password = async (req, res) => {
  const { encrypted_email, password_hash } = req.body ?? {};

  if (
    typeof password_hash !== "string" ||
    !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,72}$/.test(
      password_hash,
    ) ||
    Buffer.byteLength(password_hash, "utf8") > 72
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Password must contain at least 8 characters, uppercase, lowercase, number and special character.",
    });
  }

  let id;
  let otp_id;

  try {
    const [reset_role, account_id, code_id] =
      decrypt(encrypted_email).split(":");
    const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

    if (
      reset_role !== "distributor" ||
      !uuid.test(account_id) ||
      !uuid.test(code_id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid password reset request.",
      });
    }

    id = account_id;
    otp_id = code_id;
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Invalid password reset request.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT email, phone FROM distributors WHERE id = $1 AND status = 'active' FOR UPDATE`,
      [id],
    );

    if (!rows[0]) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Invalid password reset request.",
      });
    }

    const consumed = await client.query(
      `DELETE FROM distributors_otps
       WHERE id = $1 AND email = $2 AND phone = $3 AND purpose = 'reset'
         AND is_verified = TRUE AND expires_at > clock_timestamp()
       RETURNING id`,
      [otp_id, rows[0].email, rows[0].phone],
    );

    if (consumed.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Password reset request expired or already used.",
      });
    }

    const new_password_hash = await bcrypt.hash(password_hash, 12);

    await client.query(
      `UPDATE distributors
       SET password_hash = $1, credentials_changed_at = clock_timestamp(), updated_at = NOW(),
           failed_login_attempts = 0, login_locked_until = NULL
       WHERE id = $2`,
      [new_password_hash, id],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Password reset successfully.",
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

export const distributor_logout = async (req, res) => {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const sent_distributor_email_otp = async (req, res) => {
  const { email } = req.body ?? {};

  if (
    typeof email !== "string" ||
    email.trim().length > 255 ||
    email.includes("\u0000") ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid email address.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT id, email, phone FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2
         AND LOWER(email) = $3
       FOR UPDATE`,
      [
        req.distributor.id,
        req.distributor.credentials_changed_at,
        email.trim().toLowerCase(),
      ],
    );

    if (rows.length !== 1) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Contact details do not match your account.",
      });
    }

    const distributor = rows[0];

    const otp = randomInt(100000, 1000000).toString();
    const hashed_otp = await bcrypt.hash(
      otp,
      Number(process.env.SALT_ROUNDS || 12),
    );

    const saved = await client.query(
      `INSERT INTO distributors_otps (email, phone, otp, purpose)
       VALUES ($1, $2, $3, 'verify')
       ON CONFLICT (email, purpose) DO UPDATE
       SET id = EXCLUDED.id, otp = EXCLUDED.otp, phone = EXCLUDED.phone,
           created_at = NOW(), expires_at = NOW() + INTERVAL '10 minutes',
           failed_attempts = 0, is_verified = FALSE
       WHERE distributors_otps.created_at <= NOW() - INTERVAL '1 minute'
       RETURNING id`,
      [distributor.email, distributor.phone, hashed_otp],
    );

    if (saved.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(429).json({
        success: false,
        message: "Please wait one minute before requesting another OTP.",
      });
    }

    await sent_email_otp(distributor.email, otp, "distributor", "verify");

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Verification OTP sent successfully.",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({
      success: false,
      message: "Unable to send verification OTP.",
    });
  } finally {
    client.release();
  }
};

export const verify_distributor_email_otp = async (req, res) => {
  const { email, otp } = req.body ?? {};

  if (
    typeof email !== "string" ||
    email.trim().length > 255 ||
    email.includes("\u0000") ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid email address.",
    });
  }

  if (
    !["string", "number"].includes(typeof otp) ||
    !/^\d{6}$/.test(String(otp))
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid OTP.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT id, email, phone FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2
         AND LOWER(email) = $3
       FOR UPDATE`,
      [
        req.distributor.id,
        req.distributor.credentials_changed_at,
        email.trim().toLowerCase(),
      ],
    );

    if (rows.length !== 1) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "OTP expired, invalid or attempts exceeded.",
      });
    }

    const distributor = rows[0];

    const { rows: codes } = await client.query(
      `SELECT id, otp FROM distributors_otps
       WHERE email = $1 AND phone = $2 AND purpose = 'verify'
         AND expires_at > clock_timestamp() AND failed_attempts < 5 AND is_verified = FALSE
       FOR UPDATE`,
      [distributor.email, distributor.phone],
    );

    if (!codes[0]) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "OTP expired, invalid or attempts exceeded.",
      });
    }

    const is_match_otp = await bcrypt.compare(String(otp), codes[0].otp);

    if (!is_match_otp) {
      await client.query(
        `UPDATE distributors_otps SET failed_attempts = failed_attempts + 1 WHERE id = $1`,
        [codes[0].id],
      );
      await client.query("COMMIT");
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
      });
    }

    await client.query(`DELETE FROM distributors_otps WHERE id = $1`, [
      codes[0].id,
    ]);
    await client.query(
      `UPDATE distributors SET is_email_verified = TRUE, updated_at = NOW() WHERE id = $1`,
      [distributor.id],
    );
    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Email verified successfully.",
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

export const sent_distributor_phone_otp = async (req, res) => {
  const { phone } = req.body ?? {};

  if (typeof phone !== "string" || !/^[6-9]\d{9}$/.test(phone)) {
    return res.status(400).json({
      success: false,
      message: "Invalid phone number.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT id, email, phone FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2
         AND phone = $3
       FOR UPDATE`,
      [req.distributor.id, req.distributor.credentials_changed_at, phone],
    );

    if (rows.length !== 1) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Contact details do not match your account.",
      });
    }

    const distributor = rows[0];

    const otp = randomInt(100000, 1000000).toString();
    const hashed_otp = await bcrypt.hash(
      otp,
      Number(process.env.SALT_ROUNDS || 12),
    );

    const saved = await client.query(
      `INSERT INTO distributors_otps (email, phone, otp, purpose)
       VALUES ($1, $2, $3, 'verify_phone')
       ON CONFLICT (email, purpose) DO UPDATE
       SET id = EXCLUDED.id, otp = EXCLUDED.otp, phone = EXCLUDED.phone,
           created_at = NOW(), expires_at = NOW() + INTERVAL '10 minutes',
           failed_attempts = 0, is_verified = FALSE
       WHERE distributors_otps.created_at <= NOW() - INTERVAL '1 minute'
       RETURNING id`,
      [distributor.email, distributor.phone, hashed_otp],
    );

    if (saved.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(429).json({
        success: false,
        message: "Please wait one minute before requesting another OTP.",
      });
    }

    await sent_phone_otp(distributor.phone, otp);

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Verification OTP sent successfully.",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({
      success: false,
      message: "Unable to send verification OTP.",
    });
  } finally {
    client.release();
  }
};

export const verify_distributor_phone_otp = async (req, res) => {
  const { phone, otp } = req.body ?? {};

  if (typeof phone !== "string" || !/^[6-9]\d{9}$/.test(phone)) {
    return res.status(400).json({
      success: false,
      message: "Invalid phone number.",
    });
  }

  if (
    !["string", "number"].includes(typeof otp) ||
    !/^\d{6}$/.test(String(otp))
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid OTP.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT id, email, phone FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2
         AND phone = $3
       FOR UPDATE`,
      [req.distributor.id, req.distributor.credentials_changed_at, phone],
    );

    if (rows.length !== 1) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "OTP expired, invalid or attempts exceeded.",
      });
    }

    const distributor = rows[0];

    const { rows: codes } = await client.query(
      `SELECT id, otp FROM distributors_otps
       WHERE email = $1 AND phone = $2 AND purpose = 'verify_phone'
         AND expires_at > clock_timestamp() AND failed_attempts < 5 AND is_verified = FALSE
       FOR UPDATE`,
      [distributor.email, distributor.phone],
    );

    if (!codes[0]) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "OTP expired, invalid or attempts exceeded.",
      });
    }

    const is_match_otp = await bcrypt.compare(String(otp), codes[0].otp);

    if (!is_match_otp) {
      await client.query(
        `UPDATE distributors_otps SET failed_attempts = failed_attempts + 1 WHERE id = $1`,
        [codes[0].id],
      );
      await client.query("COMMIT");
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
      });
    }

    await client.query(`DELETE FROM distributors_otps WHERE id = $1`, [
      codes[0].id,
    ]);
    await client.query(
      `UPDATE distributors SET is_phone_verified = TRUE, updated_at = NOW() WHERE id = $1`,
      [distributor.id],
    );
    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Phone verified successfully.",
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

export const get_distributor_profile = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, email, phone, business_name, business_address, pan, adhar, gst,
              status, remark, is_email_verified, is_phone_verified,
              created_at, updated_at, last_login_at, credentials_changed_at, COALESCE(distributor_name, business_name) AS distributor_name,
            distributor_image_link, distributor_slug
       FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2`,
      [req.distributor.id, req.distributor.credentials_changed_at],
    );

    if (!rows[0]) {
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile retrieved successfully.",
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const change_distributor_password = async (req, res) => {
  const { password, password_hash } = req.body ?? {};

  if (
    typeof password !== "string" ||
    password.length === 0 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({
      success: false,
      message: "Current password is required.",
    });
  }

  if (
    typeof password_hash !== "string" ||
    !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,72}$/.test(
      password_hash,
    ) ||
    Buffer.byteLength(password_hash, "utf8") > 72
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Password must contain at least 8 characters, uppercase, lowercase, number and special character.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT email, password_hash FROM distributors
       WHERE id = $1 AND status = 'active' AND credentials_changed_at = $2
       FOR UPDATE`,
      [req.distributor.id, req.distributor.credentials_changed_at],
    );

    if (!rows[0]) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
      });
    }

    const distributor = rows[0];
    const is_match_password =
      distributor.password_hash &&
      (await bcrypt.compare(password, distributor.password_hash));

    if (!is_match_password) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Incorrect current password.",
      });
    }

    const new_password_hash = await bcrypt.hash(password_hash, 12);

    await client.query(
      `UPDATE distributors SET password_hash = $1, updated_at = NOW(),
         credentials_changed_at = clock_timestamp(), failed_login_attempts = 0, login_locked_until = NULL
       WHERE id = $2`,
      [new_password_hash, req.distributor.id],
    );
    await client.query(
      `DELETE FROM distributors_otps WHERE email = $1 AND purpose = 'reset'`,
      [distributor.email],
    );
    await client.query("COMMIT");

    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
    return res.status(200).json({
      success: true,
      message: "Password changed successfully.",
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
