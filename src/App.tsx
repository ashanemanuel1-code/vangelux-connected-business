import { Suspense, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { lazyPage } from './lib/lazyPage';
import { AuthProvider } from './auth/AuthProvider';
import { RequireStaff } from './auth/RequireStaff';
import { ToastProvider, Spinner } from './components/ui';
import ShowroomLayout from './showroom/ShowroomLayout';
import ShowroomHome from './showroom/ShowroomHome';
import ProductPage from './showroom/ProductPage';
import { CollectionsPage, ShopPage, StoryPage, WearTheWordPage, DropAlertsPage, ContactPage } from './showroom/Pages';
const ChristmasCardPage = lazyPage(() => import('./showroom/GiftPages').then((m) => ({ default: m.ChristmasCardPage })));
const VoucherPage = lazyPage(() => import('./showroom/GiftPages').then((m) => ({ default: m.VoucherPage })));
import { isNativeApp } from './lib/native';

// Admin code is split out so customers never download it.
const Login = lazyPage(() => import('./admin/Login'));
const ResetPassword = lazyPage(() => import('./admin/ResetPassword'));
const AdminLayout = lazyPage(() => import('./admin/AdminLayout'));
const Dashboard = lazyPage(() => import('./admin/Dashboard'));
const Products = lazyPage(() => import('./admin/Products'));
const ProductEditor = lazyPage(() => import('./admin/ProductEditor'));
const Collections = lazyPage(() => import('./admin/Collections'));
const Quotations = lazyPage(() => import('./admin/Quotations'));
const QuotationEditor = lazyPage(() => import('./admin/QuotationEditor'));
const Sales = lazyPage(() => import('./admin/Sales'));
const Expenses = lazyPage(() => import('./admin/Expenses'));
const Inventory = lazyPage(() => import('./admin/Inventory'));
const ToOrder = lazyPage(() => import('./admin/ToOrder'));
const SizeCharts = lazyPage(() => import('./admin/SizeCharts'));
const SiteSettings = lazyPage(() => import('./admin/SiteSettings'));
const Countdowns = lazyPage(() => import('./admin/Countdowns'));
const Tithe = lazyPage(() => import('./admin/Tithe'));
const Community = lazyPage(() => import('./admin/Community'));
const Chatbot = lazyPage(() => import('./admin/Chatbot'));
const Vouchers = lazyPage(() => import('./admin/Vouchers'));
const Customers = lazyPage(() => import('./admin/Customers'));
const Settings = lazyPage(() => import('./admin/Settings'));

/** Admin pages use the "VANGELUX Admin" install manifest (opens straight into /#/admin). */
function ManifestSwitcher() {
  const loc = useLocation();
  useEffect(() => {
    const link = document.getElementById('app-manifest') as HTMLLinkElement | null;
    if (!link) return;
    const want = loc.pathname.startsWith('/admin') ? './manifest-admin.webmanifest' : './manifest.webmanifest';
    if (!link.getAttribute('href')?.endsWith(want.slice(2))) link.setAttribute('href', want);
    document.title = loc.pathname.startsWith('/admin') ? 'VANGELUX Admin' : 'VANGELUX — More than clothing. A message.';
  }, [loc.pathname]);
  return null;
}

export default function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <AuthProvider>
          <ManifestSwitcher />
          <Suspense fallback={<div className="min-h-screen"><Spinner /></div>}>
            <Routes>
              {isNativeApp()
                // Android app = owner's admin only. The public website stays the customer showroom.
                ? <Route index element={<Navigate to="/admin" replace />} />
                : <Route element={<ShowroomLayout />}>
                    <Route index element={<ShowroomHome />} />
                    <Route path="product/:id" element={<ProductPage />} />
                    <Route path="collections" element={<CollectionsPage />} />
                    <Route path="shop" element={<ShopPage />} />
                    <Route path="story" element={<StoryPage />} />
                    <Route path="wear-the-word" element={<WearTheWordPage />} />
                    <Route path="drop-alerts" element={<DropAlertsPage />} />
                    <Route path="contact" element={<ContactPage />} />
                    <Route path="christmas-card" element={<ChristmasCardPage />} />
                    <Route path="voucher" element={<VoucherPage />} />
                    <Route path="voucher/:code" element={<VoucherPage />} />
                  </Route>}

              <Route path="admin/login" element={<Login />} />
              <Route path="admin/reset-password" element={<ResetPassword />} />
              <Route path="admin" element={<RequireStaff><AdminLayout /></RequireStaff>}>
                <Route index element={<Dashboard />} />
                <Route path="products" element={<Products />} />
                <Route path="products/new" element={<ProductEditor />} />
                <Route path="products/:id" element={<ProductEditor />} />
                <Route path="collections" element={<Collections />} />
                <Route path="quotations" element={<Quotations />} />
                <Route path="quotations/new" element={<QuotationEditor />} />
                <Route path="quotations/:id" element={<QuotationEditor />} />
                <Route path="sales" element={<Sales />} />
                <Route path="expenses" element={<Expenses />} />
                <Route path="inventory" element={<Inventory />} />
                <Route path="to-order" element={<ToOrder />} />
                <Route path="size-charts" element={<SizeCharts />} />
                <Route path="website" element={<SiteSettings />} />
                <Route path="countdowns" element={<Countdowns />} />
                <Route path="tithe" element={<Tithe />} />
                <Route path="community" element={<Community />} />
                <Route path="chatbot" element={<Chatbot />} />
                <Route path="vouchers" element={<Vouchers />} />
                <Route path="customers" element={<Customers />} />
                <Route path="settings" element={<Settings />} />
              </Route>
              <Route path="*" element={<Navigate to={isNativeApp() ? '/admin' : '/'} replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </HashRouter>
  );
}
