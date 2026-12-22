export type MemberDetail = {
  label: string
  value: string
  href?: string
}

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

function getWhatsAppUrl(value: unknown) {
  const phone = String(value || '').trim()
  const match = phone.match(/^\+([1-9]\d{7,14})$/)
  return match ? `https://wa.me/${match[1]}` : ''
}

export function getSharedMemberDetails(member: any): MemberDetail[] {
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

  const businessWebsite = getExternalUrl(member.businessWebsite)
  if (businessWebsite) details.push({ label: 'Business Website', value: businessWebsite, href: businessWebsite })

  const socialMediaLinks = Array.isArray(member.socialMediaLinks)
    ? member.socialMediaLinks
    : String(member.socialMediaLinks || '').split(/\r?\n/)
  socialMediaLinks.forEach((link: string, index: number) => {
    const socialLink = getExternalUrl(link)
    if (socialLink) details.push({ label: `Social Media Link ${index + 1}`, value: socialLink, href: socialLink })
  })

  const businessWhatsAppUrl = getWhatsAppUrl(member.businessWhatsApp)
  if (businessWhatsAppUrl) {
    details.push({ label: 'Business WhatsApp', value: member.businessWhatsApp, href: businessWhatsAppUrl })
  }

  return details
}
