import {
  PictureError,
  upload_profile_picture,
  delete_profile_picture,
} from "../../utils/profile_picture.js";
import { pool } from "../../config/db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { encrypt } from "../../utils/crypto.js";
import { decrypt } from "../../utils/crypto.js";
import { randomInt } from "node:crypto";
import { sent_email_otp } from "../../utils/sent_email_otp.js";

export const admin_login = async (req, res) => {
  const { email, password } = req.body;

  try {
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email ID.",
      });
    }

    if (
      typeof password !== "string" ||
      password.length === 0 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid password.",
      });
    }

    const is_admin_exists = await pool.query(
      `SELECT * FROM admins WHERE email = $1`,
      [email.trim().toLowerCase()],
    );

    if (is_admin_exists.rowCount === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const admin = is_admin_exists.rows[0];

    if (admin.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive.",
      });
    }

    // Check if the account is currently locked
    if (
      admin.login_locked_until &&
      new Date(admin.login_locked_until) > new Date()
    ) {
      const remaining_minutes = Math.ceil(
        (new Date(admin.login_locked_until).getTime() - Date.now()) / 60000,
      );

      return res.status(423).json({
        success: false,
        message: `Your account is locked. Please try after ${remaining_minutes} minutes.`,
      });
    }

    // Compare password
    const is_match_password = await bcrypt.compare(
      password,
      admin.password_hash,
    );

    if (!is_match_password) {
      const failed_login_attempts = await pool.query(
        `UPDATE admins
         SET failed_login_attempts =
           CASE
             WHEN login_locked_until <= NOW() THEN 1
             ELSE failed_login_attempts + 1
           END,
         login_locked_until =
           CASE
             WHEN login_locked_until <= NOW() THEN NULL
             WHEN failed_login_attempts + 1 >= 4
               THEN NOW() + INTERVAL '30 minutes'
             ELSE NULL
           END
         WHERE id = $1
         AND (
           login_locked_until IS NULL
           OR login_locked_until <= NOW()
         )
         RETURNING failed_login_attempts, login_locked_until`,
        [admin.id],
      );

      if (
        failed_login_attempts.rowCount === 0 ||
        failed_login_attempts.rows[0].login_locked_until
      ) {
        return res.status(423).json({
          success: false,
          message: "Your account has been locked for 30 minutes.",
        });
      }

      const remaining_attempts =
        4 - failed_login_attempts.rows[0].failed_login_attempts;

      return res.status(401).json({
        success: false,
        message: `Invalid email or password. You have ${remaining_attempts} attempts left.`,
      });
    }

    // Reset failed attempts after successful login
    const login_result = await pool.query(
      `UPDATE admins
       SET last_login_at = NOW(),
           login_locked_until = NULL,
           failed_login_attempts = 0,
           updated_at = NOW()
       WHERE id = $1
       AND status = 'active'
       AND password_hash = $2
       AND (
         login_locked_until IS NULL
         OR login_locked_until <= NOW()
       )
       RETURNING id`,
      [admin.id, admin.password_hash],
    );

    if (login_result.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: "Login denied. Please try again later.",
      });
    }

    const token = jwt.sign(
      {
        id: admin.id,
        role: "admin",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Admin logged in successfully.",
    });
  } catch (error) {
    console.error("Admin login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const admin_logout = async (req, res) => {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Admin logged out successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const sent_admin_reset_otp = async (req, res) => {
  const { email } = req.body;

  try {
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email ID.",
      });
    }

    const admin_email = email.toLowerCase();

    const is_admin_exists = await pool.query(
      `SELECT id FROM admins
       WHERE email = $1`,
      [admin_email],
    );

    if (is_admin_exists.rowCount === 0) {
      return res.status(200).json({
        success: true,
        message: "If the account exists, an OTP will be sent.",
      });
    }

    await pool.query(`DELETE FROM admin_otps WHERE email = $1`, [admin_email]);

    const otp = randomInt(100000, 1000000).toString();
    const salt_rounds = Number(process.env.SALT_ROUNDS);
    const hashed_otp = await bcrypt.hash(otp, salt_rounds);

    await sent_email_otp(admin_email, otp, "admin", "reset");

    // Store OTP in database
    await pool.query(
      `INSERT INTO admin_otps (email, otp, purpose)
       VALUES ($1, $2, $3)
       ON CONFLICT (email, purpose)
       DO UPDATE SET
         otp = EXCLUDED.otp,
         created_at = NOW(),
         expires_at = NOW() + INTERVAL '10 minutes',
         failed_attempts = 0,
         is_verified = FALSE`,
      [admin_email, hashed_otp, "reset"],
    );

    return res.status(200).json({
      success: true,
      message: "If the account exists, an OTP will be sent.",
    });
  } catch (error) {
    console.error(error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to send password reset OTP.",
    });
  }
};

