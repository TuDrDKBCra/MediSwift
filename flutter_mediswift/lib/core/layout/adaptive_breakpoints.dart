import 'package:flutter/material.dart';

/// Factores de forma según las directrices de Material 3 y MediSwift:
/// - [compact]: Teléfonos y ventanas compactas (< 600 dp)
/// - [medium]: Tablets en vertical, plegables y pantallas medianas (600..840 dp)
/// - [expanded]: Tablets horizontales, escritorios y pantallas panorámicas (> 840 dp)
enum DisplayFormFactor {
  compact,
  medium,
  expanded,
}

class AdaptiveBreakpoints {
  const AdaptiveBreakpoints._();

  /// Umbral máximo para diseño móvil / compacto
  static const double compactMax = 600.0;

  /// Umbral máximo para diseño de tablet / mediano
  static const double mediumMax = 840.0;

  /// Ancho óptimo máximo para la Hoja Clínica Carta (NOM-004)
  /// Evita que el expediente médico se deforme horizontalmente en pantallas 4K o Ultra-Wide
  static const double desktopLetterMax = 820.0;

  /// Ancho estándar del panel lateral de navegación en escritorio
  static const double drawerWidth = 260.0;

  /// Ancho estándar del panel Master de la cola de pacientes en escritorio
  static const double masterQueueWidth = 360.0;

  /// Ancho estándar del panel Master en tablet
  static const double tabletMasterQueueWidth = 310.0;

  /// Obtiene el factor de forma basado en el tamaño global de la ventana
  static DisplayFormFactor getFormFactor(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    return getFormFactorFromWidth(width);
  }

  /// Obtiene el factor de forma a partir de restricciones específicas (ancho disponible)
  static DisplayFormFactor getFormFactorFromWidth(double width) {
    if (width < compactMax) {
      return DisplayFormFactor.compact;
    } else if (width < mediumMax) {
      return DisplayFormFactor.medium;
    } else {
      return DisplayFormFactor.expanded;
    }
  }

  static bool isCompact(BuildContext context) =>
      getFormFactor(context) == DisplayFormFactor.compact;

  static bool isMedium(BuildContext context) =>
      getFormFactor(context) == DisplayFormFactor.medium;

  static bool isExpanded(BuildContext context) =>
      getFormFactor(context) == DisplayFormFactor.expanded;

  /// Retorna un valor según el factor de forma activo
  static T responsiveValue<T>({
    required BuildContext context,
    required T compact,
    T? medium,
    required T expanded,
  }) {
    final formFactor = getFormFactor(context);
    switch (formFactor) {
      case DisplayFormFactor.compact:
        return compact;
      case DisplayFormFactor.medium:
        return medium ?? compact;
      case DisplayFormFactor.expanded:
        return expanded;
    }
  }

  /// Calcula el número de columnas para cuadrículas de formularios clínicos
  static int gridColumnsForWidth(double width, {int maxColumns = 3}) {
    if (width < compactMax) return 1;
    if (width < mediumMax) return (maxColumns > 2) ? 2 : maxColumns;
    return maxColumns;
  }
}
