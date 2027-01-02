/** The bytes behind a document: loads its pictures, holds new ones as `asset:<id>`, and renders the result. Twin `pictures.dart`. */
import { documentSources, withSources, type EditDocument } from './document'
import { gradeOf } from './grade'
import { Grader, pictureSize, type Picture } from './grader'
import { TextMeasurer, paintDocument, paintStroke } from './paint'

const ASSET = 'asset:'

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be written'))), type, quality))

function shrunk(picture: Picture, maxSide: number): HTMLCanvasElement | null {
  const { width, height } = pictureSize(picture)
  const scale = maxSide / Math.max(width, height)
  if (scale >= 1) return null
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height)
  return canvas
}

export class PictureStore {
  private blobs = new Map<string, Blob>()
  private pictures = new Map<string, Picture>()
  private loading = new Map<string, Promise<Picture>>()
  private urls: string[] = []

  constructor(
    /** Pictures are worked on at most this large; it is also the largest export. */
    readonly maxSide = 4096,
    private fetchSource: (url: string) => Promise<Blob> = fetchPicture
  ) {}

  /** Keeps a picture's bytes and returns its `asset:` source. */
  add(blob: Blob, id = `${Date.now().toString(36)}${this.blobs.size.toString(36)}`): string {
    this.blobs.set(ASSET + id, blob)
    return ASSET + id
  }
  /** The bytes of a source, read when they are not here yet. */
  async blob(source: string): Promise<Blob> {
    const known = this.blobs.get(source)
    if (known) return known
    if (source.startsWith(ASSET)) throw new Error(`Missing ${source}`)
    const blob = await this.fetchSource(source)
    this.blobs.set(source, blob)
    return blob
  }
  get = (source: string) => this.pictures.get(source)
  load(source: string): Promise<Picture> {
    const ready = this.loading.get(source)
    if (ready) return ready
    const loading = this.blob(source).then(async (blob) => {
      const url = URL.createObjectURL(blob)
      this.urls.push(url)
      const image = new Image()
      image.src = url
      await image.decode()
      const picture = (shrunk(image, this.maxSide) ?? image) as Picture
      this.pictures.set(source, picture)
      return picture
    })
    this.loading.set(source, loading)
    // A failed picture can be asked for again.
    loading.catch(() => this.loading.delete(source))
    return loading
  }
  loadAll = (doc: EditDocument) => Promise.all(documentSources(doc).map((source) => this.load(source)))
  /** The new pictures a document uses, by source: what to upload before saving it. */
  assets = (doc: EditDocument) =>
    new Map(documentSources(doc).filter((source) => source.startsWith(ASSET)).map((source) => [source, this.blobs.get(source)!] as const))
  dispose() {
    for (const url of this.urls) URL.revokeObjectURL(url)
    this.urls = []
  }
}

async function fetchPicture(url: string): Promise<Blob> {
  const read = async (cache?: RequestCache) => {
    const response = await fetch(url, { mode: 'cors', cache })
    if (!response.ok) throw new Error(`${response.status} for ${url}`)
    return response.blob()
  }
  // The page may have cached it from an <img>, without the headers that let a script read it.
  return read().catch(() => read('reload'))
}

export type RenderOptions = {
  /** Longest side of the result, in pixels. Default: as large as the kept part of the photo. */
  maxSide?: number
  /** Default: PNG when something is see-through, JPEG when nothing is. */
  type?: 'image/png' | 'image/jpeg' | 'image/webp'
  /** 0 to 1, for JPEG and WebP. Default 0.92. */
  quality?: number
}

/** Paints the document at full size. */
export async function renderCanvas(doc: EditDocument, pictures: PictureStore, text: TextMeasurer, maxSide = Infinity): Promise<HTMLCanvasElement> {
  await Promise.all([pictures.loadAll(doc), text.load(doc)])
  const { width, height } = doc.frame.crop
  const scale = Math.min(1, Math.min(maxSide, pictures.maxSide) / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const source = pictures.get(doc.photo.source)!
  const size = pictureSize(source)
  const grader = new Grader()
  const photo = grader.grade(source, gradeOf(doc), size.width, size.height)
  paintDocument(canvas.getContext('2d')!, { doc, view: [canvas.width / width, 0, 0, canvas.height / height, 0, 0], photo, image: pictures.get, text })
  grader.dispose()
  return canvas
}

/** Whether any of a picture is see-through. */
export function seeThrough(canvas: Picture): boolean {
  const small = document.createElement('canvas')
  small.width = small.height = 64
  const ctx = small.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(canvas, 0, 0, 64, 64)
  const { data } = ctx.getImageData(0, 0, 64, 64)
  for (let i = 3; i < data.length; i += 4) if (data[i]! < 250) return true
  return false
}

/** What the editor hands back: the document, and the picture when it is asked for. */
export class EditResult {
  constructor(readonly document: EditDocument, private pictures: PictureStore, private text: TextMeasurer) {}
  get width() { return Math.round(this.document.frame.crop.width) }
  get height() { return Math.round(this.document.frame.crop.height) }
  /** New pictures the document refers to as `asset:<id>`. */
  get assets() { return this.pictures.assets(this.document) }

  /** The finished picture. */
  async toBlob({ maxSide, type, quality = 0.92 }: RenderOptions = {}): Promise<Blob> {
    const canvas = await renderCanvas(this.document, this.pictures, this.text, maxSide)
    return toBlob(canvas, type ?? (seeThrough(canvas) ? 'image/png' : 'image/jpeg'), quality)
  }
  /** The document ready to keep: `upload` stores each new picture and returns its address. */
  async save(upload: (blob: Blob) => Promise<string>): Promise<EditDocument> {
    const moved = new Map<string, string>()
    for (const [source, blob] of this.assets) moved.set(source, await upload(blob))
    return withSources(this.document, (source) => moved.get(source) ?? source)
  }
}

/** Renders a saved document without opening the editor. */
export async function renderDocument(doc: EditDocument, options?: RenderOptions & { fonts?: TextMeasurer['fonts']; loadPicture?: (url: string) => Promise<Blob> }): Promise<Blob> {
  const pictures = new PictureStore(undefined, options?.loadPicture)
  try {
    return await new EditResult(doc, pictures, new TextMeasurer(options?.fonts)).toBlob(options)
  } finally {
    pictures.dispose()
  }
}

/** What the AI is given: a picture at the size the editor works on, and the strokes over it as a mask (white is to change). */
export async function pictureForAi(pictures: PictureStore, source: string, strokes: readonly { width: number; points: number[] }[] | null, photoWidth: number) {
  const picture = await pictures.load(source)
  const { width, height } = pictureSize(picture)
  const image = picture instanceof HTMLCanvasElement ? await toBlob(picture, 'image/png') : await pictures.blob(source)
  if (!strokes?.length) return { image }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.fillRect(0, 0, width, height)
  ctx.translate(width / 2, height / 2)
  ctx.scale(width / photoWidth, width / photoWidth)
  for (const stroke of strokes) paintStroke(ctx, { brush: 'pen', color: '#fff', ...stroke }, 1)
  return { image, mask: await toBlob(canvas, 'image/png') }
}
