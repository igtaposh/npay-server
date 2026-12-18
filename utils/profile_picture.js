import ImageKit, { toFile } from "@imagekit/nodejs";
import sharp from "sharp";
import { randomUUID } from "node:crypto";

export class PictureError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function imagekit() {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY?.trim();
  if (!privateKey) {
    throw new PictureError(503, "Image uploads are not configured.");
  }
  return new ImageKit({ privateKey, timeout: 15000, maxRetries: 0 });
}

export async function upload_profile_picture(file, account_id, role = "admin") {
  // Logos retain their original proportions and transparent background.
  const resize =
    role === "operator"
      ? { fit: "inside", withoutEnlargement: true }
      : { fit: "cover" };
  let buffer;
  try {
    const image = sharp(file.buffer, { limitInputPixels: 25000000 });
    const { format, pages } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format) || pages > 1) {
      throw new Error("Unsupported image.");
    }
    // Decode and re-encode the image to remove metadata and untrusted file content.
    buffer = await image
      .rotate()
      .resize(512, 512, resize)
      .webp({ quality: 88 })
      .toBuffer();
  } catch {
    throw new PictureError(
      400,
      "Choose a valid JPEG, PNG or WebP image up to 25 megapixels.",
    );
  }

  // Keep the small dashboard avatar available even if the CDN returns a 404.
  const thumbnail = await sharp(buffer)
    .resize(192, 192, resize)
    .webp({ quality: 80 })
    .toBuffer();
  const client = imagekit();
  const fileName = `${randomUUID()}.webp`;
  try {
    const result = await client.files.upload({
      file: await toFile(buffer, fileName, { type: "image/webp" }),
      fileName,
      folder: `/npay/${role}s/${account_id}`,
      tags: [role === "operator" ? "operator-logo" : `${role}-profile`],
    });
    if (!result.fileId || !result.url?.startsWith("https://")) {
      throw new Error("Incomplete upload response.");
    }
    return {
      fileId: result.fileId,
      url: result.url,
      thumbnail: `data:image/webp;base64,${thumbnail.toString("base64")}`,
    };
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      console.error(
        "ImageKit rejected the upload. Check IMAGEKIT_PRIVATE_KEY and its upload permissions.",
      );
      throw new PictureError(
        503,
        "ImageKit denied upload access. Check the server’s ImageKit key and permissions.",
      );
    }
    if (error.status === 429) {
      throw new PictureError(429, "ImageKit is busy. Please try again later.");
    }
    console.error("ImageKit upload failed.", error.status || error.name);
    throw new PictureError(
      502,
      "ImageKit could not save your picture. Please try again.",
    );
  }
}

export async function delete_profile_picture(file_id) {
  if (!file_id) return;
  try {
    await imagekit().files.delete(file_id, { timeout: 5000 });
  } catch {
    console.error("Unable to remove an unused ImageKit profile picture.");
  }
}
