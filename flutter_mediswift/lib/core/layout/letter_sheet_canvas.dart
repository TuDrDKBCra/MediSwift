import 'package:flutter/material.dart';
import 'adaptive_breakpoints.dart';

/// Contenedor de Hoja Médica Carta (LetterSheetCanvas)
///
/// Regla de Oro MediSwift: Todo expediente o nota clínica debe renderizarse como
/// un documento blanco con bordes limpios, emulando la hoja física oficial Carta (NOM-004).
///
/// En pantallas medianas y grandes, este widget acota el ancho máximo a 820 dp y lo centra,
/// previniendo que los campos médicos se expandan horizontalmente de forma ilegible.
class LetterSheetCanvas extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? padding;
  final EdgeInsetsGeometry? margin;
  final Color backgroundColor;
  final bool showShadow;

  const LetterSheetCanvas({
    super.key,
    required this.child,
    this.padding,
    this.margin,
    this.backgroundColor = Colors.white,
    this.showShadow = true,
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final formFactor = AdaptiveBreakpoints.getFormFactorFromWidth(constraints.maxWidth);
        final isMobile = formFactor == DisplayFormFactor.compact;

        final effectivePadding = padding ??
            EdgeInsets.symmetric(
              horizontal: isMobile ? 14.0 : 32.0,
              vertical: isMobile ? 16.0 : 28.0,
            );

        final effectiveMargin = margin ??
            EdgeInsets.symmetric(
              horizontal: isMobile ? 0.0 : 20.0,
              vertical: isMobile ? 0.0 : 20.0,
            );

        final sheetContent = Container(
          margin: effectiveMargin,
          padding: effectivePadding,
          decoration: BoxDecoration(
            color: backgroundColor,
            borderRadius: BorderRadius.circular(isMobile ? 0.0 : 8.0),
            border: Border.all(
              color: isMobile ? Colors.transparent : const Color(0xFFE2E8F0),
              width: 1.0,
            ),
            boxShadow: (!isMobile && showShadow)
                ? const [
                    BoxShadow(
                      color: Color(0x120F172A),
                      blurRadius: 18.0,
                      spreadRadius: 2.0,
                      offset: Offset(0, 4),
                    ),
                  ]
                : null,
          ),
          child: child,
        );

        if (isMobile) {
          return sheetContent;
        }

        // En tablet y desktop acotamos al ancho máximo de la hoja física
        return Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              maxWidth: AdaptiveBreakpoints.desktopLetterMax,
            ),
            child: sheetContent,
          ),
        );
      },
    );
  }
}
