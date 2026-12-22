export type Member = {
  id: string
  _id?: string
  name: string
  email: string
  phone?: string
  gender?: string
  universities?: string[]
  employment?: string
  business?: string
  hasBusiness?: boolean
  businessName?: string
  businessDescription?: string
  businessWebsite?: string | string[]
  socialMediaLinks?: string[]
  businessWhatsApp?: string
  location?: string
  yearsAtECI?: string
  yearOfCompletion?: string
  profilePhotoUrl?: string
  profilePhotoDataUrl?: string
  pendingProfilePhotoDataUrl?: string
  profilePhotoStatus?: 'none' | 'pending' | 'approved' | 'rejected' | 'unpublished'
  removeProfilePhoto?: boolean
  membershipNumber?: string
  registeredAt?: string
  chapter?: string
  isAdmin?: boolean
}

export async function readProfilePhotoFile(file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Choose a JPEG, PNG, WebP, or AVIF profile photo.')
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Profile photo must be 10 MB or smaller.')
  }
  return readFileAsDataUrl(file)
}

export async function getMemberProfilePhotoPreview(member: Member): Promise<string> {
  const localPhoto = member.pendingProfilePhotoDataUrl || member.profilePhotoDataUrl
  if (localPhoto) return localPhoto
  if (!member.profilePhotoUrl) throw new Error('Profile photo is not available for review')
  if (member.profilePhotoUrl.startsWith('data:')) return member.profilePhotoUrl

  const headers = new Headers()
  const token = localStorage.getItem(ADMIN_TOKEN_KEY)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(member.profilePhotoUrl, { headers })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.message || 'Unable to load profile photo for review')
  }

  const photoBlob = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Unable to read profile photo'))
    reader.readAsDataURL(photoBlob)
  })
}

export type Chapter = {
  id: string
  name: string
  description: string
  chairperson?: string
  members?: number
  location?: string
  status?: string
}

export type HeroSlide = {
  id: string
  name?: string
  imageUrl: string
  uploadedAt?: string
  source?: 'builtin' | 'upload'
  active?: boolean
}

export type HeroSlideState = {
  slides: HeroSlide[]
  managed: boolean
}

const ADMIN_TOKEN_KEY = 'ecosa_admin_token'
const CHAPTERS_KEY = 'ecosa_chapters'
const MEMBERSHIP_SEQUENCE_KEY = 'ecosa_membership_sequence'
const DEFAULT_CHAPTERS: Chapter[] = [
  { id: 'chap_kampala', name: 'Kampala', chairperson: 'TBA', members: 0, status: 'Active', description: 'The Kampala Chapter brings together ECOSA members living and working in Kampala and the surrounding areas.' },
  { id: 'chap_ibanda', name: 'Ibanda', chairperson: 'TBA', members: 0, status: 'Active', description: 'The Ibanda Chapter serves members residing in Ibanda District and neighboring areas.' },
  { id: 'chap_mbarara', name: 'Mbarara', chairperson: 'TBA', members: 0, status: 'Active', description: 'The Mbarara Chapter connects alumni living and working in Western Uganda.' },
  { id: 'chap_fort_portal', name: 'Fort Portal', chairperson: 'TBA', members: 0, status: 'Active', description: 'The Fort Portal Chapter promotes networking and collaboration among alumni in the Tooro region.' },
  { id: 'chap_gulu', name: 'Gulu', chairperson: 'TBA', members: 0, status: 'Active', description: 'The Gulu Chapter brings together alumni living in Northern Uganda.' },
  { id: 'chap_jinja', name: 'Jinja', chairperson: 'TBA', members: 0, status: 'Active', description: 'The Jinja Chapter supports alumni in Busoga and Eastern Uganda.' },
  { id: 'chap_kabale', name: 'Kabale', chairperson: 'TBA', members: 0, status: 'Active', description: 'The Kabale Chapter represents alumni living in the Kigezi region.' },
  { id: 'chap_uae', name: 'UAE', chairperson: 'TBA', members: 0, status: 'Planned', description: 'The UAE Chapter brings together ECOSA members living and working in the United Arab Emirates.' },
  { id: 'chap_usa', name: 'USA', chairperson: 'TBA', members: 0, status: 'Planned', description: 'The USA Chapter connects ECOSA members across the United States.' },
]

function getApiBase() {
  const configuredBase = import.meta.env.VITE_API_BASE?.trim()
  if (configuredBase) return configuredBase.replace(/\/+$/, '')
  if (import.meta.env.PROD) {
    return `${window.location.origin}/api`
  }
  return 'http://localhost:4000/api'
}

async function api(path: string, opts?: any) {
  try {
    const base = getApiBase()
    const headers = new Headers(opts?.headers || {})
    const token = localStorage.getItem(ADMIN_TOKEN_KEY)
    if (token) headers.set('Authorization', `Bearer ${token}`)
    const res = await fetch(`${base}${path}`, { ...opts, headers })
    const result = await res.json().catch(() => null)
    if (res.ok) return result
    const error = new Error(result?.message || 'API error') as Error & { status?: number }
    error.status = res.status
    throw error
  } catch (e) {
    if (import.meta.env.PROD && !(typeof e === 'object' && e !== null && 'status' in e)) {
      return Promise.reject(Object.assign(new Error('Production API is unavailable. Please try again later.'), { status: 503 }))
    }
    return Promise.reject(e)
  }
}

