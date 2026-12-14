const express = require('express')
const router = express.Router()
const { listResources, upsertResource, removeResource } = require('../utils/store')
const { listManagedContent, saveManagedContent, deleteManagedContent } = require('../utils/managedContent')
const authMiddleware = require('../middleware/auth')

const defaultResources = [
  {
    id: 'res_centenary_1',
    name: 'Centenary Bank Account - ECOSA',
    filename: 'centenary-account.txt',
    mime: 'text/plain',
    type: 'bank',
    content: 'data:text/plain;charset=utf-8,' + encodeURIComponent('Centenary Bank\nAccount Name: ECOSA\nAccount Number: 3100111822\nPlease use your alumni name as reference.'),
    uploadedAt: new Date().toISOString(),
    uploadedBy: 'Agaba Francis'
  }
]

function seedResources() {
  if (listResources().length === 0) {
    defaultResources.forEach((resource) => upsertResource(resource))
  }
}

router.get('/', async (req, res) => {
  try {
    const resources = await listManagedContent('resources', defaultResources, seedResources, listResources)
    res.json(resources)
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch resources' })
  }
})

router.post('/', authMiddleware, async (req, res) => {
  try {
    const resource = {
      ...req.body,
      id: req.body.id || `res_${Date.now()}`
    }
    const savedResource = await saveManagedContent('resources', defaultResources, resource, upsertResource)
    res.status(201).json(savedResource)
  } catch (err) {
    res.status(500).json({ message: 'Failed to save resource' })
  }
})

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    await deleteManagedContent('resources', defaultResources, req.params.id, removeResource)
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete resource' })
  }
})

module.exports = router