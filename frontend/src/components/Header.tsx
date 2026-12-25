import { Link, useNavigate } from 'react-router'
import { LuLogOut, LuShoppingBag, LuUser } from 'react-icons/lu'
import { useAuth } from '../contexts/useAuth'
import { useCart } from '../contexts/useCart'
import styles from './Header.module.css'

export function Header() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const { getItemsFor } = useCart()
  const cartCount = getItemsFor(user).reduce((count, item) => count + item.quantity, 0)

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link className={styles.brand} to="/" aria-label="Chama home">
          Chama <span className={styles.amharic} lang="am">ጫማ</span>
        </Link>
        <nav className={styles.nav} aria-label="Main navigation">
          <Link className={styles.link} to="/">Shop</Link>
          <Link className={styles.link} to="/cart">
            <LuShoppingBag size={24} aria-hidden="true" />
            <span>Cart{cartCount > 0 ? ` (${cartCount})` : ''}</span>
          </Link>
          {user ? (
            <>
              <Link className={styles.link} to={user.role === 'admin' ? '/admin' : '/account'}>
                <LuUser size={24} aria-hidden="true" />
                <span>{user.name.split(' ')[0]}</span>
              </Link>
              <button
                className={styles.signOut}
                onClick={() => {
                  signOut()
                  navigate('/', { replace: true })
                }}
                type="button"
                aria-label="Sign out"
              >
                <LuLogOut size={20} aria-hidden="true" />
              </button>
            </>
          ) : <Link className={styles.link} to="/sign-in">Sign in</Link>}
        </nav>
      </div>
    </header>
  )
}