function canUseLocalFallback(error: unknown) {
  return !import.meta.env.PROD
    && !(typeof error === 'object' && error !== null && 'status' in error)
}

function useLocalFallbackOrThrow(error: unknown) {
  if (!canUseLocalFallback(error)) throw error
}

export function isStaticAlumniUpdatesMode() {
  return import.meta.env.VITE_ALUMNI_UPDATES_SOURCE === 'static'
}

async function getStaticAlumniUpdates() {
  const response = await fetch(`${import.meta.env.BASE_URL}alumni-updates.json`, { cache: 'no-store' })
  if (!response.ok) throw new Error('Unable to load the published alumni updates file.')

  const posts = await response.json()
  if (!Array.isArray(posts)) throw new Error('The published alumni updates file has an invalid format.')
  return posts
}

export function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY)
}

export function adminLogout() {
  localStorage.removeItem(ADMIN_TOKEN_KEY)
}

export async function adminLogin(email: string, password: string) {
  const res = await api('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (res?.token) localStorage.setItem(ADMIN_TOKEN_KEY, res.token)
  return res
}

export async function requestAdminPasswordReset(email: string) {
  return api('/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })
}

export async function resetAdminPassword(token: string, password: string) {
  return api('/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password }),
  })
}

export async function getChapters() {
  try {
    return await api('/chapters')
  } catch (error) {
    useLocalFallbackOrThrow(error)
    return readChapters()
  }
}

export async function saveChapter(chapter: Chapter) {
  try {
    const method = chapter.id ? 'PUT' : 'POST'
    const url = chapter.id ? `/chapters/${encodeURIComponent(chapter.id)}` : '/chapters'
    return await api(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(chapter),
    })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const chapters = read(CHAPTERS_KEY)
    const next = { ...chapter, id: chapter.id || `chap_${Date.now()}`, members: Number(chapter.members || 0) }
    const index = chapters.findIndex((item: any) => item.id === next.id)
    if (index >= 0) chapters[index] = { ...chapters[index], ...next }
    else chapters.unshift(next)
    write(CHAPTERS_KEY, chapters)
    return next
  }
}

export async function deleteChapter(chapterId: string) {
  try {
    return await api(`/chapters/${encodeURIComponent(chapterId)}`, { method: 'DELETE' })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const chapters = read(CHAPTERS_KEY)
    write(CHAPTERS_KEY, chapters.filter((item: any) => item.id !== chapterId))
    return { ok: true }
  }
}

export async function getLeaders(regime?: string) {
  try {
    const url = regime ? `/leaders?regime=${encodeURIComponent(regime)}` : '/leaders'
    return await api(url)
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const leaders = readLeaders().map((leader: any) => ({ ...leader, regime: leader.regime || 'current' }))
    if (!regime || regime === 'current') return leaders.filter((leader: any) => (leader.regime || 'current') === 'current')
    return leaders.filter((leader: any) => String(leader.regime || '').toLowerCase().includes(String(regime).toLowerCase()))
  }
}

export async function saveLeader(leader: any) {
  try {
    const method = leader.id ? 'PUT' : 'POST'
    const url = leader.id ? `/leaders/${encodeURIComponent(leader.id)}` : '/leaders'
    return await api(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(leader),
    })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const leaders = read('ecosa_leaders')
    const next = { ...leader, id: leader.id || `leader_${Date.now()}`, regime: leader.regime || 'current' }
    const index = leaders.findIndex((item: any) => item.id === next.id)
    if (index >= 0) leaders[index] = { ...leaders[index], ...next }
    else leaders.unshift(next)
    write('ecosa_leaders', leaders)
    return next
  }
}

export async function deleteLeader(leaderId: string) {
  try {
    return await api(`/leaders/${encodeURIComponent(leaderId)}`, { method: 'DELETE' })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const leaders = read('ecosa_leaders')
    write('ecosa_leaders', leaders.filter((item: any) => item.id !== leaderId))
    return { ok: true }
  }
}

export async function getProjects() {
  try {
    return await api('/projects')
  } catch (error) {
    useLocalFallbackOrThrow(error)
    return readProjects()
  }
}

export async function saveProject(project: any) {
  try {
    const method = project.id ? 'PUT' : 'POST'
    const url = project.id ? `/projects/${encodeURIComponent(project.id)}` : '/projects'
    return await api(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(project),
    })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const projects = read('ecosa_projects')
    const next = { ...project, id: project.id || `proj_${Date.now()}`, featured: Boolean(project.featured) }
    const index = projects.findIndex((item: any) => item.id === next.id)
    if (index >= 0) projects[index] = { ...projects[index], ...next }
    else projects.unshift(next)
    write('ecosa_projects', projects)
    return next
  }
}

export async function deleteProject(projectId: string) {
  try {
    return await api(`/projects/${encodeURIComponent(projectId)}`, { method: 'DELETE' })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const projects = read('ecosa_projects')
    write('ecosa_projects', projects.filter((item: any) => item.id !== projectId))
    return { ok: true }
  }
}

