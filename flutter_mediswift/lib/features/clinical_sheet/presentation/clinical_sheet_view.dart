import 'package:flutter/material.dart';
import '../../../core/layout/letter_sheet_canvas.dart';
import '../../queue/domain/patient_item.dart';
import 'sections/ficha_identificacion_section.dart';
import 'sections/signos_vitales_section.dart';
import 'sections/footer_institucional.dart';

class ClinicalSheetView extends StatelessWidget {
  final PatientItem patient;
  final VoidCallback? onPrint;

  const ClinicalSheetView({
    super.key,
    required this.patient,
    this.onPrint,
  });

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      child: Column(
        children: [
          // Barra de Acciones del Expediente (Imprimir, Guardar, Calidad)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(bottom: BorderSide(color: Color(0xFFE2E8F0))),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0F172A),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: const Text(
                        'DOCUMENTO OFICIAL',
                        style: TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w800,
                          color: Colors.white,
                          letterSpacing: 0.5,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      'Historia Clínica — ${patient.nombreCompleto}',
                      style: const TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF334155),
                      ),
                    ),
                  ],
                ),
                Row(
                  children: [
                    OutlinedButton.icon(
                      icon: const Icon(Icons.print_outlined, size: 16),
                      label: const Text('Imprimir'),
                      onPressed: onPrint ?? () {},
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton.icon(
                      icon: const Icon(Icons.check, size: 16),
                      label: const Text('Guardar'),
                      onPressed: () {},
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Lienzo Oficial de la Hoja Carta (LetterSheetCanvas)
          LetterSheetCanvas(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Membrete Institucional
                _buildInstitutionalHeader(),
                const SizedBox(height: 14),

                // 1. Ficha de Identificación
                FichaIdentificacionSection(patient: patient),
                const SizedBox(height: 14),

                // 2. Signos Vitales
                const SignosVitalesSection(),
                const SizedBox(height: 14),

                // 3. Padecimiento Actual
                _buildClinicalSection(
                  title: '3. PADECIMIENTO ACTUAL (MOTIVO DE ATENCIÓN)',
                  content: patient.motivoConsulta.isNotEmpty
                      ? 'Acude paciente con antecedente de ${patient.motivoConsulta.toLowerCase()}. Manifiesta dolor continuo con exacerbación a los movimientos. Niega traumatismos craneoencefálicos o pérdida de la conciencia. Se realizaron maniobras de exploración sin datos de focalización neurológica.'
                      : 'Sin sintomatología aguda referida al momento del ingreso.',
                ),
                const SizedBox(height: 14),

                // 4. Diagnóstico(s) CIE-10
                _buildClinicalSection(
                  title: '4. DIAGNÓSTICO(S) Y MOTIVO DE EGRESO (CIE-10)',
                  content: '• S13.4 - Esguince y distensión de articulaciones y ligamentos del cuello (Grado I-II)\n'
                      '• M54.5 - Lumbago no especificado secundario a mecanismo de desaceleración',
                ),
                const SizedBox(height: 14),

                // 5. Plan de Manejo y Medicamentos
                _buildClinicalSection(
                  title: '5. PLAN DE MANEJO Y PRESCRIPCIÓN MÉDICA',
                  content: '1. Reposo relativo por 48 horas con movilización progresiva.\n'
                      '2. Ketorolaco 30 mg IV dosis única en observación; continuar Ketorolaco/Tramadol vía oral si persiste dolor moderado.\n'
                      '3. Crioterapia local en región cervical y lumbosacra por 15 minutos cada 8 horas.\n'
                      '4. Cita a consulta externa de seguimiento en 5 días hábiles.',
                ),

                // 6. Pie Oficial de 3 Líneas y Sello
                const FooterInstitucional(),
              ],
            ),
          ),
          const SizedBox(height: 32),
        ],
      ),
    );
  }

  Widget _buildInstitutionalHeader() {
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            // Logotipo Vectorial del Hospital
            Row(
              children: [
                Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: const Color(0xFF10B981),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: const Center(
                    child: Icon(Icons.local_hospital, color: Colors.white, size: 24),
                  ),
                ),
                const SizedBox(width: 10),
                const Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'MÉDICA DE LA CIUDAD',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w900,
                        color: Color(0xFF0F172A),
                        letterSpacing: 0.5,
                      ),
                    ),
                    Text(
                      'CUIDAMOS LA VIDA',
                      style: TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF10B981),
                        letterSpacing: 1.0,
                      ),
                    ),
                  ],
                ),
              ],
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                const Text(
                  'HISTORIA CLÍNICA',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w900,
                    color: Color(0xFF1F4E79),
                    letterSpacing: 0.8,
                  ),
                ),
                Text(
                  'Hospital Médica de la Ciudad — Calidad al alcance de todos',
                  style: TextStyle(
                    fontSize: 8.5,
                    color: Colors.grey.shade600,
                    fontStyle: FontStyle.italic,
                  ),
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 8),
        Container(height: 2, color: const Color(0xFF1F4E79)),
      ],
    );
  }

  Widget _buildClinicalSection({required String title, required String content}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          color: const Color(0xFF1F4E79),
          child: Text(
            title,
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w800,
              color: Colors.white,
              letterSpacing: 0.5,
            ),
          ),
        ),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.white,
            border: Border.all(color: const Color(0xFFCBD5E1)),
          ),
          child: Text(
            content,
            style: const TextStyle(
              fontSize: 12,
              height: 1.5,
              color: Color(0xFF0F172A),
            ),
          ),
        ),
      ],
    );
  }
}
