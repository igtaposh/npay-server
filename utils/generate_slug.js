import { pool } from "../config/db.js";

export const generate_slug = async (name, table) => {
  if (typeof name !== "string" || !name.trim()) {
    throw new Error("Invalid name.");
  }

  const base_slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!base_slug) {
    throw new Error("Unable to generate slug.");
  }

  let slug = base_slug;

  while (true) {
    const result = await pool.query(
      `SELECT 1 FROM ${table} WHERE ${table == "retailers" ? "retailer_slug" : "distributor_slug"} = $1 LIMIT 1`,
      [base_slug],
    );
    if (result.rowCount === 0) {
      return slug;
    }

    slug = `${base_slug}-${randomInt(1000, 10000)}`;
  }
};
