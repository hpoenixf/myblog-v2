import { MetadataRoute } from 'next'
import siteMetadata from '@/data/siteMetadata'

export const dynamic = 'force-static'

export default function robots(): MetadataRoute.Robots {
  const siteUrl = siteMetadata.siteUrl.replace(/\/+$/, '')
  return {
    rules: {
      userAgent: '*',
      allow: '/',
    },
    sitemap: [
      `${siteUrl}/sitemap.xml`,
      `${siteUrl}/fundlix-article/sitemap.xml`,
      `${siteUrl}/fundlix/sitemap.xml`,
    ],
    host: siteUrl,
  }
}
