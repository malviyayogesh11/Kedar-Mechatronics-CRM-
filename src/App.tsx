import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Lock, ShieldCheck, X } from 'lucide-react';
import {
  DEFAULT_PUBLIC_SETTINGS,
  type Machine,
  type PublicCompanySettings,
} from './types/models';
import { auth, googleProvider, PRIMARY_ADMIN_EMAIL, testConnection } from './lib/firebase';
import {
  checkIsCurrentUserAdmin,
  fetchPublicMachines,
  fetchPublicSettings,
} from './lib/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicSite } from './components/PublicSite';
import { AdminConsole } from './components/admin/AdminConsole';
import { ToastContainer, type ToastItem } from './components/Toast';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [view, setView] = useState<'public' | 'admin' | 'demo'>('public');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [company, setCompany] = useState<PublicCompanySettings>(DEFAULT_PUBLIC_SETTINGS);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loadingMachines, setLoadingMachines] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshPublicData = useCallback(async () => {
    setLoadingMachines(true);
    try {
      const [settingsRes, machinesRes] = await Promise.all([
        fetchPublicSettings(),
        fetchPublicMachines(),
      ]);
      setCompany(settingsRes);
      setMachines(machinesRes);
    } finally {
      setLoadingMachines(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    refreshPublicData();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const adminOk = await checkIsCurrentUserAdmin();
        setIsAdmin(adminOk);
        if (!adminOk) {
          setView('public');
        }
      } else {
        setIsAdmin(false);
        setView('public');
      }
      setAuthReady(true);
    });
    return unsub;
  }, [refreshPublicData]);

  async function handleGoogleLogin() {
    setAuthError('');
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const adminOk = await checkIsCurrentUserAdmin();
      if (!adminOk) {
        setAuthError(
          `Access denied for ${cred.user.email || 'this account'}. Only authorized Kedar Mechatronics administrator (${PRIMARY_ADMIN_EMAIL}) can enter the Admin Console.`
        );
        await signOut(auth);
        setIsAdmin(false);
        return;
      }
      setIsAdmin(true);
      setLoginModalOpen(false);
      setView('admin');
      notify('success', `Signed in as ${cred.user.email}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setIsAdmin(false);
    setView('public');
    notify('info', 'Signed out of Admin Console.');
  }

  function handleOpenAdminClick() {
    if (isAdmin && user) {
      setView('admin');
    } else {
      setAuthError('');
      setLoginModalOpen(true);
    }
  }

  return (
    <ErrorBoundary>
      {view === 'demo' ? (
        <AdminConsole
          userEmail="demo-preview@kedarcnc.local"
          company={company}
          demoMode
          onRefreshPublic={refreshPublicData}
          onViewPublicSite={() => setView('public')}
          onSignOut={() => {
            setView('public');
            notify('info', 'Exited demo preview.');
          }}
          onNotify={notify}
        />
      ) : authReady && view === 'admin' && isAdmin && user ? (
        <AdminConsole
          userEmail={user.email || PRIMARY_ADMIN_EMAIL}
          company={company}
          onRefreshPublic={refreshPublicData}
          onViewPublicSite={() => setView('public')}
          onSignOut={handleSignOut}
          onNotify={notify}
        />
      ) : (
        <PublicSite
          company={company}
          machines={machines}
          loadingMachines={loadingMachines}
          isSignedInAdmin={Boolean(isAdmin && user)}
          onOpenAdmin={handleOpenAdminClick}
          onOpenDemo={() => setView('demo')}
          onNotify={notify}
        />
      )}

      {/* Secure Admin Google Login Modal */}
      {loginModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setLoginModalOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 sm:p-7 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Admin Console Login</h2>
                  <p className="text-xs text-slate-500">{company.companyName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLoginModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close login modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Protected by Firebase Auth &amp; Security Rules
              </div>
              <p>
                Customer inquiries, quotations, pricing controls, and bank settings are restricted
                exclusively to verified administrator Google accounts.
              </p>
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={signingIn}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginModalOpen(false);
                setView('demo');
              }}
              className="w-full py-2 px-4 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Preview Interactive Demo (Sample Data)
            </button>
          </div>
        </div>
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </ErrorBoundary>
  );
}
