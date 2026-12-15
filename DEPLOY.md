# 微信群活动管理部署说明

服务器信息：

- IP：122.51.32.226
- 登录用户：root
- 访问地址：http://122.51.32.226

## 方式一：FinalShell 上传压缩包部署

1. 在 FinalShell 连接服务器。
2. 把 `wechat-activity-manager-deploy.zip` 上传到服务器，例如上传到 `/root`。
3. 在服务器终端执行：

```bash
cd /root
if command -v apt >/dev/null 2>&1; then apt update && apt install -y unzip; fi
if command -v yum >/dev/null 2>&1; then yum install -y unzip; fi
rm -rf wechat-activity-manager
mkdir -p wechat-activity-manager
unzip -o wechat-activity-manager-deploy.zip -d wechat-activity-manager
cd wechat-activity-manager
chmod +x start.sh install-service.sh
./install-service.sh
```

4. 浏览器访问：

```text
http://122.51.32.226
```

## 常用管理命令

查看运行状态：

```bash
systemctl status wechat-activity-manager
```

重启：

```bash
systemctl restart wechat-activity-manager
```

查看日志：

```bash
journalctl -u wechat-activity-manager -f
```

## 后台管理员

默认管理员密码：

```text
1234qwer!
```

部署后可以修改：

```bash
vi /etc/systemd/system/wechat-activity-manager.service
```

把这一行改成你的密码：

```text
Environment=ADMIN_PASSWORD=1234qwer!
```

然后执行：

```bash
systemctl daemon-reload
systemctl restart wechat-activity-manager
```

## 数据保存位置

共享数据优先保存在 SQLite 数据库：

```text
/root/wechat-activity-manager/data/app.sqlite
```

如果服务器没有 sqlite3，会自动退回 JSON 文件：

```text
/root/wechat-activity-manager/data/state.json
```

所有人访问 `http://122.51.32.226` 时，都会读写这份共享数据。

## 端口说明

Node 服务直接对外监听 80 端口，不依赖 Nginx。

如果打不开网页，请检查云服务器安全组是否放行 80 端口。

## 安全提醒

部署完成后建议修改 root 密码，或者改成 SSH 密钥登录。
