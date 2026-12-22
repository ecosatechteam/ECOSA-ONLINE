const express = require('express')
const router = express.Router()
const PDFDocument = require('pdfkit')
const Member = require('../models/Member')
const DeletedRosterMember = require('../models/DeletedRosterMember')
const MembershipNumberOverride = require('../models/MembershipNumberOverride')
const {
  upsertMember,
  listMembers,
  removeMember,
  addDeletedRosterMember,
  listDeletedRosterMembers,
  getRosterMembershipNumberOverride,
  getRosterMembershipNumberOverrideByNumber,
  setRosterMembershipNumberOverride,
  removeRosterMembershipNumberOverride,
  isDbConnected,
} = require('../utils/store')
const { generateMembershipNumber, advanceMembershipSequence } = require('../utils/membershipNumbers')
const authMiddleware = require('../middleware/auth')

const defaultMembers = [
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
].map((member) => ({
  ...member,
  membershipNumber: member.id,
  paymentStatus: 'paid',
  isAdmin: ['EC-001', 'EC-002'].includes(member.id)
}))

const officialRosterVersion = '2026-2027'
let officialRosterSync

const allowedProfilePhotoTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const maxProfilePhotoBytes = 10 * 1024 * 1024

function hasValidProfilePhotoSignature(mime, content) {
  if (mime === 'image/jpeg') return content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff
  if (mime === 'image/png') return content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (mime === 'image/webp') return content.toString('ascii', 0, 4) === 'RIFF' && content.toString('ascii', 8, 12) === 'WEBP'
  if (mime === 'image/avif') return content.toString('ascii', 4, 8) === 'ftyp' && /avif|avis/.test(content.toString('ascii', 8, 32))
  return false
}

function parseProfilePhoto(dataUrl) {
  if (dataUrl === undefined || dataUrl === null || dataUrl === '') return { photo: null }
  if (typeof dataUrl !== 'string' || dataUrl.length > Math.ceil(maxProfilePhotoBytes * 4 / 3) + 128) {
    return { error: 'Profile photo must be 10 MB or smaller' }
  }

  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|avif));base64,([A-Za-z0-9+/]+={0,2})$/)
  if (!match || !allowedProfilePhotoTypes.has(match[1])) {
    return { error: 'Upload a JPEG, PNG, WebP, or AVIF profile photo' }
  }

  const content = Buffer.from(match[2], 'base64')
  if (
    !content.length
    || content.length > maxProfilePhotoBytes
    || content.toString('base64') !== match[2]
    || !hasValidProfilePhotoSignature(match[1], content)
  ) {
    return { error: 'Invalid profile photo file' }
  }

  return { photo: { mime: match[1], content } }
}

function getYearOfCompletion(yearsAtECI) {
  const match = String(yearsAtECI || '').trim().match(/^(\d{4})(?:-(\d{4}))?$/)
  return match?.[2] || match?.[1] || ''
}

function normalizeExternalLink(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  if (raw.length > 2048) return null

  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) return null
    return url.toString()
  } catch {
    return null
  }
}

function parseBusinessDetails(source) {
  if (source.hasBusiness !== true) {
    return { value: { businessWebsite: '', socialMediaLinks: [], businessWhatsApp: '' } }
  }

  const rawBusinessWebsites = Array.isArray(source.businessWebsite)
    ? source.businessWebsite
    : typeof source.businessWebsite === 'string'
      ? source.businessWebsite.split(/\r?\n/)
      : source.businessWebsite
        ? [source.businessWebsite]
        : []
  const businessWebsites = rawBusinessWebsites
    .map((website) => normalizeExternalLink(website))
    .filter((website) => website !== '')
  if (businessWebsites.some((website) => website === null)) {
    return { error: 'Enter valid business website URLs, one per line' }
  }

  const rawSocialLinks = Array.isArray(source.socialMediaLinks)
    ? source.socialMediaLinks
    : typeof source.socialMediaLinks === 'string'
      ? source.socialMediaLinks.split(/\r?\n/)
      : []
  const socialLinks = rawSocialLinks.map((link) => normalizeExternalLink(link)).filter((link) => link !== '')
  if (rawSocialLinks.length > 10 || socialLinks.some((link) => link === null)) {
    return { error: 'Provide up to 10 valid social media links' }
  }

  const businessWhatsApp = String(source.businessWhatsApp || '').trim()
  if (businessWhatsApp && !/^\+[1-9]\d{7,14}$/.test(businessWhatsApp)) {
    return { error: 'Enter a valid WhatsApp number with its country calling code' }
  }

  return { value: { businessWebsite: businessWebsites.join('\n'), socialMediaLinks: socialLinks, businessWhatsApp } }
}

