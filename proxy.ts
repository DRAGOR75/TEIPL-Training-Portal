import NextAuth from "next-auth";
import { authConfig } from "./auth.config";
import { NextResponse } from 'next/server';
import type { NextRequest, NextProxy, ProxyConfig } from 'next/server';

/**
 * Combined Proxy/Auth Middleware (Now renamed to Proxy in Next.js 16).
 * 
 * This file handles:
 * 1. NextAuth authentication (v5 Beta)
 * 2. Subdomain-based URL rewriting for the Troubleshooting app
 */

const authProxy = NextAuth(authConfig).auth;

const TROUBLESHOOT_HOSTNAME = process.env.TROUBLESHOOT_HOSTNAME || 'hemmts.academythriveni.com';

function isTroubleshootHost(host: string | null): boolean {
    if (!host) return false;
    const hostname = host.toLowerCase().split(':')[0];
    // Favor production hostname, but allow 'troubleshoot' prefix for local dev if env is set
    return hostname === 'hemmts.academythriveni.com' ||
        hostname.includes('hemmts') ||
        hostname.startsWith('troubleshoot');
}

export default authProxy(async (req) => {
    const host = req.headers.get('host');
    const { pathname } = req.nextUrl;

    // --- Subdomain Routing Logic ---
    if (isTroubleshootHost(host)) {
        // Authenticated purely via unified NextAuth session
        const isAuth = !!req.auth?.user;

        // Skip for static assets, API, or auth pages
        const isStatic = pathname.startsWith('/_next') ||
            pathname.startsWith('/api') ||
            pathname.startsWith('/favicon') ||
            /\.(?:svg|png|jpg|jpeg|gif|ico|css|js|woff|woff2|ttf|webmanifest)$/.test(pathname);

        const isAuthPage = pathname.startsWith('/login') ||
            pathname.startsWith('/change-password') ||
            pathname.startsWith('/forgot-password') ||
            pathname.startsWith('/reset-password');

        // Redirect to login if not authenticated
        if (!isAuth && !isAuthPage && !isStatic) {
            const url = req.nextUrl.clone();
            url.pathname = '/login';
            return NextResponse.redirect(url);
        }

        // Redirect away from /login if already authenticated
        if (isAuth && pathname === '/login') {
            const url = req.nextUrl.clone();
            url.pathname = '/';
            return NextResponse.redirect(url);
        }

        if (!isStatic && !isAuthPage && !pathname.startsWith('/troubleshoot')) {
            // Block non-troubleshoot app routes on the subdomain
            const blockedPrefixes = ['/admin', '/trainer', '/join', '/tni', '/user-hub'];
            if (blockedPrefixes.some(prefix => pathname.startsWith(prefix))) {
                const url = req.nextUrl.clone();
                url.pathname = '/';
                return NextResponse.redirect(url);
            }

            // Rewrite root and sub-paths to /troubleshoot/*
            const url = req.nextUrl.clone();
            url.pathname = `/troubleshoot${pathname === '/' ? '' : pathname}`;
            return NextResponse.rewrite(url);
        }
    } else if (req.auth?.user) {
        const role = (req.auth.user as any)?.role;
        if (pathname === '/admin/login' && role === 'ADMIN') {
            const url = req.nextUrl.clone();
            url.pathname = '/admin';
            return NextResponse.redirect(url);
        }
        if (pathname === '/trainer/login' && (role === 'TRAINER' || role === 'ADMIN')) {
            const url = req.nextUrl.clone();
            url.pathname = '/trainer';
            return NextResponse.redirect(url);
        }
        if (pathname === '/login') {
            const url = req.nextUrl.clone();
            url.pathname = role === 'ADMIN' ? '/admin' : role === 'TRAINER' ? '/trainer' : '/user-hub/dashboard';
            return NextResponse.redirect(url);
        }
    }

    // Default: Continue to auth (NextAuth's auth() already happens via the wrapper)
    return NextResponse.next();
}) as unknown as NextProxy;

export const config: ProxyConfig = {
    // Apply proxy to all routes EXCEPT static files and API routes
    matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
