# New API 部署与使用指南

本文覆盖从零搭建、集群部署、参数配置、支付与渠道/模型接入、以及安全设计与上线检查。

---

## 1. 系统组成

| 组件 | 说明 | 是否必需 |
| --- | --- | --- |
| Go 网关（后端） | 统一 API 入口、渠道路由、计费、鉴权、管理 API；内嵌 `web/` 控制台 | 必需 |
| 新前端 `frontend/` | Next.js 控制台与官网，通过 `/api` 代理访问网关 | 可选，推荐 |
| 主数据库 | MySQL ≥ 5.7.8 / PostgreSQL ≥ 9.6；单机可用 SQLite | 必需 |
| Redis | 共享缓存、限流、会话缓存、多节点同步 | 集群必需，单机推荐 |
| 日志数据库 | 可选独立 MySQL / PostgreSQL / ClickHouse（`LOG_SQL_DSN`） | 可选 |
| 反向代理 / SLB | HTTPS、限流兜底、健康检查、流式转发 | 生产必需 |

---

## 2. 环境变量参考

### 2.1 基础运行

| 变量 | 说明 |
| --- | --- |
| `HOST` / `PORT` | 监听地址与端口，默认 `3000` |
| `FRONTEND_BASE_URL` | 对外前端地址，用于生成链接 |
| `DEFAULT_LANGUAGE` | 默认语言：`en` / `zh-CN` / `zh-TW` |
| `TRUSTED_PROXIES` | 可信代理 IP/CIDR，或 `none`。未配置默认信任本机与私网；生产应显式填写反代地址 |
| `RELAY_TIMEOUT` | 上游请求总超时（秒），0 不限制 |
| `STREAMING_TIMEOUT` | 流式无响应超时（秒），默认 `300` |
| `MAX_REQUEST_BODY_MB` | 请求体上限，默认 `128` |
| `SHUTDOWN_TIMEOUT_SECONDS` | 优雅停机等待时间，默认 `120` |

### 2.2 数据库与缓存

```env
SQL_DSN=user:password@tcp(10.0.0.10:3306)/new-api?parseTime=true
SQL_MAX_IDLE_CONNS=50
SQL_MAX_OPEN_CONNS=200
SQL_MAX_LIFETIME=60

# 可选独立日志库
LOG_SQL_DSN=user:password@tcp(10.0.0.11:3306)/new-api-logs?parseTime=true

REDIS_CONN_STRING=redis://:password@10.0.0.20:6379/0
REDIS_POOL_SIZE=20
SYNC_FREQUENCY=30
MEMORY_CACHE_ENABLED=true
```

注意：`SQL_MAX_OPEN_CONNS × 节点数` 不得超过数据库最大连接数。

### 2.3 鉴权与 Cookie

```env
# 所有节点必须一致，可用 openssl rand -hex 32 生成
SESSION_SECRET=<high-entropy-random>

# 共用同一个 Redis 时必须一致（默认等于 SESSION_SECRET）
CRYPTO_SECRET=<same-as-session-secret>

# HTTPS 控制台
SESSION_COOKIE_SECURE=true
SESSION_COOKIE_TRUSTED_URL=https://panel.example.com,https://admin.example.com

# 可选：新密码使用 Argon2id（滚动升级需所有节点先支持 bcrypt 双校验）
ACCOUNT_PASSWORD_HASH_ALGORITHM=argon2id
```

- `SESSION_SECRET` 用于派生 Access Token、Refresh Token 摘要、AuthFlow 与 Security Proof 密钥；更换后所有登录和临时授权立即失效。
- `SESSION_COOKIE_SECURE=true` 时启用 Secure Refresh Cookie 和严格的 refresh/logout Origin 校验；`SESSION_COOKIE_TRUSTED_URL` 必须是精确的 `https://` Origin，不支持通配符或路径。
- 本地 HTTP 调试可以保持 `SESSION_COOKIE_SECURE=false`，不要用于公网。

### 2.4 其他常用项

| 变量 | 说明 |
| --- | --- |
| `BATCH_UPDATE_ENABLED` / `BATCH_UPDATE_INTERVAL` | 批量额度更新，默认关闭；开启后额度按节点批量落库，严格计费建议关闭 |
| `UPDATE_TASK` | 定时任务轮询开关，默认 `true` |
| `CHANNEL_UPDATE_FREQUENCY` | 渠道余额定时刷新（分钟） |
| `LOG_SQL_DSN` | 独立日志库 |
| `TRUSTED_REDIRECT_DOMAINS` | 支付回调可信任重定向域名列表 |
| `GENERATE_DEFAULT_TOKEN` | 首次启动是否生成默认令牌 |

---

## 3. 单机首次搭建

1. 准备 MySQL/PostgreSQL（生产）或 SQLite（仅测试）和 Redis。
2. 写入上述环境变量；`SESSION_SECRET` 必须固定保存，不要每次重启随机生成。
3. 启动后端：

