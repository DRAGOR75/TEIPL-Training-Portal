'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { HiOutlineLockClosed } from 'react-icons/hi2';
import { FormSubmitButton } from '@/components/FormSubmitButton';
import { changeInitialPassword } from '@/app/actions/change-password';

export default function ChangePasswordPage() {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        const formData = new FormData(e.currentTarget);
        const newPassword = formData.get('newPassword') as string;
        const res = await changeInitialPassword(formData);

        if (res?.error) {
            setError(res.error);
            setIsLoading(false);
        } else {
            setSuccess(true);
            const empId = res.empId;

            const hostname = window.location.hostname.toLowerCase();
            const isTroubleshootHost =
                hostname === 'hemmts.academythriveni.com' ||
                hostname.includes('hemmts') ||
                hostname.startsWith('troubleshoot');
            const targetUrl = isTroubleshootHost ? '/' : '/user-hub/dashboard';

            // Re-authenticate with the new password to update the session cleanly
            if (empId && newPassword) {
                await signIn('credentials', {
                    username: empId,
                    password: newPassword,
                    redirect: true,
                    callbackUrl: targetUrl,
                });
            } else {
                window.location.href = targetUrl;
            }
        }
    }

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 p-8 text-center text-white relative">
                    <div className="bg-white/10 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-white/20">
                        <HiOutlineLockClosed className="text-white" size={32} />
                    </div>
                    <h1 className="text-2xl font-black tracking-tight">Create Personal Password</h1>
                    <p className="text-amber-400 text-xs mt-2 uppercase tracking-widest font-bold">
                        First-Time Login Required Action
                    </p>
                </div>

                <div className="p-8 pt-6">
                    {success ? (
                        <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-3">
                            <div className="w-12 h-12 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto text-xl font-bold">
                                ✓
                            </div>
                            <h3 className="text-emerald-900 font-bold text-lg">Password Changed!</h3>
                            <p className="text-emerald-700 text-sm">
                                Your personal password is now active. Redirecting to your dashboard...
                            </p>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <p className="text-xs text-slate-500 bg-amber-50 border border-amber-200 p-3 rounded-xl leading-relaxed">
                                You logged in using the company default password (<span className="font-mono font-bold text-slate-800">Thriveni@123</span>). Please choose a private password to secure your account.
                            </p>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                                    Current Password
                                </label>
                                <input
                                    name="currentPassword"
                                    type="password"
                                    required
                                    defaultValue="Thriveni@123"
                                    placeholder="Enter current password"
                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:ring-2 focus:ring-slate-900 outline-none text-sm"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                                    New Private Password (min 6 chars)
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
                                    <p className="text-red-700 text-xs font-bold text-center">
                                        {error}
                                    </p>
                                </div>
                            )}

                            <FormSubmitButton
                                isLoading={isLoading}
                                loadingText="SAVING..."
                                className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl shadow-lg flex justify-center items-center gap-2 text-sm"
                            >
                                ACTIVATE PRIVATE PASSWORD
                            </FormSubmitButton>
                        </form>
                    )}
                </div>

                <div className="bg-slate-50 p-4 border-t border-slate-200 text-center">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                        Thriveni Academy • Secure Workforce Portal
                    </p>
                </div>
            </div>
        </div>
    );
}
