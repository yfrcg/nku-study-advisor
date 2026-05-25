# NKU Study Advisor

## 把南开课程资料库装进你的 AI Agent

**不用翻仓库，不用翻帖子，不用记链接。安装一次，直接问课。**

`nku-study-advisor` 是一个面向南开大学课程资料与评课查询的 Agent Skill。它将公开的试卷、笔记、实验资料和课程评价整理为可检索知识库，让 AI 能直接回答：

- `信息论有往年真题吗？`
- `数据结构有什么实验资料？`
- `算法导论老师和给分怎么样？`
- `计算机组成原理有哪些笔记和试卷？`

## 一句话安装

在支持 Agent Skills / `SKILL.md` 的工具中，直接输入：

```text
帮我安装 https://github.com/yfrcg/nku-study-advisor 这个 SKILL
```

![对 AI Agent 输入一句话即可安装 NKU Study Advisor](./example.png)

安装完成后，直接继续提问：

```text
信息论有真题吗？
```

就可以得到课程对应的试卷、资料链接和来源说明。

### 适配工具

你可以在以下 Agent 中直接发送上面的安装请求，让 Agent 下载仓库并放入其技能目录：

| 工具 | Skill 目录 / 接入方式 |
| --- | --- |
| **Claude Code** | 原生支持 Agent Skills，可安装到 `.claude/skills/nku-study-advisor/` 或用户级 skills 目录 |
| **Trae** | 可通过 Agent Skills 安装工具或 `.trae/skills/nku-study-advisor/` 接入 |
| **OpenClaw** | 支持 Skills；可让 Agent 将仓库安装到当前 workspace 的 `skills/` 目录 |
| **Codex** | 可安装到 `$CODEX_HOME/skills/nku-study-advisor/` |

> 自动下载与写入目录需要对应 Agent 具有网络和文件写入权限。若工具要求确认操作，批准安装步骤即可。

手动安装也很简单：下载整个仓库，将 `nku-study-advisor` 目录放到你的工具所使用的 skills 目录中。请保留 `SKILL.md`、`data/` 与 `scripts/`。

## 为什么方便

### 1. 从“到处找资料”变成“直接问”

无需依次搜索不同资源库。安装后可直接问一门课有没有真题、答案、笔记、实验资料或同学评价。

### 2. 一次安装，覆盖多类需求

当前已整理：

| 内容 | 规模 |
| --- | ---: |
| 课程记录 | 120 |
| 课程资源 | 851 |
| 有资料的课程 | 47 |
| 可检索教师键 | 67 |

支持查询：

- 历年试卷与带答案试卷
- 笔记、讲义与复习提纲
- 实验、作业与课程设计资料
- 学生评价、教师反馈、给分与课程体验

### 3. 回答附带原始链接

资料条目保留来源链接与来源标识。找到合适的试卷或笔记后，可以立即打开原始资源继续学习。

### 4. 同名课程不混淆

课程名称相同、但课程代码不同的记录会被明确分开。例如查询 `计算机组成原理` 时，Skill 会区分 `COSC0043` 与 `CSSE0046`，避免把不同课程的数据误合并。

## 使用示例

### 找考试资料

```text
信息论有往年真题吗？最好列出年份和链接。
```

Skill 会定位课程并列出已收集的试卷资源。目前 `信息论` 已包含来自新增来源的 4 份试卷。

### 找实验与作业

```text
数据结构有没有实验资料或课程代码？
```

Skill 会优先查询实验、资料集合和其他配套内容。

### 看课程口碑

```text
算法导论怎么样？老师、难度和考核方式分别说一下。
```

Skill 会基于已收集的公开课程评价进行摘要，不凭空补充未收录信息。

## 工作方式

Skill 不会每次把整个知识库塞进上下文，而是：

1. 根据课程名定位课程代码。
2. 根据问题判断是在问试卷、笔记、实验还是评价。
3. 只读取命中的课程分片和对应字段。
4. 返回资料摘要、原始链接或评价总结。

这种分片检索方式能减少无关内容加载，同时保留结果的可追溯性。

## 数据来源

本 Skill 基于下列公开项目整理，感谢原项目维护者与分享资料的同学：

| 来源 | 收录内容 |
| --- | --- |
| [Luhaozhhhhe/NKU_Course_Note](https://github.com/Luhaozhhhhe/NKU_Course_Note) | 课程笔记与复习资料 |
| [Luhaozhhhhe/NKU_Final_Exam](https://github.com/Luhaozhhhhe/NKU_Final_Exam) | 往年试卷与答案资料 |
| [Luhaozhhhhe/NKU_Lab_Report](https://github.com/Luhaozhhhhe/NKU_Lab_Report) | 实验与课程项目资料 |
| [NKUCS-ICU/NKUCS.ICU](https://github.com/NKUCS-ICU/NKUCS.ICU) | 课程评价与经验分享 |
| [zawnpn/nku-sms-exams](https://github.com/zawnpn/nku-sms-exams) | 数学及相关课程历年试卷补充 |

本仓库提供用于检索的结构化描述与来源链接。资料版权、许可及使用要求以各上游项目声明为准。

## 项目结构

```text
nku-study-advisor/
├── SKILL.md                      # Agent 使用规则
├── example.png                   # 一句话安装示意图
├── data/
│   ├── courses/                  # 每门课程的资料与评价
│   ├── indexes/                  # 课程、教师、资源与歧义名称索引
│   ├── routes/                   # 查询意图路由
│   ├── sources/                  # 已接入来源的结构化快照
│   └── course_knowledge.json     # 聚合校验基线
└── scripts/
    ├── import_nku_sms_exams.mjs # 刷新新增试卷来源
    ├── repair_data.mjs           # 重建索引及清洗数据
    └── validate_data.mjs         # 数据一致性校验
```

## 维护者使用

需要 Node.js 18 或更高版本。

```bash
# 刷新当前接入的 nku-sms-exams 资料
node scripts/import_nku_sms_exams.mjs

# 重新生成清洗后的教师、歧义课程与路由数据
node scripts/repair_data.mjs

# 校验分片、索引、计数与聚合基线
node scripts/validate_data.mjs
```

## 说明

- 数据覆盖以仓库当前收录内容为限，未查到资料不代表课程不存在相关资源。
- 课程评价来自公开分享，具有主观性和时间性，不代表官方意见或当前教学安排。
- 发布或再分发本仓库时，请遵守上游项目的许可、署名与使用要求。

## 安装参考

- [Claude Code: Skills](https://code.claude.com/docs/en/skills)
- [OpenClaw: Skills](https://docs.openclaw.ai/cli/skills)
- [Agent Skills CLI 支持的工具与目录（包含 Trae）](https://github.com/vercel-labs/skills)
