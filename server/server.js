import "dotenv/config";
import app, { ensureConnections } from "./app.js";

// Long-running server (local development, Render, Vercel). On Netlify, netlify/functions/api.mjs serves app.js instead.
const requiredEnvVars = ["MONGODB_URI", "CLERK_WEBHOOK_SECRET"];
const missingEnvVars = requiredEnvVars.filter((v) => !process.env[v]);
if (missingEnvVars.length > 0) {
  console.error(`❌ Missing required environment variables: ${missingEnvVars.join(", ")}`);
  process.exit(1);
}

await ensureConnections();

const PORT = process.env.PORT || 3000;
process.on("SIGTERM", () => process.exit(0));
process.on("SIGINT", () => process.exit(0));
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`📝 Environment: ${process.env.NODE_ENV || "development"}`);
});

export default app;
