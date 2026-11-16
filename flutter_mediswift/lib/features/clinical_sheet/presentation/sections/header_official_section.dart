import 'package:flutter/material.dart';

/// Encabezado Oficial Centrado de 3 Columnas (Paridad Oficial MediSwift / AcheSwift)
///
/// Cumple con [flutter-build-responsive-layout] y Zero-Box Policy:
/// - Columna 1: Logotipo vectorial transparente (~50-52px de altura).
/// - Columna 2: Título centrado en azul marino #1F4E79 + Subtítulo institucional.
/// - Columna 3: Espaciador simétrico para balance visual perfecto.
/// - Línea divisoria inferior de 2px sólida #1F4E79.
class HeaderOfficialSection extends StatelessWidget {
  final String documentTitle;
  final String hospitalName;
  final String? tagline;

  const HeaderOfficialSection({
    super.key,
    required this.documentTitle,
    this.hospitalName = 'MediSwift Clinical Platform',
    this.tagline = 'Expediente Clínico Oficial NOM-004 / NOM-024',
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isCompact = constraints.maxWidth < 500;

        if (isCompact) {
          // Layout compacto para móviles estrechos (apilado con orden institucional)
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  _buildVectorLogo(size: 38),
                  const SizedBox(width: 8),
                  Flexible(
                    child: Text(
                      hospitalName.toUpperCase(),
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF0F172A),
                        letterSpacing: 0.5,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                documentTitle.toUpperCase(),
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w900,
                  color: Color(0xFF1F4E79),
                  letterSpacing: 0.8,
                ),
              ),
              if (tagline != null && tagline!.isNotEmpty)
                Text(
                  tagline!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 8.5,
                    color: Color(0xFF64748B),
                    fontWeight: FontWeight.w600,
                  ),
                ),
              const SizedBox(height: 8),
              Container(height: 2, color: const Color(0xFF1F4E79)),
            ],
          );
        }

        // Layout de 3 columnas oficial (Desktop y Tablet)
        return Column(
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                // Columna 1: Logo Izquierdo (~50-52px alto, transparente)
                SizedBox(
                  width: 90,
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: _buildVectorLogo(size: 46),
                  ),
                ),

                // Columna 2: Título Centrado + Subtítulo institucional
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        documentTitle.toUpperCase(),
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w900,
                          color: Color(0xFF1F4E79),
                          letterSpacing: 1.0,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        tagline != null && tagline!.isNotEmpty
                            ? '$hospitalName — $tagline'
                            : hospitalName,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF555555),
                          fontStyle: FontStyle.normal, // No itálico
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),

                // Columna 3: Espaciador simétrico (90px)
                const SizedBox(width: 90),
              ],
            ),
            const SizedBox(height: 8),
            Container(height: 2, color: const Color(0xFF1F4E79)),
          ],
        );
      },
    );
  }

  Widget _buildVectorLogo({required double size}) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: const Color(0xFF1F4E79),
        borderRadius: BorderRadius.circular(size * 0.18),
      ),
      child: Center(
        child: Icon(
          Icons.local_hospital_rounded,
          color: Colors.white,
          size: size * 0.65,
        ),
      ),
    );
  }
}
