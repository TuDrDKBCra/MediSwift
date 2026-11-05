import '../patient_item.dart';

/// Interfaz abstracta del repositorio de pacientes
///
/// Sigue el patrón Repository según [flutter-apply-architecture-best-practices]:
/// Aísla el acceso a datos y actúa como única fuente de la verdad para el ViewModel.
abstract class PatientRepository {
  /// Obtiene la lista completa de pacientes en cola
  Future<List<PatientItem>> getPatients();

  /// Obtiene un paciente por su identificador único
  Future<PatientItem?> getPatientById(String id);

  /// Registra o actualiza un paciente en el repositorio y la nube
  Future<PatientItem> savePatient(PatientItem patient);

  /// Sincroniza los pacientes con el almacenamiento remoto / Firestore
  Future<void> syncWithRemote();
}
