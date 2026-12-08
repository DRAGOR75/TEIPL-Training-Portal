import type { NextAuthConfig } from "next-auth"

export const authConfig = {
    pages: {
        signIn: "/login",
    },
    callbacks: {
        authorized({ auth, request: { nextUrl } }) {
            const isLoggedIn = !!auth?.user;
            const role = (auth?.user as any)?.role;
            const needsPasswordChange = (auth?.user as any)?.needsPasswordChange;
            const pathname = nextUrl.pathname;

            // If user still needs to change default password, intercept non-auth routes
            if (isLoggedIn && needsPasswordChange) {
                if (pathname !== '/change-password' && !pathname.startsWith('/api/auth')) {
                    return Response.redirect(new URL('/change-password', nextUrl));
                }
            }

            const isStaffLogin = pathname === '/admin/login' || pathname === '/trainer/login';
            const isAdminRoute = pathname.startsWith('/admin') && !isStaffLogin;
            const isTrainerRoute = pathname.startsWith('/trainer') && !isStaffLogin;
            const isPrintRoute = pathname.match(/\/admin\/sessions\/.*\/print/);
            const isEmployeeRoute = pathname.startsWith('/user-hub') || pathname.startsWith('/tni');

            if (isAdminRoute) {
                if (isLoggedIn && role === 'ADMIN') return true;
                if (isLoggedIn && role === 'TRAINER' && isPrintRoute) return true;
                return Response.redirect(new URL('/admin/login', nextUrl));
            }

            if (isTrainerRoute) {
                if (isLoggedIn && role === 'TRAINER') return true;
                return Response.redirect(new URL('/trainer/login', nextUrl));
            }

            if (isEmployeeRoute) {
                if (isLoggedIn) return true;
                return Response.redirect(new URL('/login', nextUrl));
            }

            return true; // Allow access to other pages
        },
        async jwt({ token, user, trigger }) {
            if (user) {
                token.id = user.id;
                token.role = (user as any).role;
                token.grade = (user as any).grade;
                token.needsPasswordChange = Boolean((user as any).needsPasswordChange);
            }
            // If session update was triggered (e.g. after changing password)
            if (trigger === "update") {
                token.needsPasswordChange = false;
            }
            return token;
        },
        async session({ session, token }) {
            if (token && session.user) {
                session.user.id = (token.id as string) || session.user.id;
                (session.user as any).role = token.role;
                (session.user as any).grade = token.grade;
                (session.user as any).needsPasswordChange = Boolean(token.needsPasswordChange);
            }
            return session;
        },
    },
    providers: [], // Providers added in auth.ts
} satisfies NextAuthConfig
