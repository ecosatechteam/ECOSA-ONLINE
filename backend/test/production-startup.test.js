const assert = require('node:assert/strict')
const test = require('node:test')

process.env.NODE_ENV = 'production'
process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters'
process.env.ALLOWED_ORIGINS = 'https://ecosa-online.example'
process.env.PUBLIC_APP_URL = 'https://ecosa-online.example'
delete process.env.MONGODB_URI

const { app, start } = require('../server')

test('production health reports database unavailability and startup fails without MongoDB', async (t) => {
  const server = app.listen(0)
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once('listening', resolve))

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { ok: false, database: 'disconnected' })
  await assert.rejects(start(), /MONGODB_URI is required in production/)
})
