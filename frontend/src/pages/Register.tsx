import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isValidPhoneNumber } from 'react-phone-number-input'
import { readProfilePhotoFile, registerMember } from '../services/mockService'
import PhoneNumberInput from '../components/PhoneNumberInput'

const START_YEAR = 2002
const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from(
  { length: CURRENT_YEAR - START_YEAR + 1 },
  (_, i) => CURRENT_YEAR - i
)

const CHAPTERS = [
  'Kampala',
  'Ibanda',
  'Mbarara',
  'Fort Portal',
  'Gulu',
  'UAE',
  'USA',
  'Jinja',
  'Kabale'
]

export default function Register() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [profilePhotoDataUrl, setProfilePhotoDataUrl] = useState('')
  const [gender, setGender] = useState('')
  const [yearFrom, setYearFrom] = useState('')
  const [yearTo, setYearTo] = useState('')
  const [profession, setProfession] = useState('')
  const [hasBusiness, setHasBusiness] = useState(false)
  const [businessName, setBusinessName] = useState('')
  const [businessDescription, setBusinessDescription] = useState('')
  const [businessWebsite, setBusinessWebsite] = useState('')
  const [socialMediaLinks, setSocialMediaLinks] = useState('')
  const [businessWhatsApp, setBusinessWhatsApp] = useState('')
  const [chapter, setChapter] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleProfilePhotoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    try {
      setProfilePhotoDataUrl(await readProfilePhotoFile(file))
    } catch (error) {
      input.value = ''
      setProfilePhotoDataUrl('')
      alert(error instanceof Error ? error.message : 'Could not read the profile photo.')
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!name || !email || !chapter) {
      return alert('Please provide your name, email and chapter.')
    }
    if (phone && !isValidPhoneNumber(phone)) {
      return alert('Choose a country code and enter a valid phone number.')
    }
    if (hasBusiness && businessWhatsApp && !isValidPhoneNumber(businessWhatsApp)) {
      return alert('Choose a country code and enter a valid business WhatsApp number.')
    }

    const yearsAtECI =
      yearFrom && yearTo
        ? `${yearFrom}-${yearTo}`
        : yearFrom || yearTo || ''

    try {
      setSubmitting(true)
      await registerMember({
        name,
        email,
        phone,
        profilePhotoDataUrl,
        gender,
        chapter,
        yearsAtECI,
        yearOfCompletion: yearTo || yearFrom || '',
        employment: profession,
        hasBusiness,
        businessName: hasBusiness ? businessName : undefined,
        businessDescription: hasBusiness
          ? businessDescription
          : undefined,
        businessWebsite: hasBusiness ? businessWebsite : '',
        socialMediaLinks: hasBusiness
          ? socialMediaLinks.split(/\r?\n/).map((link) => link.trim()).filter(Boolean)
          : [],
        businessWhatsApp: hasBusiness ? businessWhatsApp : '',
      })
      navigate('/payments?purpose=Membership+Fee')
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not register right now. Please try again later.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page-stack">
      <section className="card section-hero">
        <div>
          <span className="eyebrow">Alumni</span>
          <h1 style={{ margin: '10px 0 8px' }}>Register</h1>
          <p className="muted" style={{ margin: 0, maxWidth: '70ch', lineHeight: 1.8 }}>
            Submit your details for membership review. Your profile appears in the public directory after an administrator confirms your membership payment.
          </p>
        </div>
        <div className="hero-metric" style={{ minWidth: 220 }}>
          <strong>Process</strong>
          <span>Fast and direct alumni registration</span>
        </div>
      </section>

      <div className="card">
      <form onSubmit={submit} className="dashboard-form">
        <label>Name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label>Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="registration-profile-photo">Profile photo (optional, max 10 MB)</label>
        <input
          id="registration-profile-photo"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          onChange={handleProfilePhotoChange}
        />
        {profilePhotoDataUrl && (
          <img
            src={profilePhotoDataUrl}
            alt="Profile photo preview"
            style={{ width: 112, height: 112, borderRadius: '50%', objectFit: 'cover' }}
          />
        )}

        <label htmlFor="registration-phone">Phone (select country code first)</label>
        <PhoneNumberInput
          id="registration-phone"
          value={phone}
          onChange={setPhone}
        />

        <label htmlFor="registration-gender">Gender</label>
        <select
          id="registration-gender"
          value={gender}
          onChange={(e) => setGender(e.target.value)}
          required
        >
          <option value="">Select gender</option>
          <option value="Female">Female</option>
          <option value="Male">Male</option>
          <option value="Other">Other</option>
          <option value="Prefer not to say">Prefer not to say</option>
        </select>

        <label>Years at ECI</label>

        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 12, color: '#6b7280' }}>
              From
            </label>
            <select
              value={yearFrom}
              onChange={(e) => setYearFrom(e.target.value)}
            >
              <option value="">Select year</option>
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 12, color: '#6b7280' }}>
              To
            </label>
            <select
              value={yearTo}
              onChange={(e) => setYearTo(e.target.value)}
            >
              <option value="">Select year</option>
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label>Profession/Career</label>
        <input
          placeholder="e.g. Accountant, Software Engineer"
          value={profession}
          onChange={(e) => setProfession(e.target.value)}
        />

        <label className="registration-business-toggle" htmlFor="registration-has-business">
          <input
            id="registration-has-business"
            type="checkbox"
            checked={hasBusiness}
            onChange={(e) => setHasBusiness(e.target.checked)}
          />
          I own a business
        </label>

        {hasBusiness && (
          <div style={{ marginTop: 8 }}>
            <label>Business Name</label>
            <input
              placeholder="e.g. ACME Enterprises"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />

            <label>What does your business do?</label>
            <input
              placeholder="e.g. Retail and wholesale of electronics"
              value={businessDescription}
              onChange={(e) => setBusinessDescription(e.target.value)}
            />

            <label htmlFor="registration-business-website">Business website</label>
            <textarea
              id="registration-business-website"
              rows={3}
              placeholder="Paste one or more website links, one per line"
              value={businessWebsite}
              onChange={(e) => setBusinessWebsite(e.target.value)}
            />

            <label htmlFor="registration-social-links">Social media links</label>
            <textarea
              id="registration-social-links"
              rows={3}
              placeholder="Paste up to 10 social media or WhatsApp channel links, one per line"
              value={socialMediaLinks}
              onChange={(e) => setSocialMediaLinks(e.target.value)}
            />

            <label htmlFor="registration-business-whatsapp">Business WhatsApp contact</label>
            <PhoneNumberInput
              id="registration-business-whatsapp"
              value={businessWhatsApp}
              onChange={setBusinessWhatsApp}
            />
          </div>
        )}

        <label style={{ marginTop: 16 }}>Chapter</label>
        <select
          value={chapter}
          onChange={(e) => setChapter(e.target.value)}
          required
        >
          <option value="">Select your chapter</option>
          {CHAPTERS.map((ch) => (
            <option key={ch} value={ch}>
              {ch}
            </option>
          ))}
        </select>

        <div className="actions">
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit Registration'}
          </button>
        </div>
      </form>
      </div>
    </div>
  )
}