export const verify_admin_reset_otp = async (req, res) => {
  const { email, otp } = req.body;

  try {
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address.",
      });
    }

    if (!otp || !/^\d{6}$/.test(String(otp))) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
      });
    }

    const admin_email = email.toLowerCase();

    const { rows } = await pool.query(
      `SELECT * FROM admin_otps
       WHERE email = $1
       AND purpose = 'reset'
       AND expires_at > NOW()
       AND failed_attempts < 5
       AND is_verified = FALSE`,
      [admin_email],
    );

    if (rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "OTP expired, invalid or attempts exceeded.",
      });
    }

    const is_match_otp = await bcrypt.compare(String(otp), rows[0].otp);

    if (!is_match_otp) {
      await pool.query(
        `UPDATE admin_otps
         SET failed_attempts = failed_attempts + 1
         WHERE id = $1 AND otp = $2`,
        [rows[0].id, rows[0].otp],
      );

      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
      });
    }

    const encrypted_email = encrypt(admin_email);

    const deleted_otps = await pool.query(
      `DELETE FROM admin_otps
       WHERE email = $1
       AND EXISTS (
         SELECT 1 FROM admin_otps
         WHERE id = $2
         AND expires_at > NOW()
         AND failed_attempts < 5
         AND is_verified = FALSE
       )
       RETURNING id`,
      [admin_email, rows[0].id],
    );

    if (deleted_otps.rowCount === 0) {
      return res.status(400).json({
        success: false,
        message: "OTP expired or already used.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
      encrypted_email,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const reset_admin_password = async (req, res) => {
  const { encrypted_email, password_hash } = req.body;

  try {
    if (
      typeof encrypted_email !== "string" ||
      !/^[a-fA-F0-9]{24}:[a-fA-F0-9]{32}:(?:[a-fA-F0-9]{2})+$/.test(
        encrypted_email,
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid encrypted email.",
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

    let email;

    try {
      email = decrypt(encrypted_email);
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid encrypted email.",
      });
    }

    const is_admin_exists = await pool.query(
      `SELECT id FROM admins
       WHERE email = $1`,
      [email],
    );

    if (is_admin_exists.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Admin not found.",
      });
    }

    const new_password_hash = await bcrypt.hash(password_hash, 12);

    const updated_admin = await pool.query(
      `UPDATE admins SET
        password_hash = $1,
        credentials_changed_at = NOW(),
        updated_at = NOW(),
        failed_login_attempts = 0,
        login_locked_until = NULL
       WHERE email = $2
       RETURNING id`,
      [new_password_hash, email],
    );

    if (updated_admin.rowCount === 0) {
      return res.status(400).json({
        success: false,
        message: "Unable to reset password.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Password reset successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const sent_admin_verify_otp = async (req, res) => {
  const { email } = req.body;

  try {
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address.",
      });
    }

    const admin_email = email.toLowerCase();

    const is_admin_exists = await pool.query(
      `SELECT id FROM admins
       WHERE email = $1 AND id = $2 AND status = 'active'`,
      [admin_email, req.admin.id],
    );

    if (is_admin_exists.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Admin not found.",
      });
    }

    await pool.query(
      `DELETE FROM admin_otps
       WHERE email = $1 AND purpose = 'verify'`,
      [admin_email],
    );

    const otp = randomInt(100000, 1000000).toString();
    const salt_rounds = Number(process.env.SALT_ROUNDS);
    const hashed_otp = await bcrypt.hash(otp, salt_rounds);

    await sent_email_otp(admin_email, otp, "admin", "verify");

    await pool.query(
      `INSERT INTO admin_otps (email, otp, purpose)
       VALUES ($1, $2, $3)`,
      [admin_email, hashed_otp, "verify"],
    );

    return res.status(200).json({
      success: true,
      message: "Verification OTP sent successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to send verification OTP.",
    });
  }
};

