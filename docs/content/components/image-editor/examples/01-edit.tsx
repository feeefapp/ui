import { useState } from 'react'
import { Button } from '@feeef.dev/ui'
import { ImageEditor, type EditDocument } from '@feeef.dev/ui/image-editor'

export const meta = {
  title: 'Edit, then edit again',
  description: 'Add a badge and press Done. Opened again, the badge can still be moved or changed.',
}

const photo = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900"><rect width="1200" height="900" fill="#dfe8df"/><rect y="640" width="1200" height="260" fill="#c8d6c9"/><rect x="420" y="250" width="360" height="450" rx="48" fill="#2f6b47"/><rect x="480" y="190" width="240" height="90" rx="30" fill="#17261b"/></svg>')}`

export default function Edit() {
  const [open, setOpen] = useState(false)
  const [edited, setEdited] = useState<{ url: string; document: EditDocument; assets: ReadonlyMap<string, Blob> }>()
  return (
    <div style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
      <img src={edited?.url ?? photo} alt="A green bottle" style={{ inlineSize: 240, borderRadius: 14 }} />
      <Button onClick={() => setOpen(true)}>{edited ? 'Edit again' : 'Edit'}</Button>
      {open && (
        <ImageEditor
          source={photo}
          document={edited?.document}
          assets={edited?.assets}
          onClose={() => setOpen(false)}
          onDone={async (result) => {
            const url = URL.createObjectURL(await result.toBlob({ maxSide: 1600 }))
            setEdited({ url, document: result.document, assets: result.assets })
            setOpen(false)
          }}
        />
      )}
    </div>
  )
}
