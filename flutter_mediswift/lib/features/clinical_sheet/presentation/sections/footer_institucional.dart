import 'package:flutter/material.dart';

/// Pie Oficial Institucional de MediSwift
///
/// Cumple estrictamente con las instrucciones de formato:
/// 1. Sin código QR ni sello digital artificial
/// 2. Leyenda en 3 líneas:
///    - "Hospital Médica de la Ciudad Mexicali"
///    - "Cuidamos la vida"
///    - Teléfono y dirección institucional
/// 3. Recuadro de sello y firma médico limpio (sin el texto "espacio para sello")
/// 4. Adaptable en pantallas móviles estrechas para prevenir desbordes de renderizado (RenderFlex overflow)
class FooterInstitucional extends StatelessWidget {
  final String medicoTratante;
  final String cedulaProfesional;
  final String especialidad;

  const FooterInstitucional({
    super.key,
    this.medicoTratante = 'Dr. José Fabián Salcedo Farías',
    this.cedulaProfesional = '12345678 / Esp. 87654321',
    this.especialidad = 'Medicina de Urgencias y Terapia Crítica',
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isNarrow = constraints.maxWidth < 420;

        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SizedBox(height: 18),
            // Fila o Columna adaptable de Firmas y Sellos
            isNarrow
                ? Column(
                    children: [
                      _buildSignatureArea(),
                      const SizedBox(height: 14),
                      _buildStampBox(),
                    ],
                  )
                : Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        flex: 3,
                        child: _buildSignatureArea(),
                      ),
                      const SizedBox(width: 20),
                      _buildStampBox(),
                    ],
                  ),
            const SizedBox(height: 20),
            const Divider(height: 1, color: Color(0xFFCBD5E1)),
            const SizedBox(height: 10),
            // Leyenda Oficial de 3 Líneas
            const Column(
              children: [
                Text(
                  'Hospital Médica de la Ciudad Mexicali',
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF0F172A),
                    letterSpacing: 0.3,
                  ),
                  textAlign: TextAlign.center,
                ),
                SizedBox(height: 2),
                Text(
                  'Cuidamos la vida',
                  style: TextStyle(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF10B981),
                  ),
                  textAlign: TextAlign.center,
                ),
                SizedBox(height: 2),
                Text(
                  'Tel: (686) 552-9200 · Blvd. Benito Juárez 1099, Mexicali, B.C.',
                  style: TextStyle(
                    fontSize: 8.5,
                    color: Color(0xFF64748B),
                  ),
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ],
        );
      },
    );
  }

  Widget _buildSignatureArea() {
    return Column(
      children: [
        Container(
          height: 48,
          alignment: Alignment.bottomCenter,
          child: Container(
            height: 1,
            color: const Color(0xFF64748B),
          ),
        ),
        const SizedBox(height: 6),
        Text(
          medicoTratante,
          style: const TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w700,
            color: Color(0xFF0F172A),
          ),
          textAlign: TextAlign.center,
        ),
        Text(
          'Céd. Prof. $cedulaProfesional · $especialidad',
          style: const TextStyle(
            fontSize: 9.5,
            color: Color(0xFF64748B),
          ),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Widget _buildStampBox() {
    return Container(
      width: 120,
      height: 70,
      decoration: BoxDecoration(
        border: Border.all(color: const Color(0xFF94A3B8), width: 1.0),
        borderRadius: BorderRadius.circular(4),
      ),
    );
  }
}