function publicMember(member, includeAdminFields = false) {
  const result = member.toObject ? member.toObject() : { ...member }
  if (!result.id && result._id) result.id = String(result._id)
  if (!result.yearOfCompletion) result.yearOfCompletion = getYearOfCompletion(result.yearsAtECI)
  const hasPhoto = Boolean(result.profilePhotoMime)
  let photoStatus = result.profilePhotoStatus || 'none'
  const photoId = result.membershipNumber || result.id || result._id
  if (hasPhoto && photoStatus === 'none') photoStatus = 'pending'
  delete result.profilePhotoData
  delete result.profilePhotoMime
  delete result.profilePhotoDataUrl
  delete result.removeProfilePhoto
  delete result.officialRosterId
  if (!includeAdminFields) {
    delete result.email
    delete result.isAdmin
  }
  if (includeAdminFields || photoStatus === 'approved') result.profilePhotoStatus = photoStatus
  else delete result.profilePhotoStatus
  if (hasPhoto && photoId && (photoStatus === 'approved' || includeAdminFields)) {
    result.profilePhotoUrl = `/api/members/${encodeURIComponent(String(photoId))}/profile-photo`
  } else {
    delete result.profilePhotoUrl
  }
  return result
}

function applyProfilePhoto(member, photo) {
  if (!photo) return
  member.profilePhotoData = photo.content
  member.profilePhotoMime = photo.mime
  member.profilePhotoStatus = 'pending'
}

function findMemberByProfilePhotoId(id) {
  if (isDbConnected()) {
    if (/^[a-f\d]{24}$/i.test(id)) {
      return Member.findById(id).select('+profilePhotoData +profilePhotoMime')
    }
    return Member.findOne({ membershipNumber: id }).select('+profilePhotoData +profilePhotoMime')
  }
  return Promise.resolve(listMembers().find((member) =>
    String(member.id || '') === id
    || String(member._id || '') === id
    || String(member.membershipNumber || '') === id
  ) || null)
}

function shouldSyncOfficialRosterMember(member, version = officialRosterVersion) {
  return Boolean(member?.officialRosterVersion) && member.officialRosterVersion !== version
}

function getStoredMemberIdentifiers(members) {
  return new Set(members.flatMap((member) =>
    [member.id, member._id, member.membershipNumber, member.officialRosterId]
      .filter(Boolean)
      .map(String)
  ))
}

function normalizeMembershipNumber(value) {
  const match = String(value || '').trim().match(/^EC-(\d+)$/i)
  if (!match) return null
  const sequence = Number(match[1])
  if (!Number.isSafeInteger(sequence) || sequence < 1) return null
  return `EC-${String(sequence).padStart(3, '0')}`
}

function syncOfficialRosterMembers() {
  if (!isDbConnected()) return Promise.resolve()
  if (!officialRosterSync) {
    officialRosterSync = Promise.all(defaultMembers.map(async (rosterMember) => {
      const member = await Member.findOne({ membershipNumber: rosterMember.id }).select('+officialRosterVersion')
      if (!member || !shouldSyncOfficialRosterMember(member)) return
      Object.assign(member, {
        name: rosterMember.name,
        phone: rosterMember.phone,
        yearOfCompletion: rosterMember.yearOfCompletion,
        employment: rosterMember.employment,
        membershipNumber: rosterMember.membershipNumber,
        paymentStatus: rosterMember.paymentStatus,
        officialRosterVersion,
      })
      await member.save()
    })).catch((error) => {
      officialRosterSync = null
      throw error
    })
  }
  return officialRosterSync
}

router.get('/:id/profile-photo', async (req, res) => {
  try {
    const member = await findMemberByProfilePhotoId(String(req.params.id || ''))
    if (!member || !member.profilePhotoMime || !member.profilePhotoData) {
      return res.status(404).json({ message: 'Profile photo not found' })
    }
    const sendPhoto = () => {
      const content = Buffer.isBuffer(member.profilePhotoData)
        ? member.profilePhotoData
        : Buffer.from(String(member.profilePhotoData), 'base64')
      res.type(member.profilePhotoMime).set('Cache-Control', 'no-cache').send(content)
    }
    if (member.profilePhotoStatus !== 'approved') {
      return authMiddleware(req, res, sendPhoto)
    }
    sendPhoto()
  } catch (err) {
    res.status(500).json({ message: 'Failed to load profile photo' })
  }
})

function seedMembers(deletedRosterMembers = []) {
  if (listMembers().length === 0) {
    defaultMembers
      .filter((member) => !deletedRosterMembers.includes(member.id))
      .forEach((member) => upsertMember(member))
  }
}

function getMembershipSequence(member) {
  const match = String(member.membershipNumber || '').match(/^EC-(\d+)$/i)
  if (!match) return null
  const sequence = Number(match[1])
  return Number.isSafeInteger(sequence) ? sequence : null
}

