import 'package:flutter/material.dart';
import 'core/theme/app_theme.dart';
import 'core/layout/responsive_scaffold.dart';
import 'features/queue/domain/patient_item.dart';
import 'features/queue/presentation/patient_queue_view.dart';
import 'features/clinical_sheet/presentation/clinical_sheet_view.dart';

void main() {
  runApp(const MediSwiftApp());
}

class MediSwiftApp extends StatelessWidget {
  const MediSwiftApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'MediSwift Clinical HIS',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme(),
      home: const MediSwiftHomeScreen(),
    );
  }
}

class MediSwiftHomeScreen extends StatefulWidget {
  const MediSwiftHomeScreen({super.key});

  @override
  State<MediSwiftHomeScreen> createState() => _MediSwiftHomeScreenState();
}

class _MediSwiftHomeScreenState extends State<MediSwiftHomeScreen> {
  int _navIndex = 0;
  late List<PatientItem> _patients;
  PatientItem? _selectedPatient;

  @override
  void initState() {
    super.initState();
    _patients = [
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
    ];
    _selectedPatient = _patients.first;
  }

  void _onSelectPatient(PatientItem p) {
    setState(() {
      _selectedPatient = p;
      _navIndex = 1; // Cambia a pestaña expediente en móvil
    });
  }

  void _onAddNewPatient() {
    final newId = 'MC-${DateTime.now().millisecondsSinceEpoch.toString().substring(5)}';
    final newPatient = PatientItem(
      id: newId,
      nombreCompleto: 'Nuevo Paciente Ingresado',
      edad: 28,
      genero: 'Masculino',
      expediente: 'PART-NEW',
      aseguradora: 'Particular',
      motivoConsulta: 'Consulta médica general de urgencias',
      tiempoEspera: '0 min',
      triage: TriageLevel.verde,
      estado: AdmissionStatus.ambulatorio,
      horaLlegada: 'Ahora',
    );
    setState(() {
      _patients.insert(0, newPatient);
      _selectedPatient = newPatient;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Paciente registrado y sincronizado en nube (Folio: $newId)'),
        backgroundColor: const Color(0xFF10B981),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ResponsiveScaffold(
      selectedNavIndex: _navIndex,
      onNavChanged: (index) => setState(() => _navIndex = index),
      onNewPatient: _onAddNewPatient,
      master: PatientQueueView(
        patients: _patients,
        selectedPatient: _selectedPatient,
        onSelectPatient: _onSelectPatient,
      ),
      detail: _selectedPatient != null
          ? ClinicalSheetView(
              patient: _selectedPatient!,
              onPrint: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Abriendo visor oficial Carta NOM-004 de impresión...'),
                  ),
                );
              },
            )
          : const Center(
              child: Text(
                'Seleccione un paciente de la cola para visualizar el expediente',
                style: TextStyle(color: Color(0xFF64748B)),
              ),
            ),
    );
  }
}
