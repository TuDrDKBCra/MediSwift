import 'package:flutter/material.dart';
import '../../../core/layout/letter_sheet_canvas.dart';
import '../../queue/domain/patient_item.dart';
import '../domain/models/clinical_note_model.dart';
import 'view_models/clinical_sheet_view_model.dart';
import 'sections/header_official_section.dart';
import 'sections/ficha_identificacion_section.dart';
import 'sections/signos_vitales_section.dart';
import 'sections/clinical_prose_section.dart';
import 'sections/prescription_section.dart';
import 'sections/doctor_signature_section.dart';
import 'sections/footer_institucional.dart';

/// Vista de la Hoja Clínica Oficial de MediSwift / AcheSwift
///
/// Implementa fielmente:
/// 1. [flutter-apply-architecture-best-practices]: MVVM con ChangeNotifier inyectable.
/// 2. [flutter-build-responsive-layout]: Adaptación responsiva libre de desbordamientos en móvil, tablet y desktop.
/// 3. [flutter-fix-layout-issues]: Prevención de restricciones no acotadas.
/// 4. Paridad 1:1 con ref_resumen.pdf y ref_evolucion.pdf (3 columnas en header, 3+6 en ficha, bare '—' en signos).
class ClinicalSheetView extends StatefulWidget {
  final PatientItem patient;
  final VoidCallback? onPrint;
  final VoidCallback? onBack;
  final ClinicalSheetViewModel? viewModel;

  const ClinicalSheetView({
    super.key,
    required this.patient,
    this.onPrint,
    this.onBack,
    this.viewModel,
  });

  @override
  State<ClinicalSheetView> createState() => _ClinicalSheetViewState();
}

class _ClinicalSheetViewState extends State<ClinicalSheetView> {
  late final ClinicalSheetViewModel _viewModel;
  bool _ownsViewModel = false;

  @override
  void initState() {
    super.initState();
    if (widget.viewModel != null) {
      _viewModel = widget.viewModel!;
    } else {
      _viewModel = ClinicalSheetViewModel(patient: widget.patient);
      _ownsViewModel = true;
    }
  }

