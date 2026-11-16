/// Modelo de Médico Responsable y Firmante (NOM-004)
class DoctorSignatureModel {
  final String id;
  final String nombre;
  final String cedula;
  final String? especialidad;
  final String? universidad;
  final String? cargo;
  final String? signatureUrl;

  const DoctorSignatureModel({
    required this.id,
    required this.nombre,
    required this.cedula,
    this.especialidad,
    this.universidad,
    this.cargo,
    this.signatureUrl,
  });

  /// Indica si el médico tiene nombre y cédula capturados para imprimir el bloque de firma
  bool get hasValidDoctor {
    final clean = nombre.trim();
    return clean.isNotEmpty && clean != '—';
  }

  String get nombreConTitulo {
    final clean = nombre.trim();
    if (clean.toLowerCase().startsWith('dr') || clean.toLowerCase().startsWith('dra')) {
      return clean;
    }
    return 'Dr. $clean';
  }
}
