import { randomInt } from "node:crypto";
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

  const retailer = table === "retailer" || table === "retailers";
  const query = retailer
    ? "SELECT 1 FROM retailers WHERE retailer_slug = $1 LIMIT 1"
    : "SELECT 1 FROM distributors WHERE distributor_slug = $1 LIMIT 1";
  let slug = base_slug.slice(0, 100);

  while (true) {
    const result = await pool.query(query, [slug]);
    if (result.rowCount === 0) {
      return slug;
    }

    slug = `${base_slug.slice(0, 95)}-${randomInt(1000, 10000)}`;
  }
};
