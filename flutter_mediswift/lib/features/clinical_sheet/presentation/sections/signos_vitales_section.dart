import 'package:flutter/material.dart';
import '../../domain/models/vital_signs_model.dart';

/// Sección Oficial de Signos Vitales y Somatometría (Cuadrícula 4 × 2)
///
/// Cumple con ref_evolucion.pdf:
/// - Fila 1: PESO (kg) | TALLA (cm) | IMC | T/A (mmHg)
/// - Fila 2: FC (lpm)  | FR (rpm)   | TEMP (°C) | SpO2 (%)
/// - Valores vacíos muestran estrictamente bare '—' sin unidades huérfanas pegadas.
/// - Bordes finos 1px y encabezados #E8F0F7 / #EAF1F7.
class SignosVitalesSection extends StatelessWidget {
  final VitalSignsModel? vitalSigns;

  const SignosVitalesSection({
    super.key,
    this.vitalSigns,
  });

  @override
  Widget build(BuildContext context) {
    final vs = vitalSigns ?? const VitalSignsModel();

    final pesoStr = vs.pesoKg != null && vs.pesoKg! > 0 ? '${vs.pesoKg} kg' : '—';
    final tallaStr = vs.tallaCm != null && vs.tallaCm! > 0 ? '${vs.tallaCm} cm' : '—';
    final imcVal = vs.imc ?? VitalSignsModel.calculateImc(vs.pesoKg, vs.tallaCm);
    final imcStr = imcVal != null ? '$imcVal (${vs.imcCategory})' : '—';
    final taStr = vs.presionArterial != null && vs.presionArterial!.trim().isNotEmpty && vs.presionArterial != '—'
        ? '${vs.presionArterial} mmHg'
        : '—';

    final fcStr = vs.frecuenciaCardiaca != null && vs.frecuenciaCardiaca! > 0 ? '${vs.frecuenciaCardiaca} lpm' : '—';
    final frStr = vs.frecuenciaRespiratoria != null && vs.frecuenciaRespiratoria! > 0 ? '${vs.frecuenciaRespiratoria} rpm' : '—';
    final tempStr = vs.temperaturaC != null && vs.temperaturaC! > 0 ? '${vs.temperaturaC} °C' : '—';
    final spo2Str = vs.saturacionOxigeno != null && vs.saturacionOxigeno! > 0 ? '${vs.saturacionOxigeno} %' : '—';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Barra Azul Oficial
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          color: const Color(0xFF1F4E79),
          child: const Text(
            'SIGNOS VITALES Y SOMATOMETRÍA',
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              color: Colors.white,
              letterSpacing: 0.6,
            ),
          ),
        ),

        // Cuadrícula 4x2
        LayoutBuilder(
          builder: (context, constraints) {
            final isNarrow = constraints.maxWidth < 540;

            if (isNarrow) {
              // 2 columnas en pantallas muy estrechas
              return Container(
                decoration: BoxDecoration(
                  border: Border.all(color: const Color(0xFF1F4E79), width: 1),
                ),
                child: Column(
                  children: [
                    _buildRow([
                      _CellData('PESO', pesoStr),
                      _CellData('TALLA', tallaStr),
                    ]),
                    const Divider(height: 1, color: Color(0xFF1F4E79)),
                    _buildRow([
                      _CellData('IMC', imcStr),
                      _CellData('T/A', taStr),
                    ]),
                    const Divider(height: 1, color: Color(0xFF1F4E79)),
                    _buildRow([
                      _CellData('FC', fcStr),
                      _CellData('FR', frStr),
                    ]),
                    const Divider(height: 1, color: Color(0xFF1F4E79)),
                    _buildRow([
                      _CellData('TEMP', tempStr),
                      _CellData('SpO2', spo2Str),
                    ]),
                  ],
                ),
              );
            }

            // 4 columnas oficial en Tablet / Desktop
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
                  // Fila 1: PESO | TALLA | IMC | T/A
                  IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(child: _buildCell('PESO', pesoStr, hasRightBorder: true)),
                        Expanded(child: _buildCell('TALLA', tallaStr, hasRightBorder: true)),
                        Expanded(child: _buildCell('IMC', imcStr, hasRightBorder: true)),
                        Expanded(child: _buildCell('T/A', taStr)),
                      ],
                    ),
                  ),
                  const Divider(height: 1, thickness: 1, color: Color(0xFF1F4E79)),
                  // Fila 2: FC | FR | TEMP | SpO2
                  IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(child: _buildCell('FC', fcStr, hasRightBorder: true)),
                        Expanded(child: _buildCell('FR', frStr, hasRightBorder: true)),
                        Expanded(child: _buildCell('TEMP', tempStr, hasRightBorder: true)),
                        Expanded(child: _buildCell('SpO2', spo2Str)),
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

  Widget _buildRow(List<_CellData> cells) {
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
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            child: Text(
              value,
              style: TextStyle(
                fontSize: 10.5,
                fontWeight: FontWeight.w700,
                color: value == '—' ? const Color(0xFF94A3B8) : const Color(0xFF0F172A),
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

class _CellData {
  final String label;
  final String value;
  const _CellData(this.label, this.value);
}