```bash
# 生产使用明确版本镜像/二进制
./new-api
```

4. 检查健康状态：

```bash
curl http://127.0.0.1:3000/api/status
```

应返回 `success: true`。首次启动日志中确认数据库连接、Redis 连接、同步频率正常。

5. 打开前端（或内嵌控制台）进入初始化页面：

```text
https://panel.example.com/setup
```

填写 root 用户名、密码，选择是否开启「自用模式」「演示站」，提交后系统初始化完成。

6. 使用 root 账号登录。

---

## 4. 集群与高可用部署

### 4.1 推荐拓扑

```text
              ┌────────────────────┐
HTTPS  ──────►│  SLB / Nginx       │
              └─────────┬──────────┘
          ┌─────────────┼─────────────┐
          ▼             ▼             ▼
      new-api-1     new-api-2     new-api-3
          │             │             │
          └──────┬──────┴──────┬──────┘
                 ▼             ▼
          MySQL/PostgreSQL   Redis（共享）
```

- 所有节点共用一套主数据库（不能用 SQLite 多节点）。
- 所有节点共用同一个 Redis（或至少同一套高可用 Redis）。
- 节点无状态，不需要 sticky session。
- 日志文件、磁盘缓存、临时文件在各自本机；需要集中日志时外挂采集或共享存储。

### 4.2 节点配置

所有节点的公共配置必须一致：

```env
SQL_DSN=...
REDIS_CONN_STRING=...
SESSION_SECRET=...
CRYPTO_SECRET=...
FRONTEND_BASE_URL=https://panel.example.com
SESSION_COOKIE_SECURE=true
SESSION_COOKIE_TRUSTED_URL=https://panel.example.com
TRUSTED_PROXIES=10.0.0.0/24
SYNC_FREQUENCY=30
```

节点差异：

```env
# 至少 1~2 个 master 负责后台任务；其余可设为 slave 减少重复扫描
NODE_TYPE=master
```

- 多个 master 是安全的，系统任务通过数据库租约去重。
- 全部 slave 会导致定时任务、日志清理、渠道巡检、异步任务轮询无人执行。
- 每个节点主机名必须唯一（容器默认不同；不要给多个容器设同一个 `hostname`），用于「系统信息」节点心跳展示。

### 4.3 反向代理示例

```nginx
upstream newapi {
    least_conn;
    server 10.0.0.11:3000 max_fails=3 fail_timeout=10s;
    server 10.0.0.12:3000 max_fails=3 fail_timeout=10s;
    keepalive 64;
}

map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      '';
}

server {
    listen 443 ssl http2;
    server_name panel.example.com;
    client_max_body_size 128m;

    location / {
        proxy_pass http://newapi;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        # 流式输出必须关闭缓冲
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }

    location = /healthz {
        proxy_pass http://newapi/api/status;
        access_log off;
    }
}
```

- 健康检查使用 `GET /api/status`。
- 关闭响应缓冲，否则 SSE 流式输出会被积压。
- 配置 WebSocket 升级头和较长读超时。
- `TRUSTED_PROXIES` 填反代网段，否则客户端 IP、限流、会话 IP 全部变成代理 IP。

### 4.4 会话与限流在集群中的行为

- 登录会话以数据库 `user_sessions` 为权威；Access Token 是无状态 HMAC 令牌；Refresh Cookie 为 HttpOnly、`SameSite=Strict`、路径 `/api/user/auth`。
- 共用同一个 Redis 时，会话撤销和版本发布即时传播，限流额度在所有节点共享。
- 每个节点独立 Redis 时，撤销会有最长 `SYNC_FREQUENCY` 的收敛窗口，限流按节点分别计数。
- 不使用 Redis 时，每次会话校验回源数据库，限流使用各节点内存计数。
- 所有节点 `SESSION_SECRET` 必须一致；共用 Redis 时 `CRYPTO_SECRET` 也必须一致。

### 4.5 滚动升级

1. 备份数据库。
2. 一次只升级一个节点，等健康检查通过再继续。
3. 先摘除流量，等待超过 `SHUTDOWN_TIMEOUT_SECONDS` 的在途请求结束。
4. 不建议多个节点同时首次启动触发迁移。

### 4.6 前端部署与扩容

`frontend/` 是独立 Next.js 应用，本身无状态：

```bash
npm run build
npm run start -- -p 3001
```

- `API_ORIGIN` 指向后端集群负载均衡地址。
- `NEXT_PUBLIC_SITE_URL` 填公网地址。
- 开发模式通过域名反代访问时需在 `ALLOWED_DEV_ORIGINS` / `allowedDevOrigins` 列出域名；生产模式不需要。
- 多前端实例只需共享同一后端，不需要共享本地文件。

---

## 5. 首次进入控制台后的配置顺序

建议按以下顺序配置，避免开通支付后功能被合规开关锁住。

### 5.1 站点与品牌

