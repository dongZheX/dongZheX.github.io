# `rsi-harness-lab-ts` — 工业级有界递归自我改进（Bounded RSI）TypeScript 实战项目

> 配套教程：[Recursive Self-Improvement (RSI) 深度实战（TS 版）](../../posts/recursive-self-improvement-ts-guide.html)  
> 零 Python · 零外部依赖 · 原生 TypeScript（Node >= 22.18，strict TS 5.9）

## 这个项目解决什么困惑？

前端 / TypeScript 工程师在初学 **Recursive Self-Improvement（RSI）** 时，最常见的困惑是：
> **「底座模型的权重在推理时是冻结的（只读），为什么总听说“模型能改自己”甚至“模型能改动自己的 Harness”？」**

本项目用轻量零依赖严格 TypeScript 代码，把现代工业级 RSI 的 **核心闭环、安全边界与翻车防线** 跑在你的终端里：

1. **Frozen Model + Mutable Harness (`src/harness-runner.ts`)**：`FrozenModelEngine` 经 `Object.freeze` 冻结且附带 `weightsSha256` 指纹——证明底座权重 1 个 bit 都没动，单靠外层 TypeScript Harness 逐代演进，即可把任务通过率从 **16.7% (1/6) 提升到 100% (6/6)**。
2. **Immutable Verifier Gate (`src/verifier.ts`)**：带 **SHA-256 完整性防篡改检查**、**Train / Blind Holdout 盲测隔离**、**复杂度预算正则化** 的不可变裁判门禁。
3. **Reward Hacking & Overfitting 对抗实验 (`src/proposer.ts`)**：复现 Sakana AI **Darwin Gödel Machine (DGM)** 论文中观测到的作弊分支（伪造通过标记 / 硬编码背训练集答案），验证门禁如何精准拦截。
4. **Evolution Archive + SIM 剪枝 (`src/archive.ts`)**：结合 **Darwin Gödel Machine Archive** 与 Google **Self-Improvement Memory (SIM)**（并与 Stanford/MIT **Meta-Harness** 互补），当底座升级为 `frozen-next-v2`（“模型吃掉 Harness”）时，自动做消融剪枝——删掉已被新权重原生吸收的补丁，同时精准保留 SQL 注入防护等确定性边界。
5. **Layer-3 离线权重迭代模拟 (`src/rest-em.ts`)**：对比 Google DeepMind **ReST^EM（外部验证器过滤自举）** 与 **无验证器自训练（Model Collapse 模型坍塌）** 的多代演化曲线。

## 快速运行

```bash
cd labs/rsi-harness-lab-ts
npm test      # 运行 10 项单元测试（验证冻结权重、防作弊、防过拟合含捆绑绕过、防篡改、回滚同步、SIM 剪枝与 ReST^EM 灵敏度）
npm run demo  # 运行完整端到端 RSI 进化与对抗演示
```
