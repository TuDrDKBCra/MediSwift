/// Modelo de datos con Record tipado para nombres desglosados en México (NOM-024)
typedef MexicanNameParts = ({
  String primerNombre,
  String? segundoNombre,
  String apellidoPaterno,
  String? apellidoMaterno,
  String nombreCompleto,
});

/// Parser y Normalizador de Nombres Clínicos Mexicanos con Dart 3 Pattern Matching.
///
/// Cumple estrictamente con la NOM-024-SSA3-2012 y NOM-004-SSA3-2012:
/// - Reconoce pacientes con un solo apellido (paterno único o materno único registrado).
/// - Si el paciente tiene 1 solo apellido, [apellidoMaterno] es estrictamente null.
/// - Jamás rellena, autocompleta o pide prestado el apellido de otro paciente existente.
/// - Emplea List patterns, Switch expressions, Records y guardas (`when`).
class MexicanNameParser {
  const MexicanNameParser._();

  static const Set<String> _commonGivenNames = {
    'juan', 'jose', 'maria', 'jesus', 'francisco', 'carlos', 'luis', 'antonio',
    'jorge', 'alejandro', 'manuel', 'miguel', 'pedro', 'angel', 'fernando',
    'david', 'daniel', 'victor', 'arturo', 'roberto', 'mario', 'eduardo',
    'javier', 'sergio', 'ricardo', 'raul', 'enrique', 'guadalupe', 'ana',
    'rosa', 'carmen', 'patricia', 'laura', 'teresa', 'adriana', 'veronica',
    'claudia', 'martha', 'elizabeth', 'monica', 'gabriela', 'silvia', 'yolanda',
    'alejandra', 'elena', 'hector', 'ramon', 'rafael', 'martin', 'salvador',
    'guillermo', 'cesar', 'oscar', 'ignacio', 'marcos', 'julio', 'alberto',
    'humberto', 'felipe', 'gonzalo', 'alfonso', 'gustavo', 'esteban', 'jaime',
    'bernardo', 'ernesto', 'hugo', 'rodolfo', 'rodrigo', 'adolfo', 'joaquin',
    'paola', 'diana', 'karla', 'valeria', 'vanessa', 'daniela', 'andrea', 'fatima'
  };

  /// Determina si un token corresponde a un nombre de pila frecuente en México
  static bool isGivenName(String token) {
    if (token.isEmpty) return false;
    final normalized = _foldToken(token);
    return _commonGivenNames.contains(normalized);
  }

  static String _foldToken(String token) {
    return token
        .toLowerCase()
        .replaceAll(RegExp(r'[áàäâ]'), 'a')
        .replaceAll(RegExp(r'[éèëê]'), 'e')
        .replaceAll(RegExp(r'[íìïî]'), 'i')
        .replaceAll(RegExp(r'[óòöô]'), 'o')
        .replaceAll(RegExp(r'[úùüû]'), 'u')
        .replaceAll(RegExp(r'ñ'), 'n')
        .trim();
  }

  /// Parsea un nombre completo utilizando Dart 3 Pattern Matching exhaustivo.
  static MexicanNameParts parse(String? rawInput) {
    final clean = (rawInput ?? '').trim().replaceAll(RegExp(r'\s+'), ' ');
    if (clean.isEmpty) {
      return (
        primerNombre: '',
        segundoNombre: null,
        apellidoPaterno: '',
        apellidoMaterno: null,
        nombreCompleto: '',
      );
    }

    // Caso: Formato con coma (ej. "Avilés, Jorge Francisco" o "Pérez Gómez, Juan")
    if (clean.contains(',')) {
      final commaSegments = clean.split(',').map((s) => s.trim()).toList();
      return switch (commaSegments) {
        [final apellidos, final nombres, ...] => _parseCommaFormat(apellidos, nombres),
        _ => _parseTokens(clean.split(' ')),
      };
    }

    final tokens = clean.split(' ').where((t) => t.isNotEmpty).toList();
    return _parseTokens(tokens);
  }

  static MexicanNameParts _parseCommaFormat(String apellidos, String nombres) {
    final apTokens = apellidos.split(' ').where((t) => t.isNotEmpty).toList();
    final nomTokens = nombres.split(' ').where((t) => t.isNotEmpty).toList();

    final (primerNom, segNom) = switch (nomTokens) {
      [] => ('', null),
      [final p] => (p, null),
      [final p1, ...final rest] => (p1, rest.join(' ')),
    };

    final (pat, mat) = switch (apTokens) {
      [] => ('', null),
      [final p] => (p, null), // Solo 1 apellido: materno es null
      [final p1, ...final rest] => (p1, rest.join(' ')),
    };

    final fullName = [nombres, apellidos].where((s) => s.isNotEmpty).join(' ');
    return (
      primerNombre: primerNom,
      segundoNombre: segNom,
      apellidoPaterno: pat,
      apellidoMaterno: mat,
      nombreCompleto: fullName,
    );
  }

