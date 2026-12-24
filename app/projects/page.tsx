import projectsData from '@/data/projectsData'
import Link from '@/components/Link'
import { genPageMetadata } from 'app/seo'

export const metadata = genPageMetadata({
  title: '我的开源项目与愿景',
  description:
    'Fundlix、Data、Eval、Fundlix Suite 和 Fundlix DevOps 如何支撑金融研究与交付，以及我如何用 Agent Harness Lab 做前沿实验、工程教学和书籍配套示例。',
})

const linkStyle =
  'font-medium text-emerald-800 underline decoration-emerald-300 underline-offset-4 hover:decoration-current dark:text-emerald-300 dark:decoration-emerald-700'

export default function Projects() {
  return (
    <div className="pb-14 text-gray-900 dark:text-gray-100">
      <header className="pb-8 pt-5">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">我的开源项目与愿景</h1>
        <p className="mt-5 max-w-3xl text-lg leading-8 text-gray-700 dark:text-gray-300">
          几个月后再打开一份投资报告，我还能说清楚当时为什么相信这个结论吗？做 Fundlix
          时，我发现这要从数据来源一直追到交付给用户的那一版代码。
        </p>
        <nav aria-label="跳转到项目" className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-sm">
          {projectsData.map((project) => (
            <a key={project.id} href={'#' + project.id} className={linkStyle}>
              {project.name}
            </a>
          ))}
        </nav>
      </header>
      <section
        aria-labelledby="example-title"
        className="grid gap-5 rounded-2xl bg-emerald-950 p-6 text-emerald-50 sm:p-8 lg:grid-cols-2 lg:gap-10"
      >
        <div>
          <p className="text-sm font-medium text-emerald-200">一个例子 · Data 离线样本</p>
          <h2 id="example-title" className="mt-2 text-xl font-semibold">
            同一只 ETF，同一天
          </h2>
          <dl className="mt-5 grid grid-cols-2 gap-5">
            {[
              ['单位净值', '1.2345'],
              ['场内收盘价', '1.3200'],
            ].map(([label, value]) => (
              <div key={label} className="border-t border-emerald-700 pt-3">
                <dt className="text-sm text-emerald-200">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="space-y-3 self-center leading-7">
          <p>如果我问的是单位净值，答成收盘价，引用的数字再准确，整句回答也错了。</p>
          <p className="text-emerald-100">
            我会用 Data 分清这两个指标，用 Fundlix 留下原文和判断，把这次误答交给 Eval
            做回归题。等代码修好，再用 Suite 核对交付的版本。部署和回滚可以参考 DevOps
            的开源演练。这些工具都可以单独使用。
          </p>
        </div>
      </section>
      <div className="mt-5 divide-y divide-gray-200 dark:divide-gray-800">
        {projectsData.map((project, index) => (
          <section
            id={project.id}
            key={project.id}
            aria-labelledby={project.id + '-heading'}
            className="grid scroll-mt-24 gap-4 py-9 md:grid-cols-3 md:gap-8"
          >
            <div>
              <p className="mb-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                0{index + 1} / {project.role}
              </p>
              <h2 id={project.id + '-heading'} className="text-2xl font-bold tracking-tight">
                {project.name}
              </h2>
            </div>
            <div className="space-y-3 md:col-span-2">
              <h3 className="text-lg font-semibold">{project.question}</h3>
              <p className="leading-7 text-gray-700 dark:text-gray-300">{project.description}</p>
              <p className="border-l-2 border-emerald-500 pl-4 leading-7 text-gray-700 dark:text-gray-300">
                {project.vision}
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-3 pt-2 text-sm">
                <Link href={project.href} className={linkStyle}>
                  {project.demo} ↗
                </Link>
                <Link
                  href={'https://github.com/hpoenixf/' + project.repo}
                  aria-label={project.name + ' 源码'}
                  className={linkStyle}
                >
                  GitHub ↗
                </Link>
                <Link href={project.article} className={linkStyle}>
                  {project.reading} ↗
                </Link>
              </div>
            </div>
          </section>
        ))}
      </div>
      <section className="space-y-4 border-t border-gray-200 pt-8 leading-8 dark:border-gray-800">
        <h2 className="text-2xl font-bold">我希望留下什么</h2>
        <p>
          对使用者，我希望研究资料和判断能一直握在自己手里。几年以后，即使换了工具，也能把这些积累带走。对开发者，我希望一次昂贵的错误能留下一个便宜的检查，让下一个项目少踩一次坑。
        </p>
        <Link href="https://hpoenixf.com/fundlix-article/" className={linkStyle}>
          继续读我的 Agent 工程笔记 ↗
        </Link>
      </section>
    </div>
  )
}
