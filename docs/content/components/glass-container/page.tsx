import { F7DocOnDoc, F7SquareArrowUp } from '@feeef.dev/ui/icons'
import { GlassContainer } from '@feeef.dev/ui/glass'
import { ToolbarGroup } from '@feeef.dev/ui/toolbar'
import { IconButton } from '@feeef.dev/ui/primitives/button'
import { definePage, examplesFrom } from '../../../src/model'
import { Callout, DoDont, Section, Table } from '../../../src/blocks/prose'
import { C } from '../../../src/blocks/code'
import SplitMerge from './examples/01-split-merge'
import './glass-container-demo.css'

function Overview() {
  return (
    <>
      <SplitMerge />
      <p>These examples use the clear reference material: a rounded bevel, a 1.2px directional glint and the kit’s clamped continuous corners. Each example supplies its background separately so Firefox refracts it too. The <a href="/foundations/glass-reflections">Glass reflections controls</a> let you tune these same component parameters.</p>

      <Section title="Flutter floating controls">
        <p>Web and Flutter glass keep one theme-aware 1px inside border beneath the reflective rim, in both light and dark themes and in every glass style. The original five-stop directional rim fades from the lit end through a low highlight to clear, with a faint opposite edge; it is not a uniform or symmetric ring. The border stays visible when highlights are disabled; high-contrast surfaces use ink. Toolbar groups and standalone bubbles use the same shared silhouette, without per-member borders or a second inset contour. ToolbarGroup keeps one reflective rim at every width, including vertical rails with text controls; its width does not turn it into a panel. Exterior hairlines remain part of the glass material.</p>
        <p>The native refraction shader uses the same clamped continuous-corner distance as the painted outline, including the transition to round capsules. Keep these shapes aligned: circular shader corners beneath a continuous-corner clip produce a second visible contour.</p>
      </Section>

      <Section title="One material for a row of bubbles">
        <p>
          A <C>GlassContainer</C> draws the glass of every bubble inside it as one material, like Apple's
          Liquid Glass. Bubbles keep their layout, focus order, labels and keyboard groups; only the paint
          moves to the container. That lets bubbles do what separate boxes can't:
        </p>
        <Table
          head={['Change', 'What the glass does']}
          rows={[
            ['Two bubbles move closer than spacing', 'Their outlines bend toward each other and join below half of it'],
            ['One bubble is replaced by several nearby', 'The new bubbles grow out of the old one and break apart'],
            ['Several bubbles are replaced by one nearby', 'They flow into it'],
            ['A bubble appears or leaves farther away', 'It is born out of the nearest bubble (one in its row first) and stretches to its place, or flows back into it'],
            ['A bubble appears or leaves with no other bubble in the container', 'It materializes from a point, or shrinks away'],
            ['A bubble moves because the layout changed', 'Its glass and content spring to the new place'],
            ['A bubble becomes inert (ToolbarSearch opening over its neighbours)', 'It is absorbed into the nearest bubble and grows back out when it returns'],
          ]}
        />
        <p>
          The rim light follows a mouse or pen, so the edge facing the pointer brightens. Touch keeps the
          default light from the top-left. Pressing a bubble swells it a little; dragging stretches it
          toward the finger with growing resistance, and light spreads from the touch point onto nearby
          bubbles. Releasing springs it back.
        </p>
      </Section>

      <Section title="Using it">
        <p>
          Make the container the row itself (it keeps your <C>className</C> and layout) and put{' '}
          <C>ToolbarGroup</C>, <C>GlassGroup</C> or <C>Dock</C> inside (a <C>SegmentedControl</C> goes in one of them). A standalone <C>ToolbarSearch</C> is its own container, and so is a <C>GlassGroup</C> with no container around it, so every bubble paints the same glass. Give a bubble a <C>glassId</C> when
          the same bubble can be rendered from different places, so it moves instead of reappearing. Use{' '}
          <C>glassUnion</C> to draw separate groups as one shape.
        </p>
        <Table
          head={['Prop', 'On', 'Use']}
          rows={[
            [<C>tint</C>, 'GlassContainer', 'Local clear-to-tinted material, 0–1. Omit to inherit ThemeConfig.'],
            [<C>highlightProfile</C>, 'GlassContainer', 'The default rim lights opposing edges of the regular lens. Surface selects a broader convex highlight.'],
            [<C>highlightWidth</C>, 'GlassContainer', 'Width control, 0–100. At 1 the regular glint spans 1.2px with a faint bleed to 4.8px.'],
            [<C>highlightStrength</C>, 'GlassContainer', 'Highlight strength, 0–10 (default 1).'],
            [<C>backdropSource</C>, 'GlassContainer', 'ID of a separate background-only element. Enables live background refraction in Firefox; the source must not contain the glass.'],
            [<C>refractionProfile</C>, 'GlassContainer', 'Regular (default) uses the rounded bevel from liquid_glass_renderer. Gentle limits the bend and measured selects the earlier iOS 26.2 fit.'],
            [<C>refractionStrength</C>, 'GlassContainer', 'Backdrop bend, 0–10 (default 1). Above 1 allows stronger distortion. Theme refraction must be enabled.'],
            [<C>cornerShape</C>, 'GlassContainer', 'The kit\'s clamped continuous corner by default (superellipse that turns round at full radius, so bubbles are circles and capsules), used consistently across the outline, highlights and refraction; round forces circular corners at every radius. Supply member radii in CSS px.'],
            [<C>spacing</C>, 'GlassContainer', 'Blend distance in px (default 8). Keep it below the gap between bubbles at rest.'],
            [<C>light</C>, 'GlassContainer', <><C>pointer</C> (default) or <C>static</C>.</>],
            [<C>interactive</C>, 'GlassContainer', 'Press response: swell, stretch and glow (default true).'],
            [<C>adaptive</C>, 'GlassContainer', 'Flip small glass light or dark over contrasting content (default true).'],
            [<C>glassId</C>, 'GlassGroup, ToolbarGroup', 'Stable identity across renders and layouts.'],
            [<C>glassUnion</C>, 'GlassGroup, ToolbarGroup', 'Groups with the same name share one shape.'],
            [<C>glassMotion</C>, 'GlassGroup, ToolbarGroup', <><C>follow</C> for bubbles that animate their own size (Dock, search do this already).</>],
          ]}
        />
        <Callout title="Keep the backdrop visible">
          Don't put <C>filter</C>, <C>opacity</C>, <C>mask</C> or <C>clip-path</C> on the container or its
          ancestors: the blur would stop seeing the page behind it. Fade bubbles out by making them{' '}
          <C>inert</C>, setting <C>data-glass-hidden</C> or removing them; the container absorbs their glass into the nearest bubble.
        </Callout>
      </Section>

      <Section title="Adapting to what is behind">
        <p>
          Small glass (up to 72px tall) flips between light and dark to stay legible over what scrolls
          under it, like Apple's bars over photos. The browser can't read pixels, so mark media regions
          with <C>{'data-lab-backdrop="dark"'}</C> or <C>"light"</C>; elsewhere the first solid background
          colour behind the glass decides. Taller glass keeps the theme's colours. Adaptation changes contrast and tint without switching the reflection lighting. Turn it off with{' '}
          <C>{'adaptive={false}'}</C>.
        </p>
      </Section>

      <Section title="Glass style">
        <p>
          The app's <C>ThemeConfig</C> <C>glass</C> option sets how all of it behaves: <C>liquid</C>{' '}
          (default) has the moving light, the press response and the bend, <C>transparent</C> keeps the
          clear material and the morphs without the liquid effect (no bend, a fixed light, no press
          response), <C>solid</C> paints opaque chrome for dense tools. Try it in Customize.
        </p>
        <p>
          Controls follow the same style. The moving part of a slider, a switch, a segmented control
          and a tab bar turns into a glass lens while pressed (<C>GlassLensLayer</C>), measured from iOS
          26.2’s held controls (<C>research/liquid-glass/LENS-MEASURED.md</C>). It is not this
          container’s material: lenses never blur, brighten or magnify, and carry their own shade, rim
          and shadow. A <C>liquid</C> lens grows past its control and bends what it covers through an
          SVG backdrop filter in Chromium: a thumb by its measured profile (<C>lensBend</C>), the
          selection pill of a segmented control or tab bar by UIKit’s lens (<C>LENS_OPTICS</C>, ported
          from liquid_glass_widgets: the backdrop pulled outward into the rim, the selected labels
          folded inward at it by <C>LensContentWarp</C>, both split through a five-tap spectrum); a{' '}
          <C>transparent</C> lens is clear and unbent; <C>solid</C> keeps the controls’ rest paint.
        </p>
      </Section>

      <Section title="Clear to tinted, blur and refraction">
        <p>
          On the regular lens, <C>glassTint</C> moves from clear at <C>0</C> through the regular
          material at the default <C>0.5</C> to fully tinted regular at <C>1</C>. Light and dark
          appearances have separate transmission and color curves. The glint follows the outline
          and picks up color from the backdrop. Compare the three on the grid and color backgrounds
          in the <a href="/foundations/glass-reflections">Glass reflections</a> guide.
        </p>
        <p>
          <C>glassRefraction</C> (default on) bends what is behind the glass at its edges, like a lens,
          through a quarter-circle bevel. The regular face uses a bevel up to 20px wide with an inward displacement up to 60px, capped to fit the bubble. A bounded displacement map follows the outline during presses, dragging and merges; rigid moves reuse the same map. The lens stays active throughout the motion. Chromium filters the actual backdrop directly. In Firefox, pass <C>backdropSource</C>, the ID of a separate background-only element: the glass captures that layer as a live element image and filters it normally. Keep the source and glass as siblings: capturing an ancestor containing the glass would create a recursive image. A scroller can't be a source (Firefox scrolls it on the compositor, so a copy of it trails the content), so glass floating over a ScrollArea keeps CSS glass in Firefox. Without a source, Firefox keeps CSS glass. Safari keeps CSS glass without the bend. <C>glassBlur</C> (default off) adds frost according to tint and the shorter side of the glass. Reduced transparency and
          increased contrast turn all of it into an opaque surface; increased contrast also draws an
          outline. Try the Liquid Glass slider in Customize.
        </p>
      </Section>

      <Section title="Guidelines">
        <DoDont
          doItems={[
            'One container per floating row: an app bar, a toolbar, a dock area.',
            'Let layout state decide grouping; the glass animates whatever changed.',
            'Leave gaps between separate bubbles larger than spacing.',
          ]}
          dontItems={[
            'Nest containers, or put a container inside a bubble.',
            'Animate bubbles yourself with transforms; change the layout and let the container move them.',
            'Use glass for content. Cards and panels stay on opaque surfaces.',
          ]}
        />
      </Section>

      <Section title="Accessibility">
        <p>
          The material is decorative (<C>aria-hidden</C>) and ignores the pointer; focus, Tab order and
          group names never change during a morph. With reduced motion, layouts change at once and presses don't swell, stretch or glow. With
          reduced transparency or increased contrast the material is opaque, without the light rim. In forced
          colors every bubble draws its own system border. Without JavaScript bubbles paint themselves.
        </p>
      </Section>
    </>
  )
}

