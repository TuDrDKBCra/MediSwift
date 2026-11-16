import 'vital_signs_model.dart';
import 'doctor_signature_model.dart';
import 'prescription_model.dart';

/// Tipo de documento clínico oficial
enum ClinicalDocumentType {
  notaEvolucion,
  historiaClinica,
  resumenMedico,
  interconsulta,
  recetaMedica,
}

extension ClinicalDocumentTypeExt on ClinicalDocumentType {
  String get officialTitle {
    switch (this) {
      case ClinicalDocumentType.notaEvolucion:
        return 'NOTA DE EVOLUCIÓN MÉDICA';
      case ClinicalDocumentType.historiaClinica:
        return 'HISTORIA CLÍNICA GENERAL';
      case ClinicalDocumentType.resumenMedico:
        return 'RESUMEN MÉDICO';
      case ClinicalDocumentType.interconsulta:
        return 'SOLICITUD FORMAL DE INTERCONSULTA';
      case ClinicalDocumentType.recetaMedica:
        return 'RECETA MÉDICA';
    }
  }

  String get shortCode {
    switch (this) {
      case ClinicalDocumentType.notaEvolucion:
        return 'evol';
      case ClinicalDocumentType.historiaClinica:
        return 'hc';
      case ClinicalDocumentType.resumenMedico:
        return 'resumen';
      case ClinicalDocumentType.interconsulta:
        return 'interconsulta';
      case ClinicalDocumentType.recetaMedica:
        return 'receta';
    }
  }
}

/// Modelo de Nota Clínica Oficial (NOM-004-SSA3-2012 / NOM-024-SSA3-2012)
class ClinicalNoteModel {
  final String id;
  final String patientId;
  final ClinicalDocumentType documentType;
  final DateTime fechaElaboracion;
  final String folio;
  final VitalSignsModel vitalSigns;
  final String evolucionCuadroActual;
  final String exploracionFisica;
  final String diagnosticosCie10;
  final String planTratamiento;
  final String pronostico;
  final PrescriptionModel? prescription;
  final DoctorSignatureModel? doctor;
  final bool isLocked;
  final DateTime? lockedAt;

  const ClinicalNoteModel({
    required this.id,
    required this.patientId,
    required this.documentType,
    required this.fechaElaboracion,
    required this.folio,
    required this.vitalSigns,
    required this.evolucionCuadroActual,
    required this.exploracionFisica,
    required this.diagnosticosCie10,
    required this.planTratamiento,
    required this.pronostico,
    this.prescription,
    this.doctor,
    this.isLocked = false,
    this.lockedAt,
  });

  ClinicalNoteModel copyWith({
    String? evolucionCuadroActual,
    String? exploracionFisica,
    String? diagnosticosCie10,
    String? planTratamiento,
    String? pronostico,
    VitalSignsModel? vitalSigns,
    DoctorSignatureModel? doctor,
    PrescriptionModel? prescription,
  }) {
    return ClinicalNoteModel(
      id: id,
      patientId: patientId,
      documentType: documentType,
      fechaElaboracion: fechaElaboracion,
      folio: folio,
      vitalSigns: vitalSigns ?? this.vitalSigns,
      evolucionCuadroActual: evolucionCuadroActual ?? this.evolucionCuadroActual,
      exploracionFisica: exploracionFisica ?? this.exploracionFisica,
      diagnosticosCie10: diagnosticosCie10 ?? this.diagnosticosCie10,
      planTratamiento: planTratamiento ?? this.planTratamiento,
      pronostico: pronostico ?? this.pronostico,
      prescription: prescription ?? this.prescription,
      doctor: doctor ?? this.doctor,
      isLocked: isLocked,
      lockedAt: lockedAt,
    );
  }
}