function compareMembershipNumbers(first, second) {
  const firstSequence = getMembershipSequence(first)
  const secondSequence = getMembershipSequence(second)
  if (firstSequence !== null && secondSequence !== null) return firstSequence - secondSequence
  if (firstSequence !== null) return -1
  if (secondSequence !== null) return 1
  return String(first.membershipNumber || '').localeCompare(String(second.membershipNumber || ''))
}

const memberReportColumns = [
  ['Membership Number', (member) => member.membershipNumber || member.id || member._id],
  ['Name', (member) => member.name],
  ['Email', (member) => member.email],
  ['Phone', (member) => member.phone],
  ['Gender', (member) => member.gender],
  ['Chapter', (member) => member.chapter],
  ['Years at ECI', (member) => member.yearsAtECI],
  ['Year of Completion', (member) => member.yearOfCompletion || getYearOfCompletion(member.yearsAtECI)],
  ['Profession/Career', (member) => member.employment],
  ['Has Business', (member) => member.hasBusiness ? 'Yes' : 'No'],
  ['Business Name', (member) => member.businessName],
  ['Business Description', (member) => member.businessDescription],
  ['Business Website', (member) => member.businessWebsite],
  ['Social Media Links', (member) => Array.isArray(member.socialMediaLinks) ? member.socialMediaLinks.join(' | ') : member.socialMediaLinks],
  ['Business WhatsApp', (member) => member.businessWhatsApp],
  ['Payment Status', (member) => member.paymentStatus],
  ['Profile Photo Status', (member) => member.profilePhotoStatus],
  ['Registered At', (member) => member.registeredAt || member.createdAt],
  ['Last Updated', (member) => member.updatedAt],
  ['Payment Confirmed At', (member) => member.confirmedAt],
]

function reportValue(value) {
  if (value === undefined || value === null || value === '') return ''
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString()
  return String(value)
}