  @override
  void dispose() {
    if (_ownsViewModel) {
      _viewModel.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _viewModel,
      builder: (context, _) {
        final note = _viewModel.currentNote;

        return SingleChildScrollView(
          physics: const BouncingScrollPhysics(),
          child: Column(
            children: [
              // Barra de Acciones del Expediente Adaptable y Libre de Overflow
              _buildTopActionBar(note),

              // Lienzo Oficial de la Hoja Carta (LetterSheetCanvas)
              LetterSheetCanvas(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // 1. Encabezado Centrado de 3 Columnas
                    HeaderOfficialSection(
                      documentTitle: note.documentType.officialTitle,
                      hospitalName: 'MediSwift Clinical Platform',
                      tagline: 'Expediente Clínico Oficial NOM-004 / NOM-024',
                    ),
                    const SizedBox(height: 12),

                    // 2. Ficha de Identificación del Paciente (Cuadrícula 3 + 6)
                    FichaIdentificacionSection(
                      patient: widget.patient,
                      fechaElaboracion: note.fechaElaboracion.toIso8601String().substring(0, 10),
                    ),
                    const SizedBox(height: 12),

                    // 3. Signos Vitales y Somatometría (Cuadrícula 4 × 2 con bare '—')
                    SignosVitalesSection(
                      vitalSigns: note.vitalSigns,
                    ),
                    const SizedBox(height: 12),

                    // 4. Secciones Clínicas Numeradas Oficiales
                    ClinicalProseSection(
                      title: '1. EVOLUCIÓN Y CUADRO CLÍNICO ACTUAL',
                      content: note.evolucionCuadroActual,
                      onChanged: _viewModel.updateEvolucion,
                    ),
                    const SizedBox(height: 12),

                    ClinicalProseSection(
                      title: '2. EXPLORACIÓN FÍSICA Y ESTUDIOS COMPLEMENTARIOS',
                      content: note.exploracionFisica,
                      onChanged: _viewModel.updateExploracion,
                    ),
                    const SizedBox(height: 12),

                    ClinicalProseSection(
                      title: '3. DIAGNÓSTICO(S) (CIE-10 / CIE-11)',
                      content: note.diagnosticosCie10,
                      onChanged: _viewModel.updateDiagnosticos,
                    ),
                    const SizedBox(height: 12),

                    ClinicalProseSection(
                      title: '4. TRATAMIENTO E INDICACIONES MÉDICAS',
                      content: note.planTratamiento,
                      onChanged: _viewModel.updatePlanTratamiento,
                    ),
                    const SizedBox(height: 12),

                    // Prescripción y Posología de Medicamentos
                    if (note.prescription != null) ...[
                      PrescriptionSection(prescription: note.prescription),
                      const SizedBox(height: 12),
                    ],

                    ClinicalProseSection(
                      title: '5. PRONÓSTICO',
                      content: note.pronostico,
                      onChanged: _viewModel.updatePronostico,
                    ),

                    // 5. Firma Médica Responsable (Omitida si médico vacío)
                    DoctorSignatureSection(doctor: note.doctor),

                    // 6. Pie Oficial de 3 Líneas
                    const FooterInstitucional(),
                  ],
                ),
              ),
              const SizedBox(height: 32),
            ],
          ),
        );
      },
    );
  }

  Widget _buildTopActionBar(ClinicalNoteModel note) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isCompact = constraints.maxWidth < 620;

        return Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: const BoxDecoration(
            color: Colors.white,
            border: Border(bottom: BorderSide(color: Color(0xFFE2E8F0))),
          ),
          child: isCompact
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        if (widget.onBack != null)
                          IconButton(
                            icon: const Icon(Icons.arrow_back, size: 20),
                            tooltip: 'Volver a la cola',
                            padding: EdgeInsets.zero,
                            constraints: const BoxConstraints(),
                            onPressed: widget.onBack,
                          ),
                        if (widget.onBack != null) const SizedBox(width: 8),
                        _buildOfficialBadge(),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            widget.patient.nombreCompleto,
                            style: const TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF1E293B),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        _buildDocTypeDropdown(note),
                        Row(
                          children: [
                            OutlinedButton.icon(
                              icon: const Icon(Icons.print_outlined, size: 15),
                              label: const Text('Imprimir'),
                              style: OutlinedButton.styleFrom(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                minimumSize: const Size(0, 36),
                              ),
                              onPressed: widget.onPrint ?? () {},
                            ),
                            const SizedBox(width: 8),
                            ElevatedButton.icon(
                              icon: const Icon(Icons.check, size: 15),
                              label: const Text('Guardar'),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: const Color(0xFF0284C7),
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                minimumSize: const Size(0, 36),
                              ),
                              onPressed: _onSave,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ],
                )
              : Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Row(
                        children: [
                          if (widget.onBack != null)
                            IconButton(
                              icon: const Icon(Icons.arrow_back, size: 20),
                              tooltip: 'Volver a la cola',
                              onPressed: widget.onBack,
                            ),
                          _buildOfficialBadge(),
                          const SizedBox(width: 8),
                          Flexible(
                            child: Text(
                              '${note.documentType.officialTitle} — ${widget.patient.nombreCompleto}',
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w600,
                                color: Color(0xFF334155),
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _buildDocTypeDropdown(note),
                        const SizedBox(width: 8),
                        OutlinedButton.icon(
                          icon: const Icon(Icons.print_outlined, size: 16),
                          label: const Text('Imprimir'),
                          onPressed: widget.onPrint ?? () {},
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton.icon(
                          icon: const Icon(Icons.check, size: 16),
                          label: const Text('Guardar'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF0284C7),
                            foregroundColor: Colors.white,
                          ),
                          onPressed: _onSave,
                        ),
                      ],
                    ),
                  ],
                ),
        );
      },
    );
  }

  Widget _buildOfficialBadge() {
    return Container(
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
    );
  }

  Widget _buildDocTypeDropdown(ClinicalNoteModel note) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      decoration: BoxDecoration(
        color: const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: const Color(0xFFCBD5E1)),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<ClinicalDocumentType>(
          value: note.documentType,
          isDense: true,
          style: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w700,
            color: Color(0xFF1E293B),
          ),
          items: const [
            DropdownMenuItem(
              value: ClinicalDocumentType.notaEvolucion,
              child: Text('Nota de Evolución'),
            ),
            DropdownMenuItem(
              value: ClinicalDocumentType.historiaClinica,
              child: Text('Historia Clínica'),
            ),
            DropdownMenuItem(
              value: ClinicalDocumentType.resumenMedico,
              child: Text('Resumen Médico'),
            ),
            DropdownMenuItem(
              value: ClinicalDocumentType.recetaMedica,
              child: Text('Receta Médica'),
            ),
          ],
          onChanged: (type) {
            if (type != null) _viewModel.setDocumentType(type);
          },
        ),
      ),
    );
  }

  Future<void> _onSave() async {
    final ok = await _viewModel.saveClinicalNote();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(ok ? 'Nota clínica guardada exitosamente' : (_viewModel.errorMessage ?? 'Error al guardar')),
          backgroundColor: ok ? const Color(0xFF10B981) : Colors.red,
        ),
      );
    }
  }
}
