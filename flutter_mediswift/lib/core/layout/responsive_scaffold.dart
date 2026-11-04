import 'package:flutter/material.dart';
import 'adaptive_breakpoints.dart';
import '../theme/zero_box_branding.dart';

class ResponsiveScaffold extends StatelessWidget {
  final Widget master;
  final Widget detail;
  final int selectedNavIndex;
  final ValueChanged<int> onNavChanged;
  final String hospitalName;
  final VoidCallback? onNewPatient;

  const ResponsiveScaffold({
    super.key,
    required this.master,
    required this.detail,
    required this.selectedNavIndex,
    required this.onNavChanged,
    this.hospitalName = 'MediSwift Clinical HIS',
    this.onNewPatient,
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final formFactor = AdaptiveBreakpoints.getFormFactorFromWidth(constraints.maxWidth);

        // CASO 1: Móvil (< 600 dp)
        if (formFactor == DisplayFormFactor.compact) {
          return Scaffold(
            appBar: _buildMobileAppBar(context),
            body: selectedNavIndex == 0 ? master : detail,
            bottomNavigationBar: NavigationBar(
              selectedIndex: selectedNavIndex,
              onDestinationSelected: onNavChanged,
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.people_alt_outlined),
                  selectedIcon: Icon(Icons.people_alt),
                  label: 'Pacientes',
                ),
                NavigationDestination(
                  icon: Icon(Icons.description_outlined),
                  selectedIcon: Icon(Icons.description),
                  label: 'Expediente',
                ),
                NavigationDestination(
                  icon: Icon(Icons.local_pharmacy_outlined),
                  selectedIcon: Icon(Icons.local_pharmacy),
                  label: 'Farmacia',
                ),
              ],
            ),
            floatingActionButton: selectedNavIndex == 0 && onNewPatient != null
                ? FloatingActionButton(
                    onPressed: onNewPatient,
                    backgroundColor: const Color(0xFF0284C7),
                    child: const Icon(Icons.add, color: Colors.white),
                  )
                : null,
          );
        }

        // CASO 2: Tablet (600..840 dp) con NavigationRail y Split-View
        if (formFactor == DisplayFormFactor.medium) {
          return Scaffold(
            appBar: _buildDesktopAppBar(context, isTablet: true),
            body: Row(
              children: [
                NavigationRail(
                  selectedIndex: selectedNavIndex,
                  onDestinationSelected: onNavChanged,
                  labelType: NavigationRailLabelType.selected,
                  destinations: const [
                    NavigationRailDestination(
                      icon: Icon(Icons.people_alt_outlined),
                      selectedIcon: Icon(Icons.people_alt),
                      label: Text('Cola'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.description_outlined),
                      selectedIcon: Icon(Icons.description),
                      label: Text('H.C.'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.local_pharmacy_outlined),
                      selectedIcon: Icon(Icons.local_pharmacy),
                      label: Text('Farmacia'),
                    ),
                  ],
                ),
                const VerticalDivider(width: 1, thickness: 1, color: Color(0xFFCBD5E1)),
                SizedBox(
                  width: AdaptiveBreakpoints.tabletMasterQueueWidth,
                  child: master,
                ),
                const VerticalDivider(width: 1, thickness: 1, color: Color(0xFFCBD5E1)),
                Expanded(child: detail),
              ],
            ),
          );
        }

        // CASO 3: Desktop (> 840 dp) con NavigationDrawer Permanente
        return Scaffold(
          appBar: _buildDesktopAppBar(context, isTablet: false),
          body: Row(
            children: [
              // Barra lateral de navegación permanente
              Container(
                width: AdaptiveBreakpoints.drawerWidth,
                color: const Color(0xFF0F172A),
                child: Column(
                  children: [
                    const Padding(
                      padding: EdgeInsets.fromLTRB(16, 24, 16, 20),
                      child: ZeroBoxLogo(height: 36, isDarkBackground: true),
                    ),
                    const Divider(height: 1, color: Color(0xFF1E293B)),
                    const SizedBox(height: 12),
                    _buildDrawerItem(
                      icon: Icons.people_alt_outlined,
                      activeIcon: Icons.people_alt,
                      label: 'Expediente & Cola',
                      index: 0,
                    ),
                    _buildDrawerItem(
                      icon: Icons.description_outlined,
                      activeIcon: Icons.description,
                      label: 'Historia Clínica',
                      index: 1,
                    ),
                    _buildDrawerItem(
                      icon: Icons.local_pharmacy_outlined,
                      activeIcon: Icons.local_pharmacy,
                      label: 'Farmacia & Stock',
                      index: 2,
                    ),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.all(14),
                      margin: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Row(
                        children: [
                          Icon(Icons.shield_outlined, size: 16, color: Color(0xFF10B981)),
                          SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Sincronización 1:1 Activa (Ache-Swift)',
                              style: TextStyle(fontSize: 10, color: Color(0xFF94A3B8), fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const VerticalDivider(width: 1, thickness: 1, color: Color(0xFF1E293B)),
              // Panel Master de Pacientes
              SizedBox(
                width: AdaptiveBreakpoints.masterQueueWidth,
                child: master,
              ),
              const VerticalDivider(width: 1, thickness: 1, color: Color(0xFFCBD5E1)),
              // Panel Detail del Expediente Clínico (Centrado con límite de 820dp)
              Expanded(child: detail),
            ],
          ),
        );
      },
    );
  }

  PreferredSizeWidget _buildMobileAppBar(BuildContext context) {
    return AppBar(
      title: const ZeroBoxLogo(height: 24, isDarkBackground: true),
      actions: [
        IconButton(
          icon: const Icon(Icons.search, size: 20),
          tooltip: 'Buscar paciente',
          onPressed: () {},
        ),
        IconButton(
          icon: const Icon(Icons.account_circle_outlined, size: 22),
          tooltip: 'Perfil médico',
          onPressed: () {},
        ),
      ],
    );
  }

  PreferredSizeWidget _buildDesktopAppBar(BuildContext context, {required bool isTablet}) {
    return AppBar(
      leading: isTablet
          ? const Center(
              child: ZeroBoxLogo(height: 26, isDarkBackground: true),
            )
          : null,
      leadingWidth: isTablet ? 140 : null,
      title: Text(hospitalName),
      actions: [
        if (onNewPatient != null)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
            child: ElevatedButton.icon(
              icon: const Icon(Icons.add, size: 16),
              label: const Text('Nuevo Ingreso'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF0284C7),
                foregroundColor: Colors.white,
              ),
              onPressed: onNewPatient,
            ),
          ),
        Container(
          margin: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(6),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: const Row(
            children: [
              Icon(Icons.cloud_done, size: 14, color: Color(0xFF10B981)),
              SizedBox(width: 6),
              Text(
                'Nube en línea',
                style: TextStyle(fontSize: 11, color: Color(0xFFE2E8F0), fontWeight: FontWeight.w600),
              ),
            ],
          ),
        ),
        IconButton(
          icon: const Icon(Icons.notifications_none, size: 20),
          tooltip: 'Notificaciones',
          onPressed: () {},
        ),
        const SizedBox(width: 8),
      ],
    );
  }

  Widget _buildDrawerItem({
    required IconData icon,
    required IconData activeIcon,
    required String label,
    required int index,
  }) {
    final isSelected = selectedNavIndex == index;
    return InkWell(
      onTap: () => onNavChanged(index),
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFF0284C7).withValues(alpha: 0.18) : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: isSelected ? const Color(0xFF0284C7).withValues(alpha: 0.4) : Colors.transparent,
          ),
        ),
        child: Row(
          children: [
            Icon(
              isSelected ? activeIcon : icon,
              size: 20,
              color: isSelected ? Colors.white : const Color(0xFF94A3B8),
            ),
            const SizedBox(width: 12),
            Text(
              label,
              style: TextStyle(
                fontSize: 13,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                color: isSelected ? Colors.white : const Color(0xFFCBD5E1),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
