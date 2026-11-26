/* eslint-disable react-refresh/only-export-components -- this module owns the router and its root boundary */
import { useEffect } from "react";
import {
  Navigate,
  Outlet,
  ScrollRestoration,
  createBrowserRouter,
  useNavigate,
} from "react-router-dom";
import { AUTH_SESSION_EXPIRED_EVENT } from "./core/auth/session";
import adminRoutes from "./features/admin/routes";
import authRoutes from "./features/auth/routes";
import clientRoutes from "./features/client/routes";
import ClientHomeView from "./features/client/views/ClientHomeView";
import legalRoutes from "./features/legal/routes";
import LandingPageView from "./features/landing/views/LandingPageView";
import productRoutes from "./features/product/routes";
import eliteShopperRoutes from "./features/elite-shopper/routes";

function AppRoot() {
  const navigate = useNavigate();
  useEffect(() => {
    const expire = () => navigate("/login", { replace: true });
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, expire);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, expire);
  }, [navigate]);
  return <><Outlet /><ScrollRestoration /></>;
}

const router = createBrowserRouter([
  {
    element: <AppRoot />,
    children: [
      {
        path: "/",
        element: <LandingPageView />,
      },
      ...authRoutes,
      ...adminRoutes,
      ...clientRoutes,
      { path: "/search", element: <ClientHomeView /> },
      ...productRoutes,
      ...eliteShopperRoutes,
      ...legalRoutes,
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);

export default router;
