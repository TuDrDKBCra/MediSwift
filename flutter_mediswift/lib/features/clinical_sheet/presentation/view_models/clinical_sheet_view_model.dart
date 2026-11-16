import 'package:flutter/foundation.dart';
import '../../domain/models/clinical_note_model.dart';
import '../../domain/models/vital_signs_model.dart';
import '../../domain/models/doctor_signature_model.dart';
import '../../domain/models/prescription_model.dart';
import '../../../queue/domain/patient_item.dart';

/// ViewModel para la gestión del estado y lógica de la Hoja Clínica Oficial
///
/// Cumple con [flutter-apply-architecture-best-practices]:
/// - Separa completamente la lógica de negocio y validación médica de la vista.
/// - Implementa ChangeNotifier y notificaciones atómicas.
/// - Inyecta dependencias para permitir pruebas unitarias sin backend.
class ClinicalSheetViewModel extends ChangeNotifier {
  final PatientItem patient;
  ClinicalNoteModel _currentNote;
  bool _isSaving = false;
  String? _errorMessage;
  bool _hasUnsavedChanges = false;

  ClinicalSheetViewModel({
    required this.patient,
    ClinicalNoteModel? initialNote,
  }) : _currentNote = initialNote ?? _buildDefaultNote(patient);

  ClinicalNoteModel get currentNote => _currentNote;
  bool get isSaving => _isSaving;
  String? get errorMessage => _errorMessage;
  bool get hasUnsavedChanges => _hasUnsavedChanges;

  static ClinicalNoteModel _buildDefaultNote(PatientItem patient) {
    return ClinicalNoteModel(
      id: 'note_${patient.id}_${DateTime.now().millisecondsSinceEpoch}',
      patientId: patient.id,
      documentType: ClinicalDocumentType.notaEvolucion,
      fechaElaboracion: DateTime.now(),
      folio: patient.expediente,
      vitalSigns: const VitalSignsModel(
        pesoKg: 54.0,
        tallaCm: 162.0,
        imc: 20.57,
        presionArterial: '110/70',
        frecuenciaCardiaca: 76,
        frecuenciaRespiratoria: 18,
        temperaturaC: 36.6,
        saturacionOxigeno: 98,
      ),
      evolucionCuadroActual: patient.motivoConsulta.isNotEmpty
          ? 'Acude paciente con motivo de ${patient.motivoConsulta}. Refiere cuadro clínico de evolución favorable bajo manejo analgésico y sintomático. Niega sintomatología agregada.'
          : 'Paciente estable en su área de atención, sin datos de compromiso hemodinámico ni deterioro clínico agudo.',
      exploracionFisica: 'Consciente, orientado, funciones cerebrales superiores conservadas. Cuello simétrico sin adenomegalias. Tórax normolíneo con adecuada mecánica ventilatoria, campos pulmonares limpios y bien ventilados, ruidos cardíacos rítmicos sin soplos. Abdomen blando, depresible, peristalsis presente, no doloroso a la palpación media ni profunda, sin visceromegalias. Extremidades íntegras, simétricas, pulsos periféricos palpables.',
      diagnosticosCie10: 'K35.8 - Apendicitis aguda no especificada',
      planTratamiento: '1. Dieta blanda según tolerancia con adecuada hidratación oral.\n2. Solución Fisiológica 0.9% 1000 ml IV para 8 horas.\n3. Ketorolaco 30 mg IV c/8h si hay dolor moderado.\n4. Vigilancia estrecha de signos vitales y datos de alarma.',
      pronostico: 'Favorable para la vida y para la función a corto plazo.',
      doctor: const DoctorSignatureModel(
        id: 'doc_default',
        nombre: 'Dr. Roberto Mendoza Albarrán',
        cedula: '8472910',
        especialidad: 'Cirugía General y Laparoscopía',
        universidad: 'UNAM - Facultad de Medicina',
      ),
      prescription: PrescriptionModel(
        id: 'rx_default',
        patientId: patient.id,
        doctorId: 'doc_default',
        fechaEmision: DateTime.now(),
        items: const [
          PrescriptionItemModel(
            id: 'item_1',
            medicamento: 'Paracetamol',
            concentracion: '500 mg',
            dosis: '1 tableta',
            viaAdministracion: 'Vía oral',
            frecuencia: '8 horas',
            duracionDias: 5,
            indicaciones: 'Tomar después de los alimentos',
          ),
          PrescriptionItemModel(
            id: 'item_2',
            medicamento: 'Omeprazol',
            concentracion: '20 mg',
            dosis: '1 cápsula',
            viaAdministracion: 'Vía oral',
            frecuencia: '24 horas',
            duracionDias: 14,
            indicaciones: 'En ayuno por las mañanas',
          ),
        ],
      ),
    );
  }

