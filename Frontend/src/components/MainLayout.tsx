import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { CookieConsentBanner } from './CookieConsentBanner';

export function MainLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface transition-colors duration-200">
      <Navbar />
      <main className="flex-1 w-full">
        <Outlet />
      </main>
      <Footer />
      <CookieConsentBanner />
    </div>
  );
}