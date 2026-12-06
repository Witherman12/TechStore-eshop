import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeProvider';
import { MainLayout } from './components/MainLayout';
import { AdminLayout } from './components/AdminLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminRoute } from './components/AdminRoute';
import { CatalogPage } from './pages/CatalogPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminCategoriesPage } from './pages/AdminCategoriesPage';

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<CatalogPage />} />
              <Route path="/products/:id" element={<ProductDetailsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route
                path="/cart"
                element={
                  <ProtectedRoute>
                    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
                      <h1 className="font-headline text-2xl font-bold">
                        Καλάθι Αγορών (Σύντομα)
                      </h1>
                    </div>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminLayout />
                  </AdminRoute>
                }
              >
                <Route index element={<Navigate to="/admin/categories" replace />} />
                <Route path="categories" element={<AdminCategoriesPage />} />
                <Route
                  path="inventory"
                  element={
                    <div className="rounded-2xl border border-surface-variant/40 bg-surface/80 p-8">
                      <h1 className="font-headline text-2xl font-bold text-on-surface">
                        Αποθήκη Προϊόντων (Σύντομα)
                      </h1>
                      <p className="text-sm text-on-surface-variant mt-2">
                        Η διαχείριση αποθέματος θα υλοποιηθεί στο US-04.
                      </p>
                    </div>
                  }
                />
                <Route
                  path="orders"
                  element={
                    <div className="rounded-2xl border border-surface-variant/40 bg-surface/80 p-8">
                      <h1 className="font-headline text-2xl font-bold text-on-surface">
                        Διαχείριση Παραγγελιών (Σύντομα)
                      </h1>
                      <p className="text-sm text-on-surface-variant mt-2">
                        Η διαχείριση παραγγελιών θα υλοποιηθεί στο US-08.
                      </p>
                    </div>
                  }
                />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;