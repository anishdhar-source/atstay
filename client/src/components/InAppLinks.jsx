import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const MEMORY = import.meta.env.VITE_ROUTER === "memory";

// In memory mode, plain <a href="/..."> links would reload the page, so route them in-app instead.
export default function InAppLinks() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!MEMORY) return;
    const onClick = (e) => {
      const a = e.target.closest?.("a[href]");
      const href = a?.getAttribute("href");
      if (!a || a.target === "_blank" || !href || !href.startsWith("/") || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      navigate(href);
      window.scrollTo(0, 0);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [navigate]);
  return null;
}
