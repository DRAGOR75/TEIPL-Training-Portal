'use client';

import { signIn } from 'next-auth/react';
import { useState } from 'react';
import Link from 'next/link';
import {
    HiOutlineLockClosed,
    HiOutlineIdentification,
    HiOutlineShieldCheck,
    HiOutlineArrowRight,
} from 'react-icons/hi2';
import { FormSubmitButton } from '@/components/FormSubmitButton';

interface HomeLoginCardProps {
    sessionUser?: {
        id?: string;
        name?: string | null;
        role?: string;
    } | null;
}

export default function HomeLoginCard({ sessionUser }: HomeLoginCardProps) {
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    if (sessionUser?.id) {
        const workspaceHref =
            sessionUser.role === 'ADMIN'
                ? '/admin'
                : sessionUser.role === 'TRAINER'
                    ? '/trainer'
                    : '/user-hub/dashboard';

        const workspaceLabel =
            sessionUser.role === 'ADMIN'
                ? 'Open Admin Panel'
                : sessionUser.role === 'TRAINER'
                    ? 'Open Trainer Hub'
                    : 'Open Employee Portal';

        return (
            <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 p-7 text-center">
                    <div className="bg-white/10 w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-white/20">
                        <HiOutlineShieldCheck className="text-white" size={28} />
                    </div>
                    <h2 className="text-xl font-black text-white tracking-tight">Welcome Back</h2>
                    <p className="text-slate-400 text-xs mt-1 uppercase tracking-widest font-bold">
                        {sessionUser.name || sessionUser.id}
                    </p>
                </div>

                <div className="p-7 space-y-4 text-center">
                    <p className="text-sm text-slate-600 font-medium">
                        You are signed in as <span className="font-bold text-slate-900">{sessionUser.id}</span>.
                    </p>
                    <Link
                        href={workspaceHref}
                        className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 px-4 rounded-xl shadow-lg flex justify-center items-center gap-2 transition-all active:scale-95 text-sm"
                    >
                        <span>{workspaceLabel}</span>
                        <HiOutlineArrowRight className="w-4 h-4" />
                    </Link>
                </div>

                <div className="bg-slate-50 p-4 border-t border-slate-200 text-center">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                        Secure Environment • Thriveni Academy
                    </p>
                </div>
            </div>
        );
    }

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const formData = new FormData(e.currentTarget);
        const username = formData.get('username') as string;
        const password = formData.get('password') as string;

        try {
            const result = await signIn('credentials', {
                username,
                password,
                redirect: false,
            });

            if (result?.error) {
                setError('Invalid Employee ID or password.');
                setLoading(false);
            } else {
                const response = await fetch('/api/auth/session');
                const session = await response.json();

                const role = session?.user?.role;
                const needsPasswordChange = session?.user?.needsPasswordChange;

                if (needsPasswordChange) {
                    window.location.href = '/change-password';
                    return;
                }

                const hostname = window.location.hostname.toLowerCase();
                const isTroubleshootHost =
                    hostname === 'hemmts.academythriveni.com' ||
                    hostname.includes('hemmts') ||
                    hostname.startsWith('troubleshoot');

                if (isTroubleshootHost) {
                    window.location.href = '/';
                } else if (role === 'ADMIN') {
                    window.location.href = '/admin';
                } else if (role === 'TRAINER') {
                    window.location.href = '/trainer';
                } else {
                    window.location.href = '/user-hub/dashboard';
                }
            }
        } catch {
            setError('Something went wrong. Please try again.');
            setLoading(false);
        }
    };

    return (
        <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 p-7 text-center">
                <div className="bg-white/10 w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-white/20">
                    <HiOutlineShieldCheck className="text-white" size={28} />
                </div>
                <h2 className="text-xl font-black text-white tracking-tight">Portal Login</h2>
                <p className="text-slate-400 text-xs mt-1 uppercase tracking-widest font-bold">
                    Workforce &amp; Staff Access
                </p>
            </div>

            <div className="p-7 pt-6">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                            Employee ID
                        </label>
                        <div className="relative">
                            <HiOutlineIdentification className="absolute left-3 top-3 text-slate-400" size={18} />
                            <input
                                name="username"
                                type="text"
                                required
                                placeholder="Enter your Employee ID"
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-sm"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                                Password
                            </label>
                            <Link
                                href="/forgot-password"
                                className="text-xs font-bold text-slate-500 hover:text-slate-900 transition-colors"
                            >
                                Forgot password?
                            </Link>
                        </div>
                        <div className="relative">
                            <HiOutlineLockClosed className="absolute left-3 top-3 text-slate-400" size={18} />
                            <input
                                name="password"
                                type="password"
                                required
                                placeholder="Enter your password"
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-sm"
                            />
                        </div>
                    </div>

                    {error && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                            <p className="text-red-700 text-xs font-medium text-center">
                                {error}
                            </p>
                        </div>
                    )}

                    <FormSubmitButton
                        isLoading={loading}
                        loadingText="SIGNING IN..."
                        className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl shadow-lg flex justify-center items-center gap-2 transition-all active:scale-95 text-sm"
                    >
                        SIGN IN
                    </FormSubmitButton>

                    <div className="pt-2 text-center border-t border-slate-100 flex justify-between items-center text-xs">
                        <Link
                            href="/trainer/login"
                            className="text-emerald-700 hover:text-emerald-900 font-bold transition-colors inline-block"
                        >
                            Trainer Login →
                        </Link>
                        <Link
                            href="/admin/login"
                            className="text-indigo-600 hover:text-indigo-800 font-bold transition-colors inline-block"
                        >
                            Admin Login →
                        </Link>
                    </div>
                </form>
            </div>

            <div className="bg-slate-50 p-4 border-t border-slate-200 text-center">
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                    Secure Environment • Thriveni Academy
                </p>
            </div>
        </div>
    );
}
