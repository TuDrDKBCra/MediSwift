import 'package:flutter/material.dart';

/// Sistema de Diseño y Tema Oficial de MediSwift HIS
class AppTheme {
  const AppTheme._();

  // --- PALETA PRIMARIA INSTITUCIONAL MEDISWIFT ---
  static const Color navyDark = Color(0xFF0F172A);      // Barra superior y encabezados oficiales
  static const Color navyHeader = Color(0xFF1E293B);    // Encabezados secundarios
  static const Color clinicalBlue = Color(0xFF1F4E79);  // Azul clásico de expediente clínico
  static const Color cyanAccent = Color(0xFF0284C7);    // Acentos y acciones primarias
  static const Color emeraldSuccess = Color(0xFF10B981);// Estado guardado y signos estables
  static const Color amberWarning = Color(0xFFF59E0B);  // Triage amarillo / alertas
  static const Color roseDanger = Color(0xFFEF4444);    // Triage rojo / alergias críticas

  // --- FONDOS Y SUPERFICIES ---
  static const Color backgroundLight = Color(0xFFF1F5F9);
  static const Color surfaceLight = Color(0xFFFFFFFF);
  static const Color sheetCanvas = Color(0xFFFFFFFF);
  static const Color borderSubtle = Color(0xFFE2E8F0);
  static const Color borderStrong = Color(0xFFCBD5E1);

  // --- TEXTOS ---
  static const Color textPrimary = Color(0xFF0F172A);
  static const Color textSecondary = Color(0xFF475569);
  static const Color textMuted = Color(0xFF94A3B8);

  static ThemeData lightTheme() {
    final base = ThemeData(
      useMaterial3: true,
      colorScheme: const ColorScheme(
        brightness: Brightness.light,
        primary: clinicalBlue,
        onPrimary: Colors.white,
        secondary: cyanAccent,
        onSecondary: Colors.white,
        error: roseDanger,
        onError: Colors.white,
        surface: surfaceLight,
        onSurface: textPrimary,
      ),
      scaffoldBackgroundColor: backgroundLight,
      cardColor: surfaceLight,
      dividerColor: borderSubtle,
      fontFamily: 'Roboto',
    );

    return base.copyWith(
      appBarTheme: const AppBarTheme(
        backgroundColor: navyDark,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: Colors.white,
          fontSize: 16.0,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.2,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: navyDark,
        indicatorColor: cyanAccent.withValues(alpha: 0.25),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return const IconThemeData(color: Colors.white, size: 24);
          }
          return const IconThemeData(color: Color(0xFF94A3B8), size: 22);
        }),
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600);
          }
          return const TextStyle(color: Color(0xFF94A3B8), fontSize: 11, fontWeight: FontWeight.w500);
        }),
      ),
      navigationRailTheme: NavigationRailThemeData(
        backgroundColor: navyDark,
        indicatorColor: cyanAccent.withValues(alpha: 0.25),
        selectedIconTheme: const IconThemeData(color: Colors.white, size: 24),
        unselectedIconTheme: const IconThemeData(color: Color(0xFF94A3B8), size: 22),
        selectedLabelTextStyle: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
        unselectedLabelTextStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
      ),
      navigationDrawerTheme: const NavigationDrawerThemeData(
        backgroundColor: navyDark,
        surfaceTintColor: Colors.transparent,
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: clinicalBlue,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: clinicalBlue,
          side: const BorderSide(color: borderStrong),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
      ),
    );
  }
}
