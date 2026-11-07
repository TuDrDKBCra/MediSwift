import 'package:flutter_test/flutter_test.dart';
import 'package:mediswift_responsive_flutter/core/utils/mexican_name_parser.dart';

void main() {
  group('MexicanNameParser - Dart 3 Pattern Matching & NOM-024 Compliance', () {
    test('Parsea correctamente paciente con 1 solo apellido y 2 nombres de pila', () {
      final parts = MexicanNameParser.parse('Jorge Francisco Avilés');

      expect(parts.primerNombre, equals('Jorge'));
      expect(parts.segundoNombre, equals('Francisco'));
      expect(parts.apellidoPaterno, equals('Avilés'));
      // Regla inquebrantable NOM-024: Si no tiene materno, DEBE ser null (jamás inventado)
      expect(parts.apellidoMaterno, isNull);
    });

    test('Parsea correctamente orden clínico con 1 solo apellido (Paterno Nombres)', () {
      final parts = MexicanNameParser.parse('Avilés Jorge Francisco');

      expect(parts.primerNombre, equals('Jorge'));
      expect(parts.segundoNombre, equals('Francisco'));
      expect(parts.apellidoPaterno, equals('Avilés'));
      expect(parts.apellidoMaterno, isNull);
    });

    test('Parsea correctamente paciente estándar con 1 solo nombre y 1 apellido', () {
      final parts = MexicanNameParser.parse('Juan Pérez');

      expect(parts.primerNombre, equals('Juan'));
      expect(parts.segundoNombre, isNull);
      expect(parts.apellidoPaterno, equals('Pérez'));
      expect(parts.apellidoMaterno, isNull);
    });

    test('Parsea orden clínico con 2 apellidos y 2 nombres (Paterno Materno Nombres)', () {
      final parts = MexicanNameParser.parse('Avilés Zepeda Jorge Francisco');

      expect(parts.primerNombre, equals('Jorge'));
      expect(parts.segundoNombre, equals('Francisco'));
      expect(parts.apellidoPaterno, equals('Avilés'));
      expect(parts.apellidoMaterno, equals('Zepeda'));
    });

    test('Parsea orden estándar con 2 nombres y 2 apellidos (Nombres Paterno Materno)', () {
      final parts = MexicanNameParser.parse('Jorge Francisco Avilés Zepeda');

      expect(parts.primerNombre, equals('Jorge'));
      expect(parts.segundoNombre, equals('Francisco'));
      expect(parts.apellidoPaterno, equals('Avilés'));
      expect(parts.apellidoMaterno, equals('Zepeda'));
    });

    test('Parsea formato con coma y 1 solo apellido', () {
      final parts = MexicanNameParser.parse('Avilés, Jorge Francisco');

      expect(parts.primerNombre, equals('Jorge'));
      expect(parts.segundoNombre, equals('Francisco'));
      expect(parts.apellidoPaterno, equals('Avilés'));
      expect(parts.apellidoMaterno, isNull);
    });

    test('Parsea formato con coma y 2 apellidos', () {
      final parts = MexicanNameParser.parse('Avilés Zepeda, Jorge Francisco');

      expect(parts.primerNombre, equals('Jorge'));
      expect(parts.segundoNombre, equals('Francisco'));
      expect(parts.apellidoPaterno, equals('Avilés'));
      expect(parts.apellidoMaterno, equals('Zepeda'));
    });

    test('Salvagurada NOM-024: Pacientes con 1 apellido NUNCA heredan apellido materno ajeno', () {
      // Simulación de dos pacientes con el mismo nombre y primer apellido
      final paciente1SinMaterno = MexicanNameParser.parse('Jorge Francisco Avilés');
      final paciente2ConMaterno = MexicanNameParser.parse('Jorge Francisco Avilés Zepeda');

      expect(paciente1SinMaterno.apellidoMaterno, isNull);
      expect(paciente2ConMaterno.apellidoMaterno, equals('Zepeda'));

      // Verificar que son entidades separadas con diferente estructura de filiación
      expect(paciente1SinMaterno.apellidoMaterno != paciente2ConMaterno.apellidoMaterno, isTrue);
    });
  });
}
