import React, { useEffect, useRef, useState } from 'react'

type PhotoStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'unpublished'

type Adjustments = {
  zoom: number
  horizontal: number
  vertical: number
  rotation: number
  flipHorizontal: boolean
  flipVertical: boolean
  brightness: number
  contrast: number
  saturation: number
}

type Props = {
  memberName: string
  status: PhotoStatus
  photoDataUrl: string
  loading: boolean
  saving: boolean
  onApprove: () => void
  onDecline: () => void
  onUnpublish: () => void
  onSaveEdits: (photoDataUrl: string) => Promise<void>
}

const initialAdjustments: Adjustments = {
  zoom: 1,
  horizontal: 50,
  vertical: 50,
  rotation: 0,
  flipHorizontal: false,
  flipVertical: false,
  brightness: 100,
  contrast: 100,
  saturation: 100,
}

function drawPhoto(canvas: HTMLCanvasElement, image: HTMLImageElement, adjustments: Adjustments) {
  const imageWidth = image.naturalWidth
  const imageHeight = image.naturalHeight
  const rotation = ((adjustments.rotation % 360) + 360) % 360
  const swapped = rotation === 90 || rotation === 270
  const orientedWidth = swapped ? imageHeight : imageWidth
  const orientedHeight = swapped ? imageWidth : imageHeight
  const oriented = document.createElement('canvas')
  oriented.width = orientedWidth
  oriented.height = orientedHeight

  const orientedContext = oriented.getContext('2d')
  const outputContext = canvas.getContext('2d')
  if (!orientedContext || !outputContext) throw new Error('Photo editor is unavailable in this browser')

  orientedContext.translate(orientedWidth / 2, orientedHeight / 2)
  orientedContext.rotate(rotation * Math.PI / 180)
  orientedContext.scale(
    adjustments.flipHorizontal ? -1 : 1,
    adjustments.flipVertical ? -1 : 1,
  )
  orientedContext.drawImage(image, -imageWidth / 2, -imageHeight / 2)

  const cropSize = Math.min(orientedWidth, orientedHeight) / adjustments.zoom
  const cropX = (orientedWidth - cropSize) * adjustments.horizontal / 100
  const cropY = (orientedHeight - cropSize) * adjustments.vertical / 100
  canvas.width = 512
  canvas.height = 512
  outputContext.fillStyle = '#ffffff'
  outputContext.fillRect(0, 0, canvas.width, canvas.height)
  outputContext.filter = `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%)`
  outputContext.drawImage(oriented, cropX, cropY, cropSize, cropSize, 0, 0, canvas.width, canvas.height)
  outputContext.filter = 'none'
}

