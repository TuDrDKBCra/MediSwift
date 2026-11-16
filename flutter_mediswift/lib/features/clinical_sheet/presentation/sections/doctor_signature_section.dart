import 'package:flutter/material.dart';
import '../../domain/models/doctor_signature_model.dart';

/// Sección Oficial de Firma Médica Responsable
///
/// Cumple con ref_evolucion.pdf / NOM-004:
/// - Centrada en la página con ancho máximo de 300px.
/// - Línea superior de 1.5px sólida #1F4E79.
/// - Nombre en negrita, Cédula Profesional y Especialidad.
/// - Regla de Oro: Si no hay médico capturado, se omite TODO el widget (SizedBox.shrink)
///   para no renderizar una línea huérfana vacía.
class DoctorSignatureSection extends StatelessWidget {
  final DoctorSignatureModel? doctor;

  const DoctorSignatureSection({
    super.key,
    this.doctor,
  });

  @override
  Widget build(BuildContext context) {
    if (doctor == null || !doctor!.hasValidDoctor) {
      return const SizedBox.shrink();
    }

    final doc = doctor!;

    return Center(
      child: Container(
        width: 300,
        margin: const EdgeInsets.only(top: 28, bottom: 12),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            // Línea de Firma 1.5px sólida azul #1F4E79
            Container(
              height: 1.5,
              color: const Color(0xFF1F4E79),
            ),
            const SizedBox(height: 6),

            // Nombre del Médico Tratante
            Text(
              doc.nombreConTitulo,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w800,
                color: Color(0xFF0F172A),
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),

            // Cédula Profesional
            Text(
              'Cédula Profesional: ${doc.cedula}',
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w600,
                color: Color(0xFF334155),
              ),
            ),

            // Especialidad
            if (doc.especialidad != null && doc.especialidad!.isNotEmpty)
              Text(
                doc.especialidad!,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 9,
                  color: Color(0xFF64748B),
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),

            // Rol NOM-004
            const SizedBox(height: 2),
            const Text(
              'Médico Responsable',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 8.5,
                color: Color(0xFF94A3B8),
                letterSpacing: 0.3,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
