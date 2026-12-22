import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import MemberLink from './MemberLink'

function formatTime(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  const diff = (Date.now() - d.getTime()) / 1000
  if (diff < 60) return 'Just now'
  if (diff < 3600) return `${Math.floor(diff/60)}m`
  if (diff < 86400) return `${Math.floor(diff/3600)}h`
  if (diff < 604800) return `${Math.floor(diff/86400)}d`
  return d.toLocaleString()
}

export default function PostCard({post,refresh}:{post:any,refresh?:()=>void}){
  const media = post.media
  const mediaIsVideo = !!(media && typeof media === 'object' && !Array.isArray(media) && media.kind === 'video') || (typeof media === 'string' && media.startsWith('data:video/'))
  const mediaSrc = typeof media === 'string'
    ? media
    : Array.isArray(media)
      ? undefined
      : media?.data || media?.url || undefined

  const actionLabel = post.type === 'event'
    ? 'Register'
    : post.type === 'job'
      ? 'Apply now'
      : post.type === 'announcement'
        ? (post.actionLabel || 'Open')
        : post.registerUrl
          ? 'Open'
          : ''

  const actionUrl = post.type === 'job'
    ? (post.applyUrl || post.registerUrl)
    : post.type === 'event'
      ? (post.registerUrl || `/payments?purpose=Event+Ticket&amount=${encodeURIComponent(String(post.amount || 0))}`)
      : post.registerUrl || post.actionUrl

  const tag = (post.type || 'announcement').toString().toUpperCase()

  return (
    <article className="card community-post-card">
      <div className="community-post-header">
        <div>
          <div className="community-post-author"><MemberLink name={post.author} /></div>
          <div className="community-post-time">{formatTime(post.createdAt)}</div>
        </div>
        <div className="dashboard-chip">{tag}</div>
      </div>
      <div className="community-post-title">{post.title || post.content || post.body}</div>
      {post.content && <div className="community-post-copy">{post.content}</div>}
      {post.body && post.body !== post.content && <div className="community-post-copy">{post.body}</div>}
      {post.company && <div className="community-post-company">Company: {post.company}</div>}
      {media && (
        <div className="community-post-media">
          {mediaSrc && (
            <div className="community-post-media-item">
              {mediaIsVideo ? <video src={mediaSrc} controls /> : <img src={mediaSrc} alt="post media" />}
            </div>
          )}
          {Array.isArray(post.media) && post.media.length>0 && post.media.map((m:any,idx:number)=> (
            <div key={idx} className="community-post-media-item">
              {m.type && m.type.startsWith && m.type.startsWith('image/') ? <img src={m.data} alt="post media"/> : (m.data ? <video src={m.data} controls /> : null)}
            </div>
          ))}
          {typeof post.media === 'object' && !Array.isArray(post.media) && post.media !== null && (
            // single media object with {type,data} or just a url
            (post.media.data || post.media.url) ? (
              <div className="community-post-media-item">
                <img src={post.media.data || post.media.url} alt="post media" />
              </div>
            ) : null
          )}
        </div>
      )}

      <div className="community-post-actions">
        {actionUrl ? (
          actionUrl.startsWith('/') ? (
            <Link className="btn" to={actionUrl}>{actionLabel || 'Open'}</Link>
          ) : (
            <a className="btn" style={{textDecoration:'none'}} href={actionUrl} target="_blank" rel="noreferrer">{actionLabel || 'Open'}</a>
          )
        ) : null}
      </div>

    </article>
  )
}
