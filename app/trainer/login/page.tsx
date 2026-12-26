'use client';

import { signIn } from "next-auth/react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HiOutlineLockClosed, HiOutlineEnvelope, HiOutlineClipboardDocumentList, HiOutlineArrowLeft } from "react-icons/hi2";
import { FormSubmitButton } from "@/components/FormSubmitButton";

export default function TrainerLoginPage() {
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        const formData = new FormData(e.currentTarget);
        const email = formData.get("email") as string;
        const password = formData.get("password") as string;

        try {
            const result = await signIn("credentials", {
                username: email,
                password,
                redirect: false,
            });

            if (result?.error) {
                setError("Invalid Trainer credentials. Please check your email and password.");
                setLoading(false);
            } else {
                const response = await fetch("/api/auth/session");
                const session = await response.json();
                const role = session?.user?.role;

                if (role === "TRAINER" || role === "ADMIN") {
                    window.location.replace("/trainer");
                } else {
                    setError("Access restricted. This portal is for Trainers only.");
                    setLoading(false);
                }
            }
        } catch (err) {
            setError("Something went wrong. Please try again.");
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
                <div className="bg-emerald-800 p-8 text-center text-white relative">
                    <Link
                        href="/"
                        className="absolute left-6 top-6 p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors text-emerald-100 hover:text-white"
                        title="Back to Home"
                    >
                        <HiOutlineArrowLeft size={18} />
                    </Link>
                    <div className="bg-white/10 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-white/20">
                        <HiOutlineClipboardDocumentList className="text-white" size={32} />
                    </div>
                    <h1 className="text-2xl font-black text-white tracking-tight">Trainer Portal</h1>
                    <p className="text-emerald-200 text-xs mt-1 uppercase tracking-widest font-bold">
                        Faculty & Session Management
                    </p>
                </div>

                <div className="p-8 pt-6">
                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                                Trainer Email
                            </label>
                            <div className="relative">
                                <HiOutlineEnvelope className="absolute left-3 top-3 text-slate-400" size={18} />
                                <input
                                    name="email"
                                    type="text"
                                    required
                                    placeholder="trainer@thriveni.com"
                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:ring-2 focus:ring-emerald-700 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-sm"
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
                                    className="text-xs font-bold text-emerald-700 hover:text-emerald-900 transition-colors"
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
                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:ring-2 focus:ring-emerald-700 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-sm"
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
                            loadingText="AUTHENTICATING..."
                            className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-bold py-3 rounded-xl shadow-lg flex justify-center items-center gap-2 transition-all active:scale-95 text-sm"
                        >
                            ACCESS TRAINER HUB
                        </FormSubmitButton>

                        <div className="pt-3 text-center border-t border-slate-100 flex justify-between items-center text-xs">
                            <Link
                                href="/login"
                                className="text-slate-500 hover:text-slate-800 font-bold transition-colors"
                            >
                                ← Employee Portal
                            </Link>
                            <Link
                                href="/admin/login"
                                className="text-indigo-600 hover:text-indigo-800 font-bold transition-colors"
                            >
                                Admin Login →
                            </Link>
                        </div>
                    </form>
                </div>

                <div className="bg-slate-50 p-4 border-t border-slate-200 text-center">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                        Faculty System • Thriveni Academy
                    </p>
                </div>
            </div>
        </div>
    );
}
