import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter, HashRouter, MemoryRouter } from "react-router-dom";
import InAppLinks from "./components/InAppLinks.jsx";

// VITE_ROUTER=memory keeps navigation inside the page (for previews that can't change the address bar).
const MEMORY = import.meta.env.VITE_ROUTER === "memory";
// VITE_ROUTER: "hash" for static hosts like GitHub Pages (addresses look like /#/rooms), "memory" for previews.
const Router = import.meta.env.VITE_ROUTER === "memory" ? MemoryRouter : import.meta.env.VITE_ROUTER === "hash" ? HashRouter : BrowserRouter;
import { ClerkProvider } from "@clerk/clerk-react";
import { AppProvider } from "./context/AppContext.jsx";
// Import your Publishable Key
const DEMO = import.meta.env.VITE_DEMO_MODE === "true";
const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || (DEMO ? "demo" : "");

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
    <Router>
      <InAppLinks />
      <AppProvider>
        <App />
        {DEMO && (
          <div style={{ position: "fixed", left: 12, bottom: "calc(12px + env(safe-area-inset-bottom, 0px))", zIndex: 40, background: "#111827", color: "#fff", fontSize: 12, padding: "6px 12px", borderRadius: 999, fontFamily: "Outfit, system-ui, sans-serif", pointerEvents: "none", boxShadow: "0 4px 14px rgba(0,0,0,.2)" }}>
            {import.meta.env.VITE_PAYMENT_FORM_URL ? "Preview site · payments by Cashfree" : "Test site · sample data · no real payments"}
          </div>
        )}
      </AppProvider>
    </Router>
  </ClerkProvider>,
);
