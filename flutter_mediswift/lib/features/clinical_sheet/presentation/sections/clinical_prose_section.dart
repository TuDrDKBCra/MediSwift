import 'package:flutter/material.dart';

/// Sección Clínica Estándar con barra azul #1F4E79 e input / display elástico
///
/// Cumple con [flutter-fix-layout-issues]:
/// - No usa Expanded fuera de Flex ni fuerza alturas no acotadas.
/// - Permite edición fluida o visualización estática con tipografía oficial Carta.
class ClinicalProseSection extends StatelessWidget {
  final String title;
  final String content;
  final bool editable;
  final ValueChanged<String>? onChanged;

  const ClinicalProseSection({
    super.key,
    required this.title,
    required this.content,
    this.editable = false,
    this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        // Barra Azul Oficial #1F4E79
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          color: const Color(0xFF1F4E79),
          child: Text(
            title.toUpperCase(),
            style: const TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              color: Colors.white,
              letterSpacing: 0.5,
            ),
          ),
        ),

        // Cuerpo de Texto / Input
        Container(
          padding: const EdgeInsets.all(10),
          decoration: const BoxDecoration(
            color: Colors.white,
            border: Border(
              left: BorderSide(color: Color(0xFF1F4E79), width: 1),
              right: BorderSide(color: Color(0xFF1F4E79), width: 1),
              bottom: BorderSide(color: Color(0xFF1F4E79), width: 1),
            ),
          ),
          child: editable
              ? TextFormField(
                  initialValue: content,
                  maxLines: null,
                  keyboardType: TextInputType.multiline,
                  style: const TextStyle(
                    fontSize: 11.5,
                    height: 1.45,
                    color: Color(0xFF0F172A),
                    fontFamily: 'Segoe UI',
                  ),
                  decoration: const InputDecoration(
                    isDense: true,
                    contentPadding: EdgeInsets.zero,
                    border: InputBorder.none,
                  ),
                  onChanged: onChanged,
                )
              : Text(
                  content.isNotEmpty ? content : '—',
                  textAlign: TextAlign.justify,
                  style: const TextStyle(
                    fontSize: 11.5,
                    height: 1.45,
                    color: Color(0xFF0F172A),
                    fontFamily: 'Segoe UI',
                  ),
                ),
        ),
      ],
    );
  }
}
