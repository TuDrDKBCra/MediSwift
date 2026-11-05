import '../../domain/patient_item.dart';
import '../../domain/repositories/patient_repository.dart';
import '../patient_sync_service.dart';

/// Implementación del repositorio de pacientes en Flutter
///
/// Implementa [PatientRepository] cumpliendo con la regla de sincronización bidireccional
/// (MediSwift ↔ AcheSwift) y almacenamiento reactivo en memoria con persistencia simulada.
class PatientRepositoryImpl implements PatientRepository {
  final List<PatientItem> _cache = [];
  bool _isInitialized = false;

  PatientRepositoryImpl();

  void _ensureInitialized() {
    if (_isInitialized) return;
    _cache.addAll([
      const PatientItem(
        id: 'MC-20261103-1118-091',
        nombreCompleto: 'Avilés Zepeda Jorge Francisco',
        edad: 32,
        genero: 'Masculino',
        expediente: 'QU-882194',
        aseguradora: 'Quálitas',
        motivoConsulta: 'Impacto por alcance en colisión con latigazo cervical y lumbalgia aguda',
        tiempoEspera: '18 min',
        triage: TriageLevel.amarillo,
        estado: AdmissionStatus.ambulatorio,
        habitacionOCama: 'Urgencias - Observación 02',
        horaLlegada: '11:18 a.m.',
      ),
      const PatientItem(
        id: 'MC-20261103-1045-214',
        nombreCompleto: 'Hernández García María Elena',
        edad: 45,
        genero: 'Femenino',
        expediente: 'CH-449102',
        aseguradora: 'Chubb',
        motivoConsulta: 'Dolor abdominal en fosa ilíaca derecha con sospecha de cuadro apendicular',
        tiempoEspera: '32 min',
        triage: TriageLevel.amarillo,
        estado: AdmissionStatus.hospitalizado,
        habitacionOCama: 'Piso 2 - Habitación 204',
        horaLlegada: '10:45 a.m.',
      ),
      const PatientItem(
        id: 'MC-20261103-0930-588',
        nombreCompleto: 'Morales Sandoval Carlos Alberto',
        edad: 58,
        genero: 'Masculino',
        expediente: 'PART-10293',
        aseguradora: 'Particular',
        motivoConsulta: 'Crisis hipertensiva estadio II con cefalea pulsátil holocraneana',
        tiempoEspera: '50 min',
        triage: TriageLevel.rojo,
        estado: AdmissionStatus.hospitalizado,
        habitacionOCama: 'Choque / Reanimación 01',
        horaLlegada: '09:30 a.m.',
      ),
      const PatientItem(
        id: 'MC-20261103-0850-112',
        nombreCompleto: 'López Valdez Sofía Regina',
        edad: 8,
        genero: 'Femenino',
        expediente: 'GNP-332190',
        aseguradora: 'GNP Seguros',
        motivoConsulta: 'Síndrome febril en estudio con faringoamigdalitis purulenta',
        tiempoEspera: '12 min',
        triage: TriageLevel.verde,
        estado: AdmissionStatus.ambulatorio,
        habitacionOCama: 'Pediatría - Consulta 03',
        horaLlegada: '08:50 a.m.',
      ),
    ]);
    _isInitialized = true;
  }

  @override
  Future<List<PatientItem>> getPatients() async {
    _ensureInitialized();
    // Simula latencia mínima de microtarea
    await Future.delayed(const Duration(milliseconds: 30));
    return List.unmodifiable(_cache);
  }

  @override
  Future<PatientItem?> getPatientById(String id) async {
    _ensureInitialized();
    try {
      return _cache.firstWhere((p) => p.id == id);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<PatientItem> savePatient(PatientItem patient) async {
    _ensureInitialized();
    final index = _cache.indexWhere((p) => p.id == patient.id);
    if (index >= 0) {
      _cache[index] = patient;
    } else {
      _cache.insert(0, patient);
    }
    // Sincroniza payload espejo con las reglas de AcheSwift/MediSwift
    PatientSyncService.toCloudPayload(patient, tenantId: 'mediswift-flagship');
    return patient;
  }

  @override
  Future<void> syncWithRemote() async {
    _ensureInitialized();
    await Future.delayed(const Duration(milliseconds: 60));
  }
}