// Generic helpers for local storage fallback
function read(key: string) {
  if (import.meta.env.PROD) {
    throw new Error('Local demo data is disabled in production. Verify the production API configuration.')
  }
  try {
    return JSON.parse(localStorage.getItem(key) || '[]')
  } catch {
    localStorage.removeItem(key)
    return []
  }
}
function write(key: string, val: any) {
  if (import.meta.env.PROD) {
    throw new Error('Local demo data is disabled in production. Verify the production API configuration.')
  }
  localStorage.setItem(key, JSON.stringify(val))
}

function readChapters() {
  const chapters = read(CHAPTERS_KEY)
  return chapters.length ? chapters : DEFAULT_CHAPTERS
}

function readLeaders() {
  const leaders = read('ecosa_leaders')
  return leaders.length
    ? leaders
    : [
        { id: 'l_chair', name: 'Omuteeganda Adson', role: 'Chair (Interim)', regime: 'current', bio: 'Leads the interim ECOSA executive and oversees administrative coordination.' },
        { id: 'l_secretary', name: 'Agaba Francis', role: 'Secretary (Interim)', regime: 'current', bio: 'Coordinates correspondence, records, and executive follow-up.' },
        { id: 'l_treasurer', name: 'Evas Turinawe', role: 'Treasurer (Interim)', regime: 'current', bio: 'Oversees member finances, payments, and financial reporting.' },
        { id: 'l_outreach', name: 'Benard Mugumya', role: 'Outreach Lead', regime: 'current', bio: 'Connects members, chapters, and external partners across the association.' },
      ]
}

function readProjects() {
  const projects = read('ecosa_projects')
  return projects.length
    ? projects
    : [
        { id: 'proj_sacco', title: 'ECOSA SACCO', description: 'A member-owned savings and credit cooperative helping alumni save, access loans, and build financial security together.', status: 'Ongoing', featured: true },
        { id: 'proj_insurance', title: 'ECOSA Medical Insurance', description: 'Affordable group medical cover for alumni and their families, providing access to quality healthcare when it matters most.', status: 'Ongoing', featured: true },
      ]
}

function readPosts() {
  const posts = read('ecosa_posts')
  if (posts.length) return posts
  return [
    {
      id: 'p_seed_event',
      type: 'event',
      author: 'Behangana Keneth',
      title: 'ECOSA Networking Dinner',
      content: 'You\'re invited — ECOSA Networking Dinner. Reconnect and build partnerships. The event will happen on Friday 27th November, 2026. Tickets: UGX 50,000 — register to secure your seat. Venue: SKYz Hotel Naguru.',
      media: '/sample-event1.svg',
      createdAt: new Date().toISOString(),
      comments: [],
      likes: [],
      shares: 0,
      rsvps: [],
      eventType: 'register',
      actionLabel: 'Register',
      registerUrl: '/payments?purpose=Event+Ticket&amount=50000',
    },
  ]
}

// Members
function getMembershipSequence(membershipNumber: string) {
  const match = String(membershipNumber || '').match(/^EC-(\d+)$/i)
  return match ? Number(match[1]) : null
}

function sortMembersByMembershipNumber(members: any[]) {
  return [...members].sort((first, second) => {
    const firstSequence = getMembershipSequence(first.membershipNumber)
    const secondSequence = getMembershipSequence(second.membershipNumber)
    if (firstSequence !== null && secondSequence !== null) return firstSequence - secondSequence
    if (firstSequence !== null) return -1
    if (secondSequence !== null) return 1
    return 0
  })
}

function resolvePublicMember(member: any) {
  const publicMember = { ...member }
  delete publicMember.email
  delete publicMember.isAdmin
  return resolveMemberPhotoUrl(publicMember)
}

function nextLocalMembershipNumber() {
  const storedSequence = Number(localStorage.getItem(MEMBERSHIP_SEQUENCE_KEY))
  const existingSequence = read('ecosa_members').reduce((max: number, member: any) => {
    const match = String(member.membershipNumber || '').match(/^EC-(\d+)$/i)
    return match ? Math.max(max, Number(match[1])) : max
  }, 20)
  const nextSequence = Math.max(
    20,
    Number.isSafeInteger(storedSequence) ? storedSequence : 20,
    existingSequence,
  ) + 1
  localStorage.setItem(MEMBERSHIP_SEQUENCE_KEY, String(nextSequence))
  return `EC-${String(nextSequence).padStart(3, '0')}`
}

export async function getMembers() {
  try {
    const result = await api('/members')
    if (!Array.isArray(result)) throw new Error('Invalid member response from API')
    if (import.meta.env.PROD) return sortMembersByMembershipNumber(result.map(resolvePublicMember))
    const localMembers = read('ecosa_members').filter((member: any) => member.paymentStatus === 'paid')
    if (!result.length) return sortMembersByMembershipNumber(localMembers.map(resolvePublicMember))
    if (result.length >= localMembers.length) {
      return sortMembersByMembershipNumber(result.map(resolvePublicMember))
    }

    const serverMembers = new Map(result.map((member: any) => [
      member.membershipNumber || member.id,
      member,
    ]))
    const localIds = new Set(localMembers.map((member: any) => member.membershipNumber || member.id))
    const reconciledMembers = localMembers.map((member: any) => {
      const serverMember = serverMembers.get(member.membershipNumber || member.id)
      return serverMember ? { ...serverMember, ...member, _id: serverMember._id } : member
    })
    return sortMembersByMembershipNumber([
      ...reconciledMembers,
      ...result.filter((member: any) => !localIds.has(member.membershipNumber || member.id)),
    ].map(resolvePublicMember))
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    return sortMembersByMembershipNumber(read('ecosa_members')
      .filter((member: any) => member.paymentStatus === 'paid')
      .map(resolvePublicMember))
  }
}

