import Link from 'next/link';
import { auth } from '@/auth';
import {
    HiOutlineUsers,
    HiOutlineChatBubbleBottomCenterText,
    HiOutlineArrowRight,
    HiOutlineChartBar,
    HiOutlineBuildingOffice2,
} from 'react-icons/hi2';
import { SiLooker } from 'react-icons/si';

export default async function TrainerHubPage() {
    const session = await auth();

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 pt-16 pb-12">
                <div className="container mx-auto px-6 max-w-7xl">
                    <div className="flex flex-col space-y-4">
                        <Link href="/" className="text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-emerald-600 transition-colors flex items-center gap-1 group w-fit">
                            <span className="group-hover:-translate-x-1 transition-transform">←</span> Back to Home
                        </Link>

                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                            <div className="flex flex-col items-start space-y-2">
                                <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-slate-900 uppercase">
                                    Trainer <span className="text-emerald-600">Workspace</span>
                                </h1>

                            </div>

                            {session?.user?.name && (
                                <div className="flex flex-col md:items-end bg-white/50 px-6 py-4 rounded-[2rem] border border-emerald-100 shadow-sm shrink-0">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500 mb-1">Welcome Back</span>
                                    <span className="text-2xl font-black tracking-tight text-slate-800 leading-none">{session.user.name}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="container mx-auto px-6 py-12 max-w-7xl">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">

                    {/* Card 1: TNI Control Panel - Amber/Orange */}
                    <TrainerCard
                        href="/trainer/employee-tni"
                        title="Training Dashboard"
                        description="Manage training needs and update employee profiles instantly."
                        icon={<HiOutlineUsers size={28} />}
                        tag="TNI"
                        color="amber"
                    />

                    {/* Card 2: Training Sessions - Emerald */}
                    <TrainerCard
                        href="/trainer/sessions"
                        title="Training Sessions"
                        description="View and manage the details of your assigned training sessions and batches."
                        icon={<HiOutlineUsers size={28} />}
                        tag="Training"
                        color="emerald"
                    />

                    {/* Card 3: Training Feedback - Blue */}
                    <TrainerCard
                        href="/trainer/dashboard"
                        title="Training Feedback"
                        description="Review employee feedback and training ratings to analyze your program success."
                        icon={<HiOutlineChatBubbleBottomCenterText size={28} />}
                        tag="Feedback"
                        color="blue"
                    />

                    {/* Card 4: Impact & Performance Report - Emerald */}
                    <TrainerCard
                        href="/trainer/reports"
                        title="Performance & Impact Report"
                        description="Track completed batches, total persons trained, and newly converted first-time trainees."
                        icon={<HiOutlineChartBar size={28} />}
                        tag="Intelligence"
                        color="emerald"
                    />

                    {/* Card 5: Manager Team Training - Indigo */}
                    <TrainerCard
                        href="/trainer/manager-team"
                        title="Manager & Team Training"
                        description="Filter by reporting manager to inspect their team members and view training records."
                        icon={<HiOutlineUsers size={28} />}
                        tag="Hierarchy"
                        color="indigo"
                    />

                    {/* Card 6: Workforce Training Status - Indigo */}
                    <TrainerCard
                        href="/trainer/workforce-training-status"
                        title="Workforce Training Status"
                        description="Cross-sectional trained vs untrained deficit analysis, section gaps, and pending training needs."
                        icon={<HiOutlineBuildingOffice2 size={28} />}
                        tag="Workforce Intelligence"
                        color="indigo"
                    />

                    {/* Card 6: Looker Studio - Sky (External) */}
                    <TrainerCard
                        href="https://lookerstudio.google.com/reporting/de8484cd-fb51-4155-b9d5-1130c3365c4f/page/p_px2aw4z0yd"
                        title="Looker Reports"
                        description="Visualize training metrics and performance benchmarks through deep-dive dashboards."
                        icon={<SiLooker size={28} />}
                        tag="Analytics"
                        color="sky"
                        isExternal
                    />

                </div>

                <div className="mt-20 text-center">
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-[0.25em]">
                        Thriveni Earthmovers and infra pvt Ltd &copy; {new Date().getFullYear()}
                    </p>
                </div>
            </div>
        </div>
    );
}

function TrainerCard({ href, title, description, icon, tag, color, isExternal }: {
    href: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    tag: string;
    color: 'emerald' | 'blue' | 'indigo' | 'sky' | 'amber';
    isExternal?: boolean;
}) {
    const colorStyles = {
        emerald: 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:border-emerald-500 hover:shadow-emerald-900/5',
        blue: 'bg-blue-50 border-blue-100 text-blue-600 hover:border-blue-500 hover:shadow-blue-900/5',
        indigo: 'bg-indigo-50 border-indigo-100 text-indigo-600 hover:border-indigo-500 hover:shadow-indigo-900/5',
        sky: 'bg-sky-50 border-sky-100 text-sky-600 hover:border-sky-500 hover:shadow-sky-900/5',
        amber: 'bg-amber-50 border-amber-100 text-amber-600 hover:border-amber-500 hover:shadow-amber-900/5',
    };

    const linkProps = isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {};

    return (
        <Link href={href} {...linkProps} className={`group ${colorStyles[color]} border rounded-[2rem] p-8 transition-all duration-500 hover:shadow-air-lg hover:-translate-y-1 block relative overflow-hidden bg-white`}>
            {/* Themed Background Accent */}
            <div className={`absolute top-0 right-0 w-32 h-32 ${colorStyles[color].split(' ')[0]} rounded-full -mr-16 -mt-16 opacity-40 blur-2xl group-hover:scale-150 transition-transform duration-700`} />

            <div className="relative z-10 flex flex-col h-full">
                <div className="flex items-center justify-between mb-8">
                    <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                        {icon}
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest opacity-60">
                        {tag}
                    </span>
                </div>

                <div className="space-y-2 mb-8">
                    <h3 className="text-2xl font-bold tracking-tight text-slate-900 group-hover:text-current transition-colors">
                        {title}
                    </h3>
                    <p className="text-slate-500 font-medium leading-relaxed text-sm">
                        {description}
                    </p>
                </div>

                <div className="mt-auto flex items-center gap-2 font-bold text-xs uppercase tracking-wider group-hover:gap-3 transition-all pt-6 border-t border-slate-100">
                    <span>{isExternal ? 'Open Link' : 'Manage Section'}</span>
                    <HiOutlineArrowRight className="w-4 h-4" />
                </div>
            </div>
        </Link>
    );
}