在 **控制台 → 设置 → 站点**：

- `SystemName` / `Logo` / `Footer` / `About` / `HomePageContent`
- `ServerAddress`：对外访问地址，用于重置密码链接、回调链接
- `TaskPublicAddress`：任务回调与产物链接使用
- `HeaderNavModules` / `SidebarModulesAdmin`：导航模块显隐
- 用户协议、隐私政策
- 如果同时使用 SEO & GEO 页面，站点名称、描述、结构化数据在「SEO 与 GEO」中单独管理

### 5.2 认证与注册

在 **设置 → 认证**：

- 密码登录 / 注册开关
- 邮箱验证、Turnstile 人机验证
- GitHub / LinuxDO / Telegram / Discord / OIDC / 微信 客户端配置
- Passkey 专用面板：主域名、兼容域名、允许来源（修改域名会要求二次确认）
- 邮箱域名与别名限制
- 公开部署建议关闭开放注册，改为管理员创建账号或邀请

### 5.3 计费与额度

在 **设置 → 计费**：

- `QuotaPerUnit`：每展示单位对应额度单位数
- `USDExchangeRate`、显示币种（USD / CNY / 自定义 / 仅 Token）
- 新用户初始额度、邀请人/被邀请人奖励
- 分组倍率 `GroupRatio`、充值分组倍率 `TopupGroupRatio`、可用分组
- 签到奖励
- 模型倍率与价格在 **设置 → 模型 / 模型定价** 中配置

### 5.4 数据看板与分析

在 **设置 → 内容 / 运维**：

- 开启 `DataExportEnabled` 并设置导出间隔，否则分析、总览里的趋势与模型统计可能没有数据。
- 设置 `DataExportDefaultTime`、日志保留范围。
- 配置公告、FAQ、API 地址、Uptime Kuma 面板（如需要）。

### 5.5 日志与性能

- `log_setting.max_range_days`：普通用户可查询日志范围
- 日志数据库 `LOG_SQL_DSN`
- 磁盘缓存与性能监控参数
- 控制台「维护」页可执行日志清理、清空磁盘缓存、重置统计、强制 GC

---

## 6. 支付 API 与充值配置

### 6.1 支付合规确认（必须先做）

系统在根管理员确认支付合规前，会锁定充值、兑换码、订阅和邀请奖励。

在 **控制台 → 设置 → 支付** 顶部点击「确认合规」，或由 root 调用：

```http
POST /api/option/payment_compliance
Content-Type: application/json
Authorization: Bearer <root token>

{ "confirmed": true }
```

确认后会记录确认时间、操作人、IP 与条款版本；这是业务合规确认，不代替你自己的法律与税务责任评估。

### 6.2 通用支付配置

在 **设置 → 支付**：

| 配置 | 说明 |
| --- | --- |
| `PayMethods` | 启用的支付方式 JSON 数组，`type` 决定流程：`stripe`、`creem`、`waffo`、`waffo_pancake`，其余作为 Epay 通道 |
| `MinTopUp` | 最低充值金额 |
| `payment_setting.amount_options` | 快捷充值金额选项 |
| `payment_setting.amount_discount` | 金额折扣映射 |
| `CustomCallbackAddress` | 反代/负载均衡后，后端推断不到公网地址时显式配置公网回调基础地址 |

公网部署需要：

- 回调地址可被支付服务商公网 HTTPS 访问
- 回调域名加入 `TRUSTED_REDIRECT_DOMAINS`（如使用）
- 反向代理不要缓存/改写支付回调 POST 请求体

### 6.3 各支付渠道

#### Epay

- `PayAddress`：Epay 网关地址
- `EpayId` / `EpayKey`：商户 ID 与密钥
- `payment_setting.epay_sign_type`：`md5` 或 `rsa`
- RSA 模式：`payment_setting.epay_merchant_private_key`、`payment_setting.epay_platform_public_key`
- 回调：`POST/GET /api/user/epay/notify`（充值）；订阅回调：`/api/subscription/epay/notify`、`/api/subscription/epay/return`
- 在 `PayMethods` 中增加你的 Epay 通道名称与 type

#### Stripe

- `StripeApiSecret`：Secret Key（`sk_live_...` / 测试 `sk_test_...`）
- `StripeWebhookSecret`：Webhook Signing Secret（`whsec_...`）
- `StripePriceId`、`StripeUnitPrice`、`StripeMinTopUp`、`StripePromotionCodesEnabled`
- Webhook 地址：`POST /api/stripe/webhook`
- Stripe 控制台 Webhook 请发送 `checkout.session.completed` 等需要的事件

#### Creem

- `CreemApiKey`、`CreemWebhookSecret`、`CreemTestMode`
- `CreemProducts`：商品 JSON 数组，字段参考充值页返回的 `productId`、`name`、`price`、`currency`、`quota`
- Webhook 地址：`POST /api/creem/webhook`

#### Waffo

