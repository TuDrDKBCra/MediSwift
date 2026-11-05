import 'package:flutter/material.dart';

/// Rutas declarativas y type-safe para la aplicación MediSwift
///
/// Implementado según [flutter-setup-declarative-routing] usando el patrón
/// Navigator 2.0 nativo de Flutter para soporte completo de deep linking,
/// URLs limpias en web e historial del navegador (atrás/adelante).
sealed class AppRoutePath {
  const AppRoutePath();

  String get location;
}

class QueueRoutePath extends AppRoutePath {
  const QueueRoutePath();

  @override
  String get location => '/queue';
}

class PatientDetailRoutePath extends AppRoutePath {
  final String id;
  const PatientDetailRoutePath(this.id);

  @override
  String get location => '/patient/$id';
}

class ClinicalSheetRoutePath extends AppRoutePath {
  final String id;
  const ClinicalSheetRoutePath(this.id);

  @override
  String get location => '/clinical/$id';
}

class PharmacyRoutePath extends AppRoutePath {
  const PharmacyRoutePath();

  @override
  String get location => '/pharmacy';
}

/// Analizador de información de ruta para URLs web y enlaces profundos
class AppRouteInformationParser extends RouteInformationParser<AppRoutePath> {
  const AppRouteInformationParser();

  @override
  Future<AppRoutePath> parseRouteInformation(RouteInformation routeInformation) async {
    final uri = Uri.parse(routeInformation.uri.toString());

    if (uri.pathSegments.isEmpty || uri.pathSegments[0] == 'queue') {
      return const QueueRoutePath();
    }

    if (uri.pathSegments[0] == 'patient' && uri.pathSegments.length > 1) {
      return PatientDetailRoutePath(uri.pathSegments[1]);
    }

    if (uri.pathSegments[0] == 'clinical' && uri.pathSegments.length > 1) {
      return ClinicalSheetRoutePath(uri.pathSegments[1]);
    }

    if (uri.pathSegments[0] == 'pharmacy') {
      return const PharmacyRoutePath();
    }

    return const QueueRoutePath();
  }

  @override
  RouteInformation? restoreRouteInformation(AppRoutePath configuration) {
    return RouteInformation(uri: Uri.parse(configuration.location));
  }
}

/// Delegado de enrutamiento declarativo
class AppRouterDelegate extends RouterDelegate<AppRoutePath>
    with ChangeNotifier, PopNavigatorRouterDelegateMixin<AppRoutePath> {
  @override
  final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

  AppRoutePath _currentPath = const QueueRoutePath();
  final Widget Function(BuildContext context, AppRoutePath path, AppRouterDelegate router) builder;

  AppRouterDelegate({required this.builder});

  @override
  AppRoutePath get currentConfiguration => _currentPath;

  void navigateTo(AppRoutePath path) {
    if (_currentPath.location == path.location) return;
    _currentPath = path;
    notifyListeners();
  }

  void goToQueue() => navigateTo(const QueueRoutePath());

  void goToPatient(String id) => navigateTo(PatientDetailRoutePath(id));

  void goToClinicalSheet(String id) => navigateTo(ClinicalSheetRoutePath(id));

  void goToPharmacy() => navigateTo(const PharmacyRoutePath());

  @override
  Widget build(BuildContext context) {
    return builder(context, _currentPath, this);
  }

  @override
  Future<void> setNewRoutePath(AppRoutePath configuration) async {
    _currentPath = configuration;
    notifyListeners();
  }
}
