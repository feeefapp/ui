import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

// Album art drawn from two colours each, so the glass has something to bend.
const _albums = [
  (
    title: 'Night tram',
    artist: 'Lina Cherif',
    art: (Color(0xFF1F8F7A), Color(0xFFC4E86B)),
  ),
  (
    title: 'Heartline',
    artist: 'Omar Belkacem',
    art: (Color(0xFF8A2BE2), Color(0xFFFF5F8F)),
  ),
  (
    title: 'Saltwater',
    artist: 'Sara Meziane',
    art: (Color(0xFF0B4F8A), Color(0xFF5ED1E8)),
  ),
  (
    title: 'Ember',
    artist: 'Karim Saidi',
    art: (Color(0xFFC2410C), Color(0xFFFCD34D)),
  ),
  (
    title: 'Atlas',
    artist: 'Amina Benali',
    art: (Color(0xFF14532D), Color(0xFF86EFAC)),
  ),
  (
    title: 'Kasbah',
    artist: 'Yacine Haddad',
    art: (Color(0xFF7C2D12), Color(0xFFFB7185)),
  ),
  (
    title: 'Low tide',
    artist: 'Lina Cherif',
    art: (Color(0xFF1E3A8A), Color(0xFFA78BFA)),
  ),
  (
    title: 'Static',
    artist: 'Omar Belkacem',
    art: (Color(0xFF3F3F46), Color(0xFFF472B6)),
  ),
];

class Player extends StatefulWidget {
  const Player({super.key});

  @override
  State<Player> createState() => _PlayerState();
}

class _PlayerState extends State<Player> {
  String _tab = 'home';

  @override
  Widget build(BuildContext context) => _Device(
    label: 'A phone showing a music app with a mini player above its tab bar',
    child: TabView(
      label: 'Music',
      value: _tab,
      onChange: (tab) => setState(() => _tab = tab),
      accessory: const _NowPlaying(),
      search: const SearchTab(
        id: 'search',
        label: 'Search',
        content: _Shelf(title: 'Search'),
      ),
      // Filled glyphs where iOS's are (house.fill, square.grid.2x2.fill,
      // music.note.square.stack.fill).
      tabs: const [
        Tab(
          id: 'home',
          label: 'Home',
          icon: LucideIcon(LucideIcons.house, fill: true),
          content: _Shelf(title: 'Home'),
        ),
        Tab(
          id: 'new',
          label: 'New',
          icon: LucideIcon(LucideIcons.layoutGrid, fill: true),
          content: _Shelf(title: 'New'),
        ),
        Tab(
          id: 'radio',
          label: 'Radio',
          icon: LucideIcon(LucideIcons.radio),
          content: _Shelf(title: 'Radio'),
        ),
        Tab(
          id: 'library',
          label: 'Library',
          icon: LucideIcon(LucideIcons.galleryVerticalEnd, fill: true),
          content: _Shelf(title: 'Library'),
        ),
      ],
    ),
  );
}

/// `.demo-album-art`: two soft discs on a ground colour.
class _Art extends StatelessWidget {
  const _Art(this.colors, {this.size, this.radius = 10});
  final (Color, Color) colors;
  final double? size;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final (ground, light) = colors;
    final scale = ThemeProvider.of(context).config.radiusScale;
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius * scale),
      child: SizedBox(
        width: size,
        height: size,
        child: AspectRatio(
          aspectRatio: 1,
          child: CustomPaint(painter: _ArtPainter(ground, light)),
        ),
      ),
    );
  }
}

class _ArtPainter extends CustomPainter {
  _ArtPainter(this.ground, this.light);
  final Color ground, light;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    canvas
      ..drawRect(Offset.zero & size, Paint()..color = ground)
      ..drawCircle(Offset(w * 0.3, w * 0.3), w * 0.28, Paint()..color = light)
      ..drawCircle(
        Offset(w * 0.75, w * 0.8),
        w * 0.35,
        Paint()..color = light.withValues(alpha: 0.6),
      );
  }

  @override
  bool shouldRepaint(_ArtPainter old) =>
      old.ground != ground || old.light != light;
}

class _Shelf extends StatelessWidget {
  const _Shelf({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    return NavigationStack(
      label: title,
      children: [
        NavigationPage(
          key: const ValueKey('root'),
          title: title,
          // `.demo-albums`: two columns, 12 apart, 16 between rows.
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
            child: LayoutBuilder(
              builder: (context, constraints) {
                final width = (constraints.maxWidth - 12) / 2;
                return Wrap(
                  spacing: 12,
                  runSpacing: 16,
                  children: [
                    for (final album in [..._albums, ..._albums])
                      SizedBox(
                        width: width,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: 6,
                          children: [
                            _Art(album.art),
                            _Lines(album.title, album.artist, muted: c.muted),
                          ],
                        ),
                      ),
                  ],
                );
              },
            ),
          ),
        ),
      ],
    );
  }
}

