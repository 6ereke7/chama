import { useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { useAuth } from '../contexts/useAuth'
import { useCart } from '../contexts/useCart'
import styles from './AccountPage.module.css'

export function AccountPage() {
  const { user, signOut } = useAuth()
  const { getItemsFor } = useCart()
  const navigate = useNavigate()
  if (!user) return null

  const cartCount = getItemsFor(user).reduce((count, item) => count + item.quantity, 0)

  return (
    <section className={styles.page}>
      <p className={styles.eyebrow}>Your Chama account</p>
      <h1>Good to see you, {user.name.split(' ')[0]}.</h1>
      <p className={styles.description}>Your bag has {cartCount} {cartCount === 1 ? 'pair' : 'pairs'} in it. Track your purchases or keep looking for your next favourite pair.</p>
      <div className={styles.actions}>
        <Button onClick={() => navigate('/cart')} type="button">View your bag</Button>
        <Button onClick={() => navigate('/orders')} type="button" variant="secondary">View your orders</Button>
        <Button
          onClick={() => {
            signOut()
            navigate('/', { replace: true })
          }}
          type="button"
          variant="secondary"
        >
          Sign out
        </Button>
      </div>
    </section>
  )
}
