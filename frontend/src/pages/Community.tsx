import React, { useEffect, useState } from 'react'
import { getPosts } from '../services/mockService'
import PostCard from '../components/PostCard'

export default function Community(){
  const [posts,setPosts]=useState<any[]>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')

  useEffect(()=>{
    let mounted = true
    getPosts()
      .then(p=>{ if(mounted) setPosts(p) })
      .catch(error=>{
        console.error('Unable to load alumni updates.', error)
        if(mounted) setError('Alumni updates are temporarily unavailable. Please try again later.')
      })
      .finally(()=>{ if(mounted) setLoading(false) })
    return ()=>{ mounted=false }
  },[])

  return (
    <div className="page-stack">
      <section className="card section-hero">
        <div>
          <span className="eyebrow">Community</span>
          <h1 style={{ margin: '10px 0 8px' }}>Alumni Updates</h1>
          <p className="muted" style={{ margin: 0, maxWidth: '72ch', lineHeight: 1.8 }}>
            Stay informed with announcements from ECOSA leadership, event updates, job opportunities,
            and news from ECOSA chapters in one read-only feed.
          </p>
        </div>
        <div className="hero-metric" style={{ minWidth: 180 }}>
          <strong>{posts.length}</strong>
          <span>Published update{posts.length === 1 ? '' : 's'}</span>
        </div>
      </section>

      <div style={{ display: 'grid', gap: 16 }}>
        {loading && <div className="card dashboard-empty" role="status">Loading alumni updates…</div>}
        {error && <div className="card dashboard-empty" role="alert">{error}</div>}
        {!loading && !error && posts.length===0 && <div className="card dashboard-empty">No alumni updates yet — check back later.</div>}
        {posts.map((post:any)=> (
          <PostCard key={post.id || post._id} post={post} />
        ))}
      </div>
    </div>
  )
}
