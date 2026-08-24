
    (function() {
      'use strict';

      // Design System Theme Presets
      const THEMES = {
        material3: {
          id: 'material3',
          name: 'Google Material 3 (MD3)',
          primary: '#0284c7',
          accent: '#0d9488',
          surface: '#f8f9ff',
          onSurface: '#191c20',
          radius: '12px',
          density: 'comfortable',
          font: 'Inter, system-ui, sans-serif',
          elevation: 'level1',
          primaryContainer: '#cbe6ff',
          onPrimaryContainer: '#001e30',
          error: '#ba1a1a',
          errorContainer: '#ffdad6',
        },
        shadcn: {
          id: 'shadcn',
          name: 'Shadcn / Radix UI',
          primary: '#0f172a',
          accent: '#3b82f6',
          surface: '#ffffff',
          onSurface: '#020817',
          radius: '6px',
          density: 'compact',
          font: 'Inter, system-ui, sans-serif',
          elevation: 'flat',
          border: '1px solid #e2e8f0',
          card: '#ffffff',
        },
        'apple-health': {
          id: 'apple-health',
          name: 'Apple Health HIG',
          primary: '#007aff',
          accent: '#34c759',
          surface: '#f2f2f7',
          onSurface: '#000000',
          radius: '20px',
          density: 'comfortable',
          font: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif',
          elevation: 'level2',
          frostedGlass: 'blur(20px)',
        },
        'clinical-dark': {
          id: 'clinical-dark',
          name: 'High-Contrast Clinical Dark',
          primary: '#00f0ff',
          accent: '#00ff9d',
          surface: '#000000',
          onSurface: '#ffffff',
          radius: '8px',
          density: 'compact',
          font: '"JetBrains Mono", Consolas, monospace',
          elevation: 'level3',
          isOled: true,
        },
        nordic: {
          id: 'nordic',
          name: 'Nordic Slate',
          primary: '#334155',
          accent: '#0d9488',
          surface: '#f8fafc',
          onSurface: '#0f172a',
          radius: '10px',
          density: 'spacious',
          font: 'Manrope, Inter, sans-serif',
          elevation: 'level1',
        }
      };

      // Device Presets
      const DEVICE_PRESETS = {
        desktop: { width: 1440, height: 900, frame: 'desktop', fixed: true, label: 'Desktop HD' },
        'desktop-wide': { width: 1920, height: 1080, frame: 'desktop', fixed: true, label: 'Desktop Full HD' },
        tablet: { width: 768, height: 1024, frame: 'tablet', fixed: true, label: 'Tablet (iPad)' },
        'tablet-landscape': { width: 1024, height: 768, frame: 'tablet', fixed: true, label: 'Tablet Landscape' },
        mobile: { width: 375, height: 812, frame: 'mobile', fixed: true, label: 'Mobile (iPhone)' },
        'mobile-large': { width: 414, height: 896, frame: 'mobile', fixed: true, label: 'Mobile Plus' },
        fluid: { width: 1200, height: 800, frame: 'naked', fixed: false, label: 'Fluid Responsive' },
        responsive: { width: 1200, height: 800, frame: 'naked', fixed: false, label: 'Fluid Responsive' }
      };

      // Color Math Utilities
      function hexToRgb(hex) {
        if (typeof hex !== 'string') return { r: 2, g: 132, b: 199 };
        let h = hex.replace(/^#/, '');
        if (h.length === 3) {
          h = h.split('').map(c => c + c).join('');
        }
        if (h.length !== 6) return { r: 2, g: 132, b: 199 };
        const num = parseInt(h, 16);
        return {
          r: (num >> 16) & 255,
          g: (num >> 8) & 255,
          b: num & 255
        };
      }

      function getRelativeLuminance(r, g, b) {
        const a = [r, g, b].map(v => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
      }

      function getContrastRatio(rgb1, rgb2) {
        const lum1 = getRelativeLuminance(rgb1.r, rgb1.g, rgb1.b);
        const lum2 = getRelativeLuminance(rgb2.r, rgb2.g, rgb2.b);
        const brightest = Math.max(lum1, lum2);
        const darkest = Math.min(lum1, lum2);
        return (brightest + 0.05) / (darkest + 0.05);
      }

      function sanitizeHex(hex) {
        if (typeof hex !== 'string') return null;
        const match = hex.match(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/);
        return match ? hex.toLowerCase() : null;
      }

      function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
      }

      // Initial Studio State
      function createInitialState() {
        return {
          theme: 'material3',
          device: 'desktop',
          orientation: 'portrait',
          viewport: { width: 1440, height: 900 },
          scale: 1.0,
          bezel: true,
          a11yAudit: false,
          autoFixDensity: false,
          activeSandboxTab: 'vitals',
          activeExportFormat: 'css',
          customizer: {
            primary: '#0284c7',
            accent: '#0d9488',
            radius: '12px',
            density: 'comfortable',
            font: 'Inter, system-ui, sans-serif',
            elevation: 'level1'
          },
          vitals: {
            fc: 72,
            spo2: 98,
            pas: 120,
            pad: 80,
            fr: 16,
            temp: 36.7,
            rhythm: 'normal',
            alarmSilenced: false,
            silenceRemaining: 0
          },
          medications: [
            { id: 'paracetamol', name: 'Paracetamol', dose: '500mg', route: 'IV', interval: '8h', status: 'Pendiente', stock: 142 },
            { id: 'ceftriaxona', name: 'Ceftriaxona', dose: '1g', route: 'IV', interval: '12h', status: 'Pendiente', stock: 28 },
            { id: 'ketorolaco', name: 'Ketorolaco', dose: '30mg', route: 'IV', interval: '8h', status: 'Pendiente', stock: 5 }
          ],
          soapNote: {
            s: '',
            o: '',
            a: '',
            p: '',
            eva: 0,
            cie10: '',
            savedNotes: []
          },
          roster: {
            area: 'emergency',
            staff: [
              { id: 's1', name: 'Dra. Carmen Mendoza', role: 'Adscrito', ward: 'emergency', shift: 'Matutino' },
              { id: 's2', name: 'Dr. Luis Rivas', role: 'Residente', ward: 'emergency', shift: 'Matutino' },
              { id: 's3', name: 'Enf. Sofía Lozano', role: 'RN', ward: 'emergency', shift: 'Matutino' },
              { id: 's4', name: 'Enf. Miguel Ángel', role: 'RN', ward: 'emergency', shift: 'Matutino' }
            ],
            bedCount: 8
          },
          emergency: {
            activeCode: null,
            elapsedSeconds: 0,
            audioMuted: true,
            acknowledged: false,
            history: []
          },
          domElements: [
            { id: 'nav-btn-vitals', tag: 'button', role: 'tab', text: 'Signos Vitales', width: 140, height: 48, visible: true },
            { id: 'nav-btn-meds', tag: 'button', role: 'tab', text: 'Farmacia', width: 120, height: 48, visible: true },
            { id: 'nav-btn-soap', tag: 'button', role: 'tab', text: 'Nota SOAP', width: 130, height: 48, visible: true },
            { id: 'nav-btn-roster', tag: 'button', role: 'tab', text: 'Turnos', width: 110, height: 48, visible: true },
            { id: 'nav-btn-emergency', tag: 'button', role: 'tab', text: 'Alerta', width: 100, height: 48, visible: true },
            { id: 'btn-mute-alarm', tag: 'button', role: 'button', text: 'Silenciar', width: 88, height: 38, visible: true },
            { id: 'btn-dispense-confirm', tag: 'button', role: 'button', text: 'Despachar', width: 160, height: 44, visible: true },
            { id: 'btn-save-soap', tag: 'button', role: 'button', text: 'Guardar Nota', width: 180, height: 48, visible: true },
            { id: 'chip-symptom-1', tag: 'button', role: 'button', text: 'Fiebre', width: 75, height: 32, visible: true },
            { id: 'btn-trigger-code-blue', tag: 'button', role: 'button', text: 'Código Azul', width: 150, height: 50, visible: true },
            { id: 'link-tiny-info', tag: 'a', role: 'link', text: 'i', width: 18, height: 18, visible: true }
          ]
        };
      }

      let studioState = createInitialState();
      let activeDispenseMedId = null;
      let ecgAnimId = null;
      let tickerInterval = null;
      let audioContext = null;

      // The DesignStudio Global API Object
      const DesignStudio = {
        // Theme Engine
        setTheme(themeId) {
          if (!THEMES[themeId]) {
            throw new Error('[DesignStudio] Invalid themeId: "' + themeId + '". Supported: ' + Object.keys(THEMES).join(', '));
          }
          studioState.theme = themeId;
          const t = THEMES[themeId];
          studioState.customizer.primary = t.primary;
          studioState.customizer.accent = t.accent;
          studioState.customizer.radius = t.radius;
          studioState.customizer.density = t.density;
          studioState.customizer.font = t.font;
          studioState.customizer.elevation = t.elevation || 'level1';
          this.syncUI();
        },
        getTheme() {
          return studioState.theme;
        },
        getThemeConfig(themeId) {
          return THEMES[themeId || studioState.theme] || null;
        },

        // Device Preset & Simulator
        setDevicePreset(preset) {
          const p = DEVICE_PRESETS[preset];
          if (!p) {
            throw new Error('[DesignStudio] Unknown device preset: ' + preset);
          }
          studioState.device = preset;
          studioState.viewport = { width: p.width, height: p.height };
          studioState.orientation = p.width >= p.height ? 'landscape' : 'portrait';
          this.syncUI();
        },
        setDevice(preset) {
          return this.setDevicePreset(preset);
        },
        getDevice() {
          return studioState.device;
        },
        setOrientation(orientation) {
          if (orientation !== 'portrait' && orientation !== 'landscape') {
            throw new Error('[DesignStudio] Invalid orientation: ' + orientation);
          }
          studioState.orientation = orientation;
          const current = studioState.viewport;
          if (orientation === 'landscape' && current.width < current.height) {
            studioState.viewport = { width: current.height, height: current.width };
          } else if (orientation === 'portrait' && current.width > current.height) {
            studioState.viewport = { width: current.height, height: current.width };
          }
          this.syncUI();
        },
        getOrientation() {
          return studioState.orientation;
        },
        setCustomViewport(width, height) {
          const clampedW = clamp(Number(width) || 320, 320, 2560);
          const clampedH = clamp(Number(height) || 400, 400, 1800);
          studioState.viewport = { width: clampedW, height: clampedH };
          studioState.device = 'fluid';
          studioState.orientation = clampedW >= clampedH ? 'landscape' : 'portrait';
          this.syncUI();
        },
        getViewportDimensions() {
          return { ...studioState.viewport };
        },
        setScale(scale) {
          if (scale === 'fit') {
            let containerW = 1600;
            let containerH = 1000;
            if (typeof document !== 'undefined') {
              const containerEl = document.getElementById('studio-canvas-container');
              if (containerEl && containerEl.clientWidth > 0 && containerEl.clientHeight > 0) {
                containerW = containerEl.clientWidth;
                containerH = containerEl.clientHeight;
              }
            }
            const fitScale = Math.min((containerW - 64) / studioState.viewport.width, (containerH - 64) / studioState.viewport.height, 1.0);
            studioState.scale = clamp(fitScale, 0.25, 1.5);
          } else {
            const num = Number(scale);
            studioState.scale = clamp(isNaN(num) ? 1.0 : num, 0.25, 2.0);
          }
          this.syncUI();
        },
        getScale() {
          return studioState.scale;
        },
        toggleBezel(show) {
          studioState.bezel = typeof show === 'boolean' ? show : !studioState.bezel;
          this.syncUI();
          return studioState.bezel;
        },
        isBezelActive() {
          return studioState.bezel;
        },

        // A11y Audit Engine
        toggleA11yAudit(enable) {
          studioState.a11yAudit = typeof enable === 'boolean' ? enable : !studioState.a11yAudit;
          this.syncUI();
          return studioState.a11yAudit;
        },
        isA11yAuditActive() {
          return studioState.a11yAudit;
        },
        toggleTouchEnforce(enable) {
          studioState.autoFixDensity = typeof enable === 'boolean' ? enable : !studioState.autoFixDensity;
          this.syncUI();
          return studioState.autoFixDensity;
        },
        toggleAutoFixDensity(enable) {
          return this.toggleTouchEnforce(enable);
        },
        isAutoFixDensityActive() {
          return studioState.autoFixDensity;
        },
        runA11yAuditScan() {
          let elements = [];
          if (typeof document !== 'undefined') {
            const preview = document.getElementById('preview-sandbox');
            if (preview && typeof preview.querySelectorAll === 'function') {
              const nodes = preview.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="tab"]');
              if (nodes && nodes.length > 0) {
                elements = Array.from(nodes).map(node => {
                  const rect = node.getBoundingClientRect ? node.getBoundingClientRect() : { width: node.offsetWidth || 100, height: node.offsetHeight || 44 };
                  return {
                    id: node.id || node.getAttribute('data-testid') || 'elem',
                    tag: node.tagName.toLowerCase(),
                    text: (node.textContent || node.value || '').trim().slice(0, 30),
                    width: rect.width || 100,
                    height: rect.height || 44,
                    node: node
                  };
                });
              }
            }
          }
          if (elements.length === 0) {
            elements = studioState.domElements.filter(el => el.visible);
          }

          let pass = 0;
          let warn = 0;
          let fail = 0;

          const elementReports = elements.map(el => {
            let effW = el.width;
            let effH = el.height;
            if (studioState.autoFixDensity) {
              effW = Math.max(effW, 44);
              effH = Math.max(effH, 44);
            }

            let status = 'pass';
            if (effW < 24 || effH < 24) {
              status = 'fail';
              fail++;
            } else if (effW < 44 || effH < 44) {
              status = 'warn';
              warn++;
            } else {
              status = 'pass';
              pass++;
            }

            return {
              selector: '#' + el.id,
              tagName: el.tag,
              textSnippet: el.text,
              width: effW,
              height: effH,
              status: status,
              node: el.node
            };
          });

          const total = elements.length;
          const score = total > 0 ? Math.round(((pass + warn * 0.5) / total) * 100) : 100;
          let grade = 'F';
          if (fail === 0 && warn === 0) grade = 'A+';
          else if (score >= 90) grade = 'A';
          else if (score >= 80) grade = 'B';
          else if (score >= 70) grade = 'C';

          return {
            timestamp: new Date().toISOString(),
            totalElementsScanned: total,
            passCount: pass,
            warnCount: warn,
            failCount: fail,
            compliancePercentage: score,
            grade: grade,
            autoFixActive: studioState.autoFixDensity,
            elements: elementReports
          };
        },
        getA11yScorecard() {
          const rep = this.runA11yAuditScan();
          return {
            total: rep.totalElementsScanned,
            pass: rep.passCount,
            warn: rep.warnCount,
            fail: rep.failCount,
            score: rep.compliancePercentage,
            compliancePercentage: rep.compliancePercentage,
            grade: rep.grade
          };
        },

        // Customizer Engine
        updateCustomizer(params) {
          if (!params) return;
          if (params.primary !== undefined) {
            const sanitized = sanitizeHex(params.primary);
            if (sanitized) studioState.customizer.primary = sanitized;
          }
          if (params.accent !== undefined) {
            const sanitized = sanitizeHex(params.accent);
            if (sanitized) studioState.customizer.accent = sanitized;
          }
          if (params.radius !== undefined) {
            let r = params.radius;
            if (typeof r === 'number') r = r + 'px';
            if (r === '0' || r === '0px') studioState.customizer.radius = '0px';
            else if (r === 'full' || r === '9999px') studioState.customizer.radius = '9999px';
            else {
              const num = parseInt(r, 10);
              studioState.customizer.radius = isNaN(num) ? '12px' : clamp(num, 0, 9999) + 'px';
            }
          }
          if (params.density !== undefined) {
            if (['compact', 'comfortable', 'spacious'].includes(params.density)) {
              studioState.customizer.density = params.density;
            }
          }
          if (params.font !== undefined && typeof params.font === 'string') {
            const trimmed = params.font.trim();
            if (trimmed.length > 0) studioState.customizer.font = trimmed;
          }
          if (params.elevation !== undefined && typeof params.elevation === 'string') {
            studioState.customizer.elevation = params.elevation;
          }
          this.syncUI();
        },
        getCustomizerState() {
          return { ...studioState.customizer };
        },

        // Exporters
        setActiveExportFormat(format) {
          if (['css', 'tailwind', 'json'].includes(format)) {
            studioState.activeExportFormat = format;
            this.syncUI();
          }
        },
        exportTheme(format) {
          const { primary, accent, radius, density, font, elevation } = studioState.customizer;
          const themeId = studioState.theme;

          if (format === 'css') {
            return ':root {\n' +
              '  /* Medi-Swift UI Design Studio — Theme: ' + themeId + ' */\n' +
              '  --theme-primary: ' + primary + ';\n' +
              '  --theme-accent: ' + accent + ';\n' +
              '  --theme-radius: ' + radius + ';\n' +
              '  --theme-density: ' + density + ';\n' +
              '  --theme-font-sans: ' + font + ';\n' +
              '  --theme-elevation: ' + elevation + ';\n' +
              '  --his-primary: ' + primary + ';\n' +
              '  --his-accent: ' + accent + ';\n' +
              '  --his-border-radius: ' + radius + ';\n' +
              '}';
          } else if (format === 'tailwind') {
            const cleanFont = (font || 'Inter').split(',')[0].replace(/["']/g, '').trim();
            return '// tailwind.config.js snippet — Generated by Medi-Swift Design Studio\n' +
              'module.exports = {\n' +
              '  theme: {\n' +
              '    extend: {\n' +
              '      colors: {\n' +
              '        \'his-primary\': \'' + primary + '\',\n' +
              '        \'his-accent\': \'' + accent + '\',\n' +
              '        \'theme-' + themeId + '\': \'' + primary + '\',\n' +
              '      },\n' +
              '      borderRadius: {\n' +
              '        \'custom\': \'' + radius + '\',\n' +
              '      },\n' +
              '      fontFamily: {\n' +
              '        \'custom-sans\': [\'' + cleanFont + '\'],\n' +
              '      }\n' +
              '    }\n' +
              '  }\n' +
              '};\n';
          } else if (format === 'json') {
            const tokens = {
              $schema: 'https://design-tokens.github.io/community-group/format/',
              name: 'Medi-Swift ' + themeId + ' Tokens',
              version: '1.0.0',
              tokens: {
                color: {
                  primary: { value: primary, type: 'color' },
                  accent: { value: accent, type: 'color' }
                },
                dimension: {
                  radius: { value: radius, type: 'dimension' }
                }
              },
              color: {
                primary: { $value: primary, $type: 'color', value: primary, type: 'color' },
                accent: { $value: accent, $type: 'color', value: accent, type: 'color' }
              },
              borderRadius: {
                base: { $value: radius, $type: 'dimension', value: radius, type: 'dimension' }
              },
              layout: {
                density: { $value: density, $type: 'string', value: density, type: 'string' }
              },
              typography: {
                fontFamily: { $value: font, $type: 'fontFamily', value: font, type: 'fontFamily' }
              }
            };
            return JSON.stringify(tokens, null, 2);
          } else {
            throw new Error('[DesignStudio] Unsupported export format: "' + format + '". Expected: css, tailwind, json');
          }
        },
        copyExportCode() {
          const code = this.exportTheme(studioState.activeExportFormat || 'css');
          try {
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
              navigator.clipboard.writeText(code).then(() => {
                DesignStudio.showToast('¡Código copiado al portapapeles!', 'success');
              }).catch(() => {
                DesignStudio.fallbackCopyText(code);
              });
            } else {
              this.fallbackCopyText(code);
            }
          } catch (e) {
            this.fallbackCopyText(code);
          }
        },
        fallbackCopyText(text) {
          try {
            if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
              const ta = document.createElement('textarea');
              ta.value = text;
              ta.style.position = 'fixed';
              ta.style.opacity = '0';
              document.body.appendChild(ta);
              ta.select();
              document.execCommand('copy');
              ta.remove();
              this.showToast('¡Código copiado al portapapeles!', 'success');
            }
          } catch (err) {}
        },
        downloadExportFile() {
          const fmt = studioState.activeExportFormat || 'css';
          const code = this.exportTheme(fmt);
          const extMap = { css: 'css', tailwind: 'js', json: 'json' };
          const filename = 'medi-swift-theme-' + studioState.theme + '.' + (extMap[fmt] || 'txt');
          try {
            if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
              const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
              const link = document.createElement('a');
              link.href = URL.createObjectURL(blob);
              link.download = filename;
              document.body.appendChild(link);
              link.click();
              link.remove();
              this.showToast('Descargado: ' + filename, 'success');
            }
          } catch (e) {}
        },

        // Hospital Sandbox Navigation
        setActiveSandboxTab(tabId) {
          const mapping = {
            'vital-monitor': 'vitals',
            'medication-dispenser': 'meds',
            'soap-editor': 'soap',
            'shift-roster': 'roster',
            'emergency-alert': 'emergency',
            'vitals': 'vitals',
            'meds': 'meds',
            'soap': 'soap',
            'roster': 'roster',
            'emergency': 'emergency'
          };
          const mapped = mapping[tabId];
          if (!mapped) {
            throw new Error('[DesignStudio] Invalid sandbox tab: ' + tabId);
          }
          studioState.activeSandboxTab = mapped;
          this.syncUI();
        },
        setActiveSandboxComponent(comp) {
          return this.setActiveSandboxTab(comp);
        },
        getActiveSandboxComponent() {
          return studioState.activeSandboxTab;
        },

        // Sandbox 1: Vital Monitor
        setPatientRhythm(rhythm) {
          if (!['normal', 'tachycardia', 'bradycardia', 'vfib'].includes(rhythm)) {
            throw new Error('[DesignStudio] Unknown rhythm: ' + rhythm);
          }
          studioState.vitals.rhythm = rhythm;
          if (rhythm === 'tachycardia') studioState.vitals.fc = 145;
          else if (rhythm === 'bradycardia') studioState.vitals.fc = 42;
          else if (rhythm === 'vfib') studioState.vitals.fc = 0;
          else studioState.vitals.fc = 72;
          this.syncUI();
        },
        silenceVitalAlarm(durationSeconds) {
          const dur = durationSeconds || 120;
          studioState.vitals.alarmSilenced = true;
          studioState.vitals.silenceRemaining = dur;
          this.syncUI();
          this.showToast('Alarma silenciada por ' + dur + 's', 'info');
        },
        measureNIBP() {
          studioState.vitals.pas = 120 + Math.floor(Math.random() * 10 - 5);
          studioState.vitals.pad = 80 + Math.floor(Math.random() * 6 - 3);
          this.syncUI();
          this.showToast('Presión arterial medida: ' + studioState.vitals.pas + '/' + studioState.vitals.pad + ' mmHg', 'success');
        },
        getVitalMetrics() {
          const { pas, pad, fc, spo2, fr, temp, rhythm, alarmSilenced, silenceRemaining } = studioState.vitals;
          const pam = Math.round((2 * pad + pas) / 3);
          const shockIndex = pas > 0 ? Number((fc / pas).toFixed(2)) : 0;
          return { pas, pad, pam, fc, spo2, fr, temp, rhythm, shockIndex, alarmSilenced, silenceRemaining };
        },

        // Sandbox 2: Medication Dispenser
        openDispenseModal(medId) {
          activeDispenseMedId = medId;
          const med = studioState.medications.find(m => m.id === medId);
          if (typeof document !== 'undefined') {
            const modal = document.getElementById('med-dispense-modal');
            const desc = document.getElementById('dispense-med-desc');
            const pinInput = document.getElementById('dispense-nurse-pin');
            const errBox = document.getElementById('dispense-error');
            if (desc && med) desc.textContent = med.name + ' ' + med.dose + ' ' + med.route + ' ' + med.interval;
            if (pinInput) pinInput.value = '';
            if (errBox) errBox.style.display = 'none';
            if (modal) modal.classList.add('active');
          }
        },
        confirmDispense() {
          let pin = '';
          if (typeof document !== 'undefined') {
            const pinInput = document.getElementById('dispense-nurse-pin');
            if (pinInput) pin = pinInput.value;
          }
          const success = this.dispenseMedication(activeDispenseMedId, pin);
          if (success) {
            this.closeModals();
            this.showToast('¡Medicamento administrado exitosamente!', 'success');
          } else {
            if (typeof document !== 'undefined') {
              const errBox = document.getElementById('dispense-error');
              if (errBox) errBox.style.display = 'block';
            }
          }
        },
        dispenseMedication(medId, nursePin) {
          if (!nursePin || String(nursePin).trim().length < 4) {
            return false;
          }
          const med = studioState.medications.find(m => m.id === medId);
          if (!med) return false;
          med.status = 'Administrado';
          med.stock = Math.max(0, med.stock - 1);
          this.syncUI();
          return true;
        },
        setMedicationDose(medId, newDose) {
          const med = studioState.medications.find(m => m.id === medId);
          if (med) {
            med.dose = newDose;
            this.syncUI();
          }
        },
        getMedications() {
          return JSON.parse(JSON.stringify(studioState.medications));
        },

        // Sandbox 3: Bedside SOAP Note Editor
        insertSoapSymptomChip(chipSlug) {
          const chipTexts = {
            'fiebre': 'Paciente refiere cuadro febril de 38.5°C con diaforesis.',
            'cefalea': 'Cefalea holocraneana pulsátil de moderada a fuerte intensidad (EVA 7/10).',
            'disnea': 'Disnea de medianos esfuerzos sin ortopnea ni estridor.',
            'dolor-abdominal': 'Dolor abdominal en fosa ilíaca derecha con signo de McBurney dudoso.',
            'normotenso': 'Paciente normotenso con adecuada perfusión tisular.',
            'abdomen-blando': 'Abdomen blando, depresible, ruidos hidroaéreos presentes normoactivos.',
            'glasgow-15': 'Estado de alerta íntegro, escala de coma de Glasgow 15/15.'
          };
          const text = chipTexts[chipSlug] || ('Síntoma clínico reportado: ' + chipSlug);
          if (studioState.soapNote.s.length > 0) {
            studioState.soapNote.s += '\n' + text;
          } else {
            studioState.soapNote.s = text;
          }
          this.syncUI();
        },
        updateSoapField(field, content) {
          if (['s', 'o', 'a', 'p', 'eva', 'cie10'].includes(field)) {
            studioState.soapNote[field] = content;
            this.syncUI();
          }
        },
        updateSoapEVA(val) {
          const num = Number(val) || 0;
          studioState.soapNote.eva = num;
          this.syncUI();
        },
        setActiveSoapTab(tabKey) {
          if (typeof document !== 'undefined') {
            ['s', 'o', 'a', 'p'].forEach(k => {
              const tab = document.getElementById('soap-tab-' + k);
              const input = document.getElementById('soap-input-' + k);
              if (tab) tab.classList.toggle('active', k === tabKey);
              if (input) input.style.display = k === tabKey ? 'block' : 'none';
            });
          }
        },
        saveSoapNote(noteData) {
          const data = noteData || {};
          const s = data.s !== undefined ? data.s : studioState.soapNote.s;
          const a = data.a !== undefined ? data.a : studioState.soapNote.a;
          if (!s || s.trim().length === 0) {
            return { success: false, error: 'Subjetivo requerido para NOM-004' };
          }
          const timestamp = new Date().toISOString();
          const saved = {
            id: 'note-' + Date.now(),
            timestamp: timestamp,
            s: s,
            o: data.o !== undefined ? data.o : studioState.soapNote.o,
            a: a || 'Evolución clínica estable',
            p: data.p !== undefined ? data.p : studioState.soapNote.p,
            eva: data.eva !== undefined ? data.eva : studioState.soapNote.eva,
            cie10: data.cie10 !== undefined ? data.cie10 : studioState.soapNote.cie10,
            doctor: 'Dr. E2E Automated Tester'
          };
          studioState.soapNote.savedNotes.push(saved);
          this.syncUI();
          this.showToast('Nota SOAP guardada conforme a NOM-004', 'success');
          return { success: true, timestamp: timestamp, noteId: saved.id };
        },
        getSavedSoapNotes() {
          return [...studioState.soapNote.savedNotes];
        },

        // Sandbox 4: Shift Roster & Staff Scheduling
        setRosterArea(area) {
          studioState.roster.area = area;
          if (area === 'icu') studioState.roster.bedCount = 6;
          else if (area === 'surgery') studioState.roster.bedCount = 12;
          else studioState.roster.bedCount = 8;
          this.syncUI();
        },
        reassignStaffShift(staffId, targetWardOrShift) {
          const member = studioState.roster.staff.find(s => s.id === staffId);
          if (!member) return false;
          member.ward = targetWardOrShift;
          this.syncUI();
          return true;
        },
        getRosterMetrics() {
          const areaStaff = studioState.roster.staff.filter(s => s.ward === studioState.roster.area);
          const rnCount = areaStaff.filter(s => s.role === 'RN').length;
          const beds = studioState.roster.bedCount;
          const ratioStr = rnCount > 0 ? ('1:' + Math.ceil(beds / rnCount)) : '1:∞';
          const isUnderstaffed = rnCount === 0 || (beds / rnCount) > 6;
          return {
            totalStaff: areaStaff.length,
            rnCount: rnCount,
            beds: beds,
            ratioStr: ratioStr,
            isUnderstaffed: isUnderstaffed
          };
        },

        // Sandbox 5: Emergency Alert & Code Blue
        triggerEmergencyCode(codeType) {
          studioState.emergency.activeCode = codeType || null;
          studioState.emergency.elapsedSeconds = 0;
          studioState.emergency.acknowledged = false;
          if (codeType && !studioState.emergency.audioMuted) {
            this.playEmergencyChime(codeType);
          }
          this.syncUI();
        },
        triggerCodeBlue() {
          this.triggerEmergencyCode('code-blue');
        },
        toggleEmergencyAudio() {
          studioState.emergency.audioMuted = !studioState.emergency.audioMuted;
          this.syncUI();
          return studioState.emergency.audioMuted;
        },
        acknowledgeEmergencyCode() {
          if (studioState.emergency.activeCode) {
            studioState.emergency.acknowledged = true;
            this.syncUI();
            this.showToast('Alerta de emergencia recibida y confirmada', 'info');
          }
        },
        openResolveModal() {
          if (!studioState.emergency.activeCode) {
            this.showToast('No hay ninguna emergencia activa para resolver', 'info');
            return;
          }
          if (typeof document !== 'undefined') {
            const modal = document.getElementById('emergency-resolve-modal');
            if (modal) modal.classList.add('active');
          }
        },
        confirmResolveEmergency() {
          let outcome = '';
          let notes = '';
          if (typeof document !== 'undefined') {
            const outEl = document.getElementById('emergency-resolve-outcome');
            const notesEl = document.getElementById('emergency-resolve-notes');
            if (outEl) outcome = outEl.value;
            if (notesEl) notes = notesEl.value;
          }
          const success = this.resolveEmergencyCode({ outcome: outcome, notes: notes });
          if (success) {
            this.closeModals();
            this.showToast('Emergencia resuelta y archivada', 'success');
          } else {
            this.showToast('Debe seleccionar un resultado clínico', 'error');
          }
        },
        resolveEmergencyCode(resolutionData) {
          const data = resolutionData || {};
          if (!studioState.emergency.activeCode) return false;
          if (!data.outcome || data.outcome.trim().length === 0) return false;
          studioState.emergency.history.push({
            code: studioState.emergency.activeCode,
            elapsed: studioState.emergency.elapsedSeconds,
            outcome: data.outcome,
            notes: data.notes || '',
            resolvedAt: new Date().toISOString()
          });
          studioState.emergency.activeCode = null;
          studioState.emergency.acknowledged = false;
          studioState.emergency.elapsedSeconds = 0;
          this.syncUI();
          return true;
        },
        getEmergencyState() {
          return { ...studioState.emergency };
        },

        // Web Audio Synthesizer (Zero CDN)
        playEmergencyChime(codeType) {
          if (studioState.emergency.audioMuted) return;
          try {
            const AudioCtxClass = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) || (typeof AudioContext !== 'undefined' ? AudioContext : null);
            if (!AudioCtxClass) return;
            let ctx = audioContext;
            if (!ctx) {
              try {
                ctx = new AudioCtxClass();
                audioContext = ctx;
              } catch (e) {
                return;
              }
            }
            if (!ctx) return;
            if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
              ctx.resume().catch(() => {});
            }
            if (ctx.state === 'running' && typeof ctx.createOscillator === 'function' && typeof ctx.createGain === 'function') {
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = codeType === 'code-blue' ? 'sine' : 'sawtooth';
              if (osc.frequency && typeof osc.frequency.setValueAtTime === 'function') {
                osc.frequency.setValueAtTime(codeType === 'code-blue' ? 880 : 440, ctx.currentTime || 0);
              }
              if (gain.gain && typeof gain.gain.setValueAtTime === 'function') {
                gain.gain.setValueAtTime(0.3, ctx.currentTime || 0);
                if (typeof gain.gain.exponentialRampToValueAtTime === 'function') {
                  gain.gain.exponentialRampToValueAtTime(0.001, (ctx.currentTime || 0) + 0.5);
                }
              }
              if (typeof osc.connect === 'function') osc.connect(gain);
              if (gain && typeof gain.connect === 'function' && ctx.destination) gain.connect(ctx.destination);
              if (typeof osc.start === 'function') osc.start();
              if (typeof osc.stop === 'function') osc.stop((ctx.currentTime || 0) + 0.5);
            }
          } catch (err) {}
        },

        // Toast Notification System
        showToast(message, type) {
          if (typeof document === 'undefined') return;
          const container = document.getElementById('studio-toast-container');
          if (!container) return;
          const toast = document.createElement('div');
          toast.className = 'studio-toast ' + (type || 'info');
          toast.textContent = message;
          container.appendChild(toast);
          setTimeout(() => {
            if (toast.parentNode) toast.remove();
          }, 3000);
        },

        closeModals() {
          if (typeof document === 'undefined') return;
          const overlays = document.querySelectorAll('.studio-modal-overlay');
          if (overlays && overlays.length > 0) {
            overlays.forEach(m => m.classList.remove('active'));
          }
        },

        // Reset & State Inspection
        reset() {
          studioState = createInitialState();
          this.syncUI();
        },
        getState() {
          return JSON.parse(JSON.stringify(studioState));
        },

        // ECG Waveform Render Loop
        initECG() {
          if (typeof document === 'undefined') return;
          const canvas = document.getElementById('ecg-canvas');
          if (!canvas || !canvas.getContext) return;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          let x = 0;
          let step = 2;
          const height = canvas.height || 120;
          const midY = height / 2;

          function renderFrame() {
            if (!ctx) return;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
            ctx.fillRect(x, 0, step * 4, height);

            ctx.beginPath();
            ctx.strokeStyle = '#00ff9d';
            ctx.lineWidth = 2;
            ctx.moveTo(x, midY);

            const rhythm = studioState.vitals.rhythm;
            let y = midY;
            if (rhythm === 'vfib') {
              y = midY + (Math.random() - 0.5) * 40;
            } else {
              const cycle = x % 120;
              if (cycle > 40 && cycle < 46) y = midY - 6; // P wave
              else if (cycle >= 46 && cycle < 50) y = midY + 4; // Q
              else if (cycle >= 50 && cycle < 56) y = midY - 45; // R spike
              else if (cycle >= 56 && cycle < 60) y = midY + 12; // S
              else if (cycle >= 75 && cycle < 90) y = midY - 14; // T wave
            }

            x += step;
            if (x >= (canvas.width || 1200)) {
              x = 0;
            }
            ctx.lineTo(x, y);
            ctx.stroke();

            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
              ecgAnimId = window.requestAnimationFrame(renderFrame);
            }
          }

          if (ecgAnimId && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
            window.cancelAnimationFrame(ecgAnimId);
          }
          if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
            ecgAnimId = window.requestAnimationFrame(renderFrame);
          }
        },

        // Live Clock & Silence Timers
        initTickers() {
          if (tickerInterval) clearInterval(tickerInterval);
          tickerInterval = setInterval(() => {
            // Emergency timer
            if (studioState.emergency.activeCode) {
              studioState.emergency.elapsedSeconds++;
              if (typeof document !== 'undefined') {
                const timerEl = document.getElementById('emergency-timer');
                if (timerEl) {
                  const m = String(Math.floor(studioState.emergency.elapsedSeconds / 60)).padStart(2, '0');
                  const s = String(studioState.emergency.elapsedSeconds % 60).padStart(2, '0');
                  timerEl.textContent = m + ':' + s;
                }
              }
            }
            // Vitals silence countdown
            if (studioState.vitals.alarmSilenced && studioState.vitals.silenceRemaining > 0) {
              studioState.vitals.silenceRemaining--;
              if (studioState.vitals.silenceRemaining === 0) {
                studioState.vitals.alarmSilenced = false;
              }
            }
          }, 1000);
        },

        // Resize Handles Interaction
        initResizeHandles() {
          if (typeof document === 'undefined') return;
          const frame = document.getElementById('sim-viewport-frame');
          const handleE = document.getElementById('resize-handle-e');
          const handleS = document.getElementById('resize-handle-s');
          const handleSE = document.getElementById('resize-handle-se');
          if (!frame) return;

          let isDragging = false;
          let dragType = '';
          let startX = 0;
          let startY = 0;
          let startW = 0;
          let startH = 0;

          function startDrag(e, type) {
            isDragging = true;
            dragType = type;
            startX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
            startY = e.clientY || (e.touches && e.touches[0].clientY) || 0;
            startW = studioState.viewport.width;
            startH = studioState.viewport.height;
            if (e.preventDefault) e.preventDefault();
          }

          if (handleE) handleE.addEventListener('mousedown', (e) => startDrag(e, 'e'));
          if (handleS) handleS.addEventListener('mousedown', (e) => startDrag(e, 's'));
          if (handleSE) handleSE.addEventListener('mousedown', (e) => startDrag(e, 'se'));

          document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const currentX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
            const currentY = e.clientY || (e.touches && e.touches[0].clientY) || 0;
            const deltaX = (currentX - startX) / (studioState.scale || 1.0);
            const deltaY = (currentY - startY) / (studioState.scale || 1.0);

            let newW = startW;
            let newH = startH;
            if (dragType.includes('e')) newW = startW + deltaX;
            if (dragType.includes('s')) newH = startH + deltaY;

            DesignStudio.setCustomViewport(newW, newH);
          });

          document.addEventListener('mouseup', () => {
            isDragging = false;
          });
        },

        // Comprehensive UI Synchronization
        syncUI() {
          if (typeof document === 'undefined') return;

          const theme = studioState.theme;
          const { primary, accent, radius, density, font } = studioState.customizer;

          // 1. Sync Theme & Root CSS Attributes
          if (document.body) {
            if (typeof document.body.setAttribute === 'function') {
              document.body.setAttribute('data-theme', theme);
              document.body.setAttribute('data-density', density);
            }
            if (document.body.style && typeof document.body.style.setProperty === 'function') {
              document.body.style.setProperty('--ds-primary', primary);
              document.body.style.setProperty('--ds-accent', accent);
              document.body.style.setProperty('--ds-radius-md', radius);
              document.body.style.setProperty('--ds-font-sans', font);
            }
          }

          // 2. Sync Theme Select Buttons
          const themeBtns = ['material3', 'shadcn', 'apple-health', 'clinical-dark', 'nordic'];
          themeBtns.forEach(t => {
            const btn = document.getElementById('theme-btn-' + t);
            if (btn && btn.classList && typeof btn.classList.toggle === 'function') {
              btn.classList.toggle('active', t === theme);
            }
          });

          // 3. Sync Customizer Values in Inputs
          const pPicker = document.getElementById('customizer-primary-picker');
          const pHex = document.getElementById('customizer-primary-hex');
          const pVal = document.getElementById('val-primary');
          if (pPicker) pPicker.value = primary;
          if (pHex) pHex.value = primary;
          if (pVal) pVal.textContent = primary;

          const aPicker = document.getElementById('customizer-accent-picker');
          const aHex = document.getElementById('customizer-accent-hex');
          const aVal = document.getElementById('val-accent');
          if (aPicker) aPicker.value = accent;
          if (aHex) aHex.value = accent;
          if (aVal) aVal.textContent = accent;

          const rSlider = document.getElementById('customizer-radius-slider');
          const rVal = document.getElementById('val-radius');
          if (rSlider) rSlider.value = parseInt(radius, 10) || 12;
          if (rVal) rVal.textContent = radius;

          const dSelect = document.getElementById('customizer-density-select');
          if (dSelect) dSelect.value = density;

          const fSelect = document.getElementById('customizer-font-select');
          if (fSelect) fSelect.value = font;

          // 4. Sync Viewport Frame & Bezel
          const frame = document.getElementById('sim-viewport-frame');
          const chromeBar = document.getElementById('desktop-chrome-bar');
          const scaler = document.getElementById('zoom-scaler');
          const hudDims = document.getElementById('hud-dimensions');
          const hudLbl = document.getElementById('hud-label');
          const orientLbl = document.getElementById('orientation-label');
          const presetSelect = document.getElementById('sim-preset-select');

          if (frame) {
            if (frame.style) {
              frame.style.width = studioState.viewport.width + 'px';
              frame.style.height = studioState.viewport.height + 'px';
            }
            frame.className = 'sim-viewport-frame';
            const frameType = DEVICE_PRESETS[studioState.device] ? DEVICE_PRESETS[studioState.device].frame : 'naked';
            if (frame.classList && typeof frame.classList.add === 'function') {
              if (studioState.bezel) {
                frame.classList.add('frame-' + frameType);
              } else {
                frame.classList.add('frame-naked');
              }
              if (studioState.autoFixDensity) {
                frame.classList.add('a11y-touch-enforced');
              }
            }
          }

          if (chromeBar && chromeBar.style) {
            chromeBar.style.display = (studioState.bezel && studioState.device.startsWith('desktop')) ? 'flex' : 'none';
          }
          if (scaler && scaler.style) {
            scaler.style.transform = 'scale(' + studioState.scale + ')';
          }
          if (hudDims) {
            hudDims.textContent = studioState.viewport.width + ' × ' + studioState.viewport.height + ' px';
          }
          if (hudLbl) {
            const devObj = DEVICE_PRESETS[studioState.device];
            hudLbl.textContent = devObj ? devObj.label : 'Personalizado';
          }
          if (orientLbl) {
            orientLbl.textContent = studioState.orientation === 'portrait' ? 'Portrait' : 'Landscape';
          }
          if (presetSelect) {
            presetSelect.value = studioState.device;
          }

          // 5. Sync Sandbox Tab Visibility
          const tabKeys = ['vitals', 'meds', 'soap', 'roster', 'emergency'];
          tabKeys.forEach(key => {
            const tabBtn = document.getElementById('sandbox-tab-' + key);
            if (tabBtn && tabBtn.classList && typeof tabBtn.classList.toggle === 'function') {
              tabBtn.classList.toggle('active', key === studioState.activeSandboxTab);
            }
          });
          const panelMap = {
            vitals: 'sandbox-vital-monitor',
            meds: 'sandbox-medication-dispenser',
            soap: 'sandbox-soap-editor',
            roster: 'sandbox-shift-roster',
            emergency: 'sandbox-emergency-alert'
          };
          Object.keys(panelMap).forEach(key => {
            const panel = document.getElementById(panelMap[key]);
            if (panel && panel.classList && typeof panel.classList.toggle === 'function') {
              panel.classList.toggle('active', key === studioState.activeSandboxTab);
            }
          });

          // 6. Sync Vitals Metrics
          const m = this.getVitalMetrics();
          const fcEl = document.getElementById('fc-value');
          const spo2El = document.getElementById('spo2-value');
          const taEl = document.getElementById('ta-value');
          const pamEl = document.getElementById('pam-value');
          const shockEl = document.getElementById('shock-value');
          const frEl = document.getElementById('fr-value');
          const tempEl = document.getElementById('temp-value');
          const rhythmSelect = document.getElementById('vital-rhythm-select');

          if (fcEl) fcEl.textContent = m.fc;
          if (spo2El) spo2El.textContent = m.spo2 + '%';
          if (taEl) taEl.textContent = m.pas + '/' + m.pad;
          if (pamEl) pamEl.textContent = m.pam;
          if (shockEl) shockEl.textContent = m.shockIndex.toFixed(2);
          if (frEl) frEl.textContent = m.fr;
          if (tempEl) tempEl.textContent = m.temp;
          if (rhythmSelect) rhythmSelect.value = m.rhythm;

          // 7. Sync Medication Rows
          studioState.medications.forEach(med => {
            const statusBadge = document.getElementById('med-status-' + med.id);
            const stockCell = document.getElementById('med-stock-' + med.id);
            if (statusBadge) {
              statusBadge.textContent = med.status;
              statusBadge.className = 'status-badge ' + (med.status === 'Administrado' ? 'administered' : 'pending');
            }
            if (stockCell) {
              stockCell.textContent = med.stock + (med.id === 'ceftriaxona' ? ' viales' : ' amp');
            }
          });

          // 8. Sync SOAP Note Fields
          const evaSlider = document.getElementById('soap-eva-slider');
          const evaLbl = document.getElementById('eva-value-lbl');
          const cie10Input = document.getElementById('soap-cie10-input');
          const sInput = document.getElementById('soap-input-s');
          const oInput = document.getElementById('soap-input-o');
          const aInput = document.getElementById('soap-input-a');
          const pInput = document.getElementById('soap-input-p');

          if (evaSlider) evaSlider.value = studioState.soapNote.eva;
          if (evaLbl) {
            const e = studioState.soapNote.eva;
            const desc = e === 0 ? 'Sin Dolor' : e <= 3 ? 'Dolor Leve' : e <= 6 ? 'Dolor Moderado' : 'Dolor Severo';
            evaLbl.textContent = 'EVA: ' + e + ' / 10 (' + desc + ')';
          }
          if (cie10Input && cie10Input.value !== studioState.soapNote.cie10) {
            cie10Input.value = studioState.soapNote.cie10;
          }
          if (sInput && sInput.value !== studioState.soapNote.s) sInput.value = studioState.soapNote.s;
          if (oInput && oInput.value !== studioState.soapNote.o) oInput.value = studioState.soapNote.o;
          if (aInput && aInput.value !== studioState.soapNote.a) aInput.value = studioState.soapNote.a;
          if (pInput && pInput.value !== studioState.soapNote.p) pInput.value = studioState.soapNote.p;

          // 9. Sync Roster Metrics
          const rMetrics = this.getRosterMetrics();
          const ratioBadge = document.getElementById('roster-ratio-indicator');
          const areaSelect = document.getElementById('roster-area-select');
          if (ratioBadge) {
            ratioBadge.textContent = 'Ratio: ' + rMetrics.ratioStr + (rMetrics.isUnderstaffed ? ' (Subdotado)' : ' (Seguro)');
            ratioBadge.className = 'ratio-badge ' + (rMetrics.isUnderstaffed ? 'danger' : '');
          }
          if (areaSelect) areaSelect.value = studioState.roster.area;

          // 10. Sync Emergency Alert Banner
          const eBanner = document.getElementById('emergency-banner-card');
          const eTitle = document.getElementById('emergency-title');
          const eAudioToggle = document.getElementById('emergency-audio-toggle');
          if (eBanner && eTitle) {
            if (studioState.emergency.activeCode) {
              if (eBanner.classList && typeof eBanner.classList.add === 'function') eBanner.classList.add('strobe');
              const codeNames = {
                'code-blue': '🚨 CÓDIGO AZUL: PARO CARDIORRESPIRATORIO',
                'code-red': '🔥 CÓDIGO ROJO: AMENAZA DE INCENDIO',
                'code-trauma': '🩸 CÓDIGO TRAUMA: POLITRAUMATIZADO CRÍTICO'
              };
              eTitle.textContent = codeNames[studioState.emergency.activeCode] || 'ALERTA ACTIVA';
            } else {
              if (eBanner.classList && typeof eBanner.classList.remove === 'function') eBanner.classList.remove('strobe');
              eTitle.textContent = 'SISTEMA EN ESPERA • SIN ALERTAS ACTIVAS';
            }
          }
          if (eAudioToggle) {
            eAudioToggle.textContent = studioState.emergency.audioMuted ? '🔇 Audio: Silenciado' : '🔊 Audio: Activo';
          }

          // 11. Sync A11y Visual Overlay & Scorecard
          const scorecard = this.getA11yScorecard();
          const pctEl = document.getElementById('a11y-compliance-pct');
          const gradeEl = document.getElementById('a11y-grade-badge');
          const totEl = document.getElementById('a11y-total-count');
          const passEl = document.getElementById('a11y-pass-count');
          const warnEl = document.getElementById('a11y-warn-count');
          const failEl = document.getElementById('a11y-fail-count');
          const auditBtn = document.getElementById('a11y-audit-toggle');
          const touchBtn = document.getElementById('a11y-touch-enforce-toggle');

          if (pctEl) pctEl.textContent = scorecard.compliancePercentage + '%';
          if (gradeEl) {
            gradeEl.textContent = scorecard.grade;
            gradeEl.className = 'score-grade ' + (scorecard.grade === 'A+' || scorecard.grade === 'A' ? '' : scorecard.grade === 'B' || scorecard.grade === 'C' ? 'warn' : 'fail');
          }
          if (totEl) totEl.textContent = scorecard.total;
          if (passEl) passEl.textContent = scorecard.pass;
          if (warnEl) warnEl.textContent = scorecard.warn;
          if (failEl) failEl.textContent = scorecard.fail;
          if (auditBtn && auditBtn.classList && typeof auditBtn.classList.toggle === 'function') {
            auditBtn.classList.toggle('active', studioState.a11yAudit);
          }
          if (touchBtn && touchBtn.classList && typeof touchBtn.classList.toggle === 'function') {
            touchBtn.classList.toggle('active-success', studioState.autoFixDensity);
          }

          this.syncA11yOverlay();

          // 12. Sync Export Code Box
          const exportCodeBox = document.getElementById('export-code-output');
          const exportBtns = ['css', 'tailwind', 'json'];
          exportBtns.forEach(f => {
            const btn = document.getElementById('export-btn-' + f);
            if (btn && btn.classList && typeof btn.classList.toggle === 'function') {
              btn.classList.toggle('active', f === studioState.activeExportFormat);
            }
          });
          if (exportCodeBox) {
            exportCodeBox.textContent = this.exportTheme(studioState.activeExportFormat || 'css');
          }
        },

        syncA11yOverlay() {
          if (typeof document === 'undefined') return;
          const overlayLayer = document.getElementById('a11y-overlay-layer');
          if (!overlayLayer) return;

          overlayLayer.innerHTML = '';
          if (!studioState.a11yAudit) {
            if (overlayLayer.classList && typeof overlayLayer.classList.remove === 'function') {
              overlayLayer.classList.remove('active');
            }
            return;
          }
          if (overlayLayer.classList && typeof overlayLayer.classList.add === 'function') {
            overlayLayer.classList.add('active');
          }

          const report = this.runA11yAuditScan();
          const preview = document.getElementById('preview-sandbox');
          if (!preview) return;
          const pRect = preview.getBoundingClientRect ? preview.getBoundingClientRect() : { top: 0, left: 0 };

          report.elements.forEach(el => {
            if (el.node && el.node.getBoundingClientRect) {
              const rect = el.node.getBoundingClientRect();
              const badge = document.createElement('div');
              badge.className = 'a11y-badge ' + el.status;
              badge.textContent = Math.round(el.width) + '×' + Math.round(el.height) + 'px';
              badge.style.left = (rect.left - pRect.left + rect.width / 2) + 'px';
              badge.style.top = (rect.top - pRect.top) + 'px';
              overlayLayer.appendChild(badge);
            }
          });
        },

        init() {
          this.initResizeHandles();
          this.initECG();
          this.initTickers();
          this.syncUI();
        }
      };

      // Export to global environment & window
      const root = (typeof globalThis !== 'undefined') ? globalThis : ((typeof window !== 'undefined') ? window : this);
      root.DesignStudio = DesignStudio;
      if (typeof window !== 'undefined') {
        window.DesignStudio = DesignStudio;
      }
      if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', () => DesignStudio.init());
        } else {
          DesignStudio.init();
        }
      }

    })();
  