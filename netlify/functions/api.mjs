// Runs the AtStay Express API (server/app.js) as a Netlify Function.
// Requests to /api/* are rewritten here by netlify.toml.
import serverless from "serverless-http";
import app from "../../server/app.js";

export const handler = serverless(app);
