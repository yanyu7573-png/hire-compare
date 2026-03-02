#!/bin/bash
# 阿里云 ECS 初始化脚本（Ubuntu 22.04）
# 拿到服务器后 SSH 进去执行一次：bash setup-server.sh

set -e

echo "=== 安装 Docker ==="
apt-get update
apt-get install -y ca-certificates curl git
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  | tee /etc/apt/sources.list.d/docker.list > /dev/null
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

echo "=== 启动 Docker ==="
systemctl enable docker
systemctl start docker

echo "=== 克隆项目 ==="
mkdir -p /home/hirecompare
cd /home/hirecompare
git clone https://github.com/yanyu7573-png/hire-compare.git app
cd app

echo "=== 复制环境变量（请手动填写 .env.china）==="
cp .env.china.example .env.china
echo ""
echo "⚠️  现在请编辑 .env.china 填入所有密钥："
echo "   nano /home/hirecompare/app/.env.china"
echo ""
echo "填写完成后运行："
echo "   cd /home/hirecompare/app && docker compose up -d"
