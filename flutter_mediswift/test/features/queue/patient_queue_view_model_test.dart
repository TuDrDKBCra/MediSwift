import 'package:flutter_test/flutter_test.dart';
import 'package:mediswift_responsive_flutter/features/queue/domain/patient_item.dart';
import 'package:mediswift_responsive_flutter/features/queue/domain/repositories/patient_repository.dart';
import 'package:mediswift_responsive_flutter/features/queue/presentation/view_models/patient_queue_view_model.dart';

class MockPatientRepository implements PatientRepository {
  final List<PatientItem> _items = [
    const PatientItem(
      id: 'P-001',
      nombreCompleto: 'Juan Pérez',
      edad: 40,
      genero: 'Masculino',
      expediente: 'EXP-1',
      aseguradora: 'Quálitas',
      motivoConsulta: 'Dolor lumbar',
      tiempoEspera: '10 min',
      triage: TriageLevel.verde,
      estado: AdmissionStatus.ambulatorio,
      horaLlegada: '10:00',
    ),
    const PatientItem(
      id: 'P-002',
      nombreCompleto: 'Ana Gómez',
      edad: 25,
      genero: 'Femenino',
      expediente: 'EXP-2',
      aseguradora: 'Particular',
      motivoConsulta: 'Apendicitis aguda',
      tiempoEspera: '20 min',
      triage: TriageLevel.amarillo,
      estado: AdmissionStatus.hospitalizado,
      horaLlegada: '09:30',
    ),
  ];

  @override
  Future<List<PatientItem>> getPatients() async => _items;

  @override
  Future<PatientItem?> getPatientById(String id) async {
    return _items.where((p) => p.id == id).firstOrNull;
  }

  @override
  Future<PatientItem> savePatient(PatientItem patient) async {
    _items.insert(0, patient);
    return patient;
  }

  @override
  Future<void> syncWithRemote() async {}
}

void main() {
  group('PatientQueueViewModel Architecture Tests', () {
    late MockPatientRepository mockRepository;
    late PatientQueueViewModel viewModel;

    setUp(() {
      mockRepository = MockPatientRepository();
      viewModel = PatientQueueViewModel(repository: mockRepository);
    });

    test('Carga inicial de pacientes pobla lista y selecciona el primero', () async {
      expect(viewModel.isLoading, false);
      expect(viewModel.filteredPatients, isEmpty);

      await viewModel.loadPatients();

      expect(viewModel.isLoading, false);
      expect(viewModel.filteredPatients.length, 2);
      expect(viewModel.selectedPatient?.id, 'P-001');
    });

    test('Filtrado por consulta de búsqueda reactiva', () async {
      await viewModel.loadPatients();

      viewModel.setSearchQuery('Ana');
      expect(viewModel.filteredPatients.length, 1);
      expect(viewModel.filteredPatients.first.nombreCompleto, 'Ana Gómez');

      viewModel.setSearchQuery('');
      expect(viewModel.filteredPatients.length, 2);
    });

    test('Filtrado por categoría de admisión (hospitalizados vs ambulatorios)', () async {
      await viewModel.loadPatients();

      viewModel.setFilter('hospitalizados');
      expect(viewModel.filteredPatients.length, 1);
      expect(viewModel.filteredPatients.first.esAmbulatorio, false);

      viewModel.setFilter('urgencias');
      expect(viewModel.filteredPatients.length, 1);
      expect(viewModel.filteredPatients.first.esAmbulatorio, true);
    });

    test('Registro de nuevo paciente lo agrega y lo selecciona automáticamente', () async {
      await viewModel.loadPatients();

      final nuevo = await viewModel.addNewPatient(
        nombre: 'Carlos Ruiz',
        motivo: 'Evaluación post-operatoria',
      );

      expect(viewModel.filteredPatients.length, 3);
      expect(viewModel.selectedPatient?.id, nuevo.id);
      expect(viewModel.selectedPatient?.nombreCompleto, 'Carlos Ruiz');
    });
  });
}
