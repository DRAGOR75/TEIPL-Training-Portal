import NextAuth, { type DefaultSession } from "next-auth"

// The `JWT` interface can be found in the `next-auth/jwt` submodule
import { JWT } from "next-auth/jwt"

declare module "next-auth" {
    /**
     * Returned by `auth`, `useSession`, `getSession` and received as a prop on the `SessionProvider` React Context
     */
    interface Session {
        user: {
            /** The employee ID or user ID */
            id: string
            /** The user's role. */
            role: string
            /** Grade (e.g. WORKMAN, EXECUTIVE) if employee */
            grade?: string | null
            /** Whether the employee must change their initial default password */
            needsPasswordChange?: boolean
        } & DefaultSession["user"]
    }

    interface User {
        id: string
        role: string
        grade?: string | null
        needsPasswordChange?: boolean
    }
}

declare module "next-auth/jwt" {
    /** Returned by the `jwt` callback and `auth`, when using JWT sessions */
    interface JWT {
        /** OpenID ID Token / User ID */
        id?: string
        role?: string
        grade?: string | null
        needsPasswordChange?: boolean
    }
}