export default function MemberPhotoEditor({
  memberName,
  status,
  photoDataUrl,
  loading,
  saving,
  onApprove,
  onDecline,
  onUnpublish,
  onSaveEdits,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [editing, setEditing] = useState(false)
  const [viewingPhoto, setViewingPhoto] = useState(false)
  const [adjustments, setAdjustments] = useState(initialAdjustments)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!photoDataUrl) {
      setImage(null)
      return
    }

    let active = true
    const nextImage = new Image()
    nextImage.onload = () => {
      if (active) {
        setImage(nextImage)
        setError('')
      }
    }
    nextImage.onerror = () => {
      if (active) setError('Unable to preview this profile photo.')
    }
    nextImage.src = photoDataUrl
    return () => {
      active = false
    }
  }, [photoDataUrl])

  useEffect(() => {
    if (!editing || !image || !canvasRef.current) return
    try {
      drawPhoto(canvasRef.current, image, adjustments)
      setError('')
    } catch (drawError) {
      setError(drawError instanceof Error ? drawError.message : 'Unable to edit this profile photo.')
    }
  }, [adjustments, editing, image])

  const updateAdjustment = (key: keyof Adjustments, value: number | boolean) => {
    setAdjustments((current) => ({ ...current, [key]: value }))
  }

  const saveEdits = async () => {
    if (!canvasRef.current) return
    setError('')
    try {
      let photoDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.9)
      const maxDataUrlLength = Math.ceil(10 * 1024 * 1024 * 4 / 3) + 128
      if (photoDataUrl.length > maxDataUrlLength) {
        photoDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.72)
      }
      if (photoDataUrl.length > maxDataUrlLength) {
        throw new Error('Edited photo is too large to save. Reduce the crop area and try again.')
      }
      await onSaveEdits(photoDataUrl)
      setAdjustments(initialAdjustments)
      setEditing(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save edited profile photo.')
    }
  }

  const statusLabel = {
    none: 'Not provided',
    pending: 'Awaiting approval',
    approved: 'Approved',
    rejected: 'Declined',
    unpublished: 'Unpublished',
  }[status]

  return (
    <section className="card" aria-label="Profile photo review" style={{ marginBottom: 16 }}>
      <h4>Profile photo</h4>
      <p><strong>Status:</strong> {statusLabel}</p>
      {status === 'none' && <p className="muted">Photo not provided.</p>}
      {loading && <p className="muted">Loading photo for review...</p>}
      {!loading && photoDataUrl && (
        <div>
          {viewingPhoto && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`${memberName} profile photo`}
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 1100,
                display: 'grid',
                placeItems: 'center',
                padding: 24,
                background: 'rgba(15, 23, 42, 0.88)',
              }}
            >
              <button
                className="btn secondary"
                type="button"
                onClick={() => setViewingPhoto(false)}
                style={{ position: 'absolute', top: 20, right: 20 }}
              >
                Close photo
              </button>
              <img
                src={photoDataUrl}
                alt={`${memberName} profile photo`}
                style={{ maxWidth: '90vw', maxHeight: '85vh', objectFit: 'contain' }}
              />
            </div>
          )}
          {editing ? (
            <canvas
              ref={canvasRef}
              aria-label={`Edited photo preview for ${memberName}`}
              style={{ display: 'block', width: 'min(100%, 320px)', aspectRatio: '1', borderRadius: 12, objectFit: 'cover', marginBottom: 12 }}
            />
          ) : (
            <img
              src={photoDataUrl}
              alt={`${memberName} profile photo`}
              style={{ width: 120, height: 120, marginBottom: 8, borderRadius: '50%', objectFit: 'cover' }}
            />
          )}
          {status !== 'approved' && (
            <p className="muted">
              {status === 'unpublished'
                ? 'This photo is hidden from the public profile until published.'
                : 'This photo is not visible on the public profile until approved.'}
            </p>
          )}
          {editing && (
            <div className="dashboard-inline-row">
              <div>
                <label htmlFor="member-photo-zoom">Crop and resize: zoom</label>
                <input id="member-photo-zoom" type="range" min="1" max="3" step="0.05" value={adjustments.zoom} onChange={(event) => updateAdjustment('zoom', Number(event.target.value))} />
              </div>
              <div>
                <label htmlFor="member-photo-horizontal">Crop position: horizontal</label>
                <input id="member-photo-horizontal" type="range" min="0" max="100" value={adjustments.horizontal} onChange={(event) => updateAdjustment('horizontal', Number(event.target.value))} />
              </div>
              <div>
                <label htmlFor="member-photo-vertical">Crop position: vertical</label>
                <input id="member-photo-vertical" type="range" min="0" max="100" value={adjustments.vertical} onChange={(event) => updateAdjustment('vertical', Number(event.target.value))} />
              </div>
              <div>
                <label>Rotate</label>
                <div className="dashboard-actions">
                  <button className="btn secondary" type="button" onClick={() => updateAdjustment('rotation', (adjustments.rotation + 270) % 360)}>Rotate left</button>
                  <button className="btn secondary" type="button" onClick={() => updateAdjustment('rotation', (adjustments.rotation + 90) % 360)}>Rotate right</button>
                </div>
              </div>
              <div>
                <label>Flip</label>
                <div className="dashboard-actions">
                  <button className="btn secondary" type="button" aria-pressed={adjustments.flipHorizontal} onClick={() => updateAdjustment('flipHorizontal', !adjustments.flipHorizontal)}>Flip horizontal</button>
                  <button className="btn secondary" type="button" aria-pressed={adjustments.flipVertical} onClick={() => updateAdjustment('flipVertical', !adjustments.flipVertical)}>Flip vertical</button>
                </div>
              </div>
              {([
                ['Brightness', 'brightness'],
                ['Contrast', 'contrast'],
                ['Saturation', 'saturation'],
              ] as const).map(([label, key]) => (
                <div key={key}>
                  <label htmlFor={`member-photo-${key}`}>{label}: {adjustments[key]}%</label>
                  <input id={`member-photo-${key}`} type="range" min="0" max="200" value={adjustments[key]} onChange={(event) => updateAdjustment(key, Number(event.target.value))} />
                </div>
              ))}
            </div>
          )}
          {error && <p role="alert" className="muted">{error}</p>}
          <div className="dashboard-actions">
            {editing ? (
              <>
                <button className="btn" type="button" disabled={saving} onClick={saveEdits}>{saving ? 'Saving edits...' : 'Save edits for approval'}</button>
                <button className="btn secondary" type="button" disabled={saving} onClick={() => { setEditing(false); setAdjustments(initialAdjustments); setError('') }}>Cancel editing</button>
                <button className="btn secondary" type="button" disabled={saving} onClick={() => setAdjustments(initialAdjustments)}>Reset edits</button>
              </>
            ) : (
              <>
                <button className="btn secondary" type="button" onClick={() => setViewingPhoto(true)}>View photo</button>
                <button className="btn secondary" type="button" onClick={() => { setEditing(true); setAdjustments(initialAdjustments); setError('') }}>Edit photo</button>
                {status === 'approved' && (
                  <button className="btn secondary" type="button" disabled={saving} onClick={onUnpublish}>Unpublish photo</button>
                )}
                {(status === 'pending' || status === 'rejected') && (
                  <button className="btn" type="button" disabled={saving || !image} onClick={onApprove}>Approve photo</button>
                )}
                {status === 'unpublished' && (
                  <button className="btn" type="button" disabled={saving || !image} onClick={onApprove}>Publish photo</button>
                )}
                {status === 'pending' && (
                  <button className="btn secondary" type="button" disabled={saving} onClick={onDecline}>Decline photo</button>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {!loading && status !== 'none' && !photoDataUrl && (
        <p className="muted">Photo preview is unavailable. Try opening the member details again.</p>
      )}
    </section>
  )
}
