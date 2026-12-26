import { useState, type FormEvent } from 'react';
import {
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ArrowLeft, Lock, LogOut, MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { auth, formatAuthError } from '../lib/firebase';
import { storeConfig } from '../config/storeConfig';

interface AdminLoginProps {
  storeName?: string;
  user: User | null;
  authReady: boolean;
  isAuthorizedAdmin: boolean;
  checkingAdmin: boolean;
  onRefreshAuth: () => Promise<void>;
  onBackToStore: () => void;
}

export function AdminLogin({
  storeName = storeConfig.storeName,
  user,
  authReady,
  isAuthorizedAdmin,
  checkingAdmin,
  onRefreshAuth,
  onBackToStore,
}: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleEmailSignIn = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError('Please enter both your admin email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setNotice(null);
    if (!email.trim()) {
      setError('Enter your admin email address above first to receive a password reset link.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('If this email is registered, a password reset link has been sent.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendVerification = async () => {
    if (!user) {
      return;
    }
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await sendEmailVerification(user);
      setNotice('Verification email sent. Open the link in your inbox, then click Refresh Status.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await onRefreshAuth();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    setNotice(null);
    await signOut(auth);
  };

  if (!authReady || checkingAdmin) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4 py-20">
        <div className="text-center">
          <p className="text-xs font-medium tracking-[0.16em] text-[#5C5A55] uppercase">
            Verifying Session
          </p>
          <p className="font-display mt-2 text-2xl font-medium text-[#111110]">
            Checking admin access…
          </p>
        </div>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-md px-4 py-14 sm:px-6 sm:py-20">
      <button
        type="button"
        onClick={onBackToStore}
        className="mb-8 inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-medium tracking-wide text-[#5C5A55] hover:text-[#111110]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Storefront</span>
      </button>

      <div className="border border-[#E4E2DC] bg-[#FFFFFF] p-7 sm:p-9">
        {!user ? (
          <>
            <div className="flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-[#5C5A55] uppercase">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Access</span>
            </div>
            <h1 className="font-display mt-2 text-3xl font-medium text-[#111110]">
              {storeName}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5C5A55]">
              Sign in with your authorized administrator account to manage watches, prices, photos,
              videos, COD orders, hero banner, WhatsApp, social links, reviews, and FAQ.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 border border-[#8E3535]/30 bg-[#FDF4F4] px-4 py-3 text-xs leading-relaxed text-[#6F2222]"
              >
                {error}
              </div>
            )}
            {notice && (
              <div
                role="status"
                className="mt-5 border border-[#1E5C3A]/30 bg-[#F3F8F5] px-4 py-3 text-xs leading-relaxed text-[#18482E]"
              >
                {notice}
              </div>
            )}

            <form onSubmit={handleEmailSignIn} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-semibold tracking-wide text-[#111110]"
                >
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 min-h-[44px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3.5 text-sm text-[#111110] placeholder:text-[#8E8A80] focus:border-[#111110] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold tracking-wide text-[#111110]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    disabled={submitting}
                    className="cursor-pointer text-xs text-[#5C5A55] underline underline-offset-4 hover:text-[#111110] disabled:opacity-50"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 min-h-[44px] w-full border border-[#D6D3CB] bg-[#FAFAF9] px-3.5 text-sm text-[#111110] placeholder:text-[#8E8A80] focus:border-[#111110] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[46px] w-full cursor-pointer bg-[#111110] px-5 text-sm font-semibold text-[#FAFAF9] transition-colors hover:bg-[#2A2A27] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Signing In…' : 'Sign In with Email'}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-[11px] text-[#8E8A80]">
              <span className="h-px flex-1 bg-[#E4E2DC]" />
              <span>OR</span>
              <span className="h-px flex-1 bg-[#E4E2DC]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={submitting}
              className="min-h-[46px] w-full cursor-pointer border border-[#111110] bg-transparent px-5 text-sm font-medium text-[#111110] transition-colors hover:bg-[#F2F1EE] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Continue with Google
            </button>

            <p className="mt-6 border-t border-[#E4E2DC] pt-4 text-xs leading-relaxed text-[#5C5A55]">
              Public sign-up is disabled. Only the verified store owner account can access product
              management and modify the live catalog.
            </p>
          </>
        ) : !user.emailVerified ? (
          <>
            <div className="flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-[#5C5A55] uppercase">
              <MailCheck className="h-4 w-4" aria-hidden="true" />
              <span>Email Verification Required</span>
            </div>
            <h1 className="font-display mt-2 text-3xl font-medium text-[#111110]">
              Verify your email
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4C4A46]">
              Signed in as <strong className="font-semibold text-[#111110]">{user.email}</strong>.
              For security, our database rules require a verified email address before granting
              catalog write access.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 border border-[#8E3535]/30 bg-[#FDF4F4] px-4 py-3 text-xs text-[#6F2222]"
              >
                {error}
              </div>
            )}
            {notice && (
              <div
                role="status"
                className="mt-5 border border-[#1E5C3A]/30 bg-[#F3F8F5] px-4 py-3 text-xs text-[#18482E]"
              >
                {notice}
              </div>
            )}

            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={handleSendVerification}
                disabled={submitting}
                className="min-h-[46px] w-full cursor-pointer bg-[#111110] px-5 text-sm font-semibold text-[#FAFAF9] hover:bg-[#2A2A27] disabled:opacity-60"
              >
                Send Verification Email
              </button>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={submitting}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 border border-[#111110] px-5 text-sm font-medium text-[#111110] hover:bg-[#F2F1EE] disabled:opacity-60"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Refresh Verification Status</span>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 text-xs font-medium text-[#5C5A55] hover:text-[#111110]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </>
        ) : !isAuthorizedAdmin ? (
          <>
            <div className="flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-[#6F2222] uppercase">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>Access Denied</span>
            </div>
            <h1 className="font-display mt-2 text-3xl font-medium text-[#111110]">
              Unauthorized account
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4C4A46]">
              You are signed in as{' '}
              <strong className="font-semibold text-[#111110]">{user.email}</strong>, which does not
              have administrator permission for this watch store.
            </p>
            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 bg-[#111110] px-5 text-sm font-semibold text-[#FAFAF9] hover:bg-[#2A2A27]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out and Switch Account</span>
              </button>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
