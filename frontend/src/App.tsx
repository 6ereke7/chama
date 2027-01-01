import { Routes, Route } from 'react-router'
import { Header } from './components/Header'
import { Footer } from './components/Footer'
import { PageState } from './components/PageState'
import { CatalogPage } from './pages/CatalogPage'
import { ProductPage } from './pages/ProductPage'
import { CartPage } from './pages/cart/CartPage'
import { SignInPage } from './pages/auth/SignInPage'
import { SignUpPage } from './pages/auth/SignUpPage'
import { AccountPage } from './pages/AccountPage'
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage'
import { AdminProductEditPage } from './pages/admin/AdminProductEditPage'
import { AdminProductsPage } from './pages/admin/AdminProductsPage'
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { PaymentSimulationPage } from './pages/PaymentSimulationPage'
import { OrdersPage } from './pages/OrdersPage'
import { RequireRole } from './components/RequireRole'
import styles from './App.module.css'

function NotFound() {
  return (
    <PageState
      kind="empty"
      title="Page not found"
      message="The page you are looking for does not exist."
    />
  )
}

function App() {
  return (
    <div className={styles.app}>
      <Header />
      <main className={styles.main}>
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/products/:slug" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<RequireRole allowedRoles={['customer', 'admin']}><CheckoutPage /></RequireRole>} />
          <Route path="/orders" element={<RequireRole allowedRoles={['customer', 'admin']}><OrdersPage /></RequireRole>} />
          <Route path="/orders/:orderId/payment" element={<RequireRole allowedRoles={['customer', 'admin']}><PaymentSimulationPage /></RequireRole>} />
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route path="/account" element={<RequireRole allowedRoles={['customer', 'admin']}><AccountPage /></RequireRole>} />
          <Route path="/admin" element={<RequireRole allowedRoles={['admin']}><AdminDashboardPage /></RequireRole>} />
          <Route path="/admin/products" element={<RequireRole allowedRoles={['admin']}><AdminProductsPage /></RequireRole>} />
          <Route path="/admin/products/new" element={<RequireRole allowedRoles={['admin']}><AdminProductEditPage /></RequireRole>} />
          <Route path="/admin/products/:productId" element={<RequireRole allowedRoles={['admin']}><AdminProductEditPage /></RequireRole>} />
          <Route path="/admin/orders" element={<RequireRole allowedRoles={['admin']}><AdminOrdersPage /></RequireRole>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}

export default App