- `WaffoEnabled`、`WaffoMerchantId`、`WaffoApiKey`、`WaffoPrivateKey`、`WaffoPublicCert`
- Sandbox：`WaffoSandbox`、`WaffoSandboxApiKey`、`WaffoSandboxPrivateKey`、`WaffoSandboxPublicCert`
- `WaffoCurrency`、`WaffoUnitPrice`、`WaffoMinTopUp`
- `WaffoNotifyUrl`、`WaffoReturnUrl`、`WaffoPayMethods`
- Webhook 地址：`POST /api/waffo/webhook`

#### Waffo Pancake

- `WaffoPancakeMerchantID`、`WaffoPancakePrivateKey`、`WaffoPancakeReturnURL`、`WaffoPancakeStoreID`、`WaffoPancakeProductID`
- Webhook 地址：`POST /api/waffo-pancake/webhook/:env`

### 6.4 充值流程与测试

1. 用户进入 **钱包 → 充值**，选择金额与支付方式。
2. 托管支付在新标签页完成支付；系统通过 Webhook 入账。
3. 管理员在 **维护 / 订单 / 充值记录** 查看状态；用户侧在钱包页查看充值历史。
4. 可使用小额真实支付或沙箱模式验证：
   - 支付页面能打开
   - Webhook 能到达并验签
   - 支付成功后用户额度增加、充值记录状态正确
5. 兑换码功能在合规确认后开启；兑换码由管理员在 **兑换码** 页生成，用户可在钱包页兑换。

### 6.5 订阅与套餐

- 在 **订阅** 页，管理员可创建套餐：名称、价格、周期、包含额度、排序、是否启用等。
- 用户可在「订阅」页用余额或已配置的支付渠道购买套餐，并查看生效中与历史订阅、计费偏好。
- 订阅支付接口：
  - `POST /api/subscription/balance/pay`
  - `POST /api/subscription/epay/pay`
  - `POST /api/subscription/stripe/pay`
  - `POST /api/subscription/creem/pay`
  - `POST /api/subscription/waffo-pancake/pay`
- 支付成功后按支付商确认回调激活订阅。

### 6.6 邀请、签到与返利

- 邀请奖励在新用户注册时按站点设置发放。
- 用户在钱包页可复制邀请链接、查看邀请返利并把返利转入余额。
- 签到在「设置 → 计费」开启后，用户可在钱包页每日签到领取额度。

---

## 7. 渠道配置

进入 **控制台 → 渠道 → 添加渠道**。

### 7.1 必填字段

| 字段 | 说明 |
| --- | --- |
| 名称 | 便于识别，如 `OpenAI-primary` |
| 类型 | 选择上游类型（OpenAI 兼容、Anthropic、Gemini 等） |
| Base URL | 上游 API 地址（支持默认地址/代理地址） |
| API Key | 上游凭证；保存后只写不回显 |
| 模型 | 该渠道提供的模型列表，逗号分隔 |
| 分组 | 渠道所属分组，如 `default`、`vip` |
| 优先级 / 权重 | 路由权重，优先级高的渠道优先，权重用于同优先级负载均衡 |
| 状态 | 启用 / 禁用 |

### 7.2 操作与维护

- **测试**：验证上游连通性。
- **刷新余额**：查询支持余额的上游账户余额。
- **拉取模型**：从上游获取模型列表（如类型支持）。
- **编辑/删除/启停**：支持单个渠道操作；批量操作可在原 web 控制台或 API 完成。
- **健康检查与自动禁用**：在设置「请求策略」配置健康检查、自动禁用状态码、失败关键词、自动恢复。
- **会话亲和**：可开启同会话优先固定原渠道，按规则配置。
- **多节点**：修改渠道后通过同步主题/Redis 传播到所有节点；无 Redis 时按 `SYNC_FREQUENCY` 轮询。
- 渠道密钥属于敏感信息，查看原 key 需要 root 权限与安全验证；不要明文写入日志或工单。

### 7.3 多渠道 API Key 备份与自动切换

#### 同一渠道配置多个 Key（轮询 / 随机）

1. 进入 **控制台 → 渠道**，点击「添加渠道」。
2. 将「API Key 模式」选择为 **同一渠道多个 Key（备份/轮询）**。
3. 在「API Key 列表」中每行填写一个 Key，例如：

```text
sk-key-1
sk-key-2
sk-key-3
```

4. 选择 Key 选择方式：
   - **轮询**：按请求顺序轮流使用。
   - **随机**：每次请求随机选择一个可用 Key。
5. 保持「Key 失败时自动禁用」开启，保存渠道。

多个 Key 保存在同一个渠道中，请求时通过 `GetNextEnabledKey` 选出一个启用的 Key；被禁用或耗尽的 Key 会被跳过。表格中会显示「多 Key」标记，渠道操作菜单中可以打开「管理多 Key」查看每个 Key 的状态、禁用原因和禁用时间。

