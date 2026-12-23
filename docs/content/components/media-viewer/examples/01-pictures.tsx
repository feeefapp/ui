import { useState } from 'react'
import { MediaViewer, MediaViewerSource, type MediaViewerItem } from '@feeef.dev/ui/media'

export const meta = {
  title: 'Pictures from their thumbnails',
  description: 'Press one: it grows out of the thumbnail; swipe to the next and close to put it back.',
}

const picture = (width: number, height: number, hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="hsl(${hue} 45% 55%)"/><circle cx="${width / 2}" cy="${height / 2}" r="${Math.min(width, height) / 4}" fill="hsl(${hue} 60% 85%)"/></svg>`)}`

const items: MediaViewerItem[] = [
  { id: 'box', label: 'The box', title: 'Amine K.', subtitle: '11:02', caption: 'The box as it arrived', size: { width: 1600, height: 1000 }, src: picture(1600, 1000, 100) },
  { id: 'label', label: 'The label', title: 'You', subtitle: '11:04', size: { width: 900, height: 1400 }, src: picture(900, 1400, 210) },
]

export default function Pictures() {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      {items.map((item, i) => (
        <button key={item.id} type="button" aria-label={item.label} onClick={() => setOpen(i)} style={{ padding: 0, border: 0, background: 'none', cursor: 'pointer' }}>
          <MediaViewerSource id={item.id} radius={14} style={{ inlineSize: 96, blockSize: 96, borderRadius: 14, overflow: 'hidden' }}>
            <img src={item.src as string} alt="" style={{ inlineSize: '100%', blockSize: '100%', objectFit: 'cover' }} />
          </MediaViewerSource>
        </button>
      ))}
      {open != null && <MediaViewer items={items} initialIndex={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