/// A title over a muted subtitle, 13 / 17, ellipsized.
class _Lines extends StatelessWidget {
  const _Lines(this.title, this.subtitle, {required this.muted});
  final String title, subtitle;
  final Color muted;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    mainAxisSize: MainAxisSize.min,
    children: [
      for (final (text, style) in [
        (title, const TextStyle(fontWeight: FontWeight.w600)),
        (subtitle, TextStyle(color: muted)),
      ])
        Text(
          text,
          maxLines: 1,
          softWrap: false,
          overflow: TextOverflow.ellipsis,
          style: style.copyWith(fontSize: 13, height: 17 / 13),
        ),
    ],
  );
}

/// `.demo-player`: iOS 26's music accessory: 32pt art 10pt in, one line of title in Medium 15,
/// then bare play and forward glyphs (filled Lucide at the native symbols' ink sizes) 14.67pt
/// apart and from the end.
class _NowPlaying extends StatefulWidget {
  const _NowPlaying();

  @override
  State<_NowPlaying> createState() => _NowPlayingState();
}

class _NowPlayingState extends State<_NowPlaying> {
  bool _playing = false;
  int _track = 0;

  @override
  Widget build(BuildContext context) {
    final album = _albums[_track % _albums.length];
    return Padding(
      padding: const EdgeInsetsDirectional.only(start: 10, end: 10.67),
      child: Row(
        children: [
          _Art(album.art, size: 32, radius: 7),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text(
                album.title,
                maxLines: 1,
                softWrap: false,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w500,
                  letterSpacing: 0.15,
                ),
              ),
            ),
          ),
          _Glyph(
            label: _playing ? 'Pause' : 'Play',
            onTap: () => setState(() => _playing = !_playing),
            icon: LucideIcon(
              _playing ? LucideIcons.pause : LucideIcons.play,
              size: 16.4,
              fill: true,
            ),
          ),
          const SizedBox(width: 14.67),
          _Glyph(
            label: 'Next track',
            onTap: () => setState(() => _track++),
            icon: const LucideIcon(
              LucideIcons.fastForward,
              size: 24.4,
              fill: true,
            ),
          ),
        ],
      ),
    );
  }
}

/// `.demo-player-button`: a bare glyph that acts as a button.
class _Glyph extends StatelessWidget {
  const _Glyph({required this.label, required this.onTap, required this.icon});
  final String label;
  final VoidCallback onTap;
  final Widget icon;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: label,
    child: GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: IconTheme.merge(
        data: IconThemeData(color: ThemeProvider.of(context).colors.ink),
        child: icon,
      ),
    ),
  );
}

/// The docs' pretend phone (docs/src/blocks/device.tsx): lays [child] out at a real phone size and
/// scales the screen down to fit the column, centred.
class _Device extends StatelessWidget {
  const _Device({required this.label, required this.child});
  final String label;
  final Widget child;

  static const _width = 402.0;
  static const height = 760.0;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final available = constraints.maxWidth;
        final scale = available.isFinite
            ? (available / _width).clamp(0.0, 1.0)
            : 1.0;
        final radius = BorderRadius.circular(44 * theme.config.radiusScale);
        return SizedBox(
          width: available.isFinite ? available : _width,
          height: (height * scale).roundToDouble(),
          child: Center(
            child: Semantics(
              container: true,
              label: label,
              child: Transform.scale(
                scale: scale,
                child: OverflowBox(
                  minWidth: _width,
                  maxWidth: _width,
                  minHeight: height,
                  maxHeight: height,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      borderRadius: radius,
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x59000000),
                          offset: Offset(0, 24),
                          blurRadius: 51,
                          spreadRadius: -32,
                        ),
                      ],
                    ),
                    child: ClipRRect(
                      borderRadius: radius,
                      child: ColoredBox(
                        color: theme.colors.ground,
                        // An iPhone floats its tab bar and accessory 21pt from the screen's sides
                        // and bottom (the kit's default is one shell gap, 8).
                        child: ThemeProvider(
                          config: theme.config.copyWith(
                            metrics: const Metrics(toolbarInset: 21),
                          ),
                          brightness: theme.brightness,
                          child: child,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
