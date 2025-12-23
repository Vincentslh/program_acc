import express from "express";
import cors from "cors";
import api from "./routes/api.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (_, res) => {
  res.json({
    ok: true,
    message: "API running",
    endpoints: ["/api/upload", "/api/validate", "/api/append"]
  });
});

app.use(express.static(path.join(__dirname, "../frontend")));
app.use("/api", api);

app.listen(3001, () =>
  console.log("✔ Backend http://localhost:3001")
);
