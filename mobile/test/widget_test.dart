import 'package:flutter_test/flutter_test.dart';
import 'package:boda_mule/main.dart';

void main() {
  testWidgets('App renders login screen', (WidgetTester tester) async {
    await tester.pumpWidget(const BodaMuleApp());
    // Verify the app renders
    expect(find.text('Boda-Mule'), findsOneWidget);
  });
}
