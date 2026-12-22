import React from 'react'
import Icon from './Icon'
import type { SocialMediaLink } from '../utils/memberDetails'

function SocialIcon({ platform }: { platform: SocialMediaLink['platform'] }) {
  const sharedProps = {
    'aria-hidden': true as const,
    viewBox: '0 0 24 24',
    className: 'member-social-icon',
  }

  switch (platform) {
    case 'facebook':
      return <svg {...sharedProps}><path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2V10H7.5v3h2.7v8z" /></svg>
    case 'instagram':
      return <svg {...sharedProps}><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.5" cy="6.8" r="1.2" /></svg>
    case 'linkedin':
      return <svg {...sharedProps}><path d="M5.2 8.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6ZM3.6 10h3.2v10H3.6zM9 10h3v1.4h.1a3.3 3.3 0 0 1 3-1.7c3.2 0 3.8 2.1 3.8 4.8V20h-3.2v-4.9c0-1.2 0-2.7-1.7-2.7s-1.9 1.3-1.9 2.6V20H9z" /></svg>
    case 'x':
      return <svg {...sharedProps}><path d="M5 4h3.8l10.2 16h-3.8L5 4Zm0 16 6.4-7.5m1.3-1.6L19 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
    case 'youtube':
      return <svg {...sharedProps}><path d="M23 7.1a3 3 0 0 0-2.1-2.1C19 4.5 12 4.5 12 4.5s-7 0-8.9.5A3 3 0 0 0 1 7.1 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.9A3 3 0 0 0 3.1 19c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 23.5 12a31 31 0 0 0-.5-4.9ZM9.7 15.5v-7l6 3.5z" /></svg>
    case 'tiktok':
      return <svg {...sharedProps}><path d="M15 3h3c.2 2 1.4 3.4 3.5 3.7v3a8 8 0 0 1-3.5-1v6.6a5.7 5.7 0 1 1-5.7-5.7c.5 0 1 .1 1.4.2v3.2a2.8 2.8 0 1 0 1.3 2.3z" /></svg>
    case 'whatsapp':
      return <svg {...sharedProps}><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M8.2 7.3c-.3-.7-.7-.7-1-.7h-.8c-.3 0-.7.1-1 .5-.4.4-1.3 1.3-1.3 3.1s1.3 3.6 1.5 3.9c.2.3 2.5 4 6.1 5.4 3 .1 3.7.1 4.4-.2.7-.3 2.3-1 2.6-2 .3-1 .3-1.8.2-2-.1-.2-.3-.3-.7-.5l-2.5-1.2c-.3-.1-.6-.2-.8.2-.3.4-.9 1.2-1.1 1.4-.2.2-.4.3-.7.1-.3-.1-1.4-.5-2.7-1.7-1-.9-1.7-2-1.9-2.3-.2-.3 0-.5.1-.7.1-.1.3-.3.4-.5.1-.2.2-.3.3-.5.1-.2.1-.4 0-.6z" transform="translate(2 1) scale(.83)" /></svg>
    case 'telegram':
      return <svg {...sharedProps}><path d="m22 3-3.4 18-7.1-5.3-3.8 3.6.7-6.1L20 5.1 7 11.7l-5-1.6L22 3Zm-9.2 11.5 4 3 2-10.6-6 7.6Z" /></svg>
    default:
      return <Icon name="globe" size={22} />
  }
}

export default function SocialMediaHandles({ links }: { links: SocialMediaLink[] }) {
  if (!links.length) return null

  return (
    <section className="card member-social-section" aria-labelledby="member-social-heading">
      <h2 id="member-social-heading">Follow us on our social media handles:</h2>
      <div className="member-social-links">
        {links.map(({ url, platform, label }, index) => (
          <a
            key={`${url}-${index}`}
            className={`member-social-link member-social-link--${platform}`}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${label} profile`}
            title={label}
          >
            <SocialIcon platform={platform} />
          </a>
        ))}
      </div>
    </section>
  )
}