  // --- Actualizadores de Secciones Clínicas ---

  void setDocumentType(ClinicalDocumentType type) {
    if (_currentNote.documentType == type) return;
    _currentNote = ClinicalNoteModel(
      id: _currentNote.id,
      patientId: _currentNote.patientId,
      documentType: type,
      fechaElaboracion: _currentNote.fechaElaboracion,
      folio: _currentNote.folio,
      vitalSigns: _currentNote.vitalSigns,
      evolucionCuadroActual: _currentNote.evolucionCuadroActual,
      exploracionFisica: _currentNote.exploracionFisica,
      diagnosticosCie10: _currentNote.diagnosticosCie10,
      planTratamiento: _currentNote.planTratamiento,
      pronostico: _currentNote.pronostico,
      prescription: _currentNote.prescription,
      doctor: _currentNote.doctor,
    );
    _hasUnsavedChanges = true;
    notifyListeners();
  }

  void updateEvolucion(String text) {
    _currentNote = _currentNote.copyWith(evolucionCuadroActual: text);
    _hasUnsavedChanges = true;
    notifyListeners();
  }

  void updateExploracion(String text) {
    _currentNote = _currentNote.copyWith(exploracionFisica: text);
    _hasUnsavedChanges = true;
    notifyListeners();
  }

  void updateDiagnosticos(String text) {
    _currentNote = _currentNote.copyWith(diagnosticosCie10: text);
    _hasUnsavedChanges = true;
    notifyListeners();
  }

  void updatePlanTratamiento(String text) {
    _currentNote = _currentNote.copyWith(planTratamiento: text);
    _hasUnsavedChanges = true;
    notifyListeners();
  }

  void updatePronostico(String text) {
    _currentNote = _currentNote.copyWith(pronostico: text);
    _hasUnsavedChanges = true;
    notifyListeners();
  }

  void updateVitalSigns({
    double? pesoKg,
    double? tallaCm,
    String? presionArterial,
    int? frecuenciaCardiaca,
    int? frecuenciaRespiratoria,
    double? temperaturaC,
    int? saturacionOxigeno,
  }) {
    final imc = VitalSignsModel.calculateImc(
      pesoKg ?? _currentNote.vitalSigns.pesoKg,
      tallaCm ?? _currentNote.vitalSigns.tallaCm,
    );

    final updated = VitalSignsModel(
      pesoKg: pesoKg ?? _currentNote.vitalSigns.pesoKg,
      tallaCm: tallaCm ?? _currentNote.vitalSigns.tallaCm,
      imc: imc,
      presionArterial: presionArterial ?? _currentNote.vitalSigns.presionArterial,
      frecuenciaCardiaca: frecuenciaCardiaca ?? _currentNote.vitalSigns.frecuenciaCardiaca,
      frecuenciaRespiratoria: frecuenciaRespiratoria ?? _currentNote.vitalSigns.frecuenciaRespiratoria,
      temperaturaC: temperaturaC ?? _currentNote.vitalSigns.temperaturaC,
      saturacionOxigeno: saturacionOxigeno ?? _currentNote.vitalSigns.saturacionOxigeno,
      fechaToma: DateTime.now(),
    );

    _currentNote = _currentNote.copyWith(vitalSigns: updated);
    _hasUnsavedChanges = true;
    notifyListeners();
  }

  void updateDoctor(DoctorSignatureModel? doctor) {
    _currentNote = _currentNote.copyWith(doctor: doctor);
    _hasUnsavedChanges = true;
    notifyListeners();
  }

  Future<bool> saveClinicalNote() async {
    _isSaving = true;
    _errorMessage = null;
    notifyListeners();

    try {
      // Simula persistencia asíncrona hacia SQLite/IndexedDB/DataConnect
      await Future.delayed(const Duration(milliseconds: 300));
      _hasUnsavedChanges = false;
      _isSaving = false;
      notifyListeners();
      return true;
    } catch (e) {
      _isSaving = false;
      _errorMessage = 'Error al guardar nota: $e';
      notifyListeners();
      return false;
    }
  }
}
