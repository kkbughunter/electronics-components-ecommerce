import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  clearAuthSession,
  getHomePathByRole,
  hasAnyRole,
  isAuthenticated,
} from "../../../core/auth/session";
import StoreIcon from "./StoreIcon";
import CategoryDropdown from "./CategoryDropdown";
import { getNextMobileHeaderState } from "./mobileHeaderVisibility";
import { getDesktopHeaderCompact } from "./desktopHeaderVisibility";

export default function ClientTopNav({
  showSearch = false,
  searchValue = "",
  onSearchChange,
  onSearchSubmit,
  cartCount = null,
  showLogout = false,
}) {
  const navigate = useNavigate();
  const [searchDraft, setSearchDraft] = useState({
    source: searchValue,
    value: searchValue,
  });
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const [isDesktopCompact, setIsDesktopCompact] = useState(false);
  const headerRef = useRef(null);
  const previousScrollY = useRef(0);
  const authenticated = isAuthenticated();
  const customer = authenticated && hasAnyRole(["USER"]);
  const home = customer ? "/client" : "/";
  const account = authenticated
    ? getHomePathByRole() === "/client"
      ? "/client/account"
      : getHomePathByRole()
    : "/login";
  const count = Number(cartCount) || 0;
  const query =
    searchDraft.source === searchValue ? searchDraft.value : searchValue;
  const submit = (event) => {
    event.preventDefault();
    if (showSearch) onSearchSubmit?.(query.trim());
    else navigate(`${home}?q=${encodeURIComponent(query)}#products`);
  };
  const links = [
    { to: home, label: "Shop", icon: "grid", end: true },
    { to: "/innovation", label: "Innovation", icon: "chip" },
    {
      to: customer ? "/client/orders" : "/login",
      label: "Orders",
      icon: "box",
    },
    {
      to: customer ? "/client/cart" : "/login",
      label: "Cart",
      icon: "cart",
      cart: true,
    },
    { to: account, label: authenticated ? "Account" : "Sign in", icon: "user" },
  ];

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 767px)");
    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    previousScrollY.current = Math.max(window.scrollY, 0);

    const updateVisibility = () => {
      const currentY = Math.max(window.scrollY, 0);
      const movement = currentY - previousScrollY.current;
      const hasHeaderFocus = headerRef.current?.contains(document.activeElement);
      const hasCategoryFocus = headerRef.current?.querySelector(".store-category-nav")?.contains(document.activeElement);
      setIsDesktopCompact((isCompact) => getDesktopHeaderCompact({
        isDesktop: desktopQuery.matches, currentY, isCompact, hasCategoryFocus,
      }));

      setIsHeaderHidden((isHidden) =>
        getNextMobileHeaderState({
          isMobile: mobileQuery.matches,
          hasHeaderFocus,
          currentY,
          previousY: previousScrollY.current,
          isHidden,
        }),
      );

      if (Math.abs(movement) > 8 || currentY <= 24) {
        previousScrollY.current = currentY;
      }
    };

    const handleBreakpointChange = () => {
      previousScrollY.current = Math.max(window.scrollY, 0);
      if (!mobileQuery.matches) setIsHeaderHidden(false);
      updateVisibility();
    };

    window.addEventListener("scroll", updateVisibility, { passive: true });
    mobileQuery.addEventListener("change", handleBreakpointChange);
    desktopQuery.addEventListener("change", handleBreakpointChange);
    updateVisibility();

    return () => {
      window.removeEventListener("scroll", updateVisibility);
      mobileQuery.removeEventListener("change", handleBreakpointChange);
      desktopQuery.removeEventListener("change", handleBreakpointChange);
    };
  }, []);

  return (
      <>
          <style>
              {`
    @keyframes eliteGlow {
      0%, 100% {
        filter: drop-shadow(0 0 2px rgba(245,158,11,.3));
      }
      50% {
        filter: drop-shadow(0 0 9px rgba(245,158,11,.95));
      }
    }
  `}
          </style>
          <a className="store-skip-link" href="#main-content">
              Skip to content
          </a>
          <header
              ref={headerRef}
              className={`store-header${isHeaderHidden ? " is-mobile-hidden" : ""}`}
          >
              {/* <div className="store-topline">
          <div className="store-container">
            <span>Small components. Endless possibilities.</span>
            <a href="mailto:admin@astraval.com">
              Need a hand? Get in touch <StoreIcon name="arrow" />
            </a>
          </div>
        </div> */}
              <div className={`store-container store-header-main motion-reduce:transition-none lg:min-h-[72px]! lg:transition-[min-height,gap] lg:duration-300 lg:ease-in-out${isDesktopCompact ? " lg:min-h-[60px]! lg:gap-7!" : ""}`}>
                  <Link
                      to={home}
                      className={`store-logo motion-reduce:transition-none lg:text-[28px]! lg:transition-[font-size] lg:duration-300${isDesktopCompact ? " lg:text-[25px]!" : ""}`}
                      aria-label="Villpo Store home"
                  >
                      <span className="store-logo-mark lg:h-9! lg:w-9!">
                          <StoreIcon name="chip" />
                      </span>
                      <span>
                          villpo<span className="store-logo-dot">.</span>
                          <small className={`motion-reduce:transition-none lg:mt-1! lg:transition-[opacity,margin] lg:duration-200${isDesktopCompact ? " lg:mt-0! lg:opacity-0" : ""}`}>THE COMPONENT STORE</small>
                      </span>
                  </Link>
                  <form
                      className="store-search"
                      role="search"
                      onSubmit={submit}
                  >
                      <StoreIcon name="search" />
                      <input
                          type="search"
                          aria-label="Search components"
                          placeholder="Search components, boards, sensors…"
                          value={query}
                          onChange={(event) => {
                              const value = event.target.value;
                              setSearchDraft({ source: searchValue, value });
                              if (!showSearch) onSearchChange?.(value);
                          }}
                      />
                      <button type="submit" aria-label="Submit search">
                          <StoreIcon name="arrow" />
                      </button>
                  </form>
                  <nav
                      className="store-desktop-actions"
                      aria-label="Account navigation"
                  >
                      <Link
                          to={customer ? "/client/orders" : "/login"}
                          aria-label="Orders"
                      >
                          <StoreIcon name="box" />
                          <span>Orders</span>
                      </Link>
                      <Link
                          to={account}
                          aria-label={authenticated ? "Account" : "Sign in"}
                      >
                          <StoreIcon name="user" />
                          <span>{authenticated ? "Account" : "Sign in"}</span>
                      </Link>
                      <Link
                          to={customer ? "/client/cart" : "/login"}
                          className="store-header-cart"
                          aria-label={`Cart${cartCount === null ? "" : `, ${count} items`}`}
                      >
                          <StoreIcon name="cart" />
                          <span>Cart</span>
                          {cartCount !== null && (
                              <b>{count > 99 ? "99+" : count}</b>
                          )}
                      </Link>
                  </nav>
                  <Link
                      className="store-mobile-account"
                      to={account}
                      aria-label={authenticated ? "Account" : "Sign in"}
                  >
                      <StoreIcon name="user" />
                  </Link>
              </div>
              <div className={`store-category-nav relative max-h-[45px] opacity-100 motion-reduce:transition-none lg:transition-[max-height,opacity,border-color] lg:duration-300 lg:ease-in-out${isDesktopCompact ? " overflow-hidden lg:pointer-events-none! lg:max-h-0! lg:border-transparent! lg:opacity-0" : " overflow-visible"}`}>
                  <nav
                      className="store-container"
                      aria-label="Store navigation"
                  >
                      <CategoryDropdown home={home} />
                      <NavLink to="/innovation" className={({ isActive }) => isActive ? "font-semibold text-emerald-800" : "font-semibold"}>Innovation</NavLink>
                      <Link
                          to="/elite-shopper"
                          className="group relative inline-flex items-center gap-1.5 font-semibold text-blue-500 transition-all duration-300 hover:text-blue-900"
                      >
                          <StoreIcon name="trophy" />

                          <span className="relative">
                              Elite Shopper
                              <span className="pointer-events-none absolute -inset-x-2 -inset-y-1 rounded-md bg-amber-400/20 blur-md opacity-60 animate-pulse" />
                          </span>
                      </Link>
                      <Link to="/legal/returns">Returns & help</Link>
                      {showLogout && authenticated && (
                          <button
                              type="button"
                              onClick={() => {
                                  clearAuthSession();
                                  navigate("/login", { replace: true });
                              }}
                          >
                              <StoreIcon name="logout" />
                              Sign out
                          </button>
                      )}
                      <span className="store-nav-note">
                          For the things you’re building.
                      </span>
                  </nav>
              </div>
          </header>
          <nav className="store-mobile-nav" aria-label="Mobile navigation">
              {links.map((item) => (
                  <NavLink
                      key={item.label}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                          isActive &&
                          (customer ||
                              item.label === "Shop" ||
                              item.label === "Innovation" ||
                              item.label === "Sign in")
                              ? "is-active"
                              : ""
                      }
                  >
                      <span>
                          <StoreIcon name={item.icon} />
                          {item.cart && count > 0 && (
                              <b>{count > 99 ? "99+" : count}</b>
                          )}
                      </span>
                      {item.label}
                  </NavLink>
              ))}
          </nav>
      </>
  );
}
