import { defineConfig } from 'prisma/config';
import 'dotenv/config';

export default defineConfig({
  datasource: {
    // 迁移/CLI 用直连地址（Neon 的 DATABASE_URL 是连接池地址，跑 migrate 会失败）；
    // 本地开发没有 UNPOOLED 时回退到 DATABASE_URL。
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL!,
  },
});
