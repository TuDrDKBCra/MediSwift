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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: 18),
        // Fila de Firmas y Sellos
        Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            // Área de Firma del Médico Tratante
            Expanded(
              flex: 3,
              child: Column(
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
              ),
            ),
            const SizedBox(width: 24),
            // Recuadro oficial para sello médico (Limpio, sin texto invasivo)
            Container(
              width: 120,
              height: 70,
              decoration: BoxDecoration(
                border: Border.all(color: const Color(0xFF94A3B8), width: 1.0),
                borderRadius: BorderRadius.circular(4),
              ),
            ),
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
                fontStyle: FontStyle.italic,
                fontWeight: FontWeight.w600,
                color: Color(0xFF0284C7),
              ),
              textAlign: TextAlign.center,
            ),
            SizedBox(height: 2),
            Text(
              'Av. Reforma #1234, Col. Nueva, Mexicali, B.C. · Tel. (686) 555-0199 / Urgencias: (686) 555-0100',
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
  }
}
