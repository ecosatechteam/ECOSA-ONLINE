import React from "react";
import ECOSA_CONTACTS from '../data/ecosaContacts'
import ContactActions from '../components/ContactActions'

export default function Contact() {
  return (
    <div className="page-stack">
      <section className="card section-hero">
        <div>
          <span className="eyebrow">Contact</span>
          <h1 style={{ margin: '10px 0 8px' }}>Get in touch with ECOSA</h1>
          <p className="muted" style={{ margin: 0, maxWidth: '72ch', lineHeight: 1.8 }}>
            Reach the association through our office representatives, official email address, or postal location below.
          </p>
        </div>
      </section>

      <section className="feature-grid contact-grid">
        {ECOSA_CONTACTS.map(({ name, role, phone, displayPhone }) => (
          <article key={phone} className="card feature-card">
            <span className="feature-kicker">{role}</span>
            <h3>{name}</h3>
            <p>{displayPhone}</p>
            <ContactActions name={name} phone={phone} />
          </article>
        ))}

        <article className="card feature-card">
          <span className="feature-kicker">Email</span>
          <h3><a href="mailto:ecosaadmin@gmail.com">ecosaadmin@gmail.com</a></h3>
          <p>Use email for general communication, support, and official correspondence.</p>
        </article>

        <article className="card feature-card">
          <span className="feature-kicker">Location</span>
          <h3>Equatorial College Ibanda</h3>
          <p>Ibanda District, Uganda</p>
        </article>
      </section>
    </div>
  );
}
