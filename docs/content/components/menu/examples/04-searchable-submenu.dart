import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart' hide Action;

const _couriers = [
  'Yalidine',
  'ZR Express',
  'Maystro',
  'Ecotrack',
  'Noest',
  'Procolis',
  'Guepex',
  'World Express',
  'Anderson',
  'DHD',
  'Speed Mail',
  'EMS Algérie',
];

/// A long submenu with its own search field (`GroupAction.search`). Submenus have no flight: they
/// appear beside their row and go at once.
class SearchableSubmenu extends StatefulWidget {
  const SearchableSubmenu({super.key});

  @override
  State<SearchableSubmenu> createState() => _SearchableSubmenuState();
}

class _SearchableSubmenuState extends State<SearchableSubmenu> {
  String _status = 'Order #10482 · Confirmed';

  void _set(String status) => setState(() => _status = status);

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: 12,
    runSpacing: 12,
    alignment: WrapAlignment.center,
    crossAxisAlignment: WrapCrossAlignment.center,
    children: [
      Semantics(liveRegion: true, child: Text(_status)),
      ActionsMenuAnchor(
        label: 'Order actions',
        actions: [
          CommandAction(
            id: 'print',
            label: 'Print shipping label',
            icon: const F7Icon(F7Icons.printer),
            onAction: () => _set('Label sent to printer.'),
          ),
          GroupAction(
            id: 'courier',
            label: 'Send with',
            icon: const F7Icon(F7Icons.shippingbox),
            search: 'Search couriers',
            actions: [
              for (final courier in _couriers)
                CommandAction(
                  id: courier,
                  label: courier,
                  onAction: () => _set('Order #10482 · Sent with $courier'),
                ),
            ],
          ),
          CommandAction(
            id: 'cancel',
            label: 'Cancel order',
            icon: const F7Icon(F7Icons.trash),
            destructive: true,
            onAction: () => _set('Order #10482 · Cancelled'),
          ),
        ],
        builder: (open) => IconButton(
          variant: .text,
          ariaLabel: 'Order actions',
          onClick: open ?? () {},
          icon: const F7Icon(F7Icons.ellipsis),
        ),
      ),
    ],
  );
}