function resolveMemberPhotoUrl(member: any, includeUnapprovedPhoto = false) {
  const resolvedMember = { ...member }
  if (!resolvedMember.profilePhotoStatus && resolvedMember.profilePhotoUrl) {
    resolvedMember.profilePhotoStatus = 'pending'
  }
  if (!includeUnapprovedPhoto && resolvedMember.profilePhotoStatus !== 'approved') {
    delete resolvedMember.profilePhotoUrl
    delete resolvedMember.pendingProfilePhotoDataUrl
  }
  if (!resolvedMember.profilePhotoUrl || resolvedMember.profilePhotoUrl.startsWith('data:')) return resolvedMember
  const apiBase = getApiBase()
  const apiOrigin = new URL(`${apiBase.replace(/\/+$/, '')}/`, window.location.origin)
  return {
    ...resolvedMember,
    profilePhotoUrl: new URL(resolvedMember.profilePhotoUrl, apiOrigin).href,
  }
}

export async function getAllMembers() {
  try {
    const result = await api('/members?all=true')
    if (Array.isArray(result)) {
      return sortMembersByMembershipNumber(result.map((member: any) => resolveMemberPhotoUrl(member, true)))
    }
    return sortMembersByMembershipNumber(read('ecosa_members').map((member: any) => resolveMemberPhotoUrl(member, true)))
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    return sortMembersByMembershipNumber(read('ecosa_members').map((member: any) => resolveMemberPhotoUrl(member, true)))
  }
}

export async function downloadMembersReport(format: 'pdf' | 'xls' | 'doc') {
  const headers = new Headers()
  const token = localStorage.getItem(ADMIN_TOKEN_KEY)
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${getApiBase()}/members/report?format=${format}`, { headers })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.message || 'Unable to download the member report.')
  }

  const report = await response.blob()
  const url = URL.createObjectURL(report)
  const link = document.createElement('a')
  link.href = url
  link.download = `ecosa-membership-report-${new Date().toISOString().slice(0, 10)}.${format}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function saveMember(m: Member) {
  try {
    const result = await api('/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(m),
    })
    return resolveMemberPhotoUrl(result, true)
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const list = read('ecosa_members')
    const memberId = String(m.id || m._id || m.membershipNumber || '')
    const email = String(m.email || '').trim().toLowerCase()
    const existing = list.find((member: any) => (
      (memberId && [member.id, member._id, member.membershipNumber].some((id) => String(id || '') === memberId))
      || (email && String(member.email || '').trim().toLowerCase() === email)
    ))
    const localMember = {
      ...m,
      ...(email ? { email } : {}),
      membershipNumber: existing?.membershipNumber || m.membershipNumber || nextLocalMembershipNumber(),
    }
    if (m.profilePhotoDataUrl) {
      localMember.profilePhotoStatus = 'pending'
      localMember.pendingProfilePhotoDataUrl = m.profilePhotoDataUrl
      delete localMember.profilePhotoUrl
    } else {
      localMember.profilePhotoStatus = existing?.profilePhotoStatus || m.profilePhotoStatus || 'none'
      if (existing?.profilePhotoUrl) localMember.profilePhotoUrl = existing.profilePhotoUrl
      if (existing?.pendingProfilePhotoDataUrl) localMember.pendingProfilePhotoDataUrl = existing.pendingProfilePhotoDataUrl
    }
    delete localMember.profilePhotoDataUrl
    delete localMember.removeProfilePhoto
    if (existing) Object.assign(existing, localMember)
    else list.push(localMember)
    write('ecosa_members', list)
    return localMember
  }
}

