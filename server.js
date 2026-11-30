import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import cookieParser from "cookie-parser";
import { initializeDatabase, pool } from "./config/db.js";
import adminRoutes from "./routes/admin/adminRoutes.js";
import distributorRoutes from "./routes/distributor/distributorRoutes.js";
import retailerRoutes from "./routes/retailer/retailerRoute.js";

dotenv.config();

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const allowedOrigins = [
  process.env.ADMIN_PANEL_URL,
  process.env.DISTRIBUTOR_PANEL_URL,
  process.env.RETAILER_PANEL_URL,
];

const corsOptions = {
  origin: allowedOrigins,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
  credentials: true,
};

app.use(cors(corsOptions));

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "NPAY server is running.",
  });
});

app.use("/api/admin", adminRoutes);
app.use("/api/distributor", distributorRoutes);
app.use("/api/retailer", retailerRoutes);

app.use((req, res) =>
  res.status(404).json({
    success: false,
    msg: "API not found.",
  }),
);

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const status = error.status === 400 || error.status === 413 ? error.status : 500;
  return res.status(status).json({
    success: false,
    message: status === 500 ? "Internal server error (500)." : "Invalid request body.",
  });
});

const startServer = async () => {
  try {
    await initializeDatabase();

    app.listen(process.env.PORT || 5000, () => {
      console.log(`Server running on port ${process.env.PORT || 5000}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);

    await pool.end();

    process.exit(1);
  }
};

startServer();
