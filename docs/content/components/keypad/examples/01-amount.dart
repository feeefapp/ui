import 'package:feeef_ui/feeef_ui.dart';
import 'package:flutter/widgets.dart';

class Amount extends StatefulWidget {
  const Amount({super.key});

  @override
  State<Amount> createState() => _AmountState();
}

class _AmountState extends State<Amount> {
  int amount = 0;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 360,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      spacing: 16,
      children: [
        Text(
          '$amount DA',
          style: const TextStyle(fontSize: 40, fontWeight: FontWeight.w700),
        ),
        Keypad(
          extraKey: '00',
          onKey: (key) => setState(() {
            amount = int.parse('$amount$key').clamp(0, 99999999);
          }),
          onDelete: () => setState(() => amount = amount ~/ 10),
        ),
      ],
    ),
  );
}
