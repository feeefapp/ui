import 'package:flutter/widgets.dart';

import '../theme.dart';

/// Delivery state of a message you sent.
enum ChatStatus { queued, sent, delivered, read, failed }

/// Tick geometry in a 16 × 11 box: the same points the web kit's `ChatTicks` draws.
const chatTickBox = Size(16, 11);
const chatTickFront = [6.0, 6.0, 9.0, 9.0, 15.0, 2.0];
const chatTickBack = [1.0, 6.0, 4.0, 9.0, 10.0, 2.0];
const chatClockHands = [11.0, 3.2, 11.0, 5.6, 12.6, 6.6];

/// The delivery mark of an outgoing message: a clock while it is queued, one tick when sent, two
/// when delivered, two in the accent when read, and a red dot with "!" when it failed.
/// Decorative: the accessible state is the text next to it. Ticks never mirror in right-to-left.
class ChatTicks extends StatelessWidget {
  const ChatTicks({super.key, required this.status, this.color});

  final ChatStatus status;

  /// Colour of a clock or grey ticks, for a mark over a picture. Default: the muted ink.
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = ThemeProvider.of(context).colors;
    final color = switch (status) {
      ChatStatus.read => c.focus,
      ChatStatus.failed => c.danger,
      _ => this.color ?? c.muted,
    };
    return ExcludeSemantics(
      child: SizedBox.fromSize(
        size: chatTickBox,
        child: CustomPaint(painter: _TickPainter(status, color, c.onDanger)),
      ),
    );
  }
}

class _TickPainter extends CustomPainter {
  _TickPainter(this.status, this.color, this.onFailed);
  final ChatStatus status;
  final Color color;
  final Color onFailed;

  Path _line(List<double> p) => Path()
    ..moveTo(p[0], p[1])
    ..lineTo(p[2], p[3])
    ..lineTo(p[4], p[5]);

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    switch (status) {
      case ChatStatus.queued:
        final thin = stroke..strokeWidth = 1.2;
        canvas.drawCircle(const Offset(11, 5.5), 4.3, thin);
        canvas.drawPath(_line(chatClockHands), thin);
      case ChatStatus.sent:
        canvas.drawPath(_line(chatTickFront), stroke);
      case ChatStatus.delivered || ChatStatus.read:
        canvas.drawPath(_line(chatTickFront), stroke);
        canvas.drawPath(_line(chatTickBack), stroke);
      case ChatStatus.failed:
        canvas.drawCircle(const Offset(11, 5.5), 5, Paint()..color = color);
        final mark = Paint()
          ..color = onFailed
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.4
          ..strokeCap = StrokeCap.round;
        canvas.drawLine(const Offset(11, 3.1), const Offset(11, 6.1), mark);
        canvas.drawCircle(
          const Offset(11, 7.9),
          0.75,
          Paint()..color = onFailed,
        );
    }
  }

  @override
  bool shouldRepaint(_TickPainter old) =>
      old.status != status || old.color != color || old.onFailed != onFailed;
}
