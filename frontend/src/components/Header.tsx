import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button } from "../components/Button";
import { LuLogOut, LuShoppingBag, LuUser } from "react-icons/lu";
import { useAuth } from "../hooks/useAuth";
import { useCart } from "../hooks/useCart";
import { useOpenBag } from "./cart/drawerStore";
import styles from "./Header.module.css";

export function Header() {
  const navigate = useNavigate();
  const openBag = useOpenBag();
  const { user, signOut } = useAuth();
  const [signOutError, setSignOutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const { getItemsFor } = useCart();
  const cartCount = getItemsFor(user).reduce(
    (count, item) => count + item.quantity,
    0,
  );

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link className={styles.brand} to="/" aria-label="Chama home">
          <img src="/logo.svg" alt="" />
        </Link>
        <nav className={styles.nav} aria-label="Main navigation">
          <Link className={styles.link} to="/">
            Shop
          </Link>
          <button className={`${styles.link} ${styles.bag}`} onClick={openBag} type="button">
            <LuShoppingBag size={24} aria-hidden="true" />
            <span>Bag{cartCount > 0 ? ` (${cartCount})` : ""}</span>
          </button>
          {user ? (
            <>
              <Link
                className={styles.link}
                to={user.role === "admin" ? "/admin" : "/account"}
              >
                <LuUser size={24} aria-hidden="true" />
                <span>{user.name.split(" ")[0]}</span>
              </Link>
              <button
                className={styles.signOut}
                disabled={signingOut}
                onClick={async () => {
                  setSigningOut(true);
                  setSignOutError("");
                  const error = await signOut();
                  setSigningOut(false);
                  if (error) {
                    setSignOutError(error);
                    return;
                  }
                  navigate("/", { replace: true });
                }}
                type="button"
                aria-label="Sign out"
                aria-busy={signingOut}
              >
                <LuLogOut size={20} aria-hidden="true" />
              </button>
            </>
          ) : (
            <Link className={styles.link} to="/sign-in">
              Sign in
            </Link>
          )}
        </nav>
      </div>
      {signOutError ? (
        <div className={styles.error} role="alert">
          <span>{signOutError}</span>
          <Button
            onClick={() => setSignOutError("")}
            type="button"
            variant="text"
          >
            Dismiss
          </Button>
        </div>
      ) : null}
    </header>
  );
}
