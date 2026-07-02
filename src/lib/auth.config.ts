import type { NextAuthConfig } from 'next-auth';

// 轻量配置：只包含 Edge 中间件需要的部分（session 策略、回调、页面）。
// 不引入 Prisma / bcrypt / 数据库等重依赖，避免中间件打包超过 1MB。
// 完整的 providers（邮箱/手机号登录）在 auth.ts 里补充，只在 Node 运行时使用。
export const authConfig = {
  session: { strategy: 'jwt' },
  providers: [],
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
} satisfies NextAuthConfig;