#### 单个 Key 余额耗尽后的自动切换

自动切换依赖两个开关：

1. 渠道自身的 **Key 失败时自动禁用**（`auto_ban=1`）保持开启。
2. 在 **设置 → 请求策略 → 渠道健康** 中开启 **失败时自动禁用**（`AutomaticDisableChannelEnabled=true`）。

当某个 Key 的请求返回错误时，只要满足以下任一条件，网关会只禁用该 Key，而不是禁用整个渠道：

- HTTP 状态码命中「自动禁用状态码」（默认 `401`，可按需增加 `402,403` 等）。
- 错误文本命中「失败关键词」（不区分大小写，按包含匹配）。

默认关键词包含 `Your credit balance is too low`、`You exceeded your current quota` 等。不同供应商的余额不足文案可能不同，建议把实际报错文案加入失败关键词，例如：

```text
insufficient_quota
insufficient balance
余额不足
额度不足
积分不足
```

配置后下一次请求会继续使用同一渠道中其他仍启用的 Key；如果所有 Key 都被禁用，渠道会自动变为禁用状态。充值后可在「管理多 Key」中重新启用对应 Key。

> 说明：
> - 普通内置渠道的多 Key 模式不提供逐 Key 余额查询；余额耗尽切换是基于实际请求失败的自动禁用。任务插件渠道如果提供余额查询钩子，批量余额检查会逐个 Key 查询并自动禁用余额为 0 的 Key。
> - 管理接口：`POST /api/channel/multi_key/manage`，支持 `get_key_status`、`enable_key`、`disable_key`、`delete_key`、`enable_all_keys`、`disable_all_keys`、`delete_disabled_keys`。
> - 已创建的单 Key 渠道不能在原渠道上直接切换为多 Key 模式；请新建多 Key 渠道并在确认可用后停用旧渠道。

---

## 8. 模型与定价配置

### 8.1 模型元数据

进入 **控制台 → 模型**：

- 新增/编辑模型：模型名、描述、标签、图标、匹配规则（精确/前缀/包含/后缀）、状态
- 匹配规则用于把渠道实际模型名映射到统一展示/定价记录
- 模型元数据影响价格页、榜单页、模型广场展示
- 上游新增模型后可到「模型」页补齐元数据

### 8.2 模型定价

入口：

- **控制台 → 模型** 右上角「模型定价」按钮
- **控制台 → 设置 → 模型定价**

模型定价面板已改为表单操作，无需手写 JSON：

1. 点击「添加模型定价」，填写模型名称（需与渠道配置中的模型名或映射后的模型名一致）。
2. 选择计费方式并填写字段：
   - **按 Token（倍率）**：填写输入倍率 `ModelRatio`、输出倍率 `CompletionRatio`，以及可选的缓存/图片/音频倍率。
     - 默认额度单位（`quota_per_unit=500000`）下，输入倍率 `1` = 输入 `$2 / 1M tokens`。
     - 输出价格 = 输入价格 × 输出倍率。
     - 留空表示继承系统默认值，显式填写 `0` 表示免费。
   - **按次固定价格**：填写 `ModelPrice`（美元/次），每次请求按固定价格计费，不按 Token 用量计算。
   - **阶梯 / 用量表达式（高级）**：填写 `billing_expr`，例如 `tier("base", p * 2 + c * 8)` 表示输入 `$2 / 1M tokens`、输出 `$8 / 1M tokens`。任务插件可在「插件独立计费」中按插件 Key 设置独立表达式。
3. 在「价格预览」中核对估算的输入/输出价格；最终扣费还会叠加用户分组倍率和客户折扣。
4. 点击保存后服务端会校验数字非负、表达式语法、插件兼容性和模型定价模式，并使用版本号防止覆盖其他管理员的并发修改。
5. 如需撤销自定义价格，编辑该模型并点击「恢复默认」。没有默认值的模型恢复后可能变为未定价。

字段对照：

| 表单字段 | 底层参数 | 含义 |
| --- | --- | --- |
| 按次价格 | `ModelPrice` | 固定按次价格（USD/次） |
| 输入倍率 | `ModelRatio` | 模型输入 Token 倍率 |
| 输出倍率 | `CompletionRatio` | 输出价格相对输入价格的倍率 |
| 缓存读取倍率 | `CacheRatio` | 缓存命中输入 Token 的倍率 |
| 缓存写入倍率 | `CreateCacheRatio` | 创建缓存条目的倍率 |
| 图片 Token 倍率 | `ImageRatio` | 图片 Token 计费倍率 |
| 音频输入 / 输出倍率 | `AudioRatio` / `AudioCompletionRatio` | 音频 Token 计费倍率 |
| 计费方式 | `billing_setting.billing_mode` | 由表单自动选择 `ratio` 或 `tiered_expr` |
| 计费表达式 | `billing_setting.billing_expr` | 阶梯/动态计费表达式 |
| 插件独立计费 | `billing_setting.plugin_billing_expr` | 任务插件独立计费表达式 |
| 分组倍率 / 充值分组倍率 | `group_ratio_setting` / `topup_group_ratio` | 在「设置 → 计费」维护 |

