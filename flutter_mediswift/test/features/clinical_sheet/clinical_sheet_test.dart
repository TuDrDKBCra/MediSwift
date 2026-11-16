import 'package:flutter_test/flutter_test.dart';
import 'package:mediswift_responsive_flutter/features/clinical_sheet/domain/models/clinical_note_model.dart';
import 'package:mediswift_responsive_flutter/features/clinical_sheet/domain/models/vital_signs_model.dart';
import 'package:mediswift_responsive_flutter/features/clinical_sheet/domain/models/doctor_signature_model.dart';
import 'package:mediswift_responsive_flutter/features/clinical_sheet/presentation/view_models/clinical_sheet_view_model.dart';
import 'package:mediswift_responsive_flutter/features/clinical_sheet/presentation/sections/ficha_identificacion_section.dart';
import 'package:mediswift_responsive_flutter/features/queue/domain/patient_item.dart';

void main() {
  group('Pruebas del Modelo Clínico y Reglas Oficiales (NOM-004)', () {
    test('Cálculo automático de IMC y categorización OMS', () {
      final imcNormal = VitalSignsModel.calculateImc(70.0, 175.0);
      expect(imcNormal, 22.86);

      const vsNormal = VitalSignsModel(pesoKg: 70.0, tallaCm: 175.0, imc: 22.86);
      expect(vsNormal.imcCategory, 'Normal');

      const vsSobrepeso = VitalSignsModel(pesoKg: 85.0, tallaCm: 175.0, imc: 27.76);
      expect(vsSobrepeso.imcCategory, 'Sobrepeso');

      const vsBajo = VitalSignsModel(pesoKg: 45.0, tallaCm: 165.0, imc: 16.53);
      expect(vsBajo.imcCategory, 'Bajo peso');

      // Valores nulos o ceros
      expect(VitalSignsModel.calculateImc(null, 170.0), isNull);
      expect(VitalSignsModel.calculateImc(70.0, 0), isNull);
    });

    test('Regla de Signos Vitales Vacíos: Devuelve bare — sin unidades huérfanas', () {
      expect(VitalSignsModel.formatClean(null, 'kg'), '—');
      expect(VitalSignsModel.formatClean('', 'mmHg'), '—');
      expect(VitalSignsModel.formatClean('—', '%'), '—');
      expect(VitalSignsModel.formatClean('70', 'kg'), '70 kg');
      expect(VitalSignsModel.formatClean('120/80', 'mmHg'), '120/80 mmHg');
    });

    test('Regla Gramatical Estricta de Edad: 1 año vs X años', () {
      expect(FichaIdentificacionSection.formatAge('1'), '1 año');
      expect(FichaIdentificacionSection.formatAge('1 año'), '1 año');
      expect(FichaIdentificacionSection.formatAge('1 años'), '1 año');
      expect(FichaIdentificacionSection.formatAge('24'), '24 años');
      expect(FichaIdentificacionSection.formatAge('24 años'), '24 años');
      expect(FichaIdentificacionSection.formatAge(null), '—');
      expect(FichaIdentificacionSection.formatAge(''), '—');
    });

    test('Regla de Médico Responsable y Firma: Omite bloque si médico está vacío', () {
      const docValido = DoctorSignatureModel(
        id: 'doc_1',
        nombre: 'Roberto Mendoza',
        cedula: '8472910',
        especialidad: 'Cirugía General',
      );
      expect(docValido.hasValidDoctor, isTrue);
      expect(docValido.nombreConTitulo, 'Dr. Roberto Mendoza');

      const docVacio = DoctorSignatureModel(
        id: 'doc_2',
        nombre: '',
        cedula: '',
      );
      expect(docVacio.hasValidDoctor, isFalse);

      const docGuion = DoctorSignatureModel(
        id: 'doc_3',
        nombre: '—',
        cedula: '—',
      );
      expect(docGuion.hasValidDoctor, isFalse);
    });

    test('ClinicalSheetViewModel: Actualiza secciones reactivamente y calcula IMC', () async {
      final patient = PatientItem(
        id: 'pat_test_01',
        nombreCompleto: 'Arlette Dayanna Bujdud Flores',
        edad: '1 año',
        genero: 'Femenino',
        motivoConsulta: 'Dolor abdominal',
        horaLlegada: '14:30',
        prioridad: 'Ambulatorio',
        esAmbulatorio: true,
        expediente: 'MDCXLS0042',
        aseguradora: 'Quálitas',
        medicoTratante: 'Dr. Roberto Mendoza',
      );

      final vm = ClinicalSheetViewModel(patient: patient);

      expect(vm.currentNote.documentType, ClinicalDocumentType.notaEvolucion);
      expect(vm.currentNote.folio, 'MDCXLS0042');
      expect(vm.hasUnsavedChanges, isFalse);

      // Modificar evolución
      vm.updateEvolucion('Paciente asintomática, adecuada tolerancia a la vía oral.');
      expect(vm.hasUnsavedChanges, isTrue);
      expect(vm.currentNote.evolucionCuadroActual, 'Paciente asintomática, adecuada tolerancia a la vía oral.');

      // Modificar signos vitales y verificar recálculo automático de IMC
      vm.updateVitalSigns(pesoKg: 60.0, tallaCm: 160.0);
      expect(vm.currentNote.vitalSigns.pesoKg, 60.0);
      expect(vm.currentNote.vitalSigns.tallaCm, 160.0);
      expect(vm.currentNote.vitalSigns.imc, 23.44); // 60 / (1.6^2) = 23.4375 -> 23.44

      // Cambiar tipo de documento
      vm.setDocumentType(ClinicalDocumentType.historiaClinica);
      expect(vm.currentNote.documentType, ClinicalDocumentType.historiaClinica);

      // Guardar nota
      final saved = await vm.saveClinicalNote();
      expect(saved, isTrue);
      expect(vm.hasUnsavedChanges, isFalse);
    });
  });
}
