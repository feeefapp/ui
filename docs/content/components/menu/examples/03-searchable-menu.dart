import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart' hide Action;

const _wilayas = [
  '01 Adrar',
  '05 Batna',
  '06 Béjaïa',
  '09 Blida',
  '13 Tlemcen',
  '15 Tizi Ouzou',
  '16 Alger',
  '19 Sétif',
  '23 Annaba',
  '25 Constantine',
  '30 Ouargla',
  '31 Oran',
  '35 Boumerdès',
  '47 Ghardaïa',
];

/// `search` puts a field on top of the menu: it takes focus when the menu opens, filters the rows
/// by label, ↓ and ↑ move through the matches and Enter picks the first one.
class SearchableMenu extends StatefulWidget {
  const SearchableMenu({super.key});

  @override
  State<SearchableMenu> createState() => _SearchableMenuState();
}

class _SearchableMenuState extends State<SearchableMenu> {
  String _wilaya = '16 Alger';

  @override
  Widget build(BuildContext context) => ActionsMenuAnchor(
    label: 'Wilaya',
    search: 'Search wilayas',
    actions: [
      for (final name in _wilayas)
        ToggleAction(
          id: name,
          label: name,
          checked: name == _wilaya,
          onCheckedChange: (_) => setState(() => _wilaya = name),
        ),
    ],
    builder: (open) => Button(
      variant: .outlined,
      onClick: open,
      children: [
        Text('Wilaya · $_wilaya'),
        const F7Icon(F7Icons.chevronDown),
      ],
    ),
  );
}
