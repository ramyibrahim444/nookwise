import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Route, Routes } from "react-router-dom";
import { ConfirmDialogProvider } from "@/components/confirm-dialog";
import { AppShell } from "@/components/app-shell";
import { HomePage } from "@/pages/home";
import { setCatalogProxy } from "@/lib/catalog-providers";
import "./index.css";

// Shop price feeds go through this site's own /api/catalog (Cloudflare); on hosts without it they are fetched directly.
setCatalogProxy(import.meta.env.VITE_CATALOG_PROXY || "/api/catalog");

// HashRouter keeps every free static host happy (no rewrite rules needed).
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfirmDialogProvider>
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="*" element={<HomePage />} />
          </Route>
        </Routes>
      </HashRouter>
    </ConfirmDialogProvider>
  </StrictMode>,
);
