import Link from 'next/link';
import { getFeedbackMonitoringData } from '@/app/actions/feedback-monitoring';
import FeedbackMonitoringClient from './FeedbackMonitoringClient';

export const dynamic = 'force-dynamic';

export default async function FeedbackMonitoringPage() {
    const res = await getFeedbackMonitoringData();

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20">
            <div className="bg-white border-b border-slate-200 pt-10 pb-8">
                <div className="container mx-auto px-6 max-w-7xl">
                    <Link
                        href="/admin"
                        className="text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-indigo-600 transition-colors mb-2 inline-flex items-center gap-1 group"
                    >
                        <span className="group-hover:-translate-x-1 transition-transform">←</span> Back to Admin Panel
                    </Link>
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div>
                            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-slate-900 uppercase">
                                Feedback <span className="text-indigo-600">Monitoring</span>
                            </h1>
                            <p className="text-slate-500 text-sm mt-1">
                                Month-wise attendance &amp; feedback tracking with consolidated 30<sup className="text-[0.7em]">(+)</sup> Days Post-Training Effectiveness Feedback dispatch.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container mx-auto px-6 py-8 max-w-7xl">
                {!res.success || !res.data ? (
                    <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-2xl text-sm font-medium">
                        {res.error || 'Unable to load Feedback Monitoring data.'}
                    </div>
                ) : (
                    <FeedbackMonitoringClient initialData={res.data} />
                )}
            </div>
        </div>
    );
}
