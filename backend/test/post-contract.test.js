const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')
const Post = require('../server/models/Post')

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'post-contract-test-secret-at-least-thirty-two-characters'

const postsRoute = require('../server/routes/posts')

test('post schema preserves fields used by the admin publisher and public feed', () => {
  const post = new Post({
    type: 'job',
    title: 'Software Engineer',
    content: 'Apply for this role',
    media: { kind: 'image', url: '/images/job.png' },
    company: 'ECOSA',
    applyUrl: 'https://example.com/apply',
    actionLabel: 'Apply now',
    isPublished: true,
  })

  assert.equal(post.type, 'job')
  assert.deepEqual(post.media, { kind: 'image', url: '/images/job.png' })
  assert.equal(post.company, 'ECOSA')
  assert.equal(post.applyUrl, 'https://example.com/apply')
  assert.equal(post.actionLabel, 'Apply now')
})

test('post API returns stable IDs used by admin delete and public links', async (t) => {
  const app = express()
  app.use(express.json())
  app.use('/api/posts', postsRoute)
  const server = app.listen(0)
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once('listening', resolve))

  const token = jwt.sign({ email: 'ecosaadmin@gmail.com', role: 'admin' }, process.env.JWT_SECRET)
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/posts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: 'post-contract-test',
      type: 'event',
      title: 'Alumni meeting',
      content: 'Meet fellow alumni',
      amount: 50000,
      registerUrl: '/payments?purpose=Event+Ticket',
      isPublished: true,
    }),
  })

  assert.equal(response.status, 201)
  const post = await response.json()
  assert.equal(post.id, 'post-contract-test')
  assert.equal(post.type, 'event')

  const publicResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/posts`)
  const publicPosts = await publicResponse.json()
  assert.ok(publicPosts.some((item) => item.id === 'post-contract-test'))
})
