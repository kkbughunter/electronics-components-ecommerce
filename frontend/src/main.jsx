import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import "./core/assets/css/App.css";
import router from "./router";
import { restoreAuthSession } from "./core/auth/session";

async function start() {
  await restoreAuthSession();
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}

start();
