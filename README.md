# Japan PR Planner v1.0.0

日本永住经济资格测算工具。将历史规划模型、政策参照情景、个人年金情景分离。单位统一为万日元（JPY × 10,000）。不是入管审查或获批预测工具。

## 使用

直接打开 `index.html`，无需服务器或安装依赖。网页支持系统深浅色、实时计算、旧版 JSON 导入、场景导出、本地保存。GitHub Pages 可直接从 main / root 部署。若浏览器禁止 file:// 或本地存储，可通过静态网站服务访问。

Node.js 20+（无第三方运行依赖）：

```sh
npm test
npm run build
npm run calc
node scripts/cli.js --defaults > scenario.local.json
node scripts/cli.js --scenario scenario.local.json
node scripts/cli.js --snapshot data/2026-12-13.json
```

## 架构

| 路径 | 职责 |
|---|---|
| `src/engine.js` | 无 DOM / I/O 的纯计算、校验、迁移、时间表 |
| `data/2026-12-13.json` | 带来源和适用日期的基线参数 |
| `web/template.html`, `web/ui.js` | 网页模板与交互 |
| `scripts/build.js` | 从模板、引擎与数据生成单文件 index.html |
| `scripts/cli.js` | CLI JSON 输入输出，可供外部任务调用 |
| `tests/` | 回归测试 |
| `.github/workflows/ci.yml` | 自动测试及生成文件一致性检查 |

`index.html` 为构建产物，不应直接编辑。新增年度数据时复制快照文件，更新 snapshotId、asOf、来源状态和适用日期；CLI 可用 --snapshot 选择，网页构建脚本默认读取基线（更新时运行 `node scripts/build.js data/新快照.json`）。不得把历史统计表无证据地标记为已核实。具体字段语义参见 docs/MODEL.md。

## 关键结果

基线保留旧的家庭收入倍率 855.796418 万、简化年金反推 958.704616 万。年收入 900 万（工资 780 万、奖金 120 万、两次发放），30 年情景下家庭月年金 22.9235 万。按固定 65 万月薪上限、固定奖金占比反推主收入为约 1341 万，并非 958.7 万；后者是未考虑封顶的年标准报酬，两者口径不同。

## 注意

2026 年 10 月 1 日收入新标准开始适用，完整指南 2027 年 4 月 1 日运行。资产补足的官方基准随年龄变化，当前仅显示自定义压力测试，不判定官方金额。家庭平均所得表及 500 万经验值沿用历史模型，原始统计年份和适用统计口径未核实。历史年金模式仍是封顶近似；联合测算另支持逐月标准报酬等级模型。再评价率、实际缴费记录及年龄资格仍未完整建模。时间表预测在最后已公布上限后保持不变。默认日期、年龄、资产和收入仅为示例，并非个人资料。

个人 JSON 请不要提交到公开仓库。网页不上传输入。已实现来源监控与候选报告；HSP及税后已实现限定范围计算，案例库尚无真实样本。

## v0.3 政策快照管理

打开 [compare.html](compare.html) 对比版本、导入候选快照、查看字段和计算变化。`npm run snapshots -- list` 或 `npm run snapshots -- as-of 2026-12-13`。详细操作见 [docs/SNAPSHOTS.md](docs/SNAPSHOTS.md)。目前仅有原始基线，没有虚构历史数据。计算引擎版本仍为 v0.2.0。

## v0.4 证据与案例

打开 [evidence.html](evidence.html) 查看参数证据及官方来源。运行 `npm run evidence -- audit` 或 `npm run evidence -- cohort hsp80 2 income_only 2026-12-13`。详细口径见 [docs/EVIDENCE.md](docs/EVIDENCE.md)。原始统计值和计算引擎保持不变。

## v0.5 自动监控

`npm run collect` 获取官方来源、生成原文哈希及待审核候选；GitHub Actions每日运行，不自动发布正式政策快照。参见 [docs/COLLECTOR.md](docs/COLLECTOR.md) 和 [执行合同](integrations/collector-task.json)。

## v0.6 联合测算

打开 [decision.html](decision.html) 或运行 `npm run decision`。技术类HSP及J-Skip、税后年化估算、历史永住经济规划联合求解；详细口径及限制见 [docs/DECISION.md](docs/DECISION.md)。

## v0.7 年金等级投影

联合测算支持历史模型、固定2026等级、逐月未来上限情景。见 [docs/PENSION.md](docs/PENSION.md)。

### 离线提取与部署边界

`npm run extract -- archive RUN_DIRECTORY` 或 `npm run extract -- table36 FILE MAPPING`。见 [docs/EXTRACTION.md](docs/EXTRACTION.md)；[OER / EF 部署状态](integrations/DEPLOYMENT_STATUS.md)。

## v0.8 动态移居路径

打开 [timeline.html](timeline.html) 或 `npm run timeline`，按月模拟年龄、工龄、收入、里程碑及连续资格时长，搜索赴日时间。见 [docs/TIMELINE.md](docs/TIMELINE.md)。

## v0.9 统一工作区

五个页面统一导航、主题、本地工作区导入导出及明确参数复制。`npm run build` 完整重建；`npm run test:browser` 需要 Python Playwright 和 Chromium。工作区仅保存情景，不自动更新政策；比较页可选择已登记快照，其他页保留固定基线。见 [docs/WORKSPACE.md](docs/WORKSPACE.md)。

## 稳定软件版本

[发布说明与限制](docs/RELEASE.md) · `npm run audit` 校验协调数据包和页面版本；通过浏览器CI后生成离线 ZIP 及 SHA-256。稳定版发布由 CI 验收门控；历史 RC 保留。离线包及校验文件见 [Releases](https://github.com/tcjj3/Japan-PR-Planner/releases)。

## v1.1 研究预览（研究分支）

[研究页](research.html) · [研究说明](docs/research/RESEARCH_V1_1.md)。`npm run research` 或 `npm run build:research`，独立家庭统计敏感度及资产情景；不改变稳定版历史计算。

### 实证校准预览

`npm run calibrate` 读取真实匿名案例，区分过渡规则、严格证据与探索性模型张力。见 [校准说明](docs/research/CALIBRATION.md)。

### 案例发现

`npm run discover:cases` 搜索候选并监控来源；[发现与审核说明](docs/research/DISCOVERY.md)。

### 多维经济可行域

`npm run feasible -- scenario` 或 `npm run feasible -- grid`；[模型说明](docs/research/FEASIBLE.md)。

### 审核历史

`npm run review:cases` 检查真实发现批次与审核事件；[审核说明](docs/research/REVIEW_LEDGER.md)。

### 主动研究设计

`npm run design -- plan` 排序假设画像；`npm run design -- tasks` 输出研究任务；`npm run design -- grid` / `diff BEFORE AFTER` 追踪网格变化。[设计说明](docs/research/DESIGN.md)。

`npm run design:receipt` 生成可复现研究收据；自动发现任务执行当前阶段研究查询。

### 跨年度与联合任务

`npm run evolution -- series` / `npm run evolution -- batch`；[研究说明](docs/research/EVOLUTION.md)。

### 研究记忆与调度桥

`npm run research:archive -- prepare OUT YYYY-MM-DD`，然后 `store CAS OUT COMMIT`。见 [可迁移归档和接入状态](integrations/RESEARCH_MEMORY.md)。

可选 EF 固定版本任务包：见 [研究记忆与 EF 桥接](integrations/RESEARCH_MEMORY.md)。
