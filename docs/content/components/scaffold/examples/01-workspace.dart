import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

const _pages = [
  (label: 'Products', icon: F7Icons.cubeBox),
  (label: 'Deliveries', icon: F7Icons.shippingbox),
  (label: 'Customers', icon: F7Icons.person2),
];

/// The pages inside Orders. `null` is every order.
const _rooms = [
  (id: null, label: 'All orders'),
  (id: 'open', label: 'Open'),
  (id: 'confirmed', label: 'Confirmed'),
  (id: 'shipped', label: 'Shipped'),
  (id: 'delivered', label: 'Delivered'),
];

const _orders = [
  (
    id: '#1048',
    customer: 'Amina Benali',
    city: 'Alger',
    total: '4 500 DA',
    room: 'open',
  ),
  (
    id: '#1047',
    customer: 'Yacine Haddad',
    city: 'Oran',
    total: '2 900 DA',
    room: 'open',
  ),
  (
    id: '#1046',
    customer: 'Sara Meziane',
    city: 'Constantine',
    total: '7 200 DA',
    room: 'confirmed',
  ),
  (
    id: '#1045',
    customer: 'Karim Saidi',
    city: 'Blida',
    total: '3 100 DA',
    room: 'shipped',
  ),
  (
    id: '#1044',
    customer: 'Lina Cherif',
    city: 'Sétif',
    total: '5 650 DA',
    room: 'shipped',
  ),
  (
    id: '#1043',
    customer: 'Omar Belkacem',
    city: 'Annaba',
    total: '1 800 DA',
    room: 'delivered',
  ),
];

class Workspace extends StatefulWidget {
  const Workspace({super.key});

  @override
  State<Workspace> createState() => _WorkspaceState();
}

class _WorkspaceState extends State<Workspace> {
  String _page = 'Orders';
  String? _room;

  String get _title => _page == 'Orders'
      ? _rooms.firstWhere((room) => room.id == _room).label
      : _page;

  void _select(String page, [String? room]) => setState(() {
    _page = page;
    _room = room;
  });

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final c = theme.colors;
    final orders = _orders.where((o) => _room == null || o.room == _room);
    return _Frame(
      // The demo frame is a small page, so it switches to the drawer below 560px instead of 720px.
      child: Scaffold(
        contentLabel: _title,
        compactBreakpoint: 560,
        // The rows follow the scaffold by themselves: icons in the rail, and a choice closes the drawer.
        side: ScaffoldSide(
          leading: const ScaffoldSideHeader(child: Text('Atlas Store')),
          trailing: AccountRow(
            name: 'Amina Benali',
            detail: 'amina@atlas.dz',
            actions: [
              CommandAction(
                id: 'settings',
                label: 'Settings',
                icon: const F7Icon(F7Icons.gear),
                onAction: () => _select('Settings'),
              ),
              CommandAction(
                id: 'out',
                label: 'Sign out',
                icon: const F7Icon(F7Icons.squareArrowRight),
                destructive: true,
                onAction: () {},
              ),
            ],
            children: const [ThemeSwitch()],
          ),
          child: NavigationList(
            label: 'Store pages',
            children: [
              NavigationGroup(
                label: 'Orders',
                icon: const F7Icon(F7Icons.bag),
                active: _page == 'Orders',
                children: [
                  for (final room in _rooms)
                    NavigationItem(
                      label: room.label,
                      trailing: Text(
                        '${_orders.where((o) => room.id == null || o.room == room.id).length}',
                      ),
                      active: _page == 'Orders' && _room == room.id,
                      onSelect: () => _select('Orders', room.id),
                    ),
                ],
              ),
              for (final item in _pages)
                NavigationItem(
                  label: item.label,
                  icon: F7Icon(item.icon),
                  active: _page == item.label,
                  onSelect: () => _select(item.label),
                ),
            ],
          ),
        ),
        appBar: Builder(
          builder: (context) {
            final state = Scaffold.of(context);
            return ScaffoldAppBar(
              leading:
                  state.compact || state.sideMode == ScaffoldSideMode.hidden
                  ? const ToolbarGroup(
                      label: 'Navigation',
                      children: [ScaffoldToggleButton()],
                    )
                  : null,
              trailing: ToolbarGroup(
                label: 'Page actions',
                children: [
                  IconButton(
                    variant: .text,
                    appearance: .toolbar,
                    ariaLabel: 'Search orders',
                    onClick: () {},
                    icon: const F7Icon(F7Icons.search),
                  ),
                ],
              ),
              child: ToolbarGroup(
                label: 'Current page',
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Text(
                      _title,
                      maxLines: 1,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        ),
        bottom: Dock(
          label: 'Order actions',
          children: [
            Button(
              variant: .filled,
              onClick: () {},
              children: const [F7Icon(F7Icons.plus), Text('New order')],
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 8,
          children: [
            for (final order in orders)
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 12,
                ),
                decoration: BoxDecoration(
                  color: c.surface,
                  border: Border.all(color: c.line),
                  borderRadius: BorderRadius.circular(theme.sizes.radiusSmall),
                ),
                child: DefaultTextStyle.merge(
                  style: const TextStyle(fontSize: 13),
                  child: Row(
                    spacing: 12,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: 2,
                          children: [
                            Text(
                              '${order.id} · ${order.customer}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              '${order.city} · Cash on delivery',
                              style: TextStyle(
                                fontSize: 13 / 1.2,
                                color: c.muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Text(
                        order.total,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// `.scaffold-demo-frame`: a scaffold fills its parent, so the demo gets a bounded box.
class _Frame extends StatelessWidget {
  const _Frame({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = ThemeProvider.of(context);
    final radius = BorderRadius.circular(theme.sizes.radiusPanel);
    return Container(
      width: double.infinity,
      height: 420,
      foregroundDecoration: BoxDecoration(
        border: Border.all(color: theme.colors.line),
        borderRadius: radius,
      ),
      decoration: BoxDecoration(
        color: theme.colors.ground,
        borderRadius: radius,
      ),
      clipBehavior: Clip.antiAlias,
      child: Padding(padding: const EdgeInsets.all(1), child: child),
    );
  }
}
