import 'package:flutter/material.dart';
import '../../../core/layout/adaptive_breakpoints.dart';

/// Sección Oficial de Signos Vitales y Somatometría
///
/// Implementado según [flutter-build-responsive-layout] y [flutter-fix-layout-issues]:
/// Adapta el número de columnas (2 en móvil, 4 en tablet/desktop) y previene
/// RenderFlex overflow mediante contención flexible y escalado tipográfico inteligente.
class SignosVitalesSection extends StatelessWidget {
  const SignosVitalesSection({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          color: const Color(0xFF1F4E79),
          child: const Text(
            '2. SIGNOS VITALES Y SOMATOMETRÍA',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w800,
              color: Colors.white,
              letterSpacing: 0.5,
            ),
          ),
        ),
        LayoutBuilder(
          builder: (context, constraints) {
            final formFactor = AdaptiveBreakpoints.getFormFactorFromWidth(constraints.maxWidth);
            final int crossAxisCount = formFactor == DisplayFormFactor.compact ? 2 : 4;

            final signs = [
              _VitalSign('T.A.', '120/80', 'mmHg', Icons.speed),
              _VitalSign('F.C.', '74', 'lpm', Icons.favorite_border),
              _VitalSign('F.R.', '18', 'rpm', Icons.air),
              _VitalSign('TEMP', '36.6', '°C', Icons.thermostat_outlined),
              _VitalSign('SpO2', '98', '%', Icons.water_drop_outlined),
              _VitalSign('PESO', '78.5', 'kg', Icons.fitness_center),
              _VitalSign('TALLA', '1.74', 'm', Icons.height),
              _VitalSign('IMC', '25.9', 'Normal', Icons.calculate_outlined),
            ];

            return Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                border: Border.all(color: const Color(0xFFCBD5E1)),
              ),
              child: GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: signs.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: crossAxisCount,
                  crossAxisSpacing: 8,
                  mainAxisSpacing: 8,
                  childAspectRatio: formFactor == DisplayFormFactor.compact ? 2.4 : 2.6,
                ),
                itemBuilder: (context, index) {
                  final s = signs[index];
                  return Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(6),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Row(
                      children: [
                        Icon(s.icon, size: 18, color: const Color(0xFF0284C7)),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                s.label,
                                style: const TextStyle(
                                  fontSize: 9.5,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF64748B),
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: Alignment.centerLeft,
                                child: RichText(
                                  text: TextSpan(
                                    children: [
                                      TextSpan(
                                        text: s.value,
                                        style: const TextStyle(
                                          fontSize: 13,
                                          fontWeight: FontWeight.w800,
                                          color: Color(0xFF0F172A),
                                        ),
                                      ),
                                      TextSpan(
                                        text: ' ${s.unit}',
                                        style: const TextStyle(
                                          fontSize: 9,
                                          color: Color(0xFF94A3B8),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            );
          },
        ),
      ],
    );
  }
}

class _VitalSign {
  final String label;
  final String value;
  final String unit;
  final IconData icon;

  _VitalSign(this.label, this.value, this.unit, this.icon);
}