export async function updateMember(
  memberId: string,
  data: { originalEmail: string; member: Partial<Member> },
) {
  try {
    const result = await api(`/members/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    return resolveMemberPhotoUrl(result, true)
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const list = read('ecosa_members')
    const originalEmail = String(data.originalEmail || '').trim().toLowerCase()
    const existing = list.find((item: any) =>
      String(item.id || item._id || item.membershipNumber || item.email) === memberId
      || (originalEmail && String(item.email || '').trim().toLowerCase() === originalEmail)
    )
    if (!existing) throw new Error('Member not found in local storage')
    const duplicate = list.find((item: any) =>
      item !== existing
      && String(item.email || '').trim().toLowerCase() === String(data.member.email || '').trim().toLowerCase()
    )
    if (duplicate) throw new Error('Another member already uses this email address')
    const { profilePhotoDataUrl, removeProfilePhoto, ...updates } = data.member
    if (updates.email) updates.email = String(updates.email).trim().toLowerCase()
    Object.assign(existing, updates)
    if (removeProfilePhoto) {
      existing.profilePhotoUrl = ''
      existing.profilePhotoStatus = 'none'
      delete existing.pendingProfilePhotoDataUrl
    } else if (profilePhotoDataUrl) {
      existing.profilePhotoStatus = 'pending'
      existing.pendingProfilePhotoDataUrl = profilePhotoDataUrl
      existing.profilePhotoUrl = ''
    }
    write('ecosa_members', list)
    return existing
  }
}

export async function updateMemberMembershipNumber(memberId: string, value: string) {
  const match = String(value || '').trim().match(/^EC-(\d+)$/i)
  const sequence = match ? Number(match[1]) : 0
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new Error('Enter a valid EC membership number, such as EC-021')
  }
  const membershipNumber = `EC-${String(sequence).padStart(3, '0')}`

  try {
    const result = await api(`/members/${encodeURIComponent(memberId)}/membership-number`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ membershipNumber }),
    })
    return resolveMemberPhotoUrl(result, true)
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const members = read('ecosa_members')
    const member = members.find((item: any) =>
      [item.id, item._id, item.membershipNumber, item.email].some((value) => String(value || '') === memberId)
    )
    if (!member) throw new Error('Member not found in local storage')
    const duplicate = members.find((item: any) =>
      item !== member && String(item.membershipNumber || '').toUpperCase() === membershipNumber
    )
    if (duplicate) throw new Error('That EC membership number is already assigned')

    member.membershipNumber = membershipNumber
    const currentSequence = Number(localStorage.getItem(MEMBERSHIP_SEQUENCE_KEY)) || 20
    localStorage.setItem(MEMBERSHIP_SEQUENCE_KEY, String(Math.max(currentSequence, sequence)))
    write('ecosa_members', members)
    return member
  }
}

export async function deleteMember(memberId: string) {
  try {
    return await api(`/members/${encodeURIComponent(memberId)}`, { method: 'DELETE' })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const members = read('ecosa_members')
    const remaining = members.filter((member: any) =>
      String(member.id || '') !== memberId
      && String(member._id || '') !== memberId
      && String(member.membershipNumber || '') !== memberId
      && String(member.email || '').toLowerCase() !== memberId.toLowerCase()
    )
    if (remaining.length === members.length) throw new Error('Member not found in local storage')
    write('ecosa_members', remaining)
    return { ok: true }
  }
}

export async function updateMemberPhotoApproval(memberId: string, approved: boolean) {
  try {
    const result = await api(`/members/${encodeURIComponent(memberId)}/profile-photo/approval`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approved }),
    })
    return resolveMemberPhotoUrl(result, true)
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const list = read('ecosa_members')
    const member = list.find((item: any) =>
      String(item.id || item._id || item.membershipNumber || item.email) === memberId
    )
    if (!member || !member.pendingProfilePhotoDataUrl) {
      throw new Error('Pending profile photo not found in local storage')
    }
    member.profilePhotoStatus = approved ? 'approved' : 'rejected'
    if (approved) {
      member.profilePhotoUrl = member.pendingProfilePhotoDataUrl
      delete member.pendingProfilePhotoDataUrl
    }
    write('ecosa_members', list)
    return member
  }
}

export async function unpublishMemberPhoto(memberId: string) {
  try {
    const result = await api(`/members/${encodeURIComponent(memberId)}/profile-photo/unpublish`, {
      method: 'PATCH',
    })
    return resolveMemberPhotoUrl(result, true)
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const list = read('ecosa_members')
    const member = list.find((item: any) =>
      String(item.id || item._id || item.membershipNumber || item.email) === memberId
    )
    if (!member || (!member.profilePhotoUrl && !member.pendingProfilePhotoDataUrl)) {
      throw new Error('Profile photo not found in local storage')
    }
    member.profilePhotoStatus = 'unpublished'
    write('ecosa_members', list)
    return member
  }
}

export async function saveEditedMemberPhoto(memberId: string, profilePhotoDataUrl: string) {
  try {
    const result = await api(`/members/${encodeURIComponent(memberId)}/profile-photo`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profilePhotoDataUrl }),
    })
    return resolveMemberPhotoUrl(result, true)
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const list = read('ecosa_members')
    const member = list.find((item: any) =>
      String(item.id || item._id || item.membershipNumber || item.email) === memberId
    )
    if (!member) throw new Error('Member not found in local storage')
    member.profilePhotoStatus = 'pending'
    member.pendingProfilePhotoDataUrl = profilePhotoDataUrl
    member.profilePhotoUrl = ''
    write('ecosa_members', list)
    return member
  }
}

export async function confirmPayment(paymentId: string, reference?: string) {
  try {
    return await api(`/payments/${encodeURIComponent(paymentId)}/confirm`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference }),
    })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const payments = read('ecosa_payments')
    const index = payments.findIndex((item: any) => String(item._id || item.id) === String(paymentId))
    if (index < 0) throw new Error('Payment not found')

    const now = new Date().toISOString()
    const updatedPayment = {
      ...payments[index],
      status: 'paid',
      paid: true,
      confirmedAt: now,
      gatewayReference: reference || payments[index].gatewayReference || `manual-${Date.now()}`,
    }
    payments[index] = updatedPayment
    write('ecosa_payments', payments)

    const members = read('ecosa_members')
    const email = String(updatedPayment.email || updatedPayment.memberEmail || updatedPayment.member?.email || '').toLowerCase()
    let member = members.find((item: any) => (item.email || '').toLowerCase() === email)
    if (!member) {
      member = {
        id: updatedPayment.memberId || updatedPayment.id || `mem_${Date.now()}`,
        name: updatedPayment.memberName || updatedPayment.member?.name || '',
        email,
        phone: updatedPayment.phone || updatedPayment.member?.phone || '',
        paymentStatus: 'paid',
        membershipNumber: nextLocalMembershipNumber(),
        registeredAt: now,
      }
      members.unshift(member)
    } else {
      member.paymentStatus = 'paid'
      member.membershipNumber = member.membershipNumber || nextLocalMembershipNumber()
      member.registeredAt = member.registeredAt || now
    }
    write('ecosa_members', members)

    return updatedPayment
  }
}

export async function recordManualPayment(payment: {
  memberEmail: string
  amount: number
  purpose: string
  method: string
  reference?: string
  paidAt: string
}) {
  return api('/payments/manual', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payment),
  })
}

export async function registerMember(m: any) {
  const memberData = {
    ...m,
    id: m.id || Date.now().toString(),
    email: String(m.email || '').trim().toLowerCase(),
    registeredAt: m.registeredAt || new Date().toISOString(),
  }
  try {
    const result = await api('/members/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(memberData),
    })
    return resolveMemberPhotoUrl(result)
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const list = read('ecosa_members')
    const existing = list.find((x: any) => String(x.email || '').trim().toLowerCase() === memberData.email)
    const localMember = {
      ...memberData,
      membershipNumber: existing?.membershipNumber || nextLocalMembershipNumber(),
    }
    if (memberData.profilePhotoDataUrl) {
      localMember.profilePhotoStatus = 'pending'
      localMember.pendingProfilePhotoDataUrl = memberData.profilePhotoDataUrl
      delete localMember.profilePhotoUrl
    } else {
      localMember.profilePhotoStatus = existing?.profilePhotoStatus || memberData.profilePhotoStatus || 'none'
      if (existing?.profilePhotoUrl) localMember.profilePhotoUrl = existing.profilePhotoUrl
      if (existing?.pendingProfilePhotoDataUrl) localMember.pendingProfilePhotoDataUrl = existing.pendingProfilePhotoDataUrl
    }
    delete localMember.profilePhotoDataUrl
    delete localMember.removeProfilePhoto
    if (existing) Object.assign(existing, localMember)
    else list.push(localMember)
    write('ecosa_members', list)
    return localMember
  }
}

export async function verifyPayment(transactionId: string, txRef: string) {
  const query = new URLSearchParams({ transaction_id: transactionId, tx_ref: txRef })
  return api(`/payments/verify?${query.toString()}`)
}
export async function getPayments() {
  try {
    const result = await api('/payments')
    if (Array.isArray(result)) return result
    return read('ecosa_payments')
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    return read('ecosa_payments')
  }
}

function resolveHeroSlide(slide: any): HeroSlide {
  const apiBase = getApiBase()
  const apiOrigin = new URL(apiBase, window.location.origin).origin
  const url = slide.imageUrl || slide.url
  if (!url) throw new Error('Hero photo has no image URL')
  return {
    id: String(slide.id || slide._id),
    name: slide.name || '',
    imageUrl: url.startsWith('data:') ? url : new URL(url, slide.source === 'builtin' ? window.location.origin : apiOrigin).href,
    uploadedAt: slide.uploadedAt,
    source: slide.source || (slide.id?.startsWith('builtin-') ? 'builtin' : 'upload'),
    active: slide.active !== false,
  }
}

function readLocalHeroSlides(): HeroSlideState {
  const slides: HeroSlide[] = read('ecosa_hero_slides').map((slide: any) => resolveHeroSlide(slide))
  return { slides: slides.filter((slide) => slide.active), managed: slides.length > 0 }
}

export async function getHeroSlides(includeInactive = false): Promise<HeroSlideState> {
  const query = includeInactive ? '?includeInactive=true' : ''
  try {
    const result = await api(`/hero-slides${query}`)
    if (!Array.isArray(result?.slides) || typeof result.managed !== 'boolean') throw new Error('Invalid hero photo response')
    return { slides: result.slides.map((slide: any) => resolveHeroSlide(slide)), managed: result.managed }
  } catch (error) {
    if (includeInactive) throw error
    useLocalFallbackOrThrow(error)
    console.error('Failed to fetch homepage hero photos; using local fallback:', error)
    return readLocalHeroSlides()
  }
}

export async function syncBuiltInHeroSlides(slides: Array<Pick<HeroSlide, 'id' | 'name' | 'imageUrl' | 'source'>>) {
  const defaults = slides.map((slide) => ({
    id: slide.id,
    name: slide.name,
    url: slide.imageUrl,
  }))
  try {
    await api('/hero-slides/defaults', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slides: defaults }),
    })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const localSlides = read('ecosa_hero_slides')
    for (const slide of slides) {
      const existing = localSlides.find((item: any) => item.id === slide.id)
      if (existing) Object.assign(existing, slide)
      else localSlides.unshift({ ...slide, active: true })
    }
    write('ecosa_hero_slides', localSlides)
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Unable to read photo'))
    reader.readAsDataURL(file)
  })
}

export async function resolveMemberPhotoPreview(member: Member, includeUnapprovedPhoto = false) {
  const resolved = resolveMemberPhotoUrl(member, includeUnapprovedPhoto)
  if (!includeUnapprovedPhoto && resolved.profilePhotoStatus !== 'approved') {
    throw new Error('This profile photo is not approved for public display')
  }
  if (resolved.profilePhotoUrl?.startsWith('data:')) return resolved.profilePhotoUrl
  if (resolved.profilePhotoUrl) return resolved.profilePhotoUrl
  if (member.profilePhotoDataUrl || member.pendingProfilePhotoDataUrl) {
    return member.profilePhotoDataUrl || member.pendingProfilePhotoDataUrl || ''
  }
  throw new Error('Profile photo is not available')
}

export async function addHeroSlide(file: File): Promise<HeroSlide> {
  try {
    const slide = await api('/hero-slides', {
      method: 'POST',
      headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) },
      body: file,
    })
    return resolveHeroSlide(slide)
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const slides = read('ecosa_hero_slides')
    const slide = {
      id: `slide_${Date.now()}`,
      name: file.name,
      imageUrl: await readFileAsDataUrl(file),
      uploadedAt: new Date().toISOString(),
      source: 'upload' as const,
      active: true,
    }
    slides.push(slide)
    write('ecosa_hero_slides', slides)
    return slide
  }
}

export async function deleteHeroSlide(slideId: string) {
  try {
    return await api(`/hero-slides/${encodeURIComponent(slideId)}`, { method: 'DELETE' })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const localSlides = read('ecosa_hero_slides')
    write('ecosa_hero_slides', localSlides
      .map((slide: any) => slide.id === slideId && slide.source === 'builtin' ? { ...slide, active: false } : slide)
      .filter((slide: any) => slide.id !== slideId || slide.source === 'builtin'))
    return { ok: true }
  }
}

export async function updateHeroSlide(slideId: string, active: boolean) {
  try {
    return await api(`/hero-slides/${encodeURIComponent(slideId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active }),
    })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    const slides = read('ecosa_hero_slides')
    const slide = slides.find((item: any) => item.id === slideId && item.source === 'builtin')
    if (!slide) throw new Error('Built-in hero photo not found in local storage')
    slide.active = active
    write('ecosa_hero_slides', slides)
    return slide
  }
}

