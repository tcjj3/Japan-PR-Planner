# 自动采集 v0.5.0

读取官方来源白名单，限制为 HTTPS 指定主机，重定向逐跳验证，每来源20秒、8MiB。仅支持HTML/XHTML。对HTTP客户端解压后的响应实体字节计算SHA-256并归档，记录观察时间及最终URL。首次、变化及来源变化生成待审核候选；失败保留上次成功收据。不把原文变化等同于政策变化。基础年金窄范围文本提取器仅生成未审核提示；其他参数不猜测。

运行：

    npm run collect
    node scripts/collect.js --out /dedicated/path

状态默认 collector-output/state.json；报告 latest-report.json；完整运行记录 runs/<runId>/report.json 与 objects/<sha256>.bin。使用同一持久目录才能比较跨次观察；进程锁防止并发；异常退出后确认无其他进程再删除残余锁。仅可信本地进程应可写输出目录。状态与报告分别原子写入，不构成跨文件事务。退出0完整；2部分或全部失败但已保存报告；1运行失败。

GitHub Actions 每日01:17 UTC（日本10:17）计划执行，支持手动触发及采集器更新触发。contents:read，无仓库写入；缓存保存收据，artifact保留90天。缓存可能被回收，届时重新建立观察基线；需长期保存时使用独立持久Worker。仅公开来源，不含个人情景。

待审核候选不自动改写快照。人工核对原文、年份、单位及适用范围后，按 SNAPSHOTS.md 建立新快照，运行CI。完整家庭所得原表、PDF、标准报酬等级、年龄资产公式及案例提取尚未实现。

integrations/collector-task.json 是可移植执行合同，不是已注册的OER任务。Worker克隆仓库、具备Node.js 20+及HTTPS访问，执行入口并持久挂载输出目录；退出2仍保留报告并安排重试。无需Git写权限。多个采集者分别维护观察链，按sourceId、时间和哈希合并。未改动OER或Execution Fabric仓库，未注册真实Worker。


v0.7：可对已归档原文运行独立提取器及导入 CSV；参见 EXTRACTION.md。每日监控工作流自动执行归档后的提取阶段，保存 extraction.json；正式政策仍不自动改写。
