'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
    HiOutlineIdentification,
    HiOutlineKey,
    HiOutlineCheckCircle,
    HiOutlineExclamationTriangle,
    HiOutlineEnvelope,
    HiOutlineXMark,
} from 'react-icons/hi2';
import { FormSubmitButton } from '@/components/FormSubmitButton';
import { lookupPasswordResetAccount, requestPasswordReset } from '@/app/actions/forgot-password';

export default function ForgotPasswordPage() {
    const [error, setError] = useState<string | null>(null);
    const [demoEmailNotice, setDemoEmailNotice] = useState(false);
    const [notYouNotice, setNotYouNotice] = useState(false);
    const [confirmTarget, setConfirmTarget] = useState<{ email: string; name?: string | null } | null>(null);
    const [success, setSuccess] = useState(false);
    const [sentToEmail, setSentToEmail] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [submittedId, setSubmittedId] = useState('');

    async function handleLookup(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);
        setDemoEmailNotice(false);
        setNotYouNotice(false);
        setConfirmTarget(null);
        setSentToEmail(null);
        setIsLoading(true);

        const formData = new FormData(e.currentTarget);
        const identifier = ((formData.get('identifier') as string) || '').trim();
        setSubmittedId(identifier);

        const res = await lookupPasswordResetAccount(formData);
        setIsLoading(false);

        if (res?.demoEmail) {
            setDemoEmailNotice(true);
        } else if (res?.found && res.email) {
            setConfirmTarget({ email: res.email, name: res.name });
        } else if (res?.error) {
            setError(res.error);
        }
    }

    async function handleConfirmSend() {
        if (!submittedId) return;
        setIsSending(true);
        setError(null);

        const formData = new FormData();
        formData.set('identifier', submittedId);

        const res = await requestPasswordReset(formData);
        setIsSending(false);
        setConfirmTarget(null);

        if (res?.demoEmail) {
            setDemoEmailNotice(true);
        } else if (res?.error) {
            setError(res.error);
        } else {
            setSentToEmail(res?.sentToEmail || null);
            setSuccess(true);
        }
    }

    function handleNotYou() {
        setConfirmTarget(null);
        setNotYouNotice(true);
    }

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
            <div className="max-w-sm w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 p-8 text-center">
                    <div className="bg-white/10 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-white/20">
                        <HiOutlineKey className="text-white" size={32} />
                    </div>
                    <h1 className="text-2xl font-black text-white tracking-tight">Forgot Password</h1>
                    <p className="text-slate-400 text-xs mt-1 uppercase tracking-widest font-bold">
                        Employee ID Verification
                    </p>
                </div>

                <div className="p-8 pt-6">
                    {notYouNotice ? (
                        <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl text-center space-y-3">
                            <HiOutlineExclamationTriangle className="text-amber-600 mx-auto" size={40} />
                            <h2 className="text-amber-900 font-bold text-base">Identity Not Confirmed</h2>
                            <p className="text-amber-800 text-xs leading-relaxed">
                                If the displayed email does not belong to you, please return to Sign In or contact the Training Department to update your account details:
                            </p>
                            <p className="text-amber-900 text-xs leading-relaxed font-medium">
                                <a href="mailto:cyn@thriveni.com" className="font-bold underline hover:text-amber-700">
                                    cyn@thriveni.com
                                </a>{' '}
                                or{' '}
                                <a href="mailto:bvg@thriveni.com" className="font-bold underline hover:text-amber-700">
                                    bvg@thriveni.com
                                </a>
                            </p>
                            <div className="pt-2 space-y-2">
                                <Link
                                    href="/login"
                                    className="inline-block w-full bg-slate-900 hover:bg-black text-white font-bold py-2.5 rounded-xl text-xs transition-all"
                                >
                                    GO TO SIGN IN
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setNotYouNotice(false)}
                                    className="w-full text-slate-600 hover:text-slate-900 font-bold py-1.5 text-xs transition-colors"
                                >
                                    Try Another Employee ID
                                </button>
                            </div>
                        </div>
                    ) : demoEmailNotice ? (
                        <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl text-center space-y-3">
                            <HiOutlineExclamationTriangle className="text-amber-600 mx-auto" size={40} />
                            <h2 className="text-amber-900 font-bold text-base">Contact Training Department</h2>
                            <p className="text-amber-800 text-xs leading-relaxed">
                                Employee ID <span className="font-bold">{submittedId}</span> is registered with a demo email address, so an automated reset link cannot be sent.
                            </p>
                            <p className="text-amber-900 text-xs leading-relaxed font-medium">
                                Please contact the Training Department at{' '}
                                <a href="mailto:cyn@thriveni.com" className="font-bold underline hover:text-amber-700">
                                    cyn@thriveni.com
                                </a>{' '}
                                or{' '}
                                <a href="mailto:bvg@thriveni.com" className="font-bold underline hover:text-amber-700">
                                    bvg@thriveni.com
                                </a>{' '}
                                for password assistance.
                            </p>
                            <div className="pt-2">
                                <Link
                                    href="/login"
                                    className="inline-block w-full bg-slate-900 hover:bg-black text-white font-bold py-2.5 rounded-xl text-xs transition-all"
                                >
                                    BACK TO SIGN IN
                                </Link>
                            </div>
                        </div>
                    ) : success ? (
                        <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-3">
                            <HiOutlineCheckCircle className="text-emerald-600 mx-auto" size={40} />
                            <h2 className="text-emerald-900 font-bold text-base">Check Your Email</h2>
                            <p className="text-emerald-800 text-xs leading-relaxed">
                                {sentToEmail ? (
                                    <>
                                        We have sent a password reset link to <span className="font-bold">{sentToEmail}</span>. It expires in 30 minutes.
                                    </>
                                ) : (
                                    <>
                                        If an account with a registered email exists for <span className="font-bold">{submittedId}</span>, we have sent a password reset link. It expires in 30 minutes.
                                    </>
                                )}
                            </p>
                            <div className="pt-2">
                                <Link
                                    href="/login"
                                    className="inline-block w-full bg-slate-900 hover:bg-black text-white font-bold py-2.5 rounded-xl text-xs transition-all"
                                >
                                    BACK TO SIGN IN
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleLookup} className="space-y-5">
                            <p className="text-xs text-slate-600 leading-relaxed">
                                Enter your Employee ID and we will send a password reset link to your registered email address.
                            </p>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                                    Employee ID
                                </label>
                                <div className="relative">
                                    <HiOutlineIdentification className="absolute left-3 top-3 text-slate-400" size={18} />
                                    <input
                                        name="identifier"
                                        type="text"
                                        required
                                        placeholder="Enter your Employee ID"
                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-sm"
                                    />
                                </div>
                            </div>

                            {error && (
                                <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                                    <p className="text-red-700 text-xs font-medium text-center">{error}</p>
                                </div>
                            )}

                            <FormSubmitButton
                                isLoading={isLoading}
                                loadingText="CHECKING..."
                                className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl shadow-lg flex justify-center items-center gap-2 transition-all active:scale-95 text-sm"
                            >
                                CONTINUE
                            </FormSubmitButton>

                            <div className="pt-2 text-center border-t border-slate-100 text-xs">
                                <Link
                                    href="/login"
                                    className="text-slate-600 hover:text-slate-900 font-bold transition-colors"
                                >
                                    ← Back to Sign In
                                </Link>
                            </div>
                        </form>
                    )}
                </div>

                <div className="bg-slate-50 p-4 border-t border-slate-200 text-center">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                        Secure Environment • Thriveni Academy
                    </p>
                </div>
            </div>

            {confirmTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div className="max-w-sm w-full bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-5 relative">
                        <button
                            type="button"
                            onClick={() => setConfirmTarget(null)}
                            className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            aria-label="Close confirmation"
                        >
                            <HiOutlineXMark size={18} />
                        </button>

                        <div className="text-center space-y-2 pt-1">
                            <div className="bg-slate-100 w-12 h-12 rounded-2xl flex items-center justify-center mx-auto">
                                <HiOutlineEnvelope className="text-slate-800" size={24} />
                            </div>
                            <h2 className="text-lg font-black text-slate-900">Confirm Your Identity</h2>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                A password reset link will be sent to the following registered email address{confirmTarget.name ? ` for ${confirmTarget.name}` : ''}:
                            </p>
                            <div className="bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3">
                                <p className="text-sm font-bold text-slate-900 break-all">{confirmTarget.email}</p>
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            <button
                                type="button"
                                disabled={isSending}
                                onClick={handleConfirmSend}
                                className="w-full bg-slate-900 hover:bg-black disabled:opacity-60 text-white font-bold py-3 rounded-xl shadow-lg text-xs uppercase tracking-wide transition-all active:scale-95"
                            >
                                {isSending ? 'SENDING RESET LINK...' : 'YES, SEND RESET LINK'}
                            </button>
                            <button
                                type="button"
                                disabled={isSending}
                                onClick={handleNotYou}
                                className="w-full bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 font-bold py-2.5 rounded-xl text-xs uppercase tracking-wide transition-colors"
                            >
                                Not You?
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
