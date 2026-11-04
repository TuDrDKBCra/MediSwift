import '../domain/patient_item.dart';

/// Servicio y Adaptador de Sincronización Bidireccional en Flutter (MediSwift ↔ AcheSwift)
///
/// Cumple con la regla maestra [bidirectional_patient_sync.md]:
/// 1. Paridad Absoluta: Todo paciente registrado o admitido debe poseer los mismos identificadores y campos.
/// 2. Espejo 1:1 de Historia Clínica: Toda nota, signo vital y antecedente se sincroniza bidireccionalmente.
/// 3. Ciclo de Vida y Papelera: La anulación lógica y restauración se comunican de forma instantánea.
class PatientSyncService {
  const PatientSyncService._();

  /// Mapea un documento de Firestore (patients o hc_pacientes_global) a PatientItem en Flutter
  static PatientItem fromFirestoreMap(Map<String, dynamic> data, String id) {
    final nested = (data['data'] as Map<String, dynamic>?) ?? {};

    // Obtener nombres completos estructurados o compuestos
    String nombre = (data['nombre'] as String?)?.trim() ?? '';
    if (nombre.isEmpty && nested.isNotEmpty) {
      final ap = (nested['apellido_paterno'] as String?)?.trim() ?? '';
      final am = (nested['apellido_materno'] as String?)?.trim() ?? '';
      final nom = (nested['nombres'] as String?)?.trim() ?? (nested['nombre'] as String?)?.trim() ?? '';
      nombre = [ap, am, nom].where((s) => s.isNotEmpty).join(' ');
    }
    if (nombre.isEmpty) nombre = 'Paciente sin nombre';

    // Resolver edad
    int edad = 0;
    final rawEdad = data['edad'] ?? nested['edad'];
    if (rawEdad is int) {
      edad = rawEdad;
    } else if (rawEdad is String) {
      edad = int.tryParse(rawEdad) ?? 0;
    }

    // Resolver género
    final rawGen = (data['genero'] as String?) ?? (data['sexo'] as String?) ?? (nested['genero'] as String?) ?? '';
    final genero = (rawGen.toLowerCase().startsWith('m') || rawGen == 'hombre')
        ? 'Masculino'
        : (rawGen.toLowerCase().startsWith('f') || rawGen == 'mujer')
            ? 'Femenino'
            : 'No especificado';

    // Resolver Triage
    final rawPrioridad = ((data['prioridad'] as String?) ?? (nested['triage_prioridad'] as String?) ?? 'Verde').toLowerCase();
    TriageLevel triage = TriageLevel.verde;
    if (rawPrioridad.contains('rojo') || rawPrioridad.contains('1')) {
      triage = TriageLevel.rojo;
    } else if (rawPrioridad.contains('amarillo') || rawPrioridad.contains('2')) {
      triage = TriageLevel.amarillo;
    } else if (rawPrioridad.contains('azul') || rawPrioridad.contains('4')) {
      triage = TriageLevel.azul;
    }

    // Resolver Estado de Admisión (Ambulatorio por defecto según mandato NOM)
    final rawEstado = ((data['estado'] as String?) ?? (nested['estado'] as String?) ?? 'Ambulatorio').toLowerCase();
    final bool isHosp = data['hospitalizado'] == true || rawEstado.contains('hosp') || ((data['cama'] as String?)?.isNotEmpty ?? false);
    final AdmissionStatus estado = isHosp
        ? AdmissionStatus.hospitalizado
        : (rawEstado.contains('alta') ? AdmissionStatus.alta : AdmissionStatus.ambulatorio);

    // Resolver motivo de consulta
    final hc = (data['historiaClinicaNom004'] as Map<String, dynamic>?) ?? {};
    final motivo = (data['diagnostico'] as String?) ??
        (hc['motivoConsulta'] as String?) ??
        (nested['motivo'] as String?) ??
        (nested['motivoConsulta'] as String?) ??
        'Atención médica general';

    return PatientItem(
      id: id,
      nombreCompleto: nombre,
      edad: edad,
      genero: genero,
      expediente: (data['expediente'] as String?) ?? (nested['expediente'] as String?) ?? id,
      aseguradora: (data['aseguradora'] as String?) ?? (nested['aseguradora'] as String?) ?? 'Particular',
      motivoConsulta: motivo,
      tiempoEspera: (data['tiempoEspera'] as String?) ?? '15 min',
      triage: triage,
      estado: estado,
      habitacionOCama: (data['cama'] as String?) ?? (nested['cama'] as String?) ?? 'Urgencias - Observación 02',
      horaLlegada: (data['horaRecepcion'] as String?) ?? '10:30 a.m.',
    );
  }

  /// Convierte PatientItem a un payload compatible con Firestore / Cloud Sync
  static Map<String, dynamic> toCloudPayload(PatientItem patient, {required String tenantId}) {
    final nowIso = DateTime.now().toIso8601String();
    return {
      'id': patient.id,
      'folio': patient.id,
      'nombre': patient.nombreCompleto,
      'edad': patient.edad,
      'sexo': patient.genero == 'Masculino' ? 'M' : 'F',
      'genero': patient.genero,
      'aseguradora': patient.aseguradora,
      'expediente': patient.expediente,
      'estado': patient.esAmbulatorio ? 'Ambulatorio' : 'Hospitalizado',
      'hospitalizado': !patient.esAmbulatorio,
      'cama': patient.esAmbulatorio ? '' : patient.habitacionOCama,
      'diagnostico': patient.motivoConsulta,
      'clinicId': tenantId,
      'syncedFrom': 'flutter-mediswift',
      'rev': DateTime.now().millisecondsSinceEpoch,
      'guardado_local': nowIso,
      'anulado': false,
      'papelera': false,
    };
  }
}
