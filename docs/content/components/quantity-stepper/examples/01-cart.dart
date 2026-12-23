import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Cart extends StatefulWidget {
  const Cart({super.key});

  @override
  State<Cart> createState() => _CartState();
}

class _CartState extends State<Cart> {
  final lines = {'T-shirt': 2, 'Cap': 1};

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 560,
    child: ListSection(
      children: [
        for (final MapEntry(key: name, value: count) in lines.entries)
          ListRow(
            title: Text(name),
            wideTrailing: true,
            trailing: QuantityStepper(
              label: name,
              value: count,
              onValueChange: (next) => setState(() => lines[name] = next),
              onRemove: () => setState(() => lines.remove(name)),
            ),
          ),
      ],
    ),
  );
}
