# 坚果云 WebDAV 零密码沙箱代理（3 分钟配置）

由于坚果云 `dav.jianguoyun.com` 不返回浏览器跨域响应头（CORS），静态博客需通过你自己的 **Cloudflare Worker**（免费版每天 10 万次请求，足够个人无限用）做转发。

本代理默认采用 **最高安全等级「浏览器零密码托管 + 服务端目录沙箱」架构**：
- **浏览器零密码**：坚果云账号和应用专用密码只存在 Cloudflare Worker 加密 Secrets 中（写入后不可读回），浏览器 `localStorage` **完全不保存坚果云账号和密码**。
- **服务端目录沙箱**：Worker 硬限制只允许读写 `ALLOWED_PREFIX`（默认 `/blog-annotations`），任何试图越权访问你坚果云其他文件夹（包括 `..` / `%2e` / `COPY` / `MOVE`）的请求都会被直接 `403` 拦截。
- **Fail-Closed + 常量时间比对**：若启用了托管密钥却未设置 `PROXY_TOKEN`（≥12 位），Worker 会拒绝启动；Token 采用常量时间比对防计时侧信道。

---

## 第一步：生成坚果云「应用专用密码」

1. 登录 [坚果云网页版](https://www.jianguoyun.com/) → 右上角 **账户信息** → **安全选项** → **第三方应用管理**。
2. 点击 **添加应用**（名称填 `dongzhex-blog`），复制生成的**应用专用密码**（不要用坚果云登录密码！）。

---

## 第二步：部署 Cloudflare Worker 并写入加密 Secrets

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create Worker**（例如命名 `jgy-dav`）→ **Deploy** → **Edit code**。
2. 把本目录下 [`jianguoyun-webdav-proxy.js`](./jianguoyun-webdav-proxy.js) 的全部代码粘贴进去，点击 **Deploy**。
3. 进入该 Worker 的 **Settings → Variables and Secrets**，添加以下变量：

| 变量名 | 类型 | 必填 | 值示例 / 说明 |
| :--- | :--- | :---: | :--- |
| `JGY_USER` | **Secret**（加密） | 必填 | 你的坚果云登录邮箱 |
| `JGY_PASS` | **Secret**（加密） | 必填 | 第一步生成的坚果云应用专用密码 |
| `PROXY_TOKEN` | **Secret**（加密） | 必填 | 自己生成的 24~32 位随机口令（可用 `openssl rand -hex 20` 生成），**这是你在浏览器里唯一要填的凭据** |
| `ALLOWED_PREFIX` | Text（纯文本） | 可选 | 默认 `/blog-annotations`；如果想直写 Obsidian 同步目录，填如 `/Obsidian/BlogNotes`（注意不要漏开头 `/`） |
| `ALLOWED_ORIGINS` | Text（纯文本） | 可选 | 默认已放行 `https://dongzhex.github.io`、`http://127.0.0.1`、`http://localhost`；绑定自定义域名时再配 |

---

## 第三步：在博客中一键开启多端同步

1. 打开你的任意一篇博客文章 → 点击右下角 **`✎ 批注`** → 切到 **`☁️ 坚果云同步`** 标签页（默认已是 **🛡️ 零密码托管** 模式）。
2. 只需填写 3 项：
   - **Cloudflare Worker 代理地址**：`https://jgy-dav.<你的子域>.workers.dev`
   - **访问口令 X-Proxy-Token**：第二步设置的 `PROXY_TOKEN`
   - **坚果云沙箱同步目录**：与 `ALLOWED_PREFIX` 一致（默认 `/blog-annotations`）
3. 点 **`🔌 测试连接`**，看到绿色 `连接成功！已验证目录沙箱 ... 可写（零密码托管模式 ✓）`，再点 **`💾 保存并立即同步`** 即可。

### iPad / 手机免手输快速配置
- 在电脑上点 **`📋 复制配置口令`**（零密码模式下口令**不含坚果云邮箱和密码**，仅含 Worker 地址与可吊销 Token），通过 AirDrop / 通用剪贴板发到 iPad。
- 在 iPad Safari 打开博客 → `✎ 批注` → `☁️ 坚果云同步` → **`📥 粘贴口令导入`**，即可立即双向同步文本批注 + Apple Pencil 手写笔迹 + 草稿纸！

### 如果某台设备丢失或曾临时登录公用电脑
- 在本机点 **`🧹 清除配置`**，或直接在 Cloudflare Worker 修改一次 `PROXY_TOKEN` —— **所有旧设备瞬间失效，无需改动坚果云密码**。
