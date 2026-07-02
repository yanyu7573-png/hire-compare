# 协作流程（两人共创必读）

> 目标：两人各自开发，互不覆盖，改动都能安全合并。
> 核心原则：**永远不要直接在 `main` 上改、不要直接 push `main`**，一切走分支 + PR。

## 每次开始工作前

```bash
git checkout main        # 回到主分支
git pull                 # 拉取对方最新的改动
git checkout -b feat/你的功能名   # 开一个自己的新分支
```

分支命名建议：
- `feat/xxx` —— 新功能（如 `feat/login-ui`）
- `fix/xxx` —— 修 bug（如 `fix/upload-error`）

## 改完之后

```bash
git add -A
git commit -m "feat: 说明这次改了什么"
git push -u origin feat/你的功能名     # 推自己的分支，不是 main！
```

然后去 GitHub：
1. 会提示创建 **Pull Request（PR）**，点 **Create Pull Request**
2. 对方看一眼（review），没问题点 **Merge**
3. 合并后，改动就进入 `main`，线上网站（Vercel）会自动更新

## 合并后，回到 main 继续下一轮

```bash
git checkout main
git pull                 # 把刚合并的拉下来
```
然后再开新分支做下一个功能。

## 三条黄金习惯

1. **动手前先 `git pull`** —— 始终基于对方最新的代码开发
2. **一个功能一个分支** —— 别把很多不相关的改动堆在一个分支
3. **小步提交、勤 push** —— 分支别拖太久，越拖越容易冲突

## 万一遇到"冲突（conflict）"

不要慌 —— Git 不会偷偷覆盖，它会明确标出"这里两人都改了"。
把冲突文件发给 Claude，让它帮你选择保留哪部分即可。

## 环境说明

- 数据库：两人共用同一个 Neon 云库（`.env.local` 里已配好），本地开发无需 Docker。
- 密钥文件 `.env.local` **不会进 git**（已忽略），不要提交。
- 线上网站：`https://hire-compare.vercel.app`，由 `main` 分支自动部署。
