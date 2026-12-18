import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 12, fieldSize: 8192 },
});

function read_image(field, label) {
  const single = upload.single(field);
  return (req, res, next) => {
    single(req, res, (error) => {
      if (!error) return next();
      const too_large = error.code === "LIMIT_FILE_SIZE";
      return res.status(too_large ? 413 : 400).json({
        success: false,
        message: too_large
          ? "Image must be 5 MB or smaller."
          : `Please upload one ${label}.`,
      });
    });
  };
}

export const read_profile_picture = read_image(
  "profile_picture",
  "profile picture",
);
export const read_operator_logo = read_image("logo", "operator logo");
