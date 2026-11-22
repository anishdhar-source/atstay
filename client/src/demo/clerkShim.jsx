/* eslint-disable react-refresh/only-export-components -- mirrors the @clerk/clerk-react API, which exports hooks beside components */
// Test-site stand-in for @clerk/clerk-react (wired in by vite.config.js when VITE_DEMO_MODE=true).
// Visitors sign in as a demo guest or a demo host; no Clerk account or keys are needed.
import { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from "react";
import { DEMO_PEOPLE, PERSONA_KEY, resetDemo } from "./demoApi";

const read = () => { try { return JSON.parse(localStorage.getItem(PERSONA_KEY)) || null; } catch { return null; } };
const write = (v) => { try { v ? localStorage.setItem(PERSONA_KEY, JSON.stringify(v)) : localStorage.removeItem(PERSONA_KEY); } catch { /* ignore */ } };
// One stable object per person, so React effects that depend on the user don't re-run on every render.
const USERS = {};
const toUser = (k) => { const p = DEMO_PEOPLE[k]; if (!p) return null; const [first] = p.username.split(" ");
  return (USERS[k] ||= { id: p.id, fullName: p.username, firstName: first, username: p.username, imageUrl: "", primaryEmailAddress: { emailAddress: p.email } }); };

const Ctx = createContext(null);
const btn = { width: "100%", padding: "12px 16px", borderRadius: 10, border: 0, fontSize: 15, cursor: "pointer", textAlign: "left" };

export function ClerkProvider({ children }) {
  const [who, setWho] = useState(read);
  const [showModal, setShowModal] = useState(false);
  const signInAs = (k) => { write(k); setWho(k); setShowModal(false); window.location.reload(); };
  const signOut = useCallback(() => { write(null); setWho(null); window.location.reload(); }, []);
  const openSignIn = useCallback(() => setShowModal(true), []);
  const getToken = useCallback(async () => (read() ? "demo-token" : null), []);
  const value = useMemo(() => ({ who, signOut, openSignIn, getToken }), [who, signOut, openSignIn, getToken]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {showModal && (
        <div onClick={() => setShowModal(false)} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,.55)", display: "flex", alignItems: "flex-end", justifyContent: "center", padding: 0 }}>
          <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Sign in" style={{ background: "#fff", color: "#111", borderRadius: "18px 18px 0 0", padding: "24px 20px calc(24px + env(safe-area-inset-bottom, 0px))", width: "100%", maxWidth: 440, fontFamily: "Outfit, system-ui, sans-serif", boxShadow: "0 -10px 40px rgba(0,0,0,.25)", marginBottom: "max(0px, calc((100vh - 420px) / 2))" }}>
            <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>Sign in to the AtStay test site</h2>
            <p style={{ color: "#555", fontSize: 14, margin: "8px 0 18px" }}>Pick who you want to be. This is a test: no account is created and no money moves.</p>
            <button id="demo-guest" autoFocus onClick={() => signInAs("guest")} style={{ ...btn, background: "#111", color: "#fff" }}>Priya Sharma · guest<br /><small style={{ opacity: .75 }}>Book a stay, pay with a test payment, cancel for a refund</small></button>
            <button id="demo-host" onClick={() => signInAs("host")} style={{ ...btn, marginTop: 10, background: "#E8F6F3", color: "#11463F" }}>Test Host · runs Mowgli Town for this demo<br /><small style={{ opacity: .75 }}>See guest bookings, add rooms, switch rooms on and off</small></button>
            <button onClick={() => { resetDemo(); window.location.reload(); }} style={{ ...btn, marginTop: 14, background: "transparent", color: "#6B7280", fontSize: 13, textAlign: "center" }}>Reset test data on this device</button>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

const useCtx = () => useContext(Ctx);
export const useUser = () => { const c = useCtx(); const user = toUser(c.who); return { isLoaded: true, isSignedIn: !!user, user }; };
export const useAuth = () => { const c = useCtx(); const user = toUser(c.who); return { isLoaded: true, isSignedIn: !!user, userId: user?.id || null, getToken: c.getToken, signOut: c.signOut }; };
export const useClerk = () => { const c = useCtx(); return { openSignIn: c.openSignIn, signOut: c.signOut }; };

const Action = () => null;
const MenuItems = () => null;

export function UserButton({ children }) {
  const c = useCtx();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const actions = [];
  const walk = (node) => {
    if (!node) return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (node.type === Action) actions.push(node.props);
    else if (node.props?.children) walk(node.props.children);
  };
  walk(children);
  const user = toUser(c.who);
  if (!user) return null;
  const initials = user.fullName.split(" ").map((w) => w[0]).join("").slice(0, 2);
  const item = { display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "12px 14px", background: "none", border: 0, textAlign: "left", fontSize: 14, cursor: "pointer", color: "#111" };
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button aria-label="Account menu" onClick={() => setOpen((o) => !o)} style={{ width: 38, height: 38, borderRadius: "50%", background: c.who === "host" ? "#2E8F80" : "#2563EB", color: "#fff", border: "2px solid #fff", fontWeight: 600, cursor: "pointer" }}>{initials}</button>
      {open && (
        <div style={{ position: "absolute", right: 0, top: 46, background: "#fff", borderRadius: 12, boxShadow: "0 10px 30px rgba(0,0,0,.18)", minWidth: 220, overflow: "hidden", zIndex: 60 }}>
          <div style={{ padding: "12px 14px", borderBottom: "1px solid #eee", fontSize: 14, color: "#111" }}>{user.fullName}<br /><small style={{ color: "#6B7280" }}>{c.who === "host" ? "Test host" : "Test guest"}</small></div>
          {actions.map((a) => (
            <button key={a.label} style={item} onClick={() => { setOpen(false); a.onClick?.(); }}>{a.labelIcon}{a.label}</button>
          ))}
          <button style={item} onClick={() => { setOpen(false); c.openSignIn(); }}>Switch person</button>
          <button style={item} onClick={() => { setOpen(false); c.signOut(); }}>Sign out</button>
        </div>
      )}
    </div>
  );
}
UserButton.MenuItems = MenuItems;
UserButton.Action = Action;
