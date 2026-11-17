import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import { ClerkProvider } from "@clerk/clerk-react";
import { AppProvider } from "./context/AppContext.jsx";
// Import your Publishable Key
const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

const root = createRoot(document.getElementById("root"));
if (!PUBLISHABLE_KEY) {
  // Shown until the Clerk sign-in key is added at build time (VITE_CLERK_PUBLISHABLE_KEY).
  root.render(
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, fontFamily: "Outfit, system-ui, sans-serif", textAlign: "center" }}>
      <div style={{ maxWidth: 420, display: "grid", gap: 12 }}>
        <img src="/favicon.ico" alt="" style={{ width: 48, height: 48, margin: "0 auto" }} />
        <h1 style={{ fontSize: 28, margin: 0 }}>AtStay test site</h1>
        <p style={{ color: "#6B7280", margin: 0 }}>We're finishing setup. Sign-in and bookings open here shortly.</p>
      </div>
    </div>,
  );
} else root.render(
  <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/">
    <BrowserRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </BrowserRouter>
  </ClerkProvider>,
);