export default definePage({
  section: 'components',
  id: 'glass-container',
  title: 'Glass container',
  group: 'Containment',
  order: 21,
  summary: 'One liquid-glass material for a row of bubbles, so they merge, split and share light.',
  importLine: "import { GlassContainer } from '@feeef.dev/ui/glass'",
  source: 'src/glass/container.tsx',
  api: ['GlassContainer'],
  keywords: ['glass', 'liquid glass', 'merge', 'split', 'morph', 'bubble', 'union', 'blend', 'spacing', 'light'],
  Overview,
  examples: examplesFrom(
    import.meta.glob('./examples/*.tsx', { eager: true }),
    import.meta.glob('./examples/*.tsx', { eager: true, query: '?raw', import: 'default' }),
    import.meta.glob('./examples/*.dart', { eager: true, query: '?raw', import: 'default' })
  ),
  Preview: () => (
    <GlassContainer tint={0} className="glass-row" style={{ gap: 4 }} spacing={12}>
      <ToolbarGroup label="Share">
        <IconButton variant="text" appearance="toolbar" aria-label="Share">
          <F7SquareArrowUp />
        </IconButton>
      </ToolbarGroup>
      <ToolbarGroup label="Copy">
        <IconButton variant="text" appearance="toolbar" aria-label="Copy">
          <F7DocOnDoc />
        </IconButton>
      </ToolbarGroup>
    </GlassContainer>
  ),
})
