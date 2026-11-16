import 'package:flutter/material.dart';
import '../../../core/utils/mexican_name_parser.dart';
import '../../queue/domain/patient_item.dart';

/// Sección Oficial de Identificación del Paciente (Cuadrícula 3 + 6)
///
/// Cumple estrictamente con la paridad visual de ref_resumen.pdf / ref_evolucion.pdf:
/// - Encabezado azul #1F4E79: 'IDENTIFICACIÓN DEL PACIENTE'.
/// - Fila 1 (3 columnas): APELLIDO PATERNO | APELLIDO MATERNO | NOMBRE(S).
/// - Fila 2 (6 columnas): FOLIO | FECHA | HORA | EDAD | SEXO | CAMA / UBICACIÓN.
/// - Edad singular ('1 año') y plural ('X años').
class FichaIdentificacionSection extends StatelessWidget {
  final PatientItem patient;
  final String? fechaElaboracion;
  final String? horaElaboracion;

  const FichaIdentificacionSection({
    super.key,
    required this.patient,
    this.fechaElaboracion,
    this.horaElaboracion,
  });

  /// Formatea la edad respetando la regla gramatical estricta: '1 año' vs 'X años'
  static String formatAge(String? raw) {
    if (raw == null || raw.trim().isEmpty || raw.trim() == '—') return '—';
    final clean = raw.replaceAll(RegExp(r'\s*a[ñn]os?', caseSensitive: false), '').trim();
    if (clean.isEmpty) return '—';
    return clean == '1' ? '1 año' : '$clean años';
  }

  @override
  Widget build(BuildContext context) {
    // Desglose de nombres según NOM-024
    final parts = MexicanNameParser.parse(patient.nombreCompleto);
    final apPaterno = parts.apellidoPaterno.isNotEmpty ? parts.apellidoPaterno : '—';
    final apMaterno = parts.apellidoMaterno ?? '—';
    final nombres = [parts.primerNombre, parts.segundoNombre].whereType<String>().where((s) => s.isNotEmpty).join(' ');

    final fecha = fechaElaboracion ?? DateTime.now().toIso8601String().substring(0, 10);
    final hora = horaElaboracion ?? patient.horaLlegada;
    final edadFormateada = formatAge(patient.edad);
    final folio = patient.expediente.isNotEmpty ? patient.expediente : '—';
    final sexo = patient.genero.isNotEmpty ? patient.genero : '—';
    final ubicacion = patient.habitacionOCama.isNotEmpty ? patient.habitacionOCama : 'Ambulatorio';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Barra Azul Oficial
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          color: const Color(0xFF1F4E79),
          child: const Text(
            'IDENTIFICACIÓN DEL PACIENTE',
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              color: Colors.white,
              letterSpacing: 0.6,
            ),
          ),
        ),

        // Cuadrícula 3 + 6 con bordes finos
        LayoutBuilder(
          builder: (context, constraints) {
            final isNarrow = constraints.maxWidth < 600;

            if (isNarrow) {
              // Layout apilado responsivo para móviles estrechos sin overflow
              return Container(
                decoration: BoxDecoration(
                  border: Border.all(color: const Color(0xFF1F4E79), width: 1),
                ),
                child: Column(
                  children: [
                    _buildRow(
                      [
                        _Cell('APELLIDO PATERNO', apPaterno),
                        _Cell('APELLIDO MATERNO', apMaterno),
                      ],
                    ),
                    const Divider(height: 1, color: Color(0xFF1F4E79)),
                    _buildCell('NOMBRE(S)', nombres.isNotEmpty ? nombres : '—', isFullWidth: true),
                    const Divider(height: 1, color: Color(0xFF1F4E79)),
                    _buildRow(
                      [
                        _Cell('FOLIO', folio),
                        _Cell('FECHA', fecha),
                        _Cell('HORA', hora),
                      ],
                    ),
                    const Divider(height: 1, color: Color(0xFF1F4E79)),
                    _buildRow(
                      [
                        _Cell('EDAD', edadFormateada),
                        _Cell('SEXO', sexo),
                        _Cell('CAMA / UBICACIÓN', ubicacion),
                      ],
                    ),
                  ],
                ),
              );
            }

            // Layout 3 + 6 exacto oficial
            return Container(
              decoration: const BoxDecoration(
                border: Border(
                  left: BorderSide(color: Color(0xFF1F4E79), width: 1),
                  right: BorderSide(color: Color(0xFF1F4E79), width: 1),
                  bottom: BorderSide(color: Color(0xFF1F4E79), width: 1),
                ),
              ),
              child: Column(
                children: [
                  // Fila 1: 3 Columnas
                  IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(child: _buildCell('APELLIDO PATERNO', apPaterno, hasRightBorder: true)),
                        Expanded(child: _buildCell('APELLIDO MATERNO', apMaterno, hasRightBorder: true)),
                        Expanded(child: _buildCell('NOMBRE(S)', nombres.isNotEmpty ? nombres : '—')),
                      ],
                    ),
                  ),
                  const Divider(height: 1, thickness: 1, color: Color(0xFF1F4E79)),
                  // Fila 2: 6 Columnas
                  IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(child: _buildCell('FOLIO', folio, hasRightBorder: true)),
                        Expanded(child: _buildCell('FECHA', fecha, hasRightBorder: true)),
                        Expanded(child: _buildCell('HORA', hora, hasRightBorder: true)),
                        Expanded(child: _buildCell('EDAD', edadFormateada, hasRightBorder: true)),
                        Expanded(child: _buildCell('SEXO', sexo, hasRightBorder: true)),
                        Expanded(child: _buildCell('CAMA / UBICACIÓN', ubicacion)),
                      ],
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ],
    );
  }

  Widget _buildRow(List<_Cell> cells) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: cells.asMap().entries.map((entry) {
          final isLast = entry.key == cells.length - 1;
          return Expanded(
            child: _buildCell(
              entry.value.label,
              entry.value.value,
              hasRightBorder: !isLast,
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildCell(
    String label,
    String value, {
    bool hasRightBorder = false,
    bool isFullWidth = false,
  }) {
    return Container(
      decoration: BoxDecoration(
        border: hasRightBorder
            ? const Border(right: BorderSide(color: Color(0xFFCBD5E1), width: 1))
            : null,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          // Etiqueta celeste clásica #E8F0F7
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
            color: const Color(0xFFE8F0F7),
            child: Text(
              label,
              style: const TextStyle(
                fontSize: 8.0,
                fontWeight: FontWeight.w700,
                color: Color(0xFF1A3A5C),
                letterSpacing: 0.3,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          // Valor del campo
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 10.5,
                fontWeight: FontWeight.w700,
                color: Color(0xFF0F172A),
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }
}

class _Cell {
  final String label;
  final String value;
  const _Cell(this.label, this.value);
}
