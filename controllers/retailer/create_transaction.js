import { pool } from "../../config/db.js";
import { randomUUID } from "node:crypto";

export const create_retailer_transaction = async (req, res) => {
  const {
    service, amount, idempotency_key, operator_code, circle_code,
    mobile_number, subscriber_id, recipient_email,
  } = req.body ?? {};

  let client;

  try {
    if (!["prepaid", "dth", "google_play"].includes(service)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service.",
      });
    }

    if (
      (typeof amount !== "string" && typeof amount !== "number") ||
      !/^\d{1,10}(\.\d{1,2})?$/.test(String(amount)) ||
      Number(amount) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Amount must be positive and have at most two decimal places.",
      });
    }

    if (
      typeof idempotency_key !== "string" ||
      !idempotency_key.trim() ||
      idempotency_key.trim().length > 100 ||
      idempotency_key.includes("\u0000")
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid idempotency_key is required.",
      });
    }

    if (
      service !== "google_play" &&
      (typeof operator_code !== "string" || !/^[a-z0-9-]{1,30}$/.test(operator_code))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid operator code.",
      });
    }

    if (
      service === "prepaid" &&
      (typeof circle_code !== "string" || !/^[a-z0-9-]{1,30}$/.test(circle_code))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid circle code.",
      });
    }

    if (service === "prepaid" &&
      (typeof mobile_number !== "string" || !/^[6-9]\d{9}$/.test(mobile_number))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid mobile number.",
      });
    }

    if (service === "dth" &&
      (typeof subscriber_id !== "string" || !/^\d{1,30}$/.test(subscriber_id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid subscriber ID.",
      });
    }

    if (service === "google_play") {
      if (recipient_email != null && (
        typeof recipient_email !== "string" ||
        recipient_email.length > 255 ||
        recipient_email.includes("\u0000") ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient_email)
      )) {
        return res.status(400).json({
          success: false,
          message: "Invalid recipient email address.",
        });
      }

      if (mobile_number != null &&
        (typeof mobile_number !== "string" || !/^\+?\d{6,14}$|^\d{15}$/.test(mobile_number))
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid recipient mobile number.",
        });
      }
    }

    let catalog_service = service;
    let catalog_operator = operator_code;

    if (service === "google_play") {
      catalog_service = "google-play";
      catalog_operator = "google-play";
    }

    client = await pool.connect();
    await client.query("BEGIN");

    const account = await client.query(
      `SELECT distributor_id FROM retailers
       WHERE id = $1 AND status = 'active'
         AND credentials_changed_at = $2
         AND is_email_verified = TRUE AND is_phone_verified = TRUE
       FOR SHARE`,
      [req.retailer.id, req.retailer.credentials_changed_at],
    );

    if (account.rowCount === 0) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        success: false,
        message: "Permission denied.",
      });
    }

    const existing = await client.query(
      `SELECT id FROM transactions WHERE retailer_id = $1 AND idempotency_key = $2`,
      [req.retailer.id, idempotency_key.trim()],
    );

    if (existing.rowCount > 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "This idempotency key is already in use.",
      });
    }

    const operator = await client.query(
      `SELECT code, name, account_digits FROM service_operators
       WHERE code = $1 AND service = $2 AND is_active = TRUE
         AND $3::numeric BETWEEN min_amount AND max_amount`,
      [catalog_operator, catalog_service, amount],
    );

    if (operator.rowCount === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "The operator is unavailable or the amount is outside its limits.",
      });
    }

    if (
      service === "dth" &&
      operator.rows[0].account_digits &&
      subscriber_id.length !== operator.rows[0].account_digits
    ) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Subscriber ID has the wrong number of digits for this operator.",
      });
    }

    let circle;

    if (service === "prepaid") {
      circle = await client.query(
        `SELECT code, name FROM telecom_circles WHERE code = $1 AND is_active = TRUE`,
        [circle_code],
      );

      if (circle.rowCount === 0) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          success: false,
          message: "Circle is unavailable.",
        });
      }
    }

    // Only check the balance here. An initiated record does not reserve or spend it.
    const wallet = await client.query(
      `SELECT retailer_id, balance >= $2::numeric AS has_enough_balance
       FROM retailer_wallets WHERE retailer_id = $1 FOR UPDATE`,
      [req.retailer.id, amount],
    );

    if (wallet.rowCount === 0 || !wallet.rows[0].has_enough_balance) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "Insufficient wallet balance.",
      });
    }

    const transaction = await client.query(
      `INSERT INTO transactions
        (retailer_id, distributor_id, order_id, service, amount, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, order_id, retailer_id, distributor_id, service, amount, status, created_at`,
      [
        req.retailer.id, account.rows[0].distributor_id, randomUUID(),
        service, amount, idempotency_key.trim(),
      ],
    );
    const transaction_id = transaction.rows[0].id;

    if (service === "prepaid") {
      await client.query(
        `INSERT INTO prepaid_recharges
          (transaction_id, mobile_number, operator_id, operator_name, circle_code, circle_name)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [transaction_id, mobile_number, operator.rows[0].code, operator.rows[0].name, circle.rows[0].code, circle.rows[0].name],
      );
    }

    if (service === "dth") {
      await client.query(
        `INSERT INTO dth_recharges (transaction_id, subscriber_id, operator_id, operator_name)
         VALUES ($1, $2, $3, $4)`,
        [transaction_id, subscriber_id, operator.rows[0].code, operator.rows[0].name],
      );
    }

    if (service === "google_play") {
      await client.query(
        `INSERT INTO google_play_recharges (transaction_id, recipient_email, mobile_number)
         VALUES ($1, $2, $3)`,
        [transaction_id, recipient_email ?? null, mobile_number ?? null],
      );
    }

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Transaction initiated.",
      data: transaction.rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A duplicate transaction was detected.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error (500).",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};
