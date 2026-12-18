'use client';

import { useState } from 'react';
import {
    AttendedSessionItem,
    submitPeriodEmployeeAssessment,
} from '@/app/actions/feedback-monitoring';
import { HiOutlineAcademicCap, HiOutlineCheckCircle } from 'react-icons/hi2';

const EFFECTIVENESS_QUESTIONS = [
    {
        name: 'q1_Relevance',
        label: 'Q1. This program was relevant and useful for my current work.',
    },
    {
        name: 'q2_Application',
        label: 'Q2. I am able to apply most of the knowledge/skills at my workplace.',
    },
    {
        name: 'q3_Performance',
        label: 'Q3. I am able to do my job better after the training.',
    },
    {
        name: 'q4_Influence',
        label: 'Q4. The training has influenced my way of daily working.',
    },
    {
        name: 'q5_Efficiency',
        label: 'Q5. The program has improved my efficiency and productivity.',
    },
] as const;

export default function EmployeeAssessmentClient({
    assessmentId,
    token,
    employeeName,
    empId,
    periodLabel,
    sessions,
}: {
    assessmentId: string;
    token: string;
    employeeName: string;
    empId: string;
    periodLabel: string;
    sessions: AttendedSessionItem[];
}) {
    const [ratings, setRatings] = useState<Record<string, number>>({});
    const [error, setError] = useState<string | null>(null);
    const [submitted, setSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);

        for (const q of EFFECTIVENESS_QUESTIONS) {
            if (!ratings[q.name]) {
                setError('Please rate all 5 effectiveness questions.');
                return;
            }
        }

        setIsSubmitting(true);
        const formData = new FormData();
        formData.set('assessmentId', assessmentId);
        formData.set('token', token);
        for (const q of EFFECTIVENESS_QUESTIONS) {
            formData.set(q.name, String(ratings[q.name]));
        }

        const res = await submitPeriodEmployeeAssessment(formData);
        setIsSubmitting(false);

        if (!res.success) {
            setError(res.error || 'Failed to submit assessment.');
        } else {
            setSubmitted(true);
        }
    }

    if (submitted) {
        return (
            <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-200 p-8 text-center space-y-4">
                    <HiOutlineCheckCircle className="text-emerald-600 mx-auto" size={56} />
                    <h1 className="text-2xl font-black text-slate-900">Effectiveness Rating Submitted!</h1>
                    <p className="text-sm text-slate-600 leading-relaxed">
                        Thank you, <strong>{employeeName}</strong>. Your Post-Training Effectiveness Rating for{' '}
                        <strong>{periodLabel}</strong> has been saved and forwarded to your Reporting Manager for review.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-100 py-8 px-4">
            <div className="max-w-2xl mx-auto bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 p-6 md:p-8 text-white">
                    <div className="flex items-center gap-3 mb-2">
                        <HiOutlineAcademicCap size={28} className="text-amber-400" />
                        <span className="text-xs font-black uppercase tracking-widest text-slate-300">
                            Post-Training Effectiveness Feedback
                        </span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-black tracking-tight">{periodLabel}</h1>
                    <p className="text-slate-300 text-sm mt-1">
                        Participant: <strong className="text-white">{employeeName}</strong> ({empId})
                    </p>
                </div>

                <div className="p-6 md:p-8 space-y-6">
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                        <div className="text-xs font-black uppercase tracking-wider text-slate-500">
                            Programs Covered in This Period ({sessions.length})
                        </div>
                        <ul className="space-y-1.5 text-sm text-slate-800">
                            {sessions.map((s) => (
                                <li
                                    key={s.sessionId}
                                    className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200"
                                >
                                    <span className="font-semibold">{s.programName}</span>
                                    <span className="text-xs text-slate-500">
                                        {new Date(s.startDate).toLocaleDateString('en-GB', {
                                            day: '2-digit',
                                            month: 'short',
                                        })}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {EFFECTIVENESS_QUESTIONS.map((q) => (
                            <div key={q.name} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                                <label className="block text-slate-800 font-semibold text-sm">{q.label}</label>
                                <div className="flex gap-2">
                                    {[1, 2, 3, 4, 5].map((num) => (
                                        <button
                                            key={num}
                                            type="button"
                                            onClick={() => setRatings((prev) => ({ ...prev, [q.name]: num }))}
                                            className={`flex-1 py-2.5 rounded-xl font-bold text-sm border transition-all ${
                                                ratings[q.name] === num
                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            {num}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex justify-between text-[10px] text-slate-400 uppercase tracking-wide font-semibold px-1">
                                    <span>Strongly Disagree</span>
                                    <span>Strongly Agree</span>
                                </div>
                            </div>
                        ))}

                        {error && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium text-center">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold rounded-xl shadow-lg text-sm transition-all"
                        >
                            {isSubmitting ? 'Submitting...' : 'Submit Effectiveness Rating'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
