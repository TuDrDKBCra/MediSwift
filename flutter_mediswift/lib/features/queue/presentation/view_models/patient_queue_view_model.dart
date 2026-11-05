import 'package:flutter/foundation.dart';
import '../../domain/patient_item.dart';
import '../../domain/repositories/patient_repository.dart';

/// ViewModel de la Cola de Pacientes
///
/// Gestiona el estado de la presentación y la lógica de negocio según [flutter-apply-architecture-best-practices].
/// Extiende [ChangeNotifier] y expone propiedades reactivas inmutables para la Vista.
class PatientQueueViewModel extends ChangeNotifier {
  final PatientRepository _repository;

  List<PatientItem> _allPatients = [];
  PatientItem? _selectedPatient;
  bool _isLoading = false;
  String? _errorMessage;
  String _searchQuery = '';
  String _activeFilter = 'todos'; // 'todos', 'urgencias', 'hospitalizados', 'espera'

  PatientQueueViewModel({required PatientRepository repository})
      : _repository = repository;

  // Getters inmutables
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;
  PatientItem? get selectedPatient => _selectedPatient;
  String get searchQuery => _searchQuery;
  String get activeFilter => _activeFilter;

  /// Retorna los pacientes filtrados por la búsqueda y la pestaña de admisión activa
  List<PatientItem> get filteredPatients {
    return _allPatients.where((patient) {
      // 1. Filtro por término de búsqueda
      if (_searchQuery.isNotEmpty) {
        final q = _searchQuery.toLowerCase();
        final matchesName = patient.nombreCompleto.toLowerCase().contains(q);
        final matchesFolio = patient.id.toLowerCase().contains(q);
        final matchesExp = patient.expediente.toLowerCase().contains(q);
        final matchesMotivo = patient.motivoConsulta.toLowerCase().contains(q);
        if (!matchesName && !matchesFolio && !matchesExp && !matchesMotivo) {
          return false;
        }
      }

      // 2. Filtro por estado de atención / admisión
      switch (_activeFilter) {
        case 'urgencias':
          return patient.esAmbulatorio && patient.estado != AdmissionStatus.alta;
        case 'hospitalizados':
          return !patient.esAmbulatorio;
        case 'espera':
          return patient.estado == AdmissionStatus.esperaConsulta ||
              patient.tiempoEspera.contains('min');
        default:
          return true;
      }
    }).toList();
  }

  /// Carga inicial de pacientes desde el repositorio
  Future<void> loadPatients() async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      _allPatients = await _repository.getPatients();
      if (_selectedPatient == null && _allPatients.isNotEmpty) {
        _selectedPatient = _allPatients.first;
      } else if (_selectedPatient != null) {
        // Revalida si el seleccionado sigue existiendo
        final index = _allPatients.indexWhere((p) => p.id == _selectedPatient!.id);
        if (index >= 0) {
          _selectedPatient = _allPatients[index];
        } else if (_allPatients.isNotEmpty) {
          _selectedPatient = _allPatients.first;
        }
      }
    } catch (e) {
      _errorMessage = 'Error al cargar pacientes: $e';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Selecciona un paciente
  void selectPatient(PatientItem? patient) {
    if (_selectedPatient?.id == patient?.id) return;
    _selectedPatient = patient;
    notifyListeners();
  }

  /// Selecciona un paciente por su identificador único (útil para deep-linking URL)
  void selectPatientById(String id) {
    final patient = _allPatients.where((p) => p.id == id).firstOrNull;
    if (patient != null) {
      _selectedPatient = patient;
      notifyListeners();
    }
  }

  /// Actualiza la consulta de búsqueda
  void setSearchQuery(String query) {
    if (_searchQuery == query) return;
    _searchQuery = query.trim();
    notifyListeners();
  }

  /// Actualiza el filtro de cola activo
  void setFilter(String filter) {
    if (_activeFilter == filter) return;
    _activeFilter = filter;
    notifyListeners();
  }

  /// Registra un nuevo paciente en el repositorio
  Future<PatientItem> addNewPatient({
    String? nombre,
    String? motivo,
    bool esAmbulatorio = true,
    TriageLevel triage = TriageLevel.verde,
    String aseguradora = 'Particular',
  }) async {
    final newId = 'MC-${DateTime.now().millisecondsSinceEpoch.toString().substring(5)}';
    final newPatient = PatientItem(
      id: newId,
      nombreCompleto: nombre ?? 'Nuevo Paciente Ingresado',
      edad: 34,
      genero: 'Masculino',
      expediente: 'PART-$newId',
      aseguradora: aseguradora,
      motivoConsulta: motivo ?? 'Consulta médica general de urgencias',
      tiempoEspera: '0 min',
      triage: triage,
      estado: esAmbulatorio ? AdmissionStatus.ambulatorio : AdmissionStatus.hospitalizado,
      habitacionOCama: esAmbulatorio ? 'Urgencias - Observación 01' : 'Piso 2 - Habitación 201',
      horaLlegada: 'Ahora',
    );

    await _repository.savePatient(newPatient);
    _allPatients.insert(0, newPatient);
    _selectedPatient = newPatient;
    notifyListeners();
    return newPatient;
  }
}
