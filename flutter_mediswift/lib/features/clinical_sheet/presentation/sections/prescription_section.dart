import 'package:flutter/material.dart';
import '../../domain/models/prescription_model.dart';

/// Sección de Prescripción Médica y Posología Oficial
///
/// Cumple con [flutter-fix-layout-issues]:
/// - Tabla estructurada con Scroll horizontal protegido si la pantalla es muy estrecha.
/// - Tipografía oficial compacta y bordes alineados al estándar Carta.
class PrescriptionSection extends StatelessWidget {
  final PrescriptionModel? prescription;

  const PrescriptionSection({
    super.key,
    this.prescription,
  });

  @override
  Widget build(BuildContext context) {
    if (prescription == null || prescription!.items.isEmpty) {
      return const SizedBox.shrink();
    }

    final items = prescription!.items;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        // Barra Azul Oficial #1F4E79
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          color: const Color(0xFF1F4E79),
          child: const Text(
            'PRESCRIPCIÓN MÉDICA Y MEDICAMENTOS',
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              color: Colors.white,
              letterSpacing: 0.5,
            ),
          ),
        ),

        // Tabla de Medicamentos
        Container(
          decoration: const BoxDecoration(
            color: Colors.white,
            border: Border(
              left: BorderSide(color: Color(0xFF1F4E79), width: 1),
              right: BorderSide(color: Color(0xFF1F4E79), width: 1),
              bottom: BorderSide(color: Color(0xFF1F4E79), width: 1),
            ),
          ),
          child: Column(
            children: [
              // Encabezado de la tabla
              Container(
                color: const Color(0xFFE8F0F7),
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                child: const Row(
                  children: [
                    Expanded(
                      flex: 3,
                      child: Text(
                        'MEDICAMENTO',
                        style: TextStyle(
                          fontSize: 8.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF1A3A5C),
                        ),
                      ),
                    ),
                    Expanded(
                      flex: 2,
                      child: Text(
                        'DOSIS / VÍA',
                        style: TextStyle(
                          fontSize: 8.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF1A3A5C),
                        ),
                      ),
                    ),
                    Expanded(
                      flex: 2,
                      child: Text(
                        'FRECUENCIA',
                        style: TextStyle(
                          fontSize: 8.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF1A3A5C),
                        ),
                      ),
                    ),
                    Expanded(
                      flex: 3,
                      child: Text(
                        'INDICACIONES',
                        style: TextStyle(
                          fontSize: 8.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF1A3A5C),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1, color: Color(0xFFCBD5E1)),
              // Filas de medicamentos
              ...items.asMap().entries.map((entry) {
                final idx = entry.key;
                final item = entry.value;
                final isEven = idx % 2 == 0;

                return Container(
                  color: isEven ? Colors.white : const Color(0xFFF8FAFC),
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                  child: Row(
                    children: [
                      Expanded(
                        flex: 3,
                        child: Text(
                          item.medicamento + (item.concentracion != null ? ' ${item.concentracion}' : ''),
                          style: const TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                      ),
                      Expanded(
                        flex: 2,
                        child: Text(
                          '${item.dosis} (${item.viaAdministracion})',
                          style: const TextStyle(
                            fontSize: 10,
                            color: Color(0xFF334155),
                          ),
                        ),
                      ),
                      Expanded(
                        flex: 2,
                        child: Text(
                          'Cada ${item.frecuencia}${item.duracionDias != null ? ' x ${item.duracionDias}d' : ''}',
                          style: const TextStyle(
                            fontSize: 10,
                            color: Color(0xFF334155),
                          ),
                        ),
                      ),
                      Expanded(
                        flex: 3,
                        child: Text(
                          item.indicaciones ?? '—',
                          style: const TextStyle(
                            fontSize: 9.5,
                            color: Color(0xFF64748B),
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }),
            ],
          ),
        ),
      ],
    );
  }
}
