# 证据登记与案例研究

本层独立于计算引擎和政策快照。2026-12-13 政策基线原样保留；现实世界观测可以晚于基线日期，但专业估算不得重命名成官方合格线。

## 两类现实记录

`data/cases/manifest.json` schemaVersion 2：
- `cases`：已经发生申请及批准/拒绝决定的公开匿名案例；只有它们进入批准/拒绝描述统计。
- `assessments`：针对真实个案的公开专业评估；行政书士、律师等估算永远不作为批准或拒绝案例，不进入阈值推断，也不自动改写规划假设。

2026-12-14 首次登记朝日新闻公开个案评估：35岁尼泊尔籍男性，在日13年，技人国，2025年升课长后本人年收470万日元；此前咨询参考约380万，新指南下行政书士对三人家庭估算约需580万。妻子持家族滞在，其兼职收入在报道所述判断中不计入；2026年7月生子。该记录不是入管公布的固定580万门槛，也不是拒签案例。

CLI:

    npm run evidence -- audit
    npm run evidence -- validate-cases candidate.local.json
    npm run evidence -- cohort hsp80 2 income_only 2026-12-13
    npm run evidence -- assessment ordinary 3 income_only 2026-12-14

所有记录仅录入公开且去标识化的信息；禁止姓名、联系方式、证件及非公开资料。