function escapeXml(value) {
  return reportValue(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function escapeHtml(value) {
  return reportValue(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function createReportRows(members) {
  return members.map((member) => {
    const record = member.toObject ? member.toObject() : member
    return memberReportColumns.map(([, getValue]) => reportValue(getValue(record)))
  })
}

function sendSpreadsheetReport(res, rows, generatedAt) {
  const headers = memberReportColumns.map(([label]) => label)
  const xmlRows = [headers, ...rows].map((row) =>
    `<Row>${row.map((value) => `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`).join('')}</Row>`
  ).join('')
  const content = `<?xml version="1.0" encoding="UTF-8"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Members"><Table>${xmlRows}</Table></Worksheet></Workbook>`
  res.type('application/vnd.ms-excel; charset=utf-8')
    .set('Content-Disposition', `attachment; filename="ecosa-membership-report-${generatedAt}.xls"`)
    .set('Cache-Control', 'no-store')
    .send(content)
}

function sendWordReport(res, rows, generatedAt) {
  const headers = memberReportColumns.map(([label]) => label)
  const tableRows = [headers, ...rows].map((row, rowIndex) =>
    `<tr>${row.map((value) => rowIndex === 0
      ? `<th>${escapeHtml(value)}</th>`
      : `<td>${escapeHtml(value)}</td>`).join('')}</tr>`
  ).join('')
  const content = `<!doctype html><html><head><meta charset="utf-8"><title>ECOSA Membership Database Report</title><style>body{font-family:Arial,sans-serif}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:5px;text-align:left;vertical-align:top}th{background:#eee}</style></head><body><h1>ECOSA Membership Database Report</h1><p>Generated ${escapeHtml(generatedAt)}. Confidential member information - handle securely.</p><table>${tableRows}</table></body></html>`
  res.type('application/msword; charset=utf-8')
    .set('Content-Disposition', `attachment; filename="ecosa-membership-report-${generatedAt}.doc"`)
    .set('Cache-Control', 'no-store')
    .send(content)
}

function sendPdfReport(res, rows, generatedAt) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 })
  res.type('application/pdf')
    .set('Content-Disposition', `attachment; filename="ecosa-membership-report-${generatedAt}.pdf"`)
    .set('Cache-Control', 'no-store')
  doc.on('error', (error) => {
    console.error('Failed to generate member report PDF:', error)
    if (res.headersSent) res.destroy(error)
    else res.status(500).json({ message: 'Failed to generate member report' })
  })
  doc.pipe(res)
  doc.font('Helvetica-Bold').fontSize(18).text('ECOSA Membership Database Report')
  doc.moveDown(0.3)
  doc.font('Helvetica').fontSize(9).text(`Generated ${generatedAt} | ${rows.length} members | Confidential member information - handle securely.`)
  doc.moveDown()

  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right
  for (const row of rows) {
    const memberNumber = row[0] || 'No membership number'
    const name = row[1] || 'Unnamed member'
    const details = memberReportColumns.slice(2).map(([label], index) =>
      `${label}: ${row[index + 2] || 'Not provided'}`
    ).join(' | ')
    const detailHeight = doc.heightOfString(details, { width, font: 'Helvetica', fontSize: 8 })
    if (doc.y + 24 + detailHeight > doc.page.height - doc.page.margins.bottom) doc.addPage()
    doc.font('Helvetica-Bold').fontSize(9).text(`${memberNumber} - ${name}`)
    doc.font('Helvetica').fontSize(8).text(details, { width })
    doc.moveDown(0.6)
  }
  doc.end()
}

router.get('/report', authMiddleware, async (req, res) => {
  try {
    const format = String(req.query.format || '').toLowerCase()
    if (!['pdf', 'xls', 'doc'].includes(format)) {
      return res.status(400).json({ message: 'Choose pdf, xls, or doc as the report format' })
    }

    const deletedRosterMembers = isDbConnected()
      ? await DeletedRosterMember.distinct('membershipNumber')
      : listDeletedRosterMembers()
    seedMembers(deletedRosterMembers)
    await syncOfficialRosterMembers()

    const storedMembers = isDbConnected()
      ? (await Member.find({}).sort({ createdAt: -1 }).lean())
      : listMembers().slice()
    const overrides = isDbConnected()
      ? await MembershipNumberOverride.find({}).lean()
      : []
    const overrideMap = new Map(overrides.map((override) => [override._id, override.membershipNumber]))
    if (!isDbConnected()) {
      for (const rosterMember of defaultMembers) {
        const override = getRosterMembershipNumberOverride(rosterMember.id)
        if (override) overrideMap.set(rosterMember.id, override.membershipNumber)
      }
    }
    const storedIds = getStoredMemberIdentifiers(storedMembers)
    const rosterMembers = defaultMembers
      .filter((member) => !storedIds.has(member.id) && !deletedRosterMembers.includes(member.id))
      .map((member) => ({
        ...member,
        membershipNumber: overrideMap.get(member.id) || member.membershipNumber,
      }))
    const members = [...storedMembers, ...rosterMembers].sort(compareMembershipNumbers)
    const rows = createReportRows(members)
    const generatedAt = new Date().toISOString().slice(0, 10)

    if (format === 'xls') return sendSpreadsheetReport(res, rows, generatedAt)
    if (format === 'doc') return sendWordReport(res, rows, generatedAt)
    sendPdfReport(res, rows, generatedAt)
  } catch (error) {
    console.error('Failed to generate member report:', error)
    if (!res.headersSent) res.status(500).json({ message: 'Failed to generate member report' })
  }
})

router.get('/', (req, res, next) => {
  if (req.query.all === 'true') return authMiddleware(req, res, next)
  next()
}, async (req, res) => {
  try {
    const deletedRosterMembers = isDbConnected()
      ? await DeletedRosterMember.distinct('membershipNumber')
      : listDeletedRosterMembers()
    seedMembers(deletedRosterMembers)
    await syncOfficialRosterMembers()
    const allMembersRequested = req.query.all === 'true'
    const rosterIds = defaultMembers.map((member) => member.id)
    const databaseMembers = isDbConnected()
      ? await Member.find(allMembersRequested ? {} : { paymentStatus: 'paid' })
        .select('+profilePhotoMime')
        .sort({ createdAt: -1 })
      : []
    const storedMembers = isDbConnected()
      ? databaseMembers.map((member) => (member.toObject ? member.toObject() : member))
      : allMembersRequested
        ? listMembers()
        : listMembers().filter((member) => member.paymentStatus === 'paid')
    const databaseRosterMembers = isDbConnected() && !allMembersRequested
      ? await Member.find({
        $or: [
          { membershipNumber: { $in: rosterIds } },
          { officialRosterId: { $in: rosterIds } },
        ],
      }).select('membershipNumber officialRosterId')
      : []
    const storedIds = getStoredMemberIdentifiers([
      ...storedMembers,
      ...databaseRosterMembers.map((member) => member.toObject ? member.toObject() : member),
      ...(!isDbConnected() ? listMembers() : []),
    ])
    const overrides = isDbConnected()
      ? await MembershipNumberOverride.find({}).lean()
      : []
    const overrideMap = new Map(overrides.map((override) => [override._id, override.membershipNumber]))
    if (!isDbConnected()) {
      for (const rosterMember of defaultMembers) {
        const override = getRosterMembershipNumberOverride(rosterMember.id)
        if (override) overrideMap.set(rosterMember.id, override.membershipNumber)
      }
    }
    const rosterMembers = defaultMembers
      .filter((member) => !storedIds.has(member.id) && !deletedRosterMembers.includes(member.id))
      .map((member) => ({
        ...member,
        membershipNumber: overrideMap.get(member.id) || member.membershipNumber,
      }))
    const result = [...storedMembers, ...rosterMembers]
      .map((member) => publicMember(member, allMembersRequested))
      .sort(compareMembershipNumbers)
    res.json(result)
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch members' })
  }
})

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const memberId = String(req.params.id || '')
    let member = null
    if (isDbConnected()) {
      if (/^[a-f\d]{24}$/i.test(memberId)) member = await Member.findById(memberId)
      if (!member) member = await Member.findOne({ membershipNumber: memberId })
      if (!member && memberId.includes('@')) member = await Member.findOne({ email: memberId.toLowerCase() })
    } else {
      member = listMembers().find((item) =>
        String(item.id || '') === memberId
        || String(item._id || '') === memberId
        || String(item.membershipNumber || '') === memberId
        || String(item.email || '').toLowerCase() === memberId.toLowerCase()
      ) || null
    }

    const override = isDbConnected()
      ? await MembershipNumberOverride.findOne({ membershipNumber: memberId }).lean()
      : null
    const rosterMember = defaultMembers.find((item) =>
      item.id === memberId
      || item.id === String(member?.officialRosterId || '')
      || item.id === String(member?.membershipNumber || '')
      || item.id === override?._id
      || item.id === getRosterMembershipNumberOverrideByNumber(memberId)
    )
    if (!member && !rosterMember) return res.status(404).json({ message: 'Member not found' })

    if (rosterMember) {
      if (isDbConnected()) {
        await DeletedRosterMember.updateOne(
          { membershipNumber: rosterMember.id },
          { $setOnInsert: { membershipNumber: rosterMember.id } },
          { upsert: true }
        )
      } else {
        addDeletedRosterMember(rosterMember.id)
      }
      if (isDbConnected()) {
        await MembershipNumberOverride.deleteOne({ _id: rosterMember.id })
      } else {
        removeRosterMembershipNumberOverride(rosterMember.id)
      }
    }

    if (isDbConnected() && member) {
      await Member.findByIdAndDelete(member._id)
    } else {
      removeMember(memberId)
    }

    return res.json({ ok: true })
  } catch (err) {
    return res.status(500).json({ message: 'Failed to delete member' })
  }
})

