/// Modelo de ítem de medicamento posológico
class PrescriptionItemModel {
  final String id;
  final String medicamento;
  final String? concentracion;
  final String dosis;
  final String viaAdministracion;
  final String frecuencia;
  final int? duracionDias;
  final String? indicaciones;

  const PrescriptionItemModel({
    required this.id,
    required this.medicamento,
    this.concentracion,
    required this.dosis,
    required this.viaAdministracion,
    required this.frecuencia,
    this.duracionDias,
    this.indicaciones,
  });

  String get resumenPosologia {
    final sb = StringBuffer(medicamento);
    if (concentracion != null && concentracion!.isNotEmpty) {
      sb.write(' $concentracion');
    }
    sb.write(' · $dosis $viaAdministracion cada $frecuencia');
    if (duracionDias != null && duracionDias! > 0) {
      sb.write(' por $duracionDias días');
    }
    if (indicaciones != null && indicaciones!.isNotEmpty) {
      sb.write(' ($indicaciones)');
    }
    return sb.toString();
  }
}

/// Modelo de Receta Médica Oficial
class PrescriptionModel {
  final String id;
  final String patientId;
  final String doctorId;
  final DateTime fechaEmision;
  final List<PrescriptionItemModel> items;
  final String? indicacionesGenerales;
  final String? diagnostico;

  const PrescriptionModel({
    required this.id,
    required this.patientId,
    required this.doctorId,
    required this.fechaEmision,
    required this.items,
    this.indicacionesGenerales,
    this.diagnostico,
  });
}
