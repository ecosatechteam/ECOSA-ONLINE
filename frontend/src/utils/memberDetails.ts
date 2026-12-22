export type MemberDetail = {
  label: string
  value: string
}

function getYearOfCompletion(yearsAtECI = '') {
  const match = String(yearsAtECI).trim().match(/^(\d{4})(?:-(\d{4}))?$/)
  return match?.[2] || match?.[1] || ''
}

export function getSharedMemberDetails(member: any): MemberDetail[] {
  return [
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
}
