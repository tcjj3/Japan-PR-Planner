# 案例发现审核历史

真实下载了 Actions run 49094389978 / artifact 16667946996 的 ZIP，检查 latest-report.json 与 state.json，并计算原始 ZIP 及两个文件的 SHA-256。五条候选 RSS 发布时间均早于2026-10-01。当前只做元数据日期初筛，不宣称已审核全文，不将其当作新规实际审批案例。保留历史研究价值。原文件仍依赖 GitHub artifact 保留期限；仓库仅提交哈希、匿名候选ID及简述，不提交全文。

审核事件按 sequence 递增；再次审核同一候选必须引用上一事件 supersedes。metadata_triage 只能推迟或排除当前规则，不可认定案例；source_review 才能链接已存在案例ID。此为版本化审核账本，Git 历史可追踪，不是密码学不可篡改系统。CLI 校验原始报告字节哈希、候选ID和发布日期：npm run review:cases -- verify-report daily-49094389978 latest-report.json 。无参数显示计数。审核不会自动修改案例库或政策参数。未来可以通过人工提交追加事件，尚未提供自动审批UI或永久原始档案。
