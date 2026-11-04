'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function ForgotPasswordPage() {
  const router = useRouter();

  // Step 1: Verification (email + phone)
  // Step 2: New password entry (resetToken + newPassword + confirmPassword)
  // Step 3: Confirmation success
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form fields - Step 1
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Form fields - Step 2
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Step 1 Handler: Verify Email & Phone
  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), phone: phone.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Verification failed. Please check your details.');
      }

      setResetToken(data.resetToken);
      setSuccessMsg(data.message || 'Details verified. Please set your new password.');
      setStep(2);
    } catch (err: any) {
      setError(err.message || 'An error occurred during verification.');
    } finally {
      setLoading(false);
    }
  }

  // Step 2 Handler: Set New Password
  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resetToken,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset password.');
      }

      setSuccessMsg(data.message || 'Password reset successfully!');
      setStep(3);
    } catch (err: any) {
      setError(err.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <section className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-8 space-y-6">
        
        {/* Step Indicator Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 mb-3 font-black text-xl">
            {step === 1 && '1'}
            {step === 2 && '2'}
            {step === 3 && '✓'}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {step === 1 && 'Reset Your Password'}
            {step === 2 && 'Create New Password'}
            {step === 3 && 'Password Reset Complete'}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {step === 1 && 'Enter your registered email and phone number to verify your account.'}
            {step === 2 && 'Your details matched our records. Choose a strong new password.'}
            {step === 3 && 'Your password has been successfully updated.'}
          </p>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 font-medium">
            <div className="flex items-start gap-2">
              <span className="text-base leading-none font-bold">✕</span>
              <span>{error}</span>
            </div>
          </div>
        )}

        {/* Global Success Banner */}
        {successMsg && step === 2 && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800 font-medium">
            {successMsg}
          </div>
        )}

        {/* STEP 1: Email & Phone Match Verification */}
        {step === 1 && (
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Registered Email Address
              </label>
              <input
                required
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Registered Phone Number
              </label>
              <input
                required
                type="tel"
                placeholder="98XXXXXXXX or +977-98XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 placeholder:text-slate-400"
              />
              <p className="mt-1 text-xs text-slate-400">
                Enter the phone number linked to this account.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-600 p-3.5 font-bold text-white hover:bg-blue-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></span>
                  <span>Verifying details…</span>
                </>
              ) : (
                'Verify & Continue'
              )}
            </button>
          </form>
        )}

        {/* STEP 2: Enter & Confirm New Password */}
        {step === 2 && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                New Password
              </label>
              <div className="relative">
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  placeholder="At least 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 pr-16 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-3 flex items-center text-slate-500 hover:text-slate-700 text-xs font-semibold"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Confirm New Password
              </label>
              <input
                required
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-600 p-3.5 font-bold text-white hover:bg-blue-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></span>
                  <span>Saving new password…</span>
                </>
              ) : (
                'Update Password'
              )}
            </button>
          </form>
        )}

        {/* STEP 3: Success Confirmation */}
        {step === 3 && (
          <div className="space-y-6 text-center">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-sm">
              <p className="font-semibold text-base mb-1">Success!</p>
              <p>Your password has been updated securely. You can now log into your account using your new credentials.</p>
            </div>

            <Link
              href="/login"
              className="block w-full text-center rounded-xl bg-blue-600 p-3.5 font-bold text-white hover:bg-blue-700 transition shadow-sm"
            >
              Proceed to Sign In
            </Link>
          </div>
        )}

        {/* Footer links */}
        <div className="pt-2 border-t border-slate-100 text-center">
          <Link
            href="/login"
            className="text-sm font-semibold text-slate-600 hover:text-blue-600 transition"
          >
            ← Back to Login
          </Link>
        </div>
      </section>
    </main>
  );
}