- 分组倍率决定不同用户组的最终价格；修改前确认用户分组配置。
- 修改定价后请用测试令牌发起一笔小额请求，核对用量日志和扣费。

### 8.3 用户、分组与令牌

1. 在 **设置 → 计费** 配置 `GroupRatio`、`UserUsableGroups`，在用户管理里给用户设置 `group`。
2. 在 **用户管理** 创建用户/管理员，设置分组和额度。
3. 用户在 **API 密钥** 创建令牌：
   - 额度上限 / 不限额
   - 过期时间
   - 可用模型限制（如启用）
   - 分组 / 自动分组
   - IP 白名单
4. 使用示例：

```bash
curl https://api.example.com/v1/chat/completions \
  -H "Authorization: Bearer sk-..." \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.2",
    "messages": [{"role":"user","content":"Hello"}],
    "stream": true
  }'
```

OpenAI SDK 只需设置 `base_url` 和 `api_key`。

---

## 9. 安全设计与已实现的安全能力

### 9.1 账号与认证

- 密码使用 bcrypt / Argon2id 哈希存储；支持 rolling upgrade 到 Argon2id
- 支持登录密码请求体 RSA-OAEP 加密（`PASSWORD_LOGIN_ENCRYPTION_ENABLED`，不能替代 HTTPS）
- 支持密码登录、2FA（TOTP）登录、Passkey 登录、OAuth 登录（GitHub / LinuxDO / Telegram / Discord / OIDC / 微信 / 自定义）
- 邮箱验证码、Turnstile 人机校验
- 注册开关、密码登录开关、密码注册开关、邮箱域名/别名白名单
- 登录失败与敏感接口有临界限流；限流可走 Redis 全集群共享
- 账号、密码、2FA、Passkey 等安全事件写入安全审计日志（不记录密码、验证码、私钥或可用会话令牌）

### 9.2 会话安全

- Access Token 使用 HMAC-SHA256 派生签名，`SESSION_SECRET` 为根密钥
- Refresh Token 存入 HttpOnly Cookie（`new_api_refresh`，路径 `/api/user/auth`，`SameSite=Strict`，Secure 可选），另写 `new_api_has_session` 提示会话存在
- 登录会话写入数据库 `user_sessions` 为权威记录，记录设备、IP、登录方式、时间、状态
- 支持会话撤销、撤销其他会话、会话轮换、按用户活跃会话上限（默认 50）与签发窗口上限（默认 100/24h）
- 修改密码、禁用/降级用户等会让旧会话失效
- `SESSION_COOKIE_SECURE=true` 时 refresh/logout 强制严格 Origin 校验
- `SECURITY_CONTROL`：多节点下共享 Redis 能即时传播撤销与版本

### 9.3 权限与敏感操作验证

- RBAC / Casbin 权限策略位于 `service/authz/`，支持管理员细粒度权限与访问令牌 scope
- 敏感操作要求 step-up 安全证明：
  - 删除/创建/提权管理员
  - 重置他人密码
  - 关闭 2FA / 重新生成备用码
  - 注册/删除 Passkey
  - 创建/修改/吊销个人访问令牌
  - 修改密码
- 安全证明由 `POST /api/verify` 生成一次性 `proof_token`，与操作 scope 和参数上下文绑定，请求时通过 `X-Security-Proof` 提交，后端校验后消费
- 验证方式按账号已绑定因子决定：2FA、Passkey、密码等（有 2FA/Passkey 时不允许降级为密码）
- 管理员不能操作同级或更高级别账号；root 账号受保护
- 渠道密钥查看需要 root + 安全验证

### 9.4 Passkey / 2FA / OAuth 安全

- Passkey 使用 WebAuthn，后端校验 RP ID、来源、挑战、签名与用户验证标志
- Passkey 域名变更需要兼容性确认，保留旧域名以便已有凭据继续验证
- 2FA 使用 TOTP，备用码一次性，重新生成会推进鉴权版本
- OAuth 登录/绑定使用一次性 state/flow token 与来源校验，回调结果与账号绑定
- 支持解绑 OAuth、邮箱绑定、账号安全状态检查

### 9.5 API 令牌与访问控制

- 用户 API 密钥（`sk-...`）只保存哈希/凭据摘要，前端只在创建后显示一次完整密钥
- 令牌可设置额度、无限额度、过期时间、模型限制、分组、IP 白名单、自动分组
- 个人访问令牌（PAT）支持 scope 授权、过期时间、吊销验证、最后使用记录
- 模型请求限流可按分组配置请求数/成功数与周期
- 令牌数量上限、用户分组限制、模型限制、SSRF 防护配置在设置「安全」中

### 9.6 数据与支付安全