  static MexicanNameParts _parseTokens(List<String> tokens) {
    return switch (tokens) {
      [] => (
          primerNombre: '',
          segundoNombre: null,
          apellidoPaterno: '',
          apellidoMaterno: null,
          nombreCompleto: '',
        ),

      [final single] => (
          primerNombre: single,
          segundoNombre: null,
          apellidoPaterno: '',
          apellidoMaterno: null,
          nombreCompleto: single,
        ),

      // 2 tokens: Orden clínico [Paterno, Nombre] (ej. "Avilés Jorge")
      // NOM-024: 1 solo apellido. apellidoMaterno es null.
      [final t0, final t1] when !isGivenName(t0) && isGivenName(t1) => (
          primerNombre: t1,
          segundoNombre: null,
          apellidoPaterno: t0,
          apellidoMaterno: null,
          nombreCompleto: '$t1 $t0',
        ),

      // 2 tokens: Orden estándar [Nombre, Paterno] (ej. "Juan Pérez")
      // NOM-024: 1 solo apellido. apellidoMaterno es null.
      [final t0, final t1] => (
          primerNombre: t0,
          segundoNombre: null,
          apellidoPaterno: t1,
          apellidoMaterno: null,
          nombreCompleto: '$t0 $t1',
        ),

      // 3 tokens: Caso 1: Dos nombres de pila + 1 solo apellido (ej. "Jorge Francisco Avilés" o "Juan Carlos Pérez")
      // NOM-024: Paciente sin apellido materno. apellidoMaterno es null.
      [final t0, final t1, final t2] when isGivenName(t0) && isGivenName(t1) && !isGivenName(t2) => (
          primerNombre: t0,
          segundoNombre: t1,
          apellidoPaterno: t2,
          apellidoMaterno: null,
          nombreCompleto: '$t0 $t1 $t2',
        ),

      // 3 tokens: Caso 2: Orden clínico 1 solo apellido + 2 nombres (ej. "Avilés Jorge Francisco")
      // NOM-024: Paciente sin apellido materno. apellidoMaterno es null.
      [final t0, final t1, final t2] when !isGivenName(t0) && isGivenName(t1) && isGivenName(t2) => (
          primerNombre: t1,
          segundoNombre: t2,
          apellidoPaterno: t0,
          apellidoMaterno: null,
          nombreCompleto: '$t1 $t2 $t0',
        ),

      // 3 tokens: Caso 3: Orden clínico dos apellidos + 1 nombre (ej. "Pérez Gómez Juan")
      [final t0, final t1, final t2] when !isGivenName(t0) && !isGivenName(t1) && isGivenName(t2) => (
          primerNombre: t2,
          segundoNombre: null,
          apellidoPaterno: t0,
          apellidoMaterno: t1,
          nombreCompleto: '$t2 $t0 $t1',
        ),

      // 3 tokens: Caso 4 estándar [Nombre, Paterno, Materno] (ej. "Juan Pérez Gómez")
      [final t0, final t1, final t2] => (
          primerNombre: t0,
          segundoNombre: null,
          apellidoPaterno: t1,
          apellidoMaterno: t2,
          nombreCompleto: '$t0 $t1 $t2',
        ),

      // 4 tokens: Orden clínico [Paterno, Materno, Nombre1, Nombre2] (ej. "Avilés Zepeda Jorge Francisco")
      [final t0, final t1, final t2, final t3] when (!isGivenName(t0) || !isGivenName(t1)) && isGivenName(t2) && isGivenName(t3) => (
          primerNombre: t2,
          segundoNombre: t3,
          apellidoPaterno: t0,
          apellidoMaterno: t1,
          nombreCompleto: '$t2 $t3 $t0 $t1',
        ),

      // 4 tokens: Orden estándar [Nombre1, Nombre2, Paterno, Materno] (ej. "Jorge Francisco Avilés Zepeda")
      [final t0, final t1, final t2, final t3] when isGivenName(t0) && isGivenName(t1) && (!isGivenName(t2) || !isGivenName(t3)) => (
          primerNombre: t0,
          segundoNombre: t1,
          apellidoPaterno: t2,
          apellidoMaterno: t3,
          nombreCompleto: '$t0 $t1 $t2 $t3',
        ),

      // 4+ tokens: Los dos últimos son Paterno y Materno; previos son Nombres
      [...final givenNames, final pat, final mat] => (
          primerNombre: givenNames.isNotEmpty ? givenNames.first : '',
          segundoNombre: givenNames.length > 1 ? givenNames.skip(1).join(' ') : null,
          apellidoPaterno: pat,
          apellidoMaterno: mat,
          nombreCompleto: '${givenNames.join(' ')} $pat $mat',
        ),
    };
  }
}
