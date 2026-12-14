const ManagedContent = require('../models/ManagedContent')
const { clone, isDbConnected } = require('./store')

const seedTasks = new Map()

async function seedCollection(collection, defaults) {
  if (!isDbConnected()) return

  let task = seedTasks.get(collection)
  if (!task) {
    task = (async () => {
      const marker = await ManagedContent.exists({ contentType: '__meta__', recordId: collection })
      if (marker) return

      for (const data of defaults) {
        await ManagedContent.updateOne(
          { contentType: collection, recordId: String(data.id) },
          { $setOnInsert: { data, deleted: false } },
          { upsert: true },
        )
      }

      await ManagedContent.updateOne(
        { contentType: '__meta__', recordId: collection },
        { $setOnInsert: { data: { seeded: true }, deleted: false } },
        { upsert: true },
      )
    })()
    seedTasks.set(collection, task)
  }

  try {
    await task
  } catch (error) {
    seedTasks.delete(collection)
    throw error
  }
}

async function listManagedContent(collection, defaults, seedLocal, listLocal) {
  if (!isDbConnected()) {
    seedLocal()
    return clone(listLocal())
  }

  await seedCollection(collection, defaults)
  const records = await ManagedContent.find({ contentType: collection, deleted: false }).sort({ createdAt: 1 }).lean()
  return records.map((record) => record.data)
}

async function saveManagedContent(collection, defaults, item, saveLocal) {
  if (!isDbConnected()) {
    saveLocal(item)
    return item
  }

  await seedCollection(collection, defaults)
  const record = await ManagedContent.findOneAndUpdate(
    { contentType: collection, recordId: String(item.id) },
    { $set: { data: item, deleted: false } },
    { new: true, upsert: true },
  ).lean()
  return record.data
}

async function deleteManagedContent(collection, defaults, recordId, deleteLocal) {
  if (!isDbConnected()) {
    deleteLocal(recordId)
    return
  }

  await seedCollection(collection, defaults)
  await ManagedContent.updateOne(
    { contentType: collection, recordId: String(recordId) },
    { $set: { deleted: true } },
  )
}

module.exports = { listManagedContent, saveManagedContent, deleteManagedContent }
