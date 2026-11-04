import 'package:flutter/material.dart';

/// Implementación de la política Zero-Box de MediSwift
///
/// Regla Maestra: Queda estrictamente prohibido colocar cajas, tarjetas o píldoras
/// artificiales con fondo blanco detrás del logotipo institucional.
/// La adaptación de contraste se logra adaptando el color de los glifos o mediante un
/// degradado ambiental transparente (ambient glow) en la barra contenedora.
class ZeroBoxLogo extends StatelessWidget {
  final double height;
  final bool isDarkBackground;
  final String brandSubtitle;

  const ZeroBoxLogo({
    super.key,
    this.height = 32.0,
    this.isDarkBackground = true,
    this.brandSubtitle = 'Clinical HIS Platform',
  });

  @override
  Widget build(BuildContext context) {
    final titleColor = isDarkBackground ? Colors.white : const Color(0xFF0F172A);
    final accentColor = const Color(0xFF0284C7); // Cyan MediSwift
    final subtitleColor = isDarkBackground ? const Color(0xFF94A3B8) : const Color(0xFF64748B);

    return Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        // Símbolo vectorial de cruz estilizada / onda clínica
        Container(
          width: height * 0.95,
          height: height * 0.95,
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [Color(0xFF0284C7), Color(0xFF10B981)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(height * 0.22),
          ),
          child: Center(
            child: Icon(
              Icons.add,
              color: Colors.white,
              size: height * 0.65,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            RichText(
              text: TextSpan(
                style: TextStyle(
                  fontSize: height * 0.52,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.2,
                  fontFamily: 'Roboto',
                ),
                children: [
                  TextSpan(
                    text: 'Medi',
                    style: TextStyle(color: titleColor),
                  ),
                  TextSpan(
                    text: 'Swift',
                    style: TextStyle(color: accentColor),
                  ),
                ],
              ),
            ),
            TextSpanWidget(
              text: brandSubtitle.toUpperCase(),
              style: TextStyle(
                fontSize: height * 0.24,
                fontWeight: FontWeight.w600,
                letterSpacing: 0.8,
                color: subtitleColor,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class TextSpanWidget extends StatelessWidget {
  final String text;
  final TextStyle style;

  const TextSpanWidget({super.key, required this.text, required this.style});

  @override
  Widget build(BuildContext context) {
    return Text(text, style: style);
  }
}
