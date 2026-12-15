# 页面对照与截图

样式源：`styles.css`（H5）→ `miniprogram/styles/h5-theme.wxss` + 各页 WXSS。

本地 H5：`http://127.0.0.1:8080/`（`PORT=8080 node server.js`）

## 截图目录

| 文件 | H5 视图 | 小程序页面 |
|------|---------|------------|
| `screenshots/h5/01-dashboard.png` | 统计 dashboard | `pages/dashboard/index` |
| `screenshots/h5/02-activities.png` | 活动 activities | `pages/activities/index` |
| `screenshots/h5/03-members.png` | 群友 members | `pages/members/index` |
| `screenshots/h5/04-fortune.png` | 当日运势 fortune | `pages/fortune/index` |
| `screenshots/h5/05-templates.png` | 群通知 templates | `pages/template/index`（从活动详情进入） |
| `screenshots/h5/06-admin.png` | 后台 admin | `pages/admin/index` |
| `screenshots/h5/07-activity-signup-dialog.png` | 活动报名弹层 | `pages/activity-detail/index`（报名按钮） |
| `screenshots/h5/08-member-form-dialog.png` | 添加/编辑群友弹层 | `pages/member-edit/index` |

小程序真机/开发者工具截图：打开 `miniprogram` 项目，各 Tab 与子页面与上表一一对应。

## 设计 token（与 H5 一致）

- 背景：`#fff7dd` 渐变
- 导航/顶栏薄荷：`#92e2c4`
- 面板：`#fffdf6` + `6rpx` 描边 `#2b2530` + 硬阴影
- 主按钮：黄色 `#ffd761`；次要：薄荷 `#7bdcb5`
- Tab 选中：粉 `#ff8fbd`