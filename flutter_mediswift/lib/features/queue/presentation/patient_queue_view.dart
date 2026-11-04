import 'package:flutter/material.dart';
import '../domain/patient_item.dart';
import 'widgets/patient_card.dart';

class PatientQueueView extends StatelessWidget {
  final List<PatientItem> patients;
  final PatientItem? selectedPatient;
  final ValueChanged<PatientItem> onSelectPatient;
  final bool showHeader;

  const PatientQueueView({
    super.key,
    required this.patients,
    required this.selectedPatient,
    required this.onSelectPatient,
    this.showHeader = true,
  });

  @override
  Widget build(BuildContext context) {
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
                        icon: const Icon(Icons.filter_list, size: 20, color: Color(0xFF64748B)),
                        tooltip: 'Filtrar cola',
                        onPressed: () {},
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  // Barra de búsqueda
                  Container(
                    height: 36,
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF1F5F9),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: const Color(0xFFCBD5E1)),
                    ),
                    child: const Row(
                      children: [
                        Icon(Icons.search, size: 16, color: Color(0xFF64748B)),
                        SizedBox(width: 8),
                        Expanded(
                          child: TextField(
                            decoration: InputDecoration(
                              hintText: 'Buscar por nombre, CURP o folio...',
                              hintStyle: TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
                              border: InputBorder.none,
                              isDense: true,
                              contentPadding: EdgeInsets.zero,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
          // Lista desplazable
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(vertical: 6),
              itemCount: patients.length,
              itemBuilder: (context, index) {
                final patient = patients[index];
                return PatientCard(
                  patient: patient,
                  isSelected: patient.id == selectedPatient?.id,
                  onTap: () => onSelectPatient(patient),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
