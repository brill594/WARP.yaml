import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/standard.css";
import "./theme.css";
import "./auth.css";
import { FluidProvider } from "@/lib/fluid-provider";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FluidProvider>
      <App />
    </FluidProvider>
  </StrictMode>,
);