- 数据库访问使用参数化/GORM；JSON 解析统一走安全封装
- 敏感配置字段写-only，不会在 GET 响应中回显明文密钥
- 支付合规确认前后端双重开关；合规确认记录操作人、时间、IP、条款版本
- 支付回调：
  - Epay 支持 MD5 / RSA 签名校验
  - Stripe / Creem / Waffo / Waffo Pancake 使用各自签名/Webhook 校验
  - 订单号唯一约束、进程内锁、防重复入账
  - 金额与额度上限校验，异常订单不入账
  - 自定义回调地址与可信重定向域名限制
- SSRF 防护：出站代理/拉取模型等网络请求支持域名/IP 过滤、私有 IP 禁配、端口白名单、DNS 解析后 IP 过滤
- 密码与凭证不会写入审计日志

### 9.7 网络与部署安全

- 生产强制 HTTPS；建议 Cloudflare/WAF 只做 TLS 与基础防护，不缓存 API POST/SSE
- 设置 `TRUSTED_PROXIES`，避免伪造 `X-Forwarded-For`
- 数据库、Redis 仅内网可达，配置强密码与网络 ACL；Redis 建议开启 TLS/认证
- `SESSION_SECRET`、`CRYPTO_SECRET`、支付密钥、渠道 Key 使用密钥管理或 env 注入，不提交仓库
- 前端增加安全响应头：`X-Content-Type-Options: nosniff`、`Referrer-Policy`、`X-Frame-Options`、`Permissions-Policy`
- 控制台页面 `noindex, nofollow`
- 运行进程使用非 root 用户，只读文件系统，限制出站访问目标（如不需要打通所有外网）
- 定期备份数据库、挂载数据与配置；定期升级依赖与镜像版本
- 日志/分析需要开启数据导出时，注意数据库容量与日志保留策略
- 节点失联可在「系统信息」查看，及时清理 stale 实例

### 9.8 审计与可观测

- 使用日志 / 审计日志 / 任务日志分别记录请求、管理操作、异步任务
- 管理操作审计包含操作者、IP、路由、结果、请求上下文（敏感字段脱敏）
- 安全审计包括登录、2FA、Passkey、密码修改、访问令牌、绑定/解绑等
- 公开 `/api/status` 作健康检查；`/api/data`、`/api/log` 等只在权限校验后返回

---

## 10. 安全上线检查清单

- [ ] 使用 HTTPS，禁用 HTTP 明文公网访问
- [ ] `SESSION_SECRET` 为固定高强度随机值，多节点一致
- [ ] 共享 Redis 时 `CRYPTO_SECRET` 一致
- [ ] `SESSION_COOKIE_SECURE=true`，`SESSION_COOKIE_TRUSTED_URL` 为精确公网 Origin
- [ ] `TRUSTED_PROXIES` 只包含实际反代地址
- [ ] 关闭开放注册或启用邮箱验证 + Turnstile
- [ ] 为 root/管理员开启 2FA 或 Passkey
- [ ] 删除默认弱口令账号，检查所有管理员角色
- [ ] 支付合规已确认，支付密钥/回调已用沙箱或小额验证
- [ ] 支付回调 URL 公网可达且验签通过
- [ ] SSRF 防护、请求限流、登录限流已配置
- [ ] 数据库/Redis 不对公网开放，已备份
- [ ] 日志保留、数据导出、分析看板正常
- [ ] 渠道测试、余额刷新、自动禁用/恢复策略验证
- [ ] 模型定价与分组倍率用测试请求核对账本
- [ ] 升级/停机演练：优雅停机、LB 摘流、会话撤销正常

---

## 11. 常见问题

| 现象 | 排查方向 |
| --- | --- |
| 分析/总览没有数据 | 检查是否开启 `DataExportEnabled`，查看导出间隔与日志库 |
| 登录后马上退出/无法保持 | 检查 `SESSION_SECRET` 是否每次重启变化；检查 Cookie Secure/Trusted Origin；检查代理是否会改写 Cookie |
| 多节点额度不同步 | 检查是否共用同一 Redis；无 Redis 时限流与缓存按节点独立，需等待 `SYNC_FREQUENCY` |
| 域名登录按钮无反应 | 确认前端已构建且版本正确；开发模式用域名访问需配置 `allowedDevOrigins` |
| 支付成功未到账 | 检查公网回调地址、Webhook 签名、`CustomCallbackAddress`、支付合规是否确认、服务日志 |
| 渠道报无可用渠道 | 检查渠道状态、模型列表、分组、优先级/权重、健康检查自动禁用 |
| 用户 404/权限错误 | 检查角色、分组可用模型、令牌模型限制、接口权限与安全验证 |

---

## 12. 备份、恢复与升级

