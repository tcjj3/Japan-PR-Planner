# 政策快照管理 v0.3.0

观察时间（asOf）代表数据快照建立时可用的信息，不是政策生效日期。具体生效时间保存在 rules 中。当前仅有 2026-12-13-baseline；不得补造历史年份的数据。

新增快照：复制 data/2026-12-13.json，使用唯一 snapshotId、准确 asOf，逐字段更新来源及状态，并在 data/manifest.json 登记。不要修改已发布快照或覆盖来源状态。same-day 版本允许不同 ID，按日期查询遇到并列时要求明确 ID。

对比模式固定左侧 scenario / personal，分别使用各自 policy / statistics / rules；默认值变化仍列入字段差异，但不计入该模式的计算变化。CLI 支持导入场景的 scenario / personal，忽略场景中的 policy / statistics，以避免污染政策对照。不存在的值与不可达结果用 null，不当作零。来源状态为记录声明，不是独立事实核验。

历史日期早于首个快照会报错，不使用未来数据回填。网页可导入候选快照但不会自动写入仓库。测试中的 synthetic 数据仅用于回归，不进入数据目录。

命令：

    node scripts/snapshots.js list
    node scripts/snapshots.js as-of 2026-12-13
    node scripts/snapshots.js compare 2026-12-13-baseline 2026-12-13-baseline
    node scripts/snapshots.js validate candidate.local.json
    node scripts/snapshots.js compare-file 2026-12-13-baseline candidate.local.json --scenario scenario.local.json

计算引擎仍为 v0.2.0；项目及快照对比组件为 v0.3.0。当前没有新增官方数据，未完成统计溯源、工资等级、年龄资产公式、自动采集和实务案例库。
