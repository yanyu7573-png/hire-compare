import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { db } from './db';
import { verifyCode } from './sms-store';
import crypto from 'crypto';
import { authConfig } from './auth.config';

class EmailNotVerified extends CredentialsSignin {
  code = 'EMAIL_NOT_VERIFIED';
}

class PhoneCodeInvalid extends CredentialsSignin {
  code = 'PHONE_CODE_INVALID';
}

function generateReferralCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

export const { auth, handlers, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    // ── Email + password login ────────────────────────────────────────────
    Credentials({
      id: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await db.user.findUnique({
          where: { email: credentials.email as string },
        });

        if (!user || !user.password) return null;

        const isValid = await bcrypt.compare(
          credentials.password as string,
          user.password
        );
        if (!isValid) return null;

        // 邮箱验证开关：默认关闭（任何人注册后可直接登录）。
        // 想重新开启验证，把环境变量 REQUIRE_EMAIL_VERIFICATION 设为 'true' 即可。
        if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true' && !user.email_verified) {
          throw new EmailNotVerified();
        }

        return { id: user.id, email: user.email ?? '', name: user.full_name };
      },
    }),

    // ── Phone + SMS code login ────────────────────────────────────────────
    Credentials({
      id: 'phone',
      credentials: {
        phone: { label: 'Phone', type: 'text' },
        code:  { label: 'Code',  type: 'text' },
        name:  { label: 'Name',  type: 'text' },  // optional, for new users
      },
      async authorize(credentials) {
        const phone = credentials?.phone as string;
        const code  = credentials?.code  as string;
        if (!phone || !code) return null;

        if (!verifyCode(phone, code)) throw new PhoneCodeInvalid();

        let user = await db.user.findUnique({ where: { phone } });

        if (!user) {
          // Auto-register on first login
          const referralCode = generateReferralCode();
          user = await db.user.create({
            data: {
              phone,
              phone_verified: true,
              full_name: (credentials?.name as string)?.trim() || null,
              quota_reset_at: new Date(),
              referral_code: referralCode,
            },
          });
        } else if (!user.phone_verified) {
          await db.user.update({ where: { id: user.id }, data: { phone_verified: true } });
        }

        return { id: user.id, email: user.email ?? phone, name: user.full_name };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    session({ session, token }) {
      if (token?.id) session.user.id = token.id as string;
      return session;
    },
  },
  pages: { signIn: '/login' },
});