router.patch('/:id/membership-number', authMiddleware, async (req, res) => {
  try {
    const memberId = String(req.params.id || '')
    const membershipNumber = normalizeMembershipNumber(req.body?.membershipNumber)
    if (!membershipNumber) {
      return res.status(400).json({ message: 'Enter a valid EC membership number, such as EC-021' })
    }

    let member = null
    let override = null
    if (isDbConnected()) {
      if (/^[a-f\d]{24}$/i.test(memberId)) member = await Member.findById(memberId)
      if (!member) member = await Member.findOne({ membershipNumber: memberId })
      if (!member) member = await Member.findOne({ officialRosterId: memberId })
      override = await MembershipNumberOverride.findOne({
        $or: [{ _id: memberId }, { membershipNumber: memberId }],
      })
    } else {
      member = listMembers().find((item) =>
        [item.id, item._id, item.membershipNumber, item.email].some((value) => String(value || '') === memberId)
      ) || null
      const rosterId = getRosterMembershipNumberOverrideByNumber(memberId)
      override = getRosterMembershipNumberOverride(rosterId || memberId)
    }

    const rosterMember = defaultMembers.find((item) =>
      item.id === memberId
      || item.id === String(member?.officialRosterId || '')
      || item.id === String(member?.membershipNumber || '')
      || item.id === String(override?._id || override?.rosterMemberId || '')
    )
    if (!member && !rosterMember) return res.status(404).json({ message: 'Member not found' })

    if (isDbConnected()) {
      const conflictingMember = await Member.findOne({ membershipNumber })
      if (conflictingMember && (!member || String(conflictingMember._id) !== String(member._id))) {
        return res.status(409).json({ message: 'That EC membership number is already assigned' })
      }
      const rosterOverrides = await MembershipNumberOverride.find({}).lean()
      const rosterNumberOwner = defaultMembers.find((item) => {
        const assignedNumber = rosterOverrides.find((entry) => entry._id === item.id)?.membershipNumber || item.id
        return assignedNumber === membershipNumber && item.id !== rosterMember?.id
      })
      if (rosterNumberOwner) {
        return res.status(409).json({ message: 'That EC membership number is already assigned' })
      }
      const conflictingOverride = rosterOverrides.find((item) => item.membershipNumber === membershipNumber)
      if (conflictingOverride && (!rosterMember || conflictingOverride._id !== rosterMember.id)) {
        return res.status(409).json({ message: 'That EC membership number is already assigned' })
      }

      if (member) {
        member.membershipNumber = membershipNumber
        if (rosterMember) member.officialRosterId = rosterMember.id
        await member.save()
        if (rosterMember) await MembershipNumberOverride.deleteOne({ _id: rosterMember.id })
        await advanceMembershipSequence(membershipNumber)
        return res.json(publicMember(member, true))
      }

      await MembershipNumberOverride.updateOne(
        { _id: rosterMember.id },
        { $set: { membershipNumber, updatedAt: new Date() } },
        { upsert: true }
      )
      await advanceMembershipSequence(membershipNumber)
      return res.json({ ...rosterMember, membershipNumber })
    }

    const duplicate = listMembers().find((item) =>
      item !== member && String(item.membershipNumber || '').toUpperCase() === membershipNumber
    )
    const duplicateOverride = getRosterMembershipNumberOverrideByNumber(membershipNumber)
    const rosterNumberOwner = defaultMembers.find((item) => {
      const assignedNumber = getRosterMembershipNumberOverride(item.id)?.membershipNumber || item.id
      return assignedNumber === membershipNumber && item.id !== rosterMember?.id
    })
    if (
      duplicate
      || rosterNumberOwner
      || (duplicateOverride && (!rosterMember || duplicateOverride !== rosterMember.id))
    ) {
      return res.status(409).json({ message: 'That EC membership number is already assigned' })
    }

    if (member) {
      member.membershipNumber = membershipNumber
      if (rosterMember) member.officialRosterId = rosterMember.id
      return res.json(publicMember(upsertMember(member), true))
    }

    setRosterMembershipNumberOverride(rosterMember.id, membershipNumber)
    return res.json({ ...rosterMember, membershipNumber })
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'That EC membership number is already assigned' })
    }
    return res.status(500).json({ message: 'Failed to update EC membership number' })
  }
})

