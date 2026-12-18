'use client';

import { useState } from 'react';
import {
    AttendedSessionItem,
    submitPeriodManagerAssessment,
} from '@/app/actions/feedback-monitoring';
import { HiOutlineCheckCircle, HiOutlineShieldCheck } from 'react-icons/hi2';

export default function ManagerAssessmentClient({
    assessmentId,
    token,
    periodLabel,
    employeeName,
    empId,
    designation,
    section,
    sessions,
    q1_Relevance,
    q2_Application,
    q3_Performance,
    q4_Influence,
    q5_Efficiency,
    averageRating,
}: {
    assessmentId: string;
    token: string;
    periodLabel: string;
    employeeName: string;
    empId: string;
    designation: string | null;
    section: string | null;
    sessions: AttendedSessionItem[];
    q1_Relevance: number | null;
    q2_Application: number | null;
    q3_Performance: number | null;
    q4_Influence: number | null;
    q5_Efficiency: number | null;
    averageRating: number | null;
}) {
    const [managerAgrees, setManagerAgrees] = useState<'Yes' | 'No'>('Yes');
    const [managerComment, setManagerComment] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [submitted, setSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);

        if (managerAgrees === 'No' && !managerComment.trim()) {
            setError('Please provide a reason for disagreeing.');
            return;
        }

        setIsSubmitting(true);

        const formData = new FormData();
        formData.set('assessmentId', assessmentId);
        formData.set('token', token);
        formData.set('managerAgrees', managerAgrees);
        if (managerAgrees === 'No') {
            formData.set('managerComment', managerComment.trim());
        }

        const res = await submitPeriodManagerAssessment(formData);
        setIsSubmitting(false);

        if (!res.success) {
            setError(res.error || 'Failed to submit review.');
        } else {
            setSubmitted(true);
        }
    }

    if (submitted) {
        return (
            <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-200 p-8 text-center space-y-4">
                    <HiOutlineCheckCircle className="text-emerald-600 mx-auto" size={56} />
                    <h1 className="text-2xl font-black text-slate-900">Review Completed!</h1>
                    <p className="text-sm text-slate-600 leading-relaxed">
                        Thank you. Your validation for <strong>{employeeName}</strong> ({periodLabel}) has been recorded.
                    </p>
                </div>
            </div>
        );
    }

    const RatingDisplay = ({ label, score }: { label: string; score: number | null }) => (
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-xs font-medium text-slate-700 mb-2">{label}</p>
            <div className="flex items-center gap-3">
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                        className={`h-full rounded-full ${
                            score === null
                                ? 'w-0 bg-slate-200'
                                : score < 3
                                  ? 'bg-red-500'
                                  : score < 5
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                        }`}
                        style={{ width: `${(score || 0) * 20}%` }}
                    />
                </div>
                <div className="text-sm font-black px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-800 shrink-0">
                    {score ?? 'N/A'} <span className="text-[10px] font-normal text-slate-500">/ 5</span>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-100 py-8 px-4">
            <div className="max-w-4xl mx-auto bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
                <div className="bg-indigo-950 p-6 md:p-8 text-white">
                    <div className="flex items-center gap-2 text-indigo-200 text-xs font-black uppercase tracking-widest mb-1">
                        <HiOutlineShieldCheck size={18} /> <span>Manager 30<sup className="text-[0.7em]">(+)</sup> Days Post-Training Effectiveness Feedback</span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-black tracking-tight">
                        {employeeName} <span className="text-indigo-300 font-semibold text-lg">({empId})</span>
                    </h1>
                    <p className="text-indigo-200 text-xs mt-1">
                        Period: <strong className="text-white">{periodLabel}</strong>
                        {section ? ` • ${section}` : ''}
                        {designation ? ` • ${designation}` : ''}
                    </p>
                </div>

                <div className="p-6 md:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Left: Attended Programs & Employee Self-Assessment (Q1-Q5) */}
                    <div className="space-y-5">
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                            <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
                                Programs Covered ({sessions.length})
                            </h2>
                            <ul className="space-y-1.5 text-xs">
                                {sessions.map((s) => (
                                    <li key={s.sessionId} className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex justify-between">
                                        <span className="font-bold text-slate-800">{s.programName}</span>
                                        <span className="text-slate-500">
                                            {new Date(s.startDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">
                                    Employee Self-Assessment
                                </h2>
                                {averageRating !== null && (
                                    <span className="text-xs font-black text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                                        Avg: {averageRating.toFixed(1)} / 5
                                    </span>
                                )}
                            </div>
                            <RatingDisplay label="Q1. This program was relevant and useful for my current work." score={q1_Relevance} />
                            <RatingDisplay label="Q2. I am able to apply most of the knowledge/skills at my workplace." score={q2_Application} />
                            <RatingDisplay label="Q3. I am able to do my job better after the training." score={q3_Performance} />
                            <RatingDisplay label="Q4. The training has influenced my way of daily working." score={q4_Influence} />
                            <RatingDisplay label="Q5. The program has improved my efficiency and productivity." score={q5_Efficiency} />
                        </div>
                    </div>

                    {/* Right: Manager Validation Decision (No writing boxes) */}
                    <form onSubmit={handleSubmit} className="bg-white p-6 md:p-8 rounded-3xl border-2 border-indigo-100 h-fit shadow-xl space-y-6">
                        <div>
                            <span className="inline-block bg-indigo-600 text-white text-[10px] font-black uppercase px-3 py-1 rounded-full mb-3">
                                Manager Action Required
                            </span>
                            <h2 className="text-lg font-extrabold text-indigo-950">Validation Decision</h2>
                            <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                                Based on the trainings and ratings above, do you agree with the effectiveness ratings of{' '}
                                <strong>{employeeName}</strong>?
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <button
                                type="button"
                                onClick={() => setManagerAgrees('Yes')}
                                className={`py-4 px-4 rounded-2xl font-bold text-sm uppercase tracking-wider border-2 transition-all ${
                                    managerAgrees === 'Yes'
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-400'
                                }`}
                            >
                                Yes, Agree
                            </button>
                            <button
                                type="button"
                                onClick={() => setManagerAgrees('No')}
                                className={`py-4 px-4 rounded-2xl font-bold text-sm uppercase tracking-wider border-2 transition-all ${
                                    managerAgrees === 'No'
                                        ? 'bg-red-600 text-white border-red-600 shadow-md'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-red-400'
                                }`}
                            >
                                No, Disagree
                            </button>
                        </div>

                        {managerAgrees === 'No' && (
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700 block">
                                    Reason for Disagreement <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    name="managerComment"
                                    required
                                    rows={3}
                                    value={managerComment}
                                    onChange={(e) => setManagerComment(e.target.value)}
                                    placeholder="Please explain why you disagree with the employee's ratings..."
                                    className="w-full p-3 border border-red-200 rounded-xl text-sm bg-red-50/40 focus:outline-none focus:ring-2 focus:ring-red-500"
                                />
                            </div>
                        )}

                        {error && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium text-center">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold rounded-2xl shadow-lg text-sm transition-all"
                        >
                            {isSubmitting ? 'Submitting...' : 'Complete Final Review'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
