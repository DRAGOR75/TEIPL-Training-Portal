'use client';

import { useState } from 'react';
import { HiOutlineKey, HiOutlineXMark, HiOutlineShieldCheck, HiOutlineArrowPath } from 'react-icons/hi2';
import { adminResetEmployeePassword } from '@/app/actions/admin-password';

interface ResetPasswordModalProps {
    employee: {
        id: string;
        name: string;
    };
    onClose: () => void;
    onSuccess: (message: string) => void;
}

export default function ResetPasswordModal({ employee, onClose, onSuccess }: ResetPasswordModalProps) {
    const [actionType, setActionType] = useState<'default' | 'custom'>('default');
    const [customPassword, setCustomPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleReset(e: React.FormEvent) {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        const res = await adminResetEmployeePassword(employee.id, actionType, customPassword);

        if (res?.error) {
            setError(res.error);
            setIsLoading(false);
        } else {
            setIsLoading(false);
            onSuccess(res.message || 'Password updated successfully');
            onClose();
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden">
                <div className="bg-slate-900 p-6 text-white flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                            <HiOutlineKey size={22} className="text-amber-400" />
                        </div>
                        <div>
                            <h2 className="text-base font-black">Reset Employee Password</h2>
                            <p className="text-xs text-slate-400 font-medium">
                                {employee.name} ({employee.id})
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors"
                    >
                        <HiOutlineXMark size={20} />
                    </button>
                </div>

                <form onSubmit={handleReset} className="p-6 space-y-4">
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                            Reset Option
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setActionType('default')}
                                className={`p-3 text-left rounded-2xl border transition-all ${
                                    actionType === 'default'
                                        ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                }`}
                            >
                                <div className="text-xs font-black">Default Password</div>
                                <div className={`text-[10px] mt-0.5 ${actionType === 'default' ? 'text-slate-300' : 'text-slate-500'}`}>
                                    Reset to Thriveni@123
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActionType('custom')}
                                className={`p-3 text-left rounded-2xl border transition-all ${
                                    actionType === 'custom'
                                        ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                }`}
                            >
                                <div className="text-xs font-black">Set New Password</div>
                                <div className={`text-[10px] mt-0.5 ${actionType === 'custom' ? 'text-slate-300' : 'text-slate-500'}`}>
                                    Specify password directly
                                </div>
                            </button>
                        </div>
                    </div>

                    {actionType === 'default' ? (
                        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 leading-relaxed">
                            The password will be reset to <strong className="font-mono">Thriveni@123</strong>. Upon logging in, the employee will be prompted to create a new private password.
                        </div>
                    ) : (
                        <div className="space-y-1.5 pt-1">
                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                                Enter Custom Password
                            </label>
                            <input
                                type="text"
                                required
                                minLength={6}
                                value={customPassword}
                                onChange={(e) => setCustomPassword(e.target.value)}
                                placeholder="Enter min 6 chars"
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium text-sm focus:ring-2 focus:ring-slate-900 outline-none"
                            />
                        </div>
                    )}

                    {error && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700 text-center">
                            {error}
                        </div>
                    )}

                    <div className="pt-2 flex gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                            {isLoading ? (
                                <>
                                    <HiOutlineArrowPath className="animate-spin" size={14} />
                                    <span>Resetting...</span>
                                </>
                            ) : (
                                <span>Confirm Reset</span>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
