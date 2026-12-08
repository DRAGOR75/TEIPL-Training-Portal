'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { HiOutlineLockClosed, HiOutlineCheckCircle, HiOutlineExclamationTriangle } from 'react-icons/hi2';
import { FormSubmitButton } from '@/components/FormSubmitButton';
import { resetPasswordWithToken } from '@/app/actions/forgot-password';

function ResetPasswordForm() {
    const searchParams = useSearchParams();
    const token = searchParams.get('token') || '';

    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        const formData = new FormData(e.currentTarget);
        const res = await resetPasswordWithToken(formData);
        setIsLoading(false);

        if (res?.error) {
            setError(res.error);
        } else {
            setSuccess(true);
        }
    }

    if (!token) {
        return (
            <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl text-center space-y-3">
                <HiOutlineExclamationTriangle className="text-amber-600 mx-auto" size={38} />
                <h2 className="text-amber-900 font-bold text-base">Invalid Reset Link</h2>
                <p className="text-amber-800 text-xs leading-relaxed">
                    This password reset link is missing a token. Please request a new reset link.
                </p>
                <Link
                    href="/forgot-password"
                    className="inline-block w-full bg-slate-900 hover:bg-black text-white font-bold py-2.5 rounded-xl text-xs transition-all"
                >
                    REQUEST NEW LINK
                </Link>
            </div>
        );
    }

    if (success) {
        return (
            <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-3">
                <HiOutlineCheckCircle className="text-emerald-600 mx-auto" size={40} />
                <h2 className="text-emerald-900 font-bold text-base">Password Reset!</h2>
                <p className="text-emerald-800 text-xs leading-relaxed">
                    Your password has been updated. You can now sign in with your new password.
                </p>
                <Link
                    href="/login"
                    className="inline-block w-full bg-slate-900 hover:bg-black text-white font-bold py-2.5 rounded-xl text-xs transition-all"
                >
                    SIGN IN NOW
                </Link>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <input type="hidden" name="token" value={token} />

            <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    New Password (min 6 chars)
                </label>
                <input
                    name="newPassword"
                    type="password"
                    minLength={6}
                    required
                    placeholder="Enter new password"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:ring-2 focus:ring-slate-900 outline-none text-sm"
                />
            </div>

            <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Confirm New Password
                </label>
                <input
                    name="confirmPassword"
                    type="password"
                    minLength={6}
                    required
                    placeholder="Re-enter new password"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:ring-2 focus:ring-slate-900 outline-none text-sm"
                />
            </div>

            {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                    <p className="text-red-700 text-xs font-medium text-center">{error}</p>
                </div>
            )}

            <FormSubmitButton
                isLoading={isLoading}
                loadingText="RESETTING PASSWORD..."
                className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl shadow-lg flex justify-center items-center gap-2 transition-all active:scale-95 text-sm"
            >
                RESET PASSWORD
            </FormSubmitButton>

            <div className="pt-2 text-center border-t border-slate-100 text-xs">
                <Link
                    href="/forgot-password"
                    className="text-slate-600 hover:text-slate-900 font-bold transition-colors"
                >
                    Request a new link
                </Link>
            </div>
        </form>
    );
}

export default function ResetPasswordPage() {
    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
            <div className="max-w-sm w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 p-8 text-center">
                    <div className="bg-white/10 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-white/20">
                        <HiOutlineLockClosed className="text-white" size={32} />
                    </div>
                    <h1 className="text-2xl font-black text-white tracking-tight">Reset Password</h1>
                    <p className="text-slate-400 text-xs mt-1 uppercase tracking-widest font-bold">
                        Choose a New Password
                    </p>
                </div>

                <div className="p-8 pt-6">
                    <Suspense fallback={<div className="text-center text-xs text-slate-500 py-6">Loading...</div>}>
                        <ResetPasswordForm />
                    </Suspense>
                </div>

                <div className="bg-slate-50 p-4 border-t border-slate-200 text-center">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                        Secure Environment • Thriveni Academy
                    </p>
                </div>
            </div>
        </div>
    );
}
