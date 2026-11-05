import 'package:flutter/material.dart';
import '../domain/patient_item.dart';
import '../presentation/view_models/patient_queue_view_model.dart';
import 'widgets/patient_card.dart';

/// Vista de la Cola de Pacientes de Urgencias y Hospitalización
///
/// Implementado según [flutter-apply-architecture-best-practices],
/// [flutter-build-responsive-layout] y [flutter-fix-layout-issues].
/// Escucha el [PatientQueueViewModel] o recibe parámetros de cola.
class PatientQueueView extends StatelessWidget {
  final PatientQueueViewModel viewModel;
  final ValueChanged<PatientItem>? onSelectPatient;
  final bool showHeader;

  const PatientQueueView({
    super.key,
    required this.viewModel,
    this.onSelectPatient,
    this.showHeader = true,
  });

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: viewModel,
      builder: (context, _) {
        final patients = viewModel.filteredPatients;
        final selectedPatient = viewModel.selectedPatient;

        return Container(
          color: const Color(0xFFF8FAFC),
          child: Column(
            children: [
              if (showHeader) ...[
                Container(
                  padding: const EdgeInsets.fromLTRB(14, 12, 14, 8),
                  decoration: const BoxDecoration(
                    color: Colors.white,
                    border: Border(bottom: BorderSide(color: Color(0xFFE2E8F0))),
                  ),
                  child: Column(
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              const Icon(Icons.people_alt, size: 18, color: Color(0xFF1E293B)),
                              const SizedBox(width: 8),
                              const Text(
                                'Cola de Pacientes',
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF0F172A),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF0284C7).withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(
                                  '${patients.length}',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFF0284C7),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          IconButton(
                            icon: const Icon(Icons.refresh, size: 18, color: Color(0xFF64748B)),
                            tooltip: 'Recargar cola',
                            onPressed: () => viewModel.loadPatients(),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      // Barra de búsqueda con limpieza rápida
                      Container(
                        height: 36,
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF1F5F9),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: const Color(0xFFCBD5E1)),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.search, size: 16, color: Color(0xFF64748B)),
                            const SizedBox(width: 8),
                            Expanded(
                              child: TextField(
                                onChanged: (val) => viewModel.setSearchQuery(val),
                                style: const TextStyle(fontSize: 12, color: Color(0xFF0F172A)),
                                decoration: const InputDecoration(
                                  hintText: 'Buscar por nombre, folio o expediente...',
                                  hintStyle: TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
                                  border: InputBorder.none,
                                  isDense: true,
                                  contentPadding: EdgeInsets.zero,
                                ),
                              ),
                            ),
                            if (viewModel.searchQuery.isNotEmpty)
                              GestureDetector(
                                onTap: () => viewModel.setSearchQuery(''),
                                child: const Icon(Icons.clear, size: 16, color: Color(0xFF94A3B8)),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      // Filtros rápidos de pestaña (Todos / Urgencias / Hospitalizados / Espera)
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        physics: const BouncingScrollPhysics(),
                        child: Row(
                          children: [
                            _buildFilterChip('todos', 'Todos', viewModel),
                            const SizedBox(width: 6),
                            _buildFilterChip('urgencias', 'Urgencias', viewModel),
                            const SizedBox(width: 6),
                            _buildFilterChip('hospitalizados', 'Hospitalizados', viewModel),
                            const SizedBox(width: 6),
                            _buildFilterChip('espera', 'Espera', viewModel),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              // Lista desplazable o Estado Vacío
              Expanded(
                child: patients.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Icons.search_off, size: 40, color: Color(0xFF94A3B8)),
                            const SizedBox(height: 10),
                            const Text(
                              'No se encontraron pacientes',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: Color(0xFF64748B),
                              ),
                            ),
                            if (viewModel.searchQuery.isNotEmpty)
                              TextButton(
                                onPressed: () => viewModel.setSearchQuery(''),
                                child: const Text('Limpiar búsqueda'),
                              ),
                          ],
                        ),
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        itemCount: patients.length,
                        itemBuilder: (context, index) {
                          final patient = patients[index];
                          return PatientCard(
                            patient: patient,
                            isSelected: patient.id == selectedPatient?.id,
                            onTap: () {
                              viewModel.selectPatient(patient);
                              if (onSelectPatient != null) {
                                onSelectPatient!(patient);
                              }
                            },
                          );
                        },
                      ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildFilterChip(String key, String label, PatientQueueViewModel vm) {
    final isSelected = vm.activeFilter == key;
    return InkWell(
      onTap: () => vm.setFilter(key),
      borderRadius: BorderRadius.circular(6),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFF0284C7) : const Color(0xFFF1F5F9),
          borderRadius: BorderRadius.circular(6),
          border: Border.all(
            color: isSelected ? const Color(0xFF0284C7) : const Color(0xFFCBD5E1),
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 11,
            fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
            color: isSelected ? Colors.white : const Color(0xFF475569),
          ),
        ),
      ),
    );
  }
}
