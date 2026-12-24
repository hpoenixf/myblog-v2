import Link from '@/components/Link'
import Tag from '@/components/Tag'
import siteMetadata from '@/data/siteMetadata'
import { formatDate } from 'pliny/utils/formatDate'

const MAX_DISPLAY = 10

export default function Home({ posts }) {
  return (
    <>
      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        <div className="space-y-2 pb-8 pt-6 md:space-y-5">
          <p className="text-lg leading-7 text-gray-500 dark:text-gray-400">
            {siteMetadata.description}
          </p>
          <section
            aria-labelledby="fundlix-entry-title"
            className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950"
          >
            <p className="text-xs font-semibold tracking-wide text-emerald-800 dark:text-emerald-300">
              我的开源项目
            </p>
            <h2
              id="fundlix-entry-title"
              className="text-xl font-semibold text-gray-900 dark:text-gray-100"
            >
              从投研实践到 Agent 实验室
            </h2>
            <p className="text-sm leading-6 text-gray-700 dark:text-gray-300">
              我用 Fundlix 做研究，用 Fundlix Data 核对数据，用 Fundlix Eval 检查回答，再用 Fundlix
              Suite 追踪改动和交付，用 Fundlix DevOps 演练部署与回滚。在 Agent Harness Lab，
              我把核心机制拆成可以复现的实验和书中练习。
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
              <Link
                href="/projects"
                className="font-semibold text-emerald-900 underline underline-offset-4 dark:text-emerald-200"
              >
                开源项目与我的愿景 →
              </Link>
              <a
                href="https://hpoenixf.com/fundlix/zh-CN/"
                className="text-emerald-800 underline-offset-4 hover:underline dark:text-emerald-300"
              >
                Fundlix 产品与试用 ↗
              </a>
              <a
                href="https://github.com/hpoenixf/fundlix"
                className="text-emerald-800 underline-offset-4 hover:underline dark:text-emerald-300"
              >
                Fundlix 源码 ↗
              </a>
            </div>
          </section>
          <section
            aria-label="联系与合作"
            className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900"
          >
            <h2 className="mb-2 text-base font-semibold text-gray-900 dark:text-gray-100">
              联系与合作
            </h2>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-700 dark:text-gray-300">
              <a
                href={`mailto:${siteMetadata.email}`}
                className="font-medium text-primary-500 hover:text-primary-600 dark:hover:text-primary-400"
              >
                邮箱：{siteMetadata.email}
              </a>
              <span>微信：hpoenixf0510</span>
            </div>
          </section>
          <div className="space-y-3 rounded-lg border border-gray-200 p-5 dark:border-gray-700">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
              系统架构与设计原则
            </h2>
            <p className="text-sm leading-6 text-gray-600 dark:text-gray-300">
              个人博客精选系统架构、设计原则与全景文章；模块机制详解在完整阅读站维护。此前发表的文章仍可从博客归档查看。
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
              <Link
                href="https://hpoenixf.com/fundlix-article/modules"
                className="text-primary-500 hover:text-primary-600 dark:hover:text-primary-400"
              >
                完整模块阅读站 ↗
              </Link>
              <Link
                href="https://hpoenixf.com/fundlix-article/thinking"
                className="text-primary-500 hover:text-primary-600 dark:hover:text-primary-400"
              >
                架构与系统思维 ↗
              </Link>
              <Link
                href="https://hpoenixf.com/fundlix-article/engineering"
                className="text-primary-500 hover:text-primary-600 dark:hover:text-primary-400"
              >
                AI 辅助研发 ↗
              </Link>
              <Link
                href="/about"
                className="text-primary-500 hover:text-primary-600 dark:hover:text-primary-400"
              >
                作者与阅读路径 ↗
              </Link>
            </div>
          </div>
        </div>
        <ul className="divide-y divide-gray-200 dark:divide-gray-700">
          {!posts.length && 'No posts found.'}
          {posts.slice(0, MAX_DISPLAY).map((post) => {
            const { slug, date, title, summary, tags } = post
            return (
              <li key={slug} className="py-12">
                <article>
                  <div className="space-y-2 xl:grid xl:grid-cols-4 xl:items-baseline xl:space-y-0">
                    <dl>
                      <dt className="sr-only">Published on</dt>
                      <dd className="text-base font-medium leading-6 text-gray-500 dark:text-gray-400">
                        <time dateTime={date}>{formatDate(date, siteMetadata.locale)}</time>
                      </dd>
                    </dl>
                    <div className="space-y-5 xl:col-span-3">
                      <div className="space-y-6">
                        <div>
                          <h2 className="text-2xl font-bold leading-8 tracking-tight">
                            <Link
                              href={`/blog/${slug}`}
                              className="text-gray-900 dark:text-gray-100"
                            >
                              {title}
                            </Link>
                          </h2>
                          <div className="flex flex-wrap">
                            {tags.map((tag) => (
                              <Tag key={tag} text={tag} />
                            ))}
                          </div>
                        </div>
                        <div className="prose max-w-none text-gray-500 dark:text-gray-400">
                          {summary}
                        </div>
                      </div>
                      <div className="text-base font-medium leading-6">
                        <Link
                          href={`/blog/${slug}`}
                          className="text-primary-500 hover:text-primary-600 dark:hover:text-primary-400"
                          aria-label={`Read more: "${title}"`}
                        >
                          Read more &rarr;
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      </div>
      {posts.length > MAX_DISPLAY && (
        <div className="flex justify-end text-base font-medium leading-6">
          <Link
            href="/blog"
            className="text-primary-500 hover:text-primary-600 dark:hover:text-primary-400"
            aria-label="All posts"
          >
            All Posts &rarr;
          </Link>
        </div>
      )}
    </>
  )
}