router.post('/register', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const email = String(body.email || '').trim().toLowerCase()
    const name = String(body.name || '').trim()
    const chapter = String(body.chapter || '').trim()
    if (!name || name.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !chapter || chapter.length > 100) {
      return res.status(400).json({ message: 'Provide a valid name, email, and chapter' })
    }

    const { photo, error } = parseProfilePhoto(body.profilePhotoDataUrl)
    if (error) return res.status(400).json({ message: error })
    const { value: businessDetails, error: businessDetailsError } = parseBusinessDetails(body)
    if (businessDetailsError) return res.status(400).json({ message: businessDetailsError })

    const existing = isDbConnected()
      ? await Member.findOne({ email }).select('+profilePhotoMime')
      : listMembers().find((member) => String(member.email || '').toLowerCase() === email)
    if (existing) return res.status(409).json({ message: 'A member with this email is already registered' })

    const yearsAtECI = String(body.yearsAtECI || '').trim().slice(0, 40)
    const memberData = {
      name,
      email,
      phone: String(body.phone || '').trim().slice(0, 32),
      gender: String(body.gender || '').trim().slice(0, 64),
      chapter,
      yearsAtECI,
      yearOfCompletion: getYearOfCompletion(yearsAtECI),
      employment: String(body.employment || '').trim().slice(0, 160),
      hasBusiness: body.hasBusiness === true,
      businessName: body.hasBusiness === true ? String(body.businessName || '').trim().slice(0, 160) : '',
      businessDescription: body.hasBusiness === true ? String(body.businessDescription || '').trim().slice(0, 1000) : '',
      ...businessDetails,
      membershipNumber: await generateMembershipNumber(),
      paymentStatus: 'pending',
    }
    const member = new Member(memberData)
    if (photo) applyProfilePhoto(member, photo)
    if (!isDbConnected()) {
      const localMember = {
        ...memberData,
        ...(photo ? { profilePhotoData: photo.content.toString('base64'), profilePhotoMime: photo.mime } : {}),
        _id: req.body.id || Date.now().toString(),
      }
      return res.status(201).json(publicMember(upsertMember(localMember)))
    }
    try {
      await member.save()
    } catch (err) {
      if (process.env.NODE_ENV === 'production') throw err
      const localMember = {
        ...memberData,
        ...(photo ? { profilePhotoData: photo.content.toString('base64'), profilePhotoMime: photo.mime } : {}),
        _id: req.body.id || Date.now().toString(),
      }
      return res.status(201).json(publicMember(upsertMember(localMember)))
    }
    res.status(201).json(publicMember(member))
  } catch (err) {
    res.status(500).json({ message: 'Failed to create member' })
  }
})

