/// Modelo de dominio para Signos Vitales y Somatometría
class VitalSignsModel {
  final double? pesoKg;
  final double? tallaCm;
  final double? imc;
  final String? presionArterial;
  final int? frecuenciaCardiaca;
  final int? frecuenciaRespiratoria;
  final double? temperaturaC;
  final int? saturacionOxigeno;
  final DateTime? fechaToma;

  const VitalSignsModel({
    this.pesoKg,
    this.tallaCm,
    this.imc,
    this.presionArterial,
    this.frecuenciaCardiaca,
    this.frecuenciaRespiratoria,
    this.temperaturaC,
    this.saturacionOxigeno,
    this.fechaToma,
  });

  /// Calcula el IMC automáticamente a partir de peso (kg) y talla (cm)
  static double? calculateImc(double? peso, double? tallaCm) {
    if (peso == null || tallaCm == null || tallaCm <= 0 || peso <= 0) return null;
    final metros = tallaCm / 100.0;
    final val = peso / (metros * metros);
    return double.parse(val.toStringAsFixed(2));
  }

  /// Categoría del IMC según la OMS
  String get imcCategory {
    final val = imc ?? calculateImc(pesoKg, tallaCm);
    if (val == null) return '—';
    if (val < 18.5) return 'Bajo peso';
    if (val < 25.0) return 'Normal';
    if (val < 30.0) return 'Sobrepeso';
    if (val < 35.0) return 'Obesidad I';
    if (val < 40.0) return 'Obesidad II';
    return 'Obesidad III';
  }

  /// Retorna un valor formateado limpio o '—' si es nulo/vacío
  static String formatClean(dynamic val, [String unit = '']) {
    if (val == null) return '—';
    final s = val.toString().trim();
    if (s.isEmpty || s == '—') return '—';
    return unit.isNotEmpty ? '$s $unit' : s;
  }
}
