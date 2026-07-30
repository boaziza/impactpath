import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Loads server/.env by absolute path so it works regardless of the process's
// current working directory (root "npm start" vs "npm --prefix server run dev").
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, "..", ".env") });
