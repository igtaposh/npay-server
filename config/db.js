import pg from "pg";
import "dotenv/config";
import path from 'node:path'
import fs from 'node:fs/promises'

export const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

export const initializeDatabase = async () => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const modelsPath = path.resolve("database/migrations");

    const files = await fs.readdir(modelsPath);

    const sqlFiles = files.filter((file) => file.endsWith(".sql")).sort();

    for (const file of sqlFiles) {
      const filePath = path.join(modelsPath, file);

      const sql = await fs.readFile(filePath, "utf8");

      console.log(`Executing ${file}...`);

      await client.query(sql);

      console.log(`${file} executed successfully.`);
    }

    await client.query("COMMIT");

    console.log("Database initialized successfully.");
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Database initialization failed:", error.message);

    throw error;
  } finally {
    client.release();
  }
};
