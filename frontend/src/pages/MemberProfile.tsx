import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getMembers } from '../services/mockService'
import { getSharedMemberDetails } from '../utils/memberDetails'

export default function MemberProfile(){
  const { id } = useParams()
  const [member,setMember] = useState<any>(null)

  useEffect(()=>{
    let mounted = true
    if(!id) return
    getMembers().then(list=>{
      if(!mounted) return
      const m = (list||[]).find((x:any)=> x.id === id || x.membershipNumber === id)
      setMember(m)
    }).catch(()=>{})
    return ()=>{ mounted=false }
  },[id])

  if(!member) return <div className="card">Alumnus not found</div>

  const details = getSharedMemberDetails(member)

  return (
    <div className="page-stack">
      <section className="card section-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          {member.profilePhotoStatus === 'approved' && member.profilePhotoUrl ? (
            <img
              src={member.profilePhotoUrl}
              alt={`${member.name}'s profile`}
              style={{ width: 112, height: 112, borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            <div
              role="img"
              aria-label={member.profilePhotoStatus === 'pending' ? 'Profile photo pending approval' : 'Profile photo not provided'}
              style={{
                width: 112,
                height: 112,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                background: '#eef2f7',
                color: '#64748b',
                textAlign: 'center',
                fontSize: 13,
                flexShrink: 0,
              }}
            >
              {member.profilePhotoStatus === 'pending' ? 'Photo pending approval' : 'Photo not provided'}
            </div>
          )}
          <div>
            <span className="eyebrow">Alumni profile</span>
            <h1 style={{ margin: '10px 0 8px' }}>{member.name}</h1>
            <p className="muted" style={{ margin: 0, lineHeight: 1.8 }}>
              Alumni details and contact information for this ECOSA alumnus.
            </p>
          </div>
        </div>
        <div className="hero-metric">
          <strong>{member.membershipNumber || member.id}</strong>
          <span>Alumni number</span>
        </div>
      </section>

      <div className="feature-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        {details.map(({ label, value }) => (
          <article key={label} className="card feature-card">
            <span className="feature-kicker">{label}</span>
            <h3>{value}</h3>
          </article>
        ))}
      </div>
    </div>
  )
}
