import React, { useEffect, useState } from 'react'
import { getMembers } from '../services/mockService'
import MemberCard from '../components/MemberCard'

export default function MembersList(){
  const [members,setMembers]=useState<any[]>([])
  const [query,setQuery]=useState('')
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{
    let mounted=true
    getMembers()
      .then(m=>{ if(mounted) setMembers(m) })
      .catch(error=>{ if(mounted) setError(error instanceof Error ? error.message : 'Unable to load the member directory.') })
      .finally(()=>{ if(mounted) setLoading(false) })
    return ()=>{ mounted=false }
  },[])
  const filteredMembers = members.filter(m=> (m.name||'').toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="page-stack">
      <section className="card section-hero">
        <div>
          <span className="eyebrow">Directory</span>
          <h1 style={{ margin: '10px 0 8px' }}>Members ({members.length})</h1>
          <p className="muted" style={{ margin: 0, lineHeight: 1.8 }}>
            Search the members directory and view member profiles in a clean, readable layout.
          </p>
        </div>
        <div className="section-actions">
          <div>
            <label>Search</label>
            <input placeholder="Search members by name" value={query} onChange={e=>setQuery(e.target.value)} />
          </div>
        </div>
      </section>

      <div className="page-stack">
        {loading && <div className="card dashboard-empty" role="status">Loading members…</div>}
        {error && <div className="card dashboard-empty" role="alert">{error}</div>}
        {!loading && !error && members.length===0 && <div className="card dashboard-empty">No members yet — invite colleagues to join ECOSA</div>}
        <div className="member-directory-grid">
          {filteredMembers.map((m,i)=> <MemberCard key={m.id} member={m} index={i+1} />)}
        </div>
      </div>
    </div>
  )
}
