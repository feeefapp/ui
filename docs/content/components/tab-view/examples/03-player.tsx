import { useState } from 'react'
import { FastForward, GalleryVerticalEnd, House, LayoutGrid, Pause, Play, Radio } from 'lucide-react'
import { NavigationPage, NavigationStack, TabView } from '@feeef.dev/ui/containers'
import { Device } from '../../../../src/blocks/device'

// Album art drawn from two colours each, so the glass has something to bend.
const ALBUMS = [
  { title: 'Night tram', artist: 'Lina Cherif', art: ['#1f8f7a', '#c4e86b'] },
  { title: 'Heartline', artist: 'Omar Belkacem', art: ['#8a2be2', '#ff5f8f'] },
  { title: 'Saltwater', artist: 'Sara Meziane', art: ['#0b4f8a', '#5ed1e8'] },
  { title: 'Ember', artist: 'Karim Saidi', art: ['#c2410c', '#fcd34d'] },
  { title: 'Atlas', artist: 'Amina Benali', art: ['#14532d', '#86efac'] },
  { title: 'Kasbah', artist: 'Yacine Haddad', art: ['#7c2d12', '#fb7185'] },
  { title: 'Low tide', artist: 'Lina Cherif', art: ['#1e3a8a', '#a78bfa'] },
  { title: 'Static', artist: 'Omar Belkacem', art: ['#3f3f46', '#f472b6'] },
]

const art = ([a, b]: string[]) => ({
  background: `radial-gradient(circle at 30% 30%, ${b} 0 28%, transparent 29%), radial-gradient(circle at 75% 80%, ${b}99 0 35%, transparent 36%), ${a}`,
})

function Shelf({ title }: { title: string }) {
  return (
    <NavigationStack label={title}>
      <NavigationPage key="root" title={title}>
        <div className="demo-albums">
          {[...ALBUMS, ...ALBUMS].map((album, i) => (
            <figure key={i} className="demo-album">
              <div className="demo-album-art" style={art(album.art)} />
              <figcaption>
                <span>{album.title}</span>
                <span>{album.artist}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </NavigationPage>
    </NavigationStack>
  )
}

// iOS 26's music accessory: art, one line of title, then bare play and forward glyphs (filled
// Lucide at the ink sizes of the native symbols: play 13.7pt tall, forward 22.3pt wide).
function NowPlaying() {
  const [playing, setPlaying] = useState(false)
  const [track, setTrack] = useState(0)
  const album = ALBUMS[track % ALBUMS.length]
  return (
    <div className="demo-player">
      <div className="demo-player-art" style={art(album.art)} />
      <span className="demo-player-title">{album.title}</span>
      <button type="button" className="demo-player-button" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(!playing)}>
        {playing ? <Pause size={16.4} fill="currentColor" /> : <Play size={16.4} fill="currentColor" />}
      </button>
      <button type="button" className="demo-player-button" aria-label="Next track" onClick={() => setTrack(track + 1)}>
        <FastForward size={24.4} fill="currentColor" />
      </button>
    </div>
  )
}

export default function Player() {
  const [tab, setTab] = useState('home')
  return (
    // Filled glyphs where iOS's are (house.fill, square.grid.2x2.fill, music.note.square.stack.fill).
    <Device label="A phone showing a music app with a mini player above its tab bar" height={874}>
      <div className="demo-fill">
        <TabView
          label="Music"
          value={tab}
          onChange={setTab}
          accessory={<NowPlaying />}
          search={{ id: 'search', label: 'Search', content: <Shelf title="Search" /> }}
          tabs={[
            { id: 'home', label: 'Home', icon: <House fill="currentColor" />, content: <Shelf title="Home" /> },
            { id: 'new', label: 'New', icon: <LayoutGrid fill="currentColor" />, content: <Shelf title="New" /> },
            { id: 'radio', label: 'Radio', icon: <Radio />, content: <Shelf title="Radio" /> },
            { id: 'library', label: 'Library', icon: <GalleryVerticalEnd fill="currentColor" />, content: <Shelf title="Library" /> },
          ]}
        />
      </div>
    </Device>
  )
}

export const meta = {
  title: 'A mini player and search',
  description:
    'Search is its own round bubble after the bar, and the mini player sits above both as wide as the row. Press a tab and drag: the selection lifts into a lens that follows you. Scroll down and the bar becomes the current tab, the search a circle at the other end, and the player slides in between.',
}
