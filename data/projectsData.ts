const product = 'https://hpoenixf.com/fundlix/zh-CN/'
const articles = 'https://hpoenixf.com/fundlix-article/articles/'

const projectsData = [
  {
    id: 'fundlix',
    name: 'Fundlix',
    role: '投资与财富研究',
    question: '半年后，我还能看懂当时的判断吗？',
    description:
      '我把研究过程做成了一个可以自己部署的工作台。打开一份保存的报告，可以沿引用回到资料原文。即使模型换了，也能先看清当时用了什么依据。',
    vision:
      '我希望把每一次研究接到家庭的长期计划里。收入、现金需求或退休目标变了，可以回看当时的假设，知道哪些判断值得重做。',
    demo: '试用研究工作台',
    href: product + 'try/',
    repo: 'fundlix',
    reading: '一份报告背后的九个架构判断',
    article: articles + 'one-report-nine-architecture-judgments',
  },
  {
    id: 'data',
    name: 'Fundlix Data',
    role: '金融数据',
    question: '同一只基金，为什么会有两个数字？',
    description:
      'Data 把指标、单位、日期和来源放在一起。查净值时，要确认是哪一类份额、哪一天的净值。缺了一条记录，也要让读者看得见。',
    vision:
      '我想让不同工具能复用同一份有出处的数据。日后换了数据源，也能解释两次结果的差异究竟来自日期、口径，还是原始记录的修订。',
    demo: '核对离线样例',
    href: product + 'data/',
    repo: 'fundlix-data',
    reading: '追溯一笔 4.31% 的利率',
    article: articles + 'fundlix-data-source-to-report-panorama',
  },
  {
    id: 'eval',
    name: 'Fundlix Eval',
    role: 'Agent 评测',
    question: '换了一个模型，回答真的变好了吗？',
    description:
      'Eval 可以独立检查保存的回答。题目、原答和评分依据分开保留，缺答或执行失败也会列出来。这样就能回到某一道题，核对它为什么得了这个分数。',
    vision:
      '我希望不同模型和 Agent 能在同一批问题上接受比较，遇到评分争议时还可以请人复核，并保留改判的理由。',
    demo: '查看评测样题',
    href: product + 'eval/',
    repo: 'fundlix-eval',
    reading: '从十道真题到一次发版',
    article: articles + 'fundlix-eval-release-evidence-panorama',
  },
  {
    id: 'suite',
    name: 'Fundlix Suite',
    role: '研发与交付',
    question: '代码改好了，用户用到的也是这一版吗？',
    description:
      '我把和 AI 一起开发时反复遇到的问题整理成了一套工具。两个人要动同一个文件，先确认谁在写。发布后，再从本地记录里核对网页服务、后台进程和定时任务各自的版本。',
    vision:
      '我希望换一个人或换一个 Agent，也能接着上次的工作往下做。接手者能找到决定的原因、失败的记录，以及恢复任务前还缺的证据。',
    demo: '试用四个研发场景',
    href: product + 'suite/',
    repo: 'fundlix-suite',
    reading: '从需求到交付的研发实践',
    article: articles + 'agent-engineering-suite',
  },
  {
    id: 'devops',
    name: 'Fundlix DevOps',
    role: '持续交付与运维',
    question: '发起部署后，怎样知道目标真的执行了？',
    description:
      '把 GitHub 部署请求、制品、验收回执和回滚路径串成可复用流程。公开示例只在本地演练制品切换与回滚，不用 Key 或真实服务器。',
    vision:
      '让新接手的人或 Agent 能按同一套流程重复执行，通用流程开源，部署目标、凭据和私有回执留在受保护环境中。',
    demo: '查看本地回滚演练',
    href: product + '#devops',
    repo: 'fundlix-devops',
    reading: '了解服务器接入方式',
    article: 'https://github.com/hpoenixf/fundlix-devops#connect-an-authorized-host',
  },
  {
    id: 'harness-lab',
    name: 'Agent Harness Lab',
    role: '前沿实验与工程教学',
    question: '工具已经读到了更正，为什么回答还在引用旧页？',
    description:
      '我把这类问题拆成能在本机复现的小实验。拿两版合成手册，沿着工具回执找到原页，再故意改错一处引用，看看哪些检查能发现它。接下来会比较不同的上下文选择和重规划策略。',
    vision:
      '这里也维护《从零构建 Agent Harness》系列的配套代码。我按书稿和实验进展低频更新，保留读者手里的版本和运行入口。业务功能留在产品仓库。',
    demo: '动手做离线回放',
    href: 'https://github.com/hpoenixf/agent-harness-lab/tree/main/examples/replay-lab',
    repo: 'agent-harness-lab',
    reading: '查看上下文实验设计',
    article: 'https://github.com/hpoenixf/agent-harness-lab/issues/3',
  },
]

export default projectsData
