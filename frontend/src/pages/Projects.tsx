import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getProjects } from '../services/mockService'

export default function Projects(){
  const navigate = useNavigate()
  const [projects, setProjects] = useState<any[]>([])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const data = await getProjects()
        if (mounted) setProjects(data || [])
      } catch (error) {}
    })()
    return () => {
      mounted = false
    }
  }, [])

  const featuredProjects = projects.filter((project) => project.featured)

  return (
    <div className="page-stack">
      <section className="card section-hero">
        <div>
          <h1>Initiatives</h1>
          <p className="muted">Featured and active ECOSA initiatives. Use the buttons below to contribute or donate.</p>
        </div>
      </section>
      <section className="card initiative-section">
        <h2>Featured Initiatives</h2>
        <div className="initiative-list">
          {featuredProjects.length === 0 ? (
            <div className="dashboard-empty">No initiatives published yet.</div>
          ) : featuredProjects.map((project) => (
            <article key={project.id} className="initiative-card featured">
              <strong>{project.title}</strong>
              <p>{project.description}</p>
              <span className="initiative-status">{project.status}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="card initiative-section">
        <h2>All Initiatives</h2>
        <div className="initiative-list">
          {projects.length === 0 ? (
            <div className="dashboard-empty">No initiatives published yet.</div>
          ) : projects.map((project) => (
            <article key={project.id} className="initiative-card">
              <strong>{project.title}</strong>
              <p>{project.description}</p>
              <span className="initiative-status">{project.status}</span>
            </article>
          ))}
        </div>
      </section>

      <div className="initiative-actions">
        <button type="button" className="btn" onClick={() => navigate('/payments?purpose=Project+Donation')}>
          Contribute your dues
        </button>
        <button type="button" className="btn" onClick={() => navigate('/payments?purpose=Project+Donation')}>
          Donate
        </button>
      </div>
    </div>
  )
}
