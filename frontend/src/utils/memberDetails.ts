export type MemberDetail = {
  label: string
  value: string
  href?: string
}

export type SocialMediaLink = {
  url: string
  platform: 'facebook' | 'instagram' | 'linkedin' | 'x' | 'youtube' | 'tiktok' | 'whatsapp' | 'telegram' | 'other'
  label: string
}

const socialPlatforms: Array<{ platform: SocialMediaLink['platform']; label: string; domains: string[] }> = [
  { platform: 'facebook', label: 'Facebook', domains: ['facebook.com', 'fb.com', 'fb.watch'] },
  { platform: 'instagram', label: 'Instagram', domains: ['instagram.com'] },
  { platform: 'linkedin', label: 'LinkedIn', domains: ['linkedin.com'] },
  { platform: 'x', label: 'X', domains: ['x.com', 'twitter.com'] },
  { platform: 'youtube', label: 'YouTube', domains: ['youtube.com', 'youtu.be'] },
  { platform: 'tiktok', label: 'TikTok', domains: ['tiktok.com'] },
  { platform: 'whatsapp', label: 'WhatsApp', domains: ['whatsapp.com', 'wa.me'] },
  { platform: 'telegram', label: 'Telegram', domains: ['telegram.org', 't.me'] },
]

function getYearOfCompletion(yearsAtECI = '') {
  const match = String(yearsAtECI).trim().match(/^(\d{4})(?:-(\d{4}))?$/)
  return match?.[2] || match?.[1] || ''
}

function getExternalUrl(value: unknown) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) return ''
    return url.toString()
  } catch {
    return ''
  }
}

function getBusinessWebsiteLinks(value: unknown) {
  const rawLinks = Array.isArray(value)
    ? value
    : String(value || '').split(/\r?\n/)
  const links = rawLinks.map(getExternalUrl).filter(Boolean)
  return Array.from(new Set(links))
}

function getCompanyNameFromUrl(value: string) {
  const hostname = new URL(value).hostname.toLowerCase().replace(/^www\./, '')
  const hostnameParts = hostname.split('.')
  const commonSubdomains = new Set(['shop', 'store', 'web', 'app', 'apps', 'portal', 'blog', 'mobile', 'm'])
  while (hostnameParts.length > 1 && commonSubdomains.has(hostnameParts[0])) {
    hostnameParts.shift()
  }

  return (hostnameParts[0] || 'business')
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ')
}

function getWhatsAppUrl(value: unknown) {
  const phone = String(value || '').trim()
  const match = phone.match(/^\+([1-9]\d{7,14})$/)
  return match ? `https://wa.me/${match[1]}` : ''
}

export function getSocialMediaLinks(member: any): SocialMediaLink[] {
  const rawLinks = Array.isArray(member.socialMediaLinks)
    ? member.socialMediaLinks
    : String(member.socialMediaLinks || '').split(/\r?\n/)
  const links: SocialMediaLink[] = []

  rawLinks.forEach((value: unknown) => {
    const url = getExternalUrl(value)
    if (!url) return

    const hostname = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
    const matchedPlatform = socialPlatforms.find(({ domains }) =>
      domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`)),
    )
    links.push({
      url,
      platform: matchedPlatform?.platform || 'other',
      label: matchedPlatform?.label || 'Social media',
    })
  })

  return links
}

export function getSharedMemberDetails(member: any, includeSocialMediaLinks = false): MemberDetail[] {
  const details: MemberDetail[] = [
    { label: 'Name', value: member.name || 'Not provided' },
    { label: 'Email', value: member.email || 'Not provided' },
    { label: 'Phone', value: member.phone || 'Not provided' },
    { label: 'Gender', value: member.gender || 'Not provided' },
    { label: 'Chapter', value: member.chapter || 'Not provided' },
    { label: 'Location', value: member.location || member.chapter || 'Not provided' },
    { label: 'Membership number', value: member.membershipNumber || member.id || 'Not provided' },
    { label: 'Years at ECI', value: member.yearsAtECI || 'Not provided' },
    { label: 'Year of completion', value: member.yearOfCompletion || getYearOfCompletion(member.yearsAtECI) || 'Not provided' },
    { label: 'Profession/Career', value: member.employment || 'Not provided' },
    { label: 'Owns a business', value: member.hasBusiness || member.businessName || member.business ? 'Yes' : 'No' },
    { label: 'Business Name', value: member.businessName || member.business || 'Not provided' },
    { label: 'Business Description', value: member.businessDescription || 'Not provided' },
  ]

  const businessWebsiteLinks = getBusinessWebsiteLinks(member.businessWebsite)
  const businessName = String(member.businessName || member.business || '').trim()
  businessWebsiteLinks.forEach((url, index) => {
    const companyName = businessName || getCompanyNameFromUrl(url)
    details.push({
      label: businessWebsiteLinks.length > 1 ? `Business Website ${index + 1}` : 'Business Website',
      value: `${companyName}: ${url}`,
      href: url,
    })
  })

  if (includeSocialMediaLinks) {
    const rawSocialLinks = Array.isArray(member.socialMediaLinks)
      ? member.socialMediaLinks
      : String(member.socialMediaLinks || '').split(/\r?\n/)
    rawSocialLinks.forEach((link: string, index: number) => {
      const socialLink = getExternalUrl(link)
      if (socialLink) details.push({ label: `Social Media Link ${index + 1}`, value: socialLink, href: socialLink })
    })
  }

  const businessWhatsAppUrl = getWhatsAppUrl(member.businessWhatsApp)
  if (businessWhatsAppUrl) {
    details.push({ label: 'Business WhatsApp', value: member.businessWhatsApp, href: businessWhatsAppUrl })
  }

  return details
}
