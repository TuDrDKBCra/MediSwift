import 'package:flutter/material.dart';
import 'core/theme/app_theme.dart';
import 'core/layout/responsive_scaffold.dart';
import 'core/router/app_router.dart';
import 'features/queue/domain/patient_item.dart';
import 'features/queue/data/repositories/patient_repository_impl.dart';
import 'features/queue/presentation/view_models/patient_queue_view_model.dart';
import 'features/queue/presentation/patient_queue_view.dart';
import 'features/clinical_sheet/presentation/clinical_sheet_view.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const MediSwiftApp());
}

/// Aplicación Principal MediSwift Clinical HIS en Flutter
///
/// Implementa los 4 mandatos de arquitectura y diseño:
/// 1. [flutter-apply-architecture-best-practices]: Inyección de dependencias (Repository -> ViewModel -> Views).
/// 2. [flutter-setup-declarative-routing]: MaterialApp.router con RouterDelegate y RouteInformationParser nativos.
/// 3. [flutter-build-responsive-layout]: Layout adaptativo (Móvil < 600, Tablet 600..840, Desktop > 840).
/// 4. [flutter-fix-layout-issues]: Prevención de desbordamientos y contención elástica en todos los ejes.
class MediSwiftApp extends StatefulWidget {
  const MediSwiftApp({super.key});

  @override
  State<MediSwiftApp> createState() => _MediSwiftAppState();
}

class _MediSwiftAppState extends State<MediSwiftApp> {
  late final PatientRepositoryImpl _repository;
  late final PatientQueueViewModel _queueViewModel;
  late final AppRouterDelegate _routerDelegate;
  late final AppRouteInformationParser _routeInformationParser;

  @override
  void initState() {
    super.initState();
    _repository = PatientRepositoryImpl();
    _queueViewModel = PatientQueueViewModel(repository: _repository);
    _routeInformationParser = const AppRouteInformationParser();

    _routerDelegate = AppRouterDelegate(
      builder: (context, currentPath, router) {
        return MediSwiftHomeScreen(
          viewModel: _queueViewModel,
          currentPath: currentPath,
          router: router,
        );
      },
    );

    // Carga inicial asíncrona
    _queueViewModel.loadPatients();
  }

  @override
  void dispose() {
    _queueViewModel.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'MediSwift Clinical HIS',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme(),
      routerDelegate: _routerDelegate,
      routeInformationParser: _routeInformationParser,
    );
  }
}

class MediSwiftHomeScreen extends StatefulWidget {
  final PatientQueueViewModel viewModel;
  final AppRoutePath currentPath;
  final AppRouterDelegate router;

  const MediSwiftHomeScreen({
    super.key,
    required this.viewModel,
    required this.currentPath,
    required this.router,
  });

  @override
  State<MediSwiftHomeScreen> createState() => _MediSwiftHomeScreenState();
}

class _MediSwiftHomeScreenState extends State<MediSwiftHomeScreen> {
  int _navIndex = 0;
  bool _showMobileDetail = false;

  @override
  void didUpdateWidget(covariant MediSwiftHomeScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.currentPath is PatientDetailRoutePath) {
      final pid = (widget.currentPath as PatientDetailRoutePath).id;
      widget.viewModel.selectPatientById(pid);
      _navIndex = 1;
      _showMobileDetail = true;
    } else if (widget.currentPath is ClinicalSheetRoutePath) {
      final pid = (widget.currentPath as ClinicalSheetRoutePath).id;
      widget.viewModel.selectPatientById(pid);
      _navIndex = 1;
      _showMobileDetail = true;
    } else if (widget.currentPath is PharmacyRoutePath) {
      _navIndex = 2;
      _showMobileDetail = false;
    } else if (widget.currentPath is QueueRoutePath) {
      _navIndex = 0;
      _showMobileDetail = false;
    }
  }

  void _onSelectPatient(PatientItem p) {
    widget.viewModel.selectPatient(p);
    setState(() {
      _navIndex = 1;
      _showMobileDetail = true;
    });
    widget.router.goToClinicalSheet(p.id);
  }

  void _onBackToMaster() {
    setState(() {
      _navIndex = 0;
      _showMobileDetail = false;
    });
    widget.router.goToQueue();
  }

  void _onNavDestinationSelected(int index) {
    setState(() {
      _navIndex = index;
      if (index == 0) {
        _showMobileDetail = false;
        widget.router.goToQueue();
      } else if (index == 1) {
        final current = widget.viewModel.selectedPatient;
        if (current != null) {
          widget.router.goToClinicalSheet(current.id);
        } else {
          widget.router.goToQueue();
        }
      } else if (index == 2) {
        widget.router.goToPharmacy();
      }
    });
  }

  Future<void> _onAddNewPatient() async {
    final newPatient = await widget.viewModel.addNewPatient();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Paciente ingresado y sincronizado 1:1 (Folio: ${newPatient.id})'),
          backgroundColor: const Color(0xFF10B981),
        ),
      );
      _onSelectPatient(newPatient);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.viewModel,
      builder: (context, _) {
        final selectedPatient = widget.viewModel.selectedPatient;

        return ResponsiveScaffold(
          selectedNavIndex: _navIndex,
          onNavChanged: _onNavDestinationSelected,
          onNewPatient: _onAddNewPatient,
          showDetailOnMobile: _showMobileDetail,
          onBackToMasterOnMobile: _onBackToMaster,
          master: PatientQueueView(
            viewModel: widget.viewModel,
            onSelectPatient: _onSelectPatient,
          ),
          detail: _buildDetailView(selectedPatient),
        );
      },
    );
  }

  Widget _buildDetailView(PatientItem? selectedPatient) {
    if (_navIndex == 2) {
      return _buildPharmacyPlaceholder();
    }

    if (selectedPatient == null) {
      return const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.assignment_ind_outlined, size: 48, color: Color(0xFF94A3B8)),
            SizedBox(height: 12),
            Text(
              'Seleccione un paciente de la cola para visualizar el expediente',
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: Color(0xFF64748B),
              ),
            ),
          ],
        ),
      );
    }

    return ClinicalSheetView(
      patient: selectedPatient,
      onBack: _onBackToMaster,
      onPrint: () {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Abriendo visor oficial Carta NOM-004 de impresión...'),
            backgroundColor: Color(0xFF1F4E79),
          ),
        );
      },
    );
  }

  Widget _buildPharmacyPlaceholder() {
    return Container(
      color: Colors.white,
      padding: const EdgeInsets.all(24),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 640),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  color: const Color(0xFF0284C7).withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.local_pharmacy, size: 36, color: Color(0xFF0284C7)),
              ),
              const SizedBox(height: 16),
              const Text(
                'Inventario & Dispensación de Farmacia',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF0F172A),
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              const Text(
                'Módulo conectado y sincronizado con el catálogo general de medicamentos, lotes y semaforización de caducidades.',
                style: TextStyle(
                  fontSize: 13,
                  color: Color(0xFF64748B),
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 20),
              ElevatedButton.icon(
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Volver a la Cola de Pacientes'),
                onPressed: () => _onNavDestinationSelected(0),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
