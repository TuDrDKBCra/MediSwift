enum TriageLevel {
  rojo,
  amarillo,
  verde,
  azul,
}

enum AdmissionStatus {
  ambulatorio,
  hospitalizado,
  alta,
}

class PatientItem {
  final String id;
  final String nombreCompleto;
  final int edad;
  final String genero;
  final String expediente;
  final String aseguradora;
  final String motivoConsulta;
  final String tiempoEspera;
  final TriageLevel triage;
  final AdmissionStatus estado;
  final String habitacionOCama;
  final String horaLlegada;

  const PatientItem({
    required this.id,
    required this.nombreCompleto,
    required this.edad,
    required this.genero,
    required this.expediente,
    required this.aseguradora,
    required this.motivoConsulta,
    required this.tiempoEspera,
    required this.triage,
    this.estado = AdmissionStatus.ambulatorio,
    this.habitacionOCama = 'Urgencias - Observación 02',
    required this.horaLlegada,
  });

  bool get esAmbulatorio => estado == AdmissionStatus.ambulatorio;
}
