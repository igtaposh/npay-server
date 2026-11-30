import "dotenv/config";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";

const create_admin = async () => {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_POSITION } =
    process.env;

  try {
    if (!ADMIN_NAME?.trim()) {
      throw new Error("Admin name is required.");
    }

    if (!ADMIN_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_EMAIL)) {
      throw new Error("Invalid admin email.");
    }

    if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
      throw new Error("Invalid admin password.");
    }

    const password_hash = await bcrypt.hash(ADMIN_PASSWORD, 12);

    const { rows } = await pool.query(
      `INSERT INTO admins ( name, email,  password_hash, position ) VALUES ($1, $2, $3, $4) RETURNING *`,
      [
        ADMIN_NAME.trim(),
        ADMIN_EMAIL.toLowerCase(),
        password_hash,
        ADMIN_POSITION.trim(),
      ],
    );

    if (rows.length === 0) {
      console.log("Admin already exists.");
      return;
    }

    console.log("Admin created successfully.");
    console.table(rows);
  } catch (error) {
    console.error("Failed to create admin:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

create_admin();
