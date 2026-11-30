import crypto from "node:crypto";

const get_encryption_key = () => {
  const key = process.env.ENCRYPTION_SECRET_KEY;

  if (!key || !/^[a-fA-F0-9]{64}$/.test(key)) {
    throw new Error("Invalid encryption secret key.");
  }

  return Buffer.from(key, "hex");
};

export const encrypt = (data) => {
  if (typeof data !== "string" || !data) {
    throw new Error("Invalid data for encryption.");
  }

  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv("aes-256-gcm", get_encryption_key(), iv);

  const encrypted = cipher.update(data, "utf8", "hex") + cipher.final("hex");

  const auth_tag = cipher.getAuthTag().toString("hex");

  return `${iv.toString("hex")}:${auth_tag}:${encrypted}`;
};

export const decrypt = (data) => {
  if (
    typeof data !== "string" ||
    !/^[a-fA-F0-9]{24}:[a-fA-F0-9]{32}:(?:[a-fA-F0-9]{2})+$/.test(data)
  ) {
    throw new Error("Invalid encrypted data.");
  }

  const [iv, auth_tag, encrypted] = data.split(":");

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    get_encryption_key(),
    Buffer.from(iv, "hex"),
  );

  decipher.setAuthTag(Buffer.from(auth_tag, "hex"));

  return decipher.update(encrypted, "hex", "utf8") + decipher.final("utf8");
};