router.post('/', authMiddleware, async (req, res) => {
  try {
    const body = req.body || {}
    const email = String(body.email || '').trim().toLowerCase()
    const memberId = String(body.id || body._id || body.membershipNumber || '').trim()
    const { photo, error } = parseProfilePhoto(body.profilePhotoDataUrl)
    if (error) return res.status(400).json({ message: error })
    const { value: businessDetails, error: businessDetailsError } = parseBusinessDetails(body)
    if (businessDetailsError) return res.status(400).json({ message: businessDetailsError })

    let existing = null
    if (isDbConnected()) {
      if (/^[a-f\d]{24}$/i.test(memberId)) {
        existing = await Member.findById(memberId).select('+profilePhotoMime')
      }
      if (!existing && memberId) {
        existing = await Member.findOne({ membershipNumber: memberId }).select('+profilePhotoMime')
      }
      if (!existing && email) {
        existing = await Member.findOne({ email }).select('+profilePhotoMime')
      }
    } else {
      existing = listMembers().find((member) => (
        (memberId && [member.id, member._id, member.membershipNumber].some((id) => String(id || '') === memberId))
        || (email && String(member.email || '').trim().toLowerCase() === email)
      )) || null
    }
    if (existing) {
      const memberData = { ...body, ...businessDetails, ...(email ? { email } : {}) }
      const yearOfCompletion = getYearOfCompletion(memberData.yearsAtECI)
      if (yearOfCompletion) memberData.yearOfCompletion = yearOfCompletion
      delete memberData.profilePhotoDataUrl
      delete memberData.id
      delete memberData._id
      delete memberData.membershipNumber
      if (!existing.membershipNumber) existing.membershipNumber = await generateMembershipNumber()
      Object.assign(existing, memberData)
      if (photo) applyProfilePhoto(existing, photo)
      if (isDbConnected()) await existing.save()
      else upsertMember(existing)
      return res.json(publicMember(existing, true))
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Provide a valid email address for the member' })
    }

    const memberData = { ...body, ...businessDetails, email }
    const yearOfCompletion = getYearOfCompletion(memberData.yearsAtECI)
    if (yearOfCompletion) memberData.yearOfCompletion = yearOfCompletion
    delete memberData.profilePhotoDataUrl
    delete memberData.id
    delete memberData._id
    delete memberData.membershipNumber
    memberData.membershipNumber = await generateMembershipNumber()
    const member = new Member(memberData)
    if (photo) applyProfilePhoto(member, photo)
    if (!isDbConnected()) {
      const localMember = {
        ...memberData,
        ...(photo ? { profilePhotoData: photo.content.toString('base64'), profilePhotoMime: photo.mime } : {}),
        _id: memberId || Date.now().toString(),
      }
      return res.status(201).json(publicMember(upsertMember(localMember), true))
    }
    await member.save()
    res.status(201).json(publicMember(member, true))
  } catch (err) {
    res.status(500).json({ message: 'Failed to update member' })
  }
})

router.patch('/:id/profile-photo/approval', authMiddleware, async (req, res) => {
  try {
    if (typeof req.body?.approved !== 'boolean') {
      return res.status(400).json({ message: 'Provide an approved boolean value' })
    }

    const member = await findMemberByProfilePhotoId(String(req.params.id || ''))
    if (!member || !member.profilePhotoMime || !member.profilePhotoData) {
      return res.status(404).json({ message: 'Profile photo not found' })
    }
    member.profilePhotoStatus = req.body.approved ? 'approved' : 'rejected'
    if (isDbConnected()) await member.save()
    else upsertMember(member)
    return res.json(publicMember(member, true))
  } catch (err) {
    res.status(500).json({ message: 'Failed to update profile photo approval' })
  }
})

router.patch('/:id/profile-photo/unpublish', authMiddleware, async (req, res) => {
  try {
    const member = await findMemberByProfilePhotoId(String(req.params.id || ''))
    if (!member || !member.profilePhotoMime || !member.profilePhotoData) {
      return res.status(404).json({ message: 'Profile photo not found' })
    }
    member.profilePhotoStatus = 'unpublished'
    if (isDbConnected()) await member.save()
    else upsertMember(member)
    return res.json(publicMember(member, true))
  } catch (err) {
    res.status(500).json({ message: 'Failed to unpublish profile photo' })
  }
})

router.patch('/:id/profile-photo', authMiddleware, async (req, res) => {
  try {
    const { photo, error } = parseProfilePhoto(req.body?.profilePhotoDataUrl)
    if (error) return res.status(400).json({ message: error })
    if (!photo) return res.status(400).json({ message: 'Provide an edited profile photo' })

    const member = await findMemberByProfilePhotoId(String(req.params.id || ''))
    if (!member) return res.status(404).json({ message: 'Member not found' })

    applyProfilePhoto(member, photo)
    if (isDbConnected()) await member.save()
    else {
      member.profilePhotoData = photo.content.toString('base64')
      upsertMember(member)
    }
    return res.json(publicMember(member, true))
  } catch (err) {
    res.status(500).json({ message: 'Failed to save edited profile photo' })
  }
})