- 备份：主数据库（及日志库）、挂载的数据目录（如磁盘缓存/日志/插件相关文件）、环境变量与密钥配置。
- 恢复：先恢复数据库和配置，再启动服务；确认 `SESSION_SECRET` 与备份时一致，否则需要重新登录。
- 升级：备份 → 单节点升级并验证 → 逐台滚动；关注发布说明与数据库迁移兼容性。
- 回滚：保留上一版本镜像与数据库备份；涉及密码哈希/登录加密升级时，保留旧版本校验能力（见 `.env.example` 中 Argon2id 说明）。

---

## 13. 多地域高可用加固（E7）

### 13.1 先明确双活级别

- **L1 应用双活 + 数据层高可用（推荐落地）**：两个地域都部署无状态网关节点，同时接入 SLB/GSLB 流量；数据库使用主备/托管高可用，Redis 使用 Sentinel/Cluster/托管高可用。应用层仍要求所有节点共用同一主库。
- **L2 数据独立双活**：两个地域各自有独立可写数据库，需要租户分片、全局账单/额度单写或分布式事务，属于独立数据架构项目，不能仅靠多部署应用节点实现。

### 13.2 节点区域标识

每个节点按实际位置配置：

```env
NODE_NAME=api-cn-1
NODE_REGION=cn-east
NODE_ZONE=cn-east-1a
NODE_TYPE=master
```

- 节点心跳会把 `region`、`zone` 写入系统实例扩展信息
- 控制台「系统信息」页面展示每个节点的区域/可用区
- 同一集群内 `NODE_NAME` 必须唯一

### 13.3 健康探针与优雅摘流

- `GET /healthz`：进程存活探针，始终返回 200（排空阶段返回 `status: draining`）
- `GET /readyz`：就绪探针，检查数据库 ping、Redis ping（如启用）、系统过载和排空状态；不可用时返回 503
- 负载均衡健康检查使用 `/readyz`，不要再用 `/api/status` 做摘流判断
- 配置优雅停机：

```env
SHUTDOWN_DRAIN_SECONDS=10
SHUTDOWN_TIMEOUT_SECONDS=120
```

停止节点时先调用 `custom.BeginShutdown` 标记 draining，`/readyz` 立即返回 503，等待 `SHUTDOWN_DRAIN_SECONDS` 让 LB 摘除节点，再执行 HTTP 优雅关闭等待在途请求完成。

### 13.4 反向代理示例

仓库提供：

- `deploy/nginx-ha.conf`：least_conn、SSE 关闭缓冲、WebSocket 升级、超时、健康检查、失败重试示例
- `deploy/env.ha.example`：多节点共享配置模板

生产要求：

- Nginx 或 SLB 关闭对 `/api`、`/v1` 的响应缓冲和缓存
- `TRUSTED_PROXIES` 填反代真实地址/CIDR，避免客户端 IP 和限流失真
- WebSocket / SSE 较长读超时
- 多节点共用同一个主数据库和同一套 Redis
- 所有节点 `SESSION_SECRET` 一致；共享 Redis 时 `CRYPTO_SECRET` 一致

### 13.5 故障切换演练清单

1. 两个地域应用节点同时在线，`/readyz` 均为 200，`/api/system-info/instances` 能看到两个节点和区域信息。
2. 模拟主动停机：节点进入 draining，LB 不再向该节点发送新请求，在途 SSE/请求完成。
3. 杀掉一个地域的应用节点：GSLB/LB 摘除后，登录、对话、渠道切换、支付回调、任务轮询、文件转存、告警评估均正常。
4. 数据库主备切换：应用自动重连，鉴权/额度预扣/计费结算仍读主库，人工核对账务无重复扣费。
5. Redis 故障：共享限流/缓存按降级策略处理，Session 回源数据库；恢复后验证配置同步。
6. 观察 `/custom/metrics` 的节点在线数、健康探针、任务队列和告警状态。

### 13.6 部署边界

- `/healthz`、`/readyz` 用于 LB 探针和运维监控，不返回敏感配置
- 指标抓取 `/custom/metrics` 建议配置 `metrics.token` 并仅向监控网络开放
- 多节点不要求 sticky session，会话与限流状态由共享数据库/Redis 维护
- 异地部署时需重点关注跨地域数据库/Redis 延迟、超时和重连；不建议应用层直连跨地域从库做鉴权或计费读取

---

## 14. Agent 与开源合作方集成（E8）

- 控制台新增 `/console/integration`（开放集成）：展示公网地址、兼容接口、Agent 配置示例，并支持下载插件模板和 SDK。
- 管理接口：
  - `GET /api/custom/integration/overview`
  - `GET /api/custom/integration/plugin-template`
  - `GET /api/custom/integration/plugin-sdk`
- 插件模板包包含可直接通过 `new-api plugin lint/test` 的最小任务插件、fixture、TypeScript 类型声明和 JSON Schema。
- 完整 Agent 接入、OpenAI/Claude Code/Responses API 配置、插件开发与安全边界见 [`docs/integration-guide.md`](./integration-guide.md)。
