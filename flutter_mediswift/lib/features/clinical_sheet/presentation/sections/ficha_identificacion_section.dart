import 'package:flutter/material.dart';
import '../../../core/layout/adaptive_breakpoints.dart';
import '../../queue/domain/patient_item.dart';

class FichaIdentificacionSection extends StatelessWidget {
  final PatientItem patient;

  const FichaIdentificacionSection({super.key, required this.patient});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Encabezado de Sección Oficial AcheSwift / MediSwift
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          color: const Color(0xFF1F4E79),
          child: const Text(
            '1. FICHA DE IDENTIFICACIÓN (NOM-004-SSA3-2012)',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w800,
              color: Colors.white,
              letterSpacing: 0.5,
            ),
          ),
        ),
        // Grid de Campos Adaptable
        LayoutBuilder(
          builder: (context, constraints) {
            final cols = AdaptiveBreakpoints.gridColumnsForWidth(constraints.maxWidth, maxColumns: 3);

            return Container(
              decoration: BoxDecoration(
                border: Border.all(color: const Color(0xFFCBD5E1)),
              ),
              child: Column(
                children: [
                  _buildRow([
                    _FieldData('NOMBRE DEL PACIENTE', patient.nombreCompleto),
                    _FieldData('EDAD / GÉNERO', '${patient.edad} años · ${patient.genero}'),
                    _FieldData('FECHA DE NACIMIENTO', '26/08/1994'),
                  ], cols),
                  const Divider(height: 1, color: Color(0xFFE2E8F0)),
                  _buildRow([
                    _FieldData('EXPEDIENTE / FOLIO', patient.expediente),
                    _FieldData('ASEGURADORA / PLAN', patient.aseguradora),
                    _FieldData('FECHA Y HORA ADMISIÓN', '04/11/2026 ${patient.horaLlegada}'),
                  ], cols),
                  const Divider(height: 1, color: Color(0xFFE2E8F0)),
                  _buildRow([
                    _FieldData('ALERGIAS (LISTA)', 'Negadas (Interrogadas y no referidas)'),
                    _FieldData('MODALIDAD', patient.esAmbulatorio ? 'Ambulatorio' : 'Hospitalizado'),
                    _FieldData('UBICACIÓN ACTUAL', patient.habitacionOCama),
                  ], cols),
                ],
              ),
            );
          },
        ),
      ],
    );
  }

  Widget _buildRow(List<_FieldData> fields, int cols) {
    if (cols == 1) {
      return Column(
        children: fields.map((f) => _buildCell(f, isFullWidth: true)).toList(),
      );
    }

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: fields.asMap().entries.map((entry) {
          final index = entry.key;
          final f = entry.value;
          return Expanded(
            child: Container(
              decoration: BoxDecoration(
                border: Border(
                  right: index < fields.length - 1
                      ? const BorderSide(color: Color(0xFFE2E8F0))
                      : BorderSide.none,
                ),
              ),
              child: _buildCell(f),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildCell(_FieldData field, {bool isFullWidth = false}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            field.label,
            style: const TextStyle(
              fontSize: 9.5,
              fontWeight: FontWeight.w700,
              color: Color(0xFF64748B),
              letterSpacing: 0.3,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            field.value,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: Color(0xFF0F172A),
            ),
          ),
        ],
      ),
    );
  }
}

class _FieldData {
  final String label;
  final String value;
  _FieldData(this.label, this.value);
}