// Posts
export async function getPosts() {
  if (isStaticAlumniUpdatesMode()) return getStaticAlumniUpdates()

  try {
    const result = await api('/posts')
    if (Array.isArray(result)) return result
    if (import.meta.env.PROD) return getStaticAlumniUpdates()
    return readPosts()
  } catch (error) {
    if (import.meta.env.PROD) return getStaticAlumniUpdates()
    if (typeof error === 'object' && error !== null && 'status' in error) throw error
    return readPosts()
  }
}
export async function addPost(post: any) {
  if (isStaticAlumniUpdatesMode()) {
    throw new Error('Alumni updates are managed in the published updates file in static mode.')
  }

  try {
    return await api('/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(post),
    })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const list = read('ecosa_posts')
    list.unshift(post)
    write('ecosa_posts', list)
    return post
  }
}

export async function deletePost(postId: string) {
  if (isStaticAlumniUpdatesMode()) {
    throw new Error('Alumni updates are managed in the published updates file in static mode.')
  }

  try {
    return await api(`/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const list = read('ecosa_posts')
    write('ecosa_posts', list.filter((post: any) => String(post.id) !== String(postId)))
    return { ok: true }
  }
}

// Initialize sample data from recent minutes if storage is empty
;(function initMockData() {
  try {
    // Set the official member roster provided by the user
    const members = [
      { id: 'EC-001', name: 'Agaba Francis', phone: '0705542551', yearOfCompletion: '2010', employment: 'Accountant' },
      { id: 'EC-002', name: 'Benard Mugumya', phone: '0777997258', yearOfCompletion: '2013', employment: 'Human Resource Management' },
      { id: 'EC-003', name: 'Harriet Kyomugisha', phone: '0773252660', yearOfCompletion: '2003', employment: 'University lecturer' },
      { id: 'EC-004', name: 'Kizito Mewbaze', phone: '0776759901', yearOfCompletion: '2003', employment: 'Teacher' },
      { id: 'EC-005', name: 'Evas Turinawe', phone: '0781883105', yearOfCompletion: '2012', employment: 'Business woman' },
      { id: 'EC-006', name: 'Henry Tumusiime', phone: '0787711153', yearOfCompletion: '2010', employment: 'Geoscientist' },
      { id: 'EC-007', name: 'Keneth Behangana', phone: '0753414058', yearOfCompletion: '2016', employment: 'Software Engineer' },
      { id: 'EC-008', name: 'Atuhe Roman', phone: '0777858893', yearOfCompletion: '2011', employment: 'Teacher' },
      { id: 'EC-009', name: 'Noel Turyasingura', phone: '0780755437', yearOfCompletion: '2015', employment: 'Education Officer' },
      { id: 'EC-010', name: 'Nyakarungi Grace', phone: '0782500206', yearOfCompletion: '2016', employment: 'Business woman' },
      { id: 'EC-011', name: 'Muhwezi Moses', phone: '0701856606', yearOfCompletion: '2015', employment: 'Graduate Teacher' },
      { id: 'EC-012', name: 'Kakuru Benard', phone: '0775610762', yearOfCompletion: '2013', employment: 'Teacher' },
      { id: 'EC-013', name: 'Arinaitwe Africano', phone: '0706182937', yearOfCompletion: '2005', employment: 'Veteran Politician' },
      { id: 'EC-014', name: 'Dorothy Asiimwe', phone: '0754901737', yearOfCompletion: '2014', employment: 'Secondary school Teacher' },
      { id: 'EC-015', name: 'Ndeeba Stephenson', phone: '0775490361', yearOfCompletion: '2010', employment: 'Soldier' },
      { id: 'EC-016', name: 'Ayebare Sperio Ssalongo', phone: '0712344182', yearOfCompletion: '2003', employment: 'Banker' },
      { id: 'EC-017', name: 'Arinda Olivia', phone: '0766780618', yearOfCompletion: '2017', employment: 'Teacher' },
      { id: 'EC-018', name: 'Joy Ninshaba', phone: '0788632603', yearOfCompletion: '2015', employment: 'Social Worker' },
      { id: 'EC-019', name: 'Musinguzi Roy Victor', phone: '0785646139', yearOfCompletion: '2022', employment: 'Accountant' },
      { id: 'EC-020', name: 'Menex Furaisha', phone: '0773868869', yearOfCompletion: '2017', employment: 'Forester' }
    ].map(m => ({
      ...m,
      membershipNumber: m.id,
      paymentStatus: 'paid',
      isAdmin: ['EC-001','EC-002'].includes(m.id),
    }))
    if (!localStorage.getItem('ecosa_members')) write('ecosa_members', members)

    // Seed payments: mark membership fee (UGX 20,000) as recorded for these members
    const now = new Date().toISOString()
    const payments = members.map(m => ({
      id: `pay_${m.membershipNumber}`,
      memberId: m.id,
      memberName: m.name,
      amount: 20000,
      currency: 'UGX',
      method: 'bank',
      reference: 'Centenary A/C 3100111822 (ECOSA)',
      paid: true,
      at: now
    }))
    if (!localStorage.getItem('ecosa_payments')) write('ecosa_payments', payments)

    // Add Centenary bank account as a resource
    const bankText = `Centenary Bank\nAccount Name: ECOSA\nAccount Number: 3100111822\nPlease use your membership name as reference.`
    const bankRes = {
      id: 'res_centenary_1',
      name: 'Centenary Bank Account - ECOSA',
      filename: 'centenary-account.txt',
      mime: 'text/plain',
      type: 'bank',
      content: 'data:text/plain;charset=utf-8,' + encodeURIComponent(bankText),
      uploadedAt: now,
      uploadedBy: 'Agaba Francis'
    }
    if (!localStorage.getItem('ecosa_resources')) write('ecosa_resources', [bankRes])

    // Single canonical post by Behangana Keneth
    const posts = [
      {
        id: `p_${Date.now()}_1`,
        type: 'event',
        author: 'Behangana Keneth',
        title: 'ECOSA Networking Dinner',
        content: 'You\'re invited — ECOSA Networking Dinner. Reconnect and build partnerships. The event will happen on Friday 27th November, 2026. Tickets: UGX 50,000 — register to secure your seat. Venue: SKYz Hotel Naguru.',
        media: '/sample-event1.svg',
        createdAt: now,
        comments: [],
        likes: [],
        shares: 0,
        rsvps: [],
        eventType: 'register',
        actionLabel: 'Register',
        registerUrl: '/payments?purpose=Event+Ticket&amount=50000'
      }
    ]
    if (!localStorage.getItem('ecosa_posts')) write('ecosa_posts', posts)

    if (!localStorage.getItem('ecosa_leaders')) {
      const leaders = [
        { id: 'l_chair', name: 'Omuteeganda Adson', role: 'Chair (Interim)', regime: 'interim' },
        { id: 'l_secretary', name: 'Agaba Francis', role: 'Secretary (Interim)', regime: 'interim' },
        { id: 'l_treasurer', name: 'Evas Turinawe', role: 'Treasurer (Interim)', regime: 'interim' },
        { id: 'l_outreach', name: 'Benard Mugumya', role: 'Outreach Lead', regime: 'interim' }
      ]
      write('ecosa_leaders', leaders)
    }

    if (!localStorage.getItem(CHAPTERS_KEY)) {
      write(CHAPTERS_KEY, DEFAULT_CHAPTERS)
    }
  } catch (e) {
    // ignore localStorage errors in non-browser environments
    // console.warn('initMockData failed', e)
  }
})()

// Resources (documents/files)
export async function getResources() {
  try {
    return await api('/resources')
  } catch (error) {
    useLocalFallbackOrThrow(error)
    return read('ecosa_resources')
  }
}

export async function addResource(resource: any) {
  try {
    return await api('/resources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(resource),
    })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const list = read('ecosa_resources')
    list.unshift(resource)
    write('ecosa_resources', list)
    return resource
  }
}

export async function deleteResource(resourceId: string) {
  try {
    return await api(`/resources/${encodeURIComponent(resourceId)}`, { method: 'DELETE' })
  } catch (error) {
    useLocalFallbackOrThrow(error)
    const list = read('ecosa_resources')
    const out = list.filter((r: any) => r.id !== resourceId)
    write('ecosa_resources', out)
    return { ok: true }
  }
}
