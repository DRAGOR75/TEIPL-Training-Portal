import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";

const DEFAULT_EMPLOYEE_PASSWORD = "Thriveni@123";

export const { handlers, auth, signIn, signOut } = NextAuth({
    ...authConfig,
    providers: [
        Credentials({
            name: "Credentials",
            credentials: {
                username: { label: "Employee ID", type: "text" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                const creds = credentials as Record<string, unknown> | undefined;
                const rawIdentifier = (creds?.username || creds?.empId || creds?.email) as string | undefined;
                const password = creds?.password as string | undefined;

                if (!rawIdentifier || !password) {
                    console.log("Auth Error: Missing credentials");
                    return null;
                }

                const identifier = rawIdentifier.trim();

                try {
                    console.log(`Auth Attempt for Employee ID / Identifier: ${identifier}`);

                    // 1. First, check Employee table by emp_id (case-insensitive)
                    const employee = await db.employee.findFirst({
                        where: {
                            id: { equals: identifier, mode: 'insensitive' }
                        }
                    });

                    if (employee) {
                        let passwordsMatch = false;
                        let needsPasswordChange = false;

                        if (employee.password) {
                            // Employee already has a customized password
                            passwordsMatch = await bcrypt.compare(password, employee.password);
                        } else {
                            // Employee has no password set yet -> check against company default "Thriveni@123"
                            if (password === DEFAULT_EMPLOYEE_PASSWORD) {
                                passwordsMatch = true;
                                needsPasswordChange = true;
                            }
                        }

                        if (passwordsMatch) {
                            console.log(`Auth Success: Employee ${employee.id} logged in. Needs password change: ${needsPasswordChange}`);
                            return {
                                id: employee.id,
                                name: employee.name,
                                email: employee.email,
                                role: employee.role,
                                grade: employee.grade as string | null,
                                needsPasswordChange: needsPasswordChange === true,
                            };
                        } else {
                            console.log(`Auth Error: Password mismatch for employee ${employee.id}`);
                            return null;
                        }
                    }

                    // 2. Fallback: check User table (by email or user id) for backward compatibility (Admins/Trainers)
                    const user = await db.user.findFirst({
                        where: {
                            OR: [
                                { email: { equals: identifier, mode: 'insensitive' } },
                                { id: identifier }
                            ]
                        }
                    });

                    if (user && user.password) {
                        const passwordsMatch = await bcrypt.compare(password, user.password);
                        if (passwordsMatch) {
                            console.log(`Auth Success: User ${user.email} logged in with role ${user.role}`);
                            return {
                                id: user.id,
                                name: user.name,
                                email: user.email,
                                role: user.role,
                                grade: null,
                                needsPasswordChange: false,
                            };
                        }
                    }

                    console.log(`Auth Error: No account found or password mismatch for ${identifier}`);
                    return null;
                } catch (error) {
                    console.error("Auth Exception:", error);
                    return null;
                }
            },
        }),
    ],
});