export const verify_admin_email_otp = async (req, res) => {
  const { email, otp } = req.body;

  try {
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address.",
      });
    }

    if (!otp || !/^\d{6}$/.test(String(otp))) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
      });
    }

    const admin_email = email.toLowerCase();

    const is_admin_exists = await pool.query(
      `SELECT id FROM admins
       WHERE email = $1 AND id = $2 AND status = 'active'`,
      [admin_email, req.admin.id],
    );

    if (is_admin_exists.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Admin not found.",
      });
    }

    const { rows } = await pool.query(
      `SELECT * FROM admin_otps
       WHERE email = $1
       AND purpose = 'verify'
       AND expires_at > NOW()
       AND failed_attempts < 5`,
      [admin_email],
    );

    if (rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "OTP expired or invalid.",
      });
    }

    const is_match_otp = await bcrypt.compare(String(otp), rows[0].otp);

    if (!is_match_otp) {
      await pool.query(
        `UPDATE admin_otps
         SET failed_attempts = failed_attempts + 1
         WHERE id = $1`,
        [rows[0].id],
      );

      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
      });
    }

    // Delete OTP and verify admin email together
    const verified_admin = await pool.query(
      `WITH deleted_otp AS (
         DELETE FROM admin_otps
         WHERE id = $1
         AND expires_at > NOW()
         AND failed_attempts < 5
         RETURNING email
       )
       UPDATE admins
       SET is_email_verified = TRUE,
           updated_at = NOW()
       WHERE id = $2
       AND email = $3
       AND status = 'active'
       AND email IN (SELECT email FROM deleted_otp)
       RETURNING id`,
      [rows[0].id, req.admin.id, admin_email],
    );

    if (verified_admin.rowCount === 0) {
      return res.status(400).json({
        success: false,
        message: "OTP expired or already used.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Email verified successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const get_admin_profile = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, phone, whatsapp, position, image_url, avatar_thumbnail, is_email_verified
       FROM admins WHERE id = $1 AND status = 'active'`,
      [req.admin.id],
    );

    if (!rows.length) {
      return res.status(403).json({ success: false, message: "Active admin not found." });
    }

    res.set("Cache-Control", "no-store");
    return res.json({ success: true, data: rows[0] });
  } catch {
    return res.status(500).json({ success: false, message: "Unable to load admin profile." });
  }
};

export const update_admin_password = async (req, res) => {
  const { new_password, old_password } = req.body;
  const { id } = req.admin;

  try {
    if (
      typeof new_password !== "string" ||
      !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,72}$/.test(
        new_password,
      ) ||
      Buffer.byteLength(new_password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message:
          "New password must contain at least 8 characters, uppercase, lowercase, number and special character.",
      });
    }

    if (typeof old_password !== "string" || !old_password || Buffer.byteLength(old_password, "utf8") > 72) {
      return res.status(400).json({
        success: false,
        message: "Old password is required.",
      });
    }

    if (new_password === old_password) {
      return res.status(400).json({
        success: false,
        message: "New password and old password should be different.",
      });
    }

    const is_admin_exists = await pool.query(
      `SELECT id, password_hash FROM admins
       WHERE id = $1 AND status = 'active'`,
      [id],
    );

    if (is_admin_exists.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Admin not found.",
      });
    }

    const is_match = await bcrypt.compare(
      old_password,
      is_admin_exists.rows[0].password_hash,
    );

    if (!is_match) {
      return res.status(403).json({
        success: false,
        message: "Incorrect Password.",
      });
    }

    const new_password_hash = await bcrypt.hash(
      new_password,
      Number(process.env.SALT_ROUNDS),
    );

    const updated_admin = await pool.query(
      `UPDATE admins SET
        password_hash = $1,
        credentials_changed_at = NOW(),
        updated_at = NOW(),
        failed_login_attempts = 0,
        login_locked_until = NULL
       WHERE id = $2 AND password_hash = $3 AND status = 'active'
       RETURNING id`,
      [new_password_hash, id, is_admin_exists.rows[0].password_hash],
    );

    if (updated_admin.rowCount === 0) {
      return res.status(400).json({
        success: false,
        message: "Unable to update password.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Password updated successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

// Protected APIs

export const update_admin = async (req, res) => {
  const {
    password,
    password_hash,
    position,
    whatsapp,
    phone,
    name,
  } = req.body || {};

  const { id } = req.admin;

  let picture;
  try {
    if (req.body?.image_url !== undefined || req.body?.imagekit_file_id !== undefined) {
      return res.status(400).json({ success: false, message: "Upload a profile picture instead of providing a URL." });
    }

    if (!password || typeof password !== "string") {
      return res.status(400).json({
        success: false,
        message: "Current password is required.",
      });
    }

    const { rows } = await pool.query(
      `SELECT id, password_hash, imagekit_file_id FROM admins
       WHERE id = $1 AND status = 'active'`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active admin not found.",
      });
    }

    const is_match_password = await bcrypt.compare(
      password,
      rows[0].password_hash,
    );

    if (!is_match_password) {
      return res.status(403).json({
        success: false,
        message: "Incorrect current password.",
      });
    }

    if (
      password_hash == null &&
      !req.file &&
      position == null &&
      whatsapp == null &&
      phone == null &&
      name == null
    ) {
      return res.status(400).json({
        success: false,
        message: "No data provided to update.",
      });
    }

    if (
      password_hash != null &&
      (typeof password_hash !== "string" ||
        !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,72}$/.test(
          password_hash,
        ) ||
        Buffer.byteLength(password_hash, "utf8") > 72)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a strong new password.",
      });
    }

    if (phone != null && phone !== "" && !/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Invalid phone number.",
      });
    }

    if (whatsapp != null && whatsapp !== "" && !/^[6-9]\d{9}$/.test(whatsapp)) {
      return res.status(400).json({
        success: false,
        message: "Invalid WhatsApp number.",
      });
    }

    if (name != null && (typeof name !== "string" || !name.trim())) {
      return res.status(400).json({
        success: false,
        message: "Invalid name.",
      });
    }

    if (
      (position != null && (typeof position !== "string" || !position.trim() || position.length > 100)) ||
      (name != null && name.length > 200)
    ) {
      return res.status(400).json({ success: false, message: "Invalid profile details." });
    }

    const new_password_hash =
      password_hash != null ? await bcrypt.hash(password_hash, 12) : null;

    if (req.file) {
      picture = await upload_profile_picture(req.file, id);
    }

    const updated_admin = await pool.query(
      `UPDATE admins SET
        password_hash = COALESCE($1, password_hash),
        image_url = COALESCE($2, image_url),
        imagekit_file_id = COALESCE($9, imagekit_file_id),
        avatar_thumbnail = COALESCE($11, avatar_thumbnail),
        position = COALESCE($3, position),
        whatsapp = NULLIF(COALESCE($4, whatsapp), ''),
        phone = NULLIF(COALESCE($5, phone), ''),
        name = COALESCE($6, name),
        updated_at = NOW(),
        credentials_changed_at = CASE
          WHEN $1 IS NOT NULL THEN NOW()
          ELSE credentials_changed_at
        END
       WHERE id = $7
       AND password_hash = $8 AND status = 'active'
       AND ($9::text IS NULL OR imagekit_file_id IS NOT DISTINCT FROM $10)
       RETURNING
         id, name, email, image_url, avatar_thumbnail, position,
         whatsapp, phone, updated_at,
         credentials_changed_at`,
      [
        new_password_hash,
        picture?.url,
        position,
        whatsapp,
        phone,
        name,
        id,
        rows[0].password_hash,
        picture?.fileId,
        rows[0].imagekit_file_id,
        picture?.thumbnail,
      ],
    );

    if (updated_admin.rowCount === 0) {
      await delete_profile_picture(picture?.fileId);
      return res.status(409).json({
        success: false,
        message: "Account details changed. Please try again.",
      });
    }

    // The database now points at the new file. Only remove the previous managed upload.
    if (picture) await delete_profile_picture(rows[0].imagekit_file_id);

    return res.status(200).json({
      success: true,
      message: "Admin details updated successfully.",
      data: updated_admin.rows[0],
    });
  } catch (error) {
    if (error instanceof PictureError) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    // Only a confirmed PostgreSQL rejection guarantees the update didn't commit.
    if (picture && error.severity === "ERROR") await delete_profile_picture(picture.fileId);
    console.error("Admin profile update failed.", error.code);

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};

export const change_admin_email = async (req, res) => {
  const { password, new_email } = req.body;
  const { id } = req.admin;

  try {
    if (!password || typeof password !== "string") {
      return res.status(400).json({
        success: false,
        message: "Password is required.",
      });
    }

    if (
      typeof new_email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(new_email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid new email address.",
      });
    }

    const email = new_email.toLowerCase();

    const { rows } = await pool.query(
      `SELECT id, email, password_hash FROM admins
       WHERE id = $1 AND status = 'active'`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Admin not found.",
      });
    }

    const admin = rows[0];

    const is_match_password = await bcrypt.compare(
      password,
      admin.password_hash,
    );

    if (!is_match_password) {
      return res.status(403).json({
        success: false,
        message: "Incorrect password.",
      });
    }

    if (admin.email === email) {
      return res.status(400).json({
        success: false,
        message: "New email cannot be the same as current email.",
      });
    }

    const is_email_exists = await pool.query(
      `SELECT id FROM admins WHERE email = $1`,
      [email],
    );

    if (is_email_exists.rowCount > 0) {
      return res.status(409).json({
        success: false,
        message: "Email address already exists.",
      });
    }

    const updated_admin = await pool.query(
      `UPDATE admins SET
         email = $1,
         is_email_verified = FALSE,
         credentials_changed_at = NOW(),
         updated_at = NOW()
       WHERE id = $2
       AND email = $3
       AND password_hash = $4
       RETURNING id, name, email, is_email_verified`,
      [email, id, admin.email, admin.password_hash],
    );

    if (updated_admin.rowCount === 0) {
      return res.status(409).json({
        success: false,
        message: "Unable to update email. Please try again.",
      });
    }

    // Delete previous OTPs
    await pool.query(
      `DELETE FROM admin_otps
       WHERE email = $1 OR email = $2`,
      [admin.email, email],
    );

    return res.status(200).json({
      success: true,
      message: "Email updated successfully. Please verify your new email.",
      data: updated_admin.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email address already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  }
};
