import React from 'react'
import Icon from './Icon'

type ContactActionsProps = {
  name: string
  phone: string
}

export default function ContactActions({ name, phone }: ContactActionsProps) {
  const whatsappUrl = `https://wa.me/${phone.replace(/\D/g, '')}`

  return (
    <div className="contact-actions">
      <a
        className="contact-action contact-action--whatsapp"
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`WhatsApp ${name}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M12.04 2A9.96 9.96 0 0 0 3.5 17.1L2 22l5.05-1.32A9.96 9.96 0 1 0 12.04 2Zm0 18.2h-.01a8.25 8.25 0 0 1-4.2-1.15l-.3-.18-3 .79.8-2.93-.2-.3a8.24 8.24 0 1 1 6.91 3.77Z" />
          <path d="M17.08 14.23c-.28-.14-1.65-.82-1.9-.91-.26-.1-.44-.14-.63.14-.18.28-.72.91-.88 1.1-.16.18-.32.2-.6.07-.27-.14-1.16-.43-2.2-1.36-.81-.72-1.36-1.61-1.52-1.89-.16-.28-.02-.43.12-.57.13-.12.28-.32.42-.48.14-.16.18-.28.28-.46.09-.18.05-.34-.02-.48-.07-.14-.63-1.52-.87-2.08-.23-.55-.46-.48-.63-.49h-.54c-.18 0-.48.07-.73.34-.25.28-.96.94-.96 2.3 0 1.35.98 2.66 1.12 2.84.14.18 1.94 2.96 4.7 4.15.66.28 1.18.45 1.58.57.66.21 1.27.18 1.75.11.53-.08 1.65-.67 1.88-1.31.23-.64.23-1.19.16-1.31-.07-.12-.25-.18-.53-.32Z" />
        </svg>
        <span>WhatsApp</span>
      </a>
      <a className="contact-action contact-action--call" href={`tel:${phone}`} aria-label={`Call ${name}`}>
        <Icon name="phone" size={18} />
        <span>Call</span>
      </a>
    </div>
  )
}