router.patch('/:id', authMiddleware, async (req, res) => {
  try {
    const memberId = String(req.params.id || '')
    const originalEmail = String(req.body?.originalEmail || '').trim().toLowerCase()
    const updates = req.body?.member || {}
    const { photo, error } = parseProfilePhoto(updates.profilePhotoDataUrl)
    if (error) return res.status(400).json({ message: error })
    const { value: businessDetails, error: businessDetailsError } = parseBusinessDetails(updates)
    if (businessDetailsError) return res.status(400).json({ message: businessDetailsError })
    const name = String(updates.name || '').trim()
    const email = String(updates.email || '').trim().toLowerCase()
    const chapter = String(updates.chapter || '').trim()
    const gender = String(updates.gender || '').trim()
    const phone = String(updates.phone || '').trim()
    const allowedGenders = ['Female', 'Male', 'Other', 'Prefer not to say']

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !chapter || !allowedGenders.includes(gender)) {
      return res.status(400).json({ message: 'Provide a valid name, email, gender, and chapter' })
    }
    if (phone && !/^\+[1-9]\d{7,14}$/.test(phone)) {
      return res.status(400).json({ message: 'Provide a valid phone number including its country calling code' })
    }

    const dbConnected = isDbConnected()
    let member = null
    if (dbConnected) {
      if (Member.schema.path('_id').instance === 'ObjectId' && /^[a-f\d]{24}$/i.test(memberId)) {
        member = await Member.findById(memberId).select('+profilePhotoMime')
      }
      if (!member) member = await Member.findOne({ membershipNumber: memberId }).select('+profilePhotoMime')
      if (!member && originalEmail) member = await Member.findOne({ email: originalEmail }).select('+profilePhotoMime')
    } else {
      member = listMembers().find((item) =>
        String(item.id || item._id || item.membershipNumber || item.email) === memberId
        || (originalEmail && String(item.email || '').toLowerCase() === originalEmail)
      ) || null
    }

    const rosterMember = defaultMembers.find((item) => item.id === memberId)
    if (!member && !rosterMember) return res.status(404).json({ message: 'Member not found' })

    if (dbConnected) {
      const emailOwner = await Member.findOne({ email })
      if (emailOwner && (!member || String(emailOwner._id) !== String(member._id))) {
        return res.status(409).json({ message: 'Another member already uses this email address' })
      }
    } else {
      const emailOwner = listMembers().find((item) =>
        String(item.email || '').toLowerCase() === email && item !== member
      )
      if (emailOwner) return res.status(409).json({ message: 'Another member already uses this email address' })
    }

    const yearsAtECI = String(updates.yearsAtECI || '')
    const editableFields = {
      name,
      email,
      phone,
      gender,
      chapter,
      yearsAtECI,
      employment: String(updates.employment || ''),
      hasBusiness: Boolean(updates.hasBusiness),
      businessName: updates.hasBusiness ? String(updates.businessName || '') : '',
      businessDescription: updates.hasBusiness ? String(updates.businessDescription || '') : '',
      ...businessDetails,
    }
    const yearOfCompletion = getYearOfCompletion(yearsAtECI)
    if (yearOfCompletion) editableFields.yearOfCompletion = yearOfCompletion
    if (photo) {
      editableFields.profilePhotoData = photo.content
      editableFields.profilePhotoMime = photo.mime
      editableFields.profilePhotoStatus = 'pending'
    } else if (updates.removeProfilePhoto === true) {
      editableFields.profilePhotoData = null
      editableFields.profilePhotoMime = ''
      editableFields.profilePhotoStatus = 'none'
    }

    if (dbConnected) {
      const record = member || new Member({
        membershipNumber: rosterMember.id,
        paymentStatus: rosterMember.paymentStatus,
        isAdmin: rosterMember.isAdmin
      })
      Object.assign(record, editableFields)
      await record.save()
      return res.json(publicMember(record, true))
    }

    const record = { ...(member || rosterMember), ...editableFields }
    if (photo) {
      record.profilePhotoData = photo.content.toString('base64')
      record.profilePhotoStatus = 'pending'
    }
    if (updates.removeProfilePhoto === true) delete record.profilePhotoData
    upsertMember(record)
    return res.json(publicMember(record, true))
  } catch (err) {
    res.status(500).json({ message: 'Failed to update member information' })
  }
})

module.exports = router
module.exports.shouldSyncOfficialRosterMember = shouldSyncOfficialRosterMember
module.exports.getStoredMemberIdentifiers = getStoredMemberIdentifiers
