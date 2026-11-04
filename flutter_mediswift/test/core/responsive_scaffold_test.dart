import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mediswift_responsive_flutter/core/layout/adaptive_breakpoints.dart';
import 'package:mediswift_responsive_flutter/core/layout/responsive_scaffold.dart';

void main() {
  group('Pruebas de Factor de Forma y Breakpoints Adaptables', () {
    test('Calcula correctamente los factores de forma', () {
      expect(AdaptiveBreakpoints.getFormFactorFromWidth(375.0), DisplayFormFactor.compact);
      expect(AdaptiveBreakpoints.getFormFactorFromWidth(599.0), DisplayFormFactor.compact);
      expect(AdaptiveBreakpoints.getFormFactorFromWidth(600.0), DisplayFormFactor.medium);
      expect(AdaptiveBreakpoints.getFormFactorFromWidth(839.0), DisplayFormFactor.medium);
      expect(AdaptiveBreakpoints.getFormFactorFromWidth(840.0), DisplayFormFactor.expanded);
      expect(AdaptiveBreakpoints.getFormFactorFromWidth(1920.0), DisplayFormFactor.expanded);
    });

    test('Calcula correctamente columnas de cuadrícula clínica', () {
      expect(AdaptiveBreakpoints.gridColumnsForWidth(375.0, maxColumns: 3), 1);
      expect(AdaptiveBreakpoints.gridColumnsForWidth(768.0, maxColumns: 3), 2);
      expect(AdaptiveBreakpoints.gridColumnsForWidth(1280.0, maxColumns: 3), 3);
    });

    testWidgets('Móvil (< 600 dp): Renderiza NavigationBar inferior y no NavigationRail', (tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        MaterialApp(
          home: ResponsiveScaffold(
            master: const Text('Master Queue'),
            detail: const Text('Detail Sheet'),
            selectedNavIndex: 0,
            onNavChanged: (_) {},
          ),
        ),
      );

      expect(find.byType(NavigationBar), findsOneWidget);
      expect(find.byType(NavigationRail), findsNothing);
    });

    testWidgets('Tablet (600..840 dp): Renderiza NavigationRail y vista dividida', (tester) async {
      tester.view.physicalSize = const Size(768, 1024);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        MaterialApp(
          home: ResponsiveScaffold(
            master: const Text('Master Queue'),
            detail: const Text('Detail Sheet'),
            selectedNavIndex: 0,
            onNavChanged: (_) {},
          ),
        ),
      );

      expect(find.byType(NavigationRail), findsOneWidget);
      expect(find.byType(NavigationBar), findsNothing);
      expect(find.text('Master Queue'), findsOneWidget);
      expect(find.text('Detail Sheet'), findsOneWidget);
    });

    testWidgets('Desktop (> 840 dp): Renderiza barra lateral y expediente acotado', (tester) async {
      tester.view.physicalSize = const Size(1280, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        MaterialApp(
          home: ResponsiveScaffold(
            master: const Text('Master Queue'),
            detail: const Text('Detail Sheet'),
            selectedNavIndex: 0,
            onNavChanged: (_) {},
          ),
        ),
      );

      expect(find.byType(NavigationBar), findsNothing);
      expect(find.byType(NavigationRail), findsNothing);
      expect(find.text('Master Queue'), findsOneWidget);
      expect(find.text('Detail Sheet'), findsOneWidget);
      expect(find.text('Expediente & Cola'), findsOneWidget);
    });
  });
}
