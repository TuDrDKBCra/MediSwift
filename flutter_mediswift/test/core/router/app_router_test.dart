import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mediswift_responsive_flutter/core/router/app_router.dart';

void main() {
  group('Declarative AppRouter Tests', () {
    late AppRouteInformationParser parser;

    setUp(() {
      parser = const AppRouteInformationParser();
    });

    test('Parsea ruta raíz o /queue a QueueRoutePath', () async {
      final resRoot = await parser.parseRouteInformation(
        RouteInformation(uri: Uri.parse('/')),
      );
      expect(resRoot, isA<QueueRoutePath>());

      final resQueue = await parser.parseRouteInformation(
        RouteInformation(uri: Uri.parse('/queue')),
      );
      expect(resQueue, isA<QueueRoutePath>());
    });

    test('Parsea ruta profunda /patient/:id a PatientDetailRoutePath', () async {
      final res = await parser.parseRouteInformation(
        RouteInformation(uri: Uri.parse('/patient/MC-12345')),
      );
      expect(res, isA<PatientDetailRoutePath>());
      expect((res as PatientDetailRoutePath).id, 'MC-12345');
    });

    test('Parsea ruta profunda /clinical/:id a ClinicalSheetRoutePath', () async {
      final res = await parser.parseRouteInformation(
        RouteInformation(uri: Uri.parse('/clinical/EXP-9988')),
      );
      expect(res, isA<ClinicalSheetRoutePath>());
      expect((res as ClinicalSheetRoutePath).id, 'EXP-9988');
    });

    test('Restaura URL en formato canónico para sincronización de barra de direcciones', () {
      final queueInfo = parser.restoreRouteInformation(const QueueRoutePath());
      expect(queueInfo?.uri.toString(), '/queue');

      final clinInfo = parser.restoreRouteInformation(const ClinicalSheetRoutePath('MC-001'));
      expect(clinInfo?.uri.toString(), '/clinical/MC-001');

      final pharmInfo = parser.restoreRouteInformation(const PharmacyRoutePath());
      expect(pharmInfo?.uri.toString(), '/pharmacy');
    });
  });
}
