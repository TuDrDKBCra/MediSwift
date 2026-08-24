module.exports = function() {
  let css = '';
 try {
  css += `:root {
  --studio-bg: #090d16;
  --studio-header-bg: #0f172a;
  --studio-sidebar-bg: #0d131f;
  --studio-card-bg: #131c2e;
  --studio-border: #1e293b;
  --studio-border-subtle: #162032;
  --studio-text-main: #f8fafc;
  --studio-text-muted: #94a3c8;
  --studio-accent: #0284c7;
  --studio-accent-hover: #0369a1;
  --studio-scale: 1.0;
  --studio-font-sans: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --studio-font-mono: 'JetBrains Mono', Consolas, monospace;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--studio-font-sans); background-color: var(--studio-bg); color: var(--studio-text-main); height: 100vh; display: flex; flex-direction: column; overflow: hidden; user-select: none; }
.studio-header { height: 56px; background: var(--studio-header-bg); border-bottom: 1px solid var(--studio-border); display: flex; align-items: center; justify-content: space-between; padding: 0 16px; gap: 12px; z-index: 50; flex-shrink: 0; }
.studio-brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15px; color: #fff; }
.studio-brand-badge { background: linear-gradient(135deg, #0284c7, #0d9488); color: #fff; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 4px; text-transform: uppercase; }
.studio-controls-group { display: flex; align-items: center; gap: 6px; background: var(--studio-sidebar-bg); padding: 3px 6px; border-radius: 8px; border: 1px solid var(--studio-border); }
.studio-btn { background: transparent; color: var(--studio-text-muted); border: 1px solid transparent; border-radius: 6px; padding: 5px 10px; font-size: 12px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: all 0.15s ease; min-height: 32px; }
.studio-btn:hover { background: rgba(255, 255, 255, 0.06); color: #fff; }
.studio-btn.active { background: var(--studio-accent); color: #fff; font-weight: 600; box-shadow: 0 1px 3px rgba(2, 132, 199, 0.4); }
.studio-select { background: var(--studio-sidebar-bg); color: var(--studio-text-main); border: 1px solid var(--studio-border); border-radius: 6px; padding: 5px 8px; font-size: 12px; font-weight: 500; cursor: pointer; outline: none; min-height: 32px; }
.studio-workspace { flex: 1; display: flex; position: relative; overflow: hidden; }
.studio-sidebar { width: 320px; background: var(--studio-sidebar-bg); border-right: 1px solid var(--studio-border); display: flex; flex-direction: column; overflow-y: auto; flex-shrink: 0; z-index: 40; }
.sidebar-section { padding: 16px; border-bottom: 1px solid var(--studio-border-subtle); }
.sidebar-section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--studio-text-muted); margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; }
.sidebar-control-row { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
.sidebar-label { font-size: 12px; font-weight: 500; color: #cbd5e1; display: flex; justify-content: space-between; align-items: center; }
.sidebar-label span.value-badge { font-size: 11px; color: var(--studio-accent); font-family: var(--studio-font-mono); background: rgba(2, 132, 199, 0.1); padding: 1px 5px; border-radius: 3px; }
.scorecard-card { background: var(--studio-card-bg); border: 1px solid var(--studio-border); border-radius: 8px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.scorecard-header { display: flex; justify-content: space-between; align-items: center; }
.scorecard-grade-badge { font-size: 16px; font-weight: 800; padding: 4px 10px; border-radius: 6px; background: #10b981; color: #fff; display: inline-flex; align-items: center; }
.scorecard-stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; text-align: center; }
.stat-box { background: rgba(0, 0, 0, 0.2); border-radius: 6px; padding: 6px 4px; }
.stat-box .num { font-size: 14px; font-weight: 700; font-family: var(--studio-font-mono); }
.stat-box .num.pass { color: #10b981; }
.stat-box .num.warn { color: #f59e0H; }
.stat-box .num.fail { color: #ef4444; }
.stat-box .lbl { font-size: 9px; color: var(--studio-text-muted); text-transform: uppercase; }
.studio-canvas-container { flex: 1; background-color: #060911; background-image: radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px); background-size: 20px 20px; display: flex; align-items: center; justify-content: center; position: relative; overflow: auto; padding: 40px; }
.viewport-hud { position: absolute; top: 16px; background: rgba(15, 23, 42, 0.9); backdrop-filter: blur(8px); border: 1px solid var(--studio-border); padding: 4px 12px; border-radius: 20px; font-size: 11px; font-family: var(--studio-font-mono); color: #94a3b8; display: flex; align-items: center; gap: 8px; z-index: 30; }
.viewport-hud strong { color: #f8fafc; }
.zoom-wrapper { transform: scale(var(--studio-scale)); transform-origin: center center; transition: transform 0.15s ease-out; display: inline-flex; }
.device-frame { position: relative; background: #000000; box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.1); display: flex; flex-direction: column; overflow: visible; transition: width 0.25s, height 0.25s; }
.device-frame.frame-desktop { border-radius: 10px; border: 1px solid rgba(255, 255, 255, 0.12); }
.desktop-chrome-header { height: 38px; background: #1e293b; border-top-left-radius: 9px; border-top-right-radius: 9px; display: flex; align-items: center; padding: 0 12px; gap: 12px; border-bottom: 1px solid #334155; flex-shrink: 0; }
.mac-traffic-lights { display: flex; gap: 6px; }
.mac-dot { width: 10px; height: 10px; border-radius: 50%; }
.mac-dot.red { background: #ff5f56; }
.mac-dot.yellow { background: #ffbd2e; }
.mac-dot.green { background: #27c93f; }
.desktop-url-bar { flex: 1; max-width: 420px; height: 24px; background: #0f172a;
  border-radius: 5px; border: 1px solid #334155; display: flex; align-items: center; padding: 0 8px; font-size: 11px; color: #94a3b8; gap: 6px; }
.desktop-tab { font-size: 11px; font-weight: 500; color: #f1f5f9; background: #0f172a; padding: 4px 10px; border-radius: 4px; display: flex; align-items: center; gap: 6px; }
.device-frame.frame-tablet { border-radius: 32px; border: 14px solid #1e293b; box-shadow: 0 30px 70px rgba(0, 0, 0, 0.8); }
.tablet-camera-dot { position: absolute; top: -9px; left: 50%; transform: translateX(-50%); width: 6px; height: 6px; background: #0a0f1d;
  border-radius: 50%; }
.device-frame.frame-mobile { border-radius: 44px; border: 12px solid #1e293b; box-shadow: 0 30px 80px rgba(0, 0, 0, 0.9); }
.mobile-dynamic-island { position: absolute; top: 10px; left: 50%; transform: translateX(-50%); width: 110px; height: 26px; background: #000; border-radius: 20px; z-index: 60; display: flex; align-items: center; justify-content: space-between; padding: 0 8px; }
.mobile-lens { width: 9px; height: 9px; background: #111a2e; border-radius: 50%; }
.mobile-home-bar { position: absolute; bottom: 8px; left: 50%; transform: translateX(-50%); width: 120px; height: 4px; background: rgba(255, 255, 255, 0.4); border-radius: 3px; z-index: 60; }
.viewport-screen { flex: 1; position: relative; background: var(--ds-bg-canvas, #f8f9ff); color: var(--ds-text-primary, #191c20); overflow: auto; display: flex; flex-direction: column; }
.resize-handle { position: absolute; z-index: 35; }
.resize-handle-e { right: -8px; top: 50%; transform: translateY(-50%); width: 16px; height: 60px; cursor: ew-resize; display: flex; align-items: center; justify-content: center; }
.resize-handle-e::after { content: ''; width: 4px; height: 30px; background: #475569; border-radius: 2px; }
.resize-handle-s { bottom: -8px; left: 50%; transform: translateX(-50%); width: 60px; height: 16px; cursor: ns-resize; display: flex; align-items: center; justify-content: center; }���\�^�KZ[�K\Ύ�Y�\���۝[��	����Y���ZY����X��ܛ�[����MM�N��ܙ\�\�Y]\Έ��B���\�^�KZ[�K\�H��Y��N����N�N��Y���ZY�����\��܎����K\�\�^�N�\�^N��^�[YۋZ][\Έ�[�\���\�Y�KX�۝[���[�\��@��&W6��Rֆ�F�R�6S��gFW"�6��FV�C�rs�v�GF������V�v�C����&�&FW"�&�v�C�7�6�ƖB3cCsC�#�&�&FW"�&�GF�Ӣ7�6�ƖB3cCsC�#�Т�7GVF���W��'FW"�G&vW"�v�GF��3c��&6�w&�V�C�f"���7GVF���6�FV&"�&r��&�&FW"��VgC��6�ƖBf"���7GVF���&�&FW"��F�7���f�W��f�W��F�&V7F���6��V��f�W��6�&�波��֖�FW��C�Т�W��'FW"�F'2�F�7���f�W��&�&FW"�&�GF�Ӣ�6�ƖBf"���7GVF���&�&FW"��FF��s���'�'��v�G��Т�W��'FW"�F"�'F��&6�w&�V�C�G&�7&V�C�6���#�f"���7GVF���FW�B��WFVB��&�&FW#��6�ƖBG&�7&V�C�&�&FW"�&�GF�Ӣ���S�FF��s�g�'��f��B�6��S���f��B�vV�v�C�c�&�&FW"�F���VgB�&F�W3�g��&�&FW"�F��&�v�B�&F�W3�g��7W'6�#����FW#�Т�W��'FW"�F"�'F��7F�fR�&6�w&�V�C�3�#s�6���#�f"���7GVF���66V�B��&�&FW"�6���#�f"���7GVF���&�&FW"��Т�W��'FW"�6�FR�6��F��W"�f�W���&6�w&�V�C�3�Cc�FF��s�'���fW&f��s�WF�f��B�f֖Ǔ�f"���7GVF���f��B�����f��B�6��S���Ɩ�RֆV�v�C��S�6���#�6S&S�c�&�&FW"�&�GF�Ӣ�6�ƖBf"���7GVF���&�&FW"��Т�W��'FW"�7F���2�FF��s�'��F�7���f�W��v����� [data-theme-preset="material3"] { --ds-name: "Google Material 3"; --ds-primary: #0284c7; --ds-primary-hover: #0369a1; --ds-primary-contrast: #ffffff; --ds-primary-container: #cbe6ff; --ds-on-primary-container: #001e30; --ds-accent: #0d9488; --ds-accent-container: #ccfbf1; --ds-on-accent-container: #00201c; --ds-success: #16a34a; --ds-warning: #e97706; --ds-danger: #ba1a1a; --ds-danger-container: #ffdad6; --ds-bg-canvas: #f8f9ff; --ds-bg-surface: #ffffff; --ds-bg-surface-elevated: #eceef4; --ds-border: #c2c7cf; --ds-border-subtle: #e0e2e8; --ds-text-primary: #191c20; --ds-text-secondary: #42474e; --ds-text-muted: #7277Sf; --ds-radiuu-sm: 8px; --ds-radiuu-md: 12px; --ds-radius-lg: 20px; --ds-radius-full: 9999px; --ds-shadow-sm: 0 1px 3px 1px rgba(2, 132, 199, 0.08); --ds-font-sans: 'Roboto', system-ui, sans-serif; --ds-font-mono: 'JetBrains Mono', monospace;
}
[data-theme-preset="shadcn"] { --ds-name: "Shadcn / Radix UI"; --ds-primary: #0f172a; --ds-primary-hover: #1e293b; --ds-primary-contrast: #f8fafc; --ds-primary-container: #f1f5f9; --ds-on-primary-container: #0f172a; --ds-accent: #3b82f6; --ds-accent-container: #eff6ff; --ds-on-accent-container: #1e40af; --ds-success: #16a34a; --ds-warning: #f59e0H; --ds-danger: #ef4444; --ds-danger-container: #fef2f2; --ds-bg-canvas: #f8fafc; --ds-bg-surface: #ffffff; --ds-bg-surface-elevated: #ffffff; --ds-border: #e2e8f0; --ds-border-subtle: #f1f5f9; --ds-text-primary: #020817; --ds-text-secondary: #64748b; --ds-text-muted: #94a3b8; --ds-radius-sm: 4px; --ds-radius-md: 6px; --ds-radius-lg: 8px; --ds-radius-full: 9999px; --ds-shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05); --ds-font-sans: 'Inter', system-ui, sans-serif; --ds-font-mono: 'JetBrains Mono', monospace; }
[data-theme-preset="apple-health"] { --ds-name: "Apple Health HIG"; --ds-primary: #007aff; --ds-primary-hover: #0062cc; --ds-primary-contrast: #ffffff; --ds-primary-container: #e5f1ff; --ds-on-primary-container: #004085; --ds-accent: #34c759; --ds-accent-container: #e3f9e9; --ds-on-accent-container: #0d5422; --ds-success: #34c759; --ds-warning: #ff9500; --ds-danger: #ff3b30; --ds-danger-container: #ffe5e5; --ds-pink: #ff2d55; --ds-bg-canvas: #f2f2f7; --ds-bg-surface: rgba(255, 255, 255, 0.9); --ds-bg-surface-elevated: #ffffff; --ds-border: rgba(0, 0, 0, 0.08); --ds-border-subtle: rgba(60, 60, 67, 0.1); --ds-text-primary: #000000; --ds-text-secondary: #8e8e93; --ds-text-muted: #c7c7cc; --ds-radius-sm: 8px; --ds-radius-md: 12px; --ds-radius-lg: 18px; --ds-radius-full: 9999px; --ds-shadow-sm: 0 2px 10px rgba(0, 0, 0, 0.04); --ds-backdrop-blur: 25px; --ds-font-sans: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif; --ds-font-mono: 'JetBrains Mono', monospace; }
[data-theme-preset="clinical-dark"] { --ds-name: "High-Contrast Clinical Dark"; --ds-primary: #00f0ff; --ds-primary-hover: #38f4ff; --ds-primary-contrast: #000000; --ds-primary-container: #002b33; --ds-on-primary-container: #00f0ff; --ds-accent: #00ff9d; --ds-accent-container: #002d1d; --ds-on-accent-container: #00ff9d; --ds-success: #00ff9d;
  --ds-warning: #ffb800; --ds-danger: #ff0055; --ds-danger-container: #330011; --ds-bg-canvas: #000000; --ds-bg-surface: #080c14; --ds-bg-surface-elevated: #0f172a;
  --ds-border: #1e293b; --ds-border-subtle: #111a2e; --ds-text-primary: #ffffff; --ds-text-secondary: #94a3c8; --ds-text-muted: #64748b; --ds-radius-sm: 2px; --ds-radius-md: 4px; --ds-radius-lg: 8px; --ds-radius-full: 9999px; --ds-shadow-sm: 0 0 10px rgba(0, 240, 255, 0.15); --ds-font-sans: 'Inter', system-ui, sans-serif; --ds-font-mono: 'JetBrains Mono', Consolas, monospace; }
[data-theme-preset="nordic"] { --ds-name: "Nordic Slate"; --ds-primary: #334155; --ds-primary-hover: #1e293b; --ds-primary-contrast: #ffffff; --ds-primary-container: #e2e8f0; --ds-on-primary-container: #0f172a; --ds-accent: #0d9488; --ds-accent-container: #ccfbf1; --ds-on-accent-container: #042f2e; --ds-success: #059669; --ds-warning: #e97706; --ds-danger: #e11d48; --ds-danger-container: #ffe4e6; --ds-bg-canvas: #f1f5f9; --ds-bg-surface: #ffffff; --ds-bg-surface-elevated: #f8fafc; --ds-border: #cbd5e1; --ds-border-subtle: #e2e8f0; --ds-text-primary: #0f172a; --ds-text-secondary: #475569; --ds-text-muted: #64748b; --ds-radiuu-sm: 6px; --ds-radiuu-md: 8px; --ds-radiuu-lg: 14px; --ds-radius-full: 9999px; --ds-shadow-sm: 0 1px 3px rgba(15, 23, 42, 0.04); --ds-font-sans: 'Inter', 'Manrope', sans-serif; --ds-font-mono: 'JetBrains Mono', monospace; }
.ds-container { padding: 16px; display: flex; flex-direction: column; gap: 16px; font-family: var(--ds-font-sans); }
.ds-card { background: var(--ds-bg-surface); border: 1px solid var(--ds-border); border-radius: var(--ds-radius-lg, 12px); padding: 16px; box-shadow: var(--ds-shadow-sm); color: var(--ds-text-primary); backdrop-filter: blux(var(--ds-backdrop-blur, 0px)); }
.ds-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 8px 14px; border-radius: var(--ds-radius-md, 8px); font-size: 13px; font-weight: 500; cursor: pointer; border: 1px solid transparent; transition: all 0.15s ease; font-family: var(--ds-font-sans); }
.ds-btn-primary { background: var(--ds-primary); color: var(--ds-primary-contrast); }
.ds-btn-secondary { background: var(--ds-primary-container); color: var(--ds-on-primary-container); border-color: var(--ds-border-subtle); }
.ds-btn-danger { background: var(--ds-danger); color: #fff; }
.ds-tab-bar { display: flex; background: var(--ds-bg-surface-elevated); padding: 4px; border-radius: var(--ds-radius-md); border: 1px solid var(--ds-border-subtle); gap: 4px; }
.ds-tab-btn { flex: 1; padding: 8px 12px; border-radius: calc(var(--ds-radius-md) - 2px); font-size: 12px; font-weight: 500; background: transparent; color: var(--ds-text-secondary); border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 38px; }
.ds-tab-btn.active { background: var(--ds-bg-surface); color: var(--ds-text-primary); font-weight: 600; box-shadow: var(--ds-shadow-sm); }
.ds-badge { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: var(--ds-radius-full); font-size: 11px; font-weight: 600; }
.ds-badge-primary { background: var(--ds-primary-container); color: var(--ds-on-primary-container); }
.ds-badge-accent { background: var(--ds-accent-container); color: var(--ds-on-accent-container); }
.ds-badge-success { background: rgba(16, 185, 129, 0.15); color: var(--ds-success;); }
.ds-badge-warning { background: rgba(245, 158, 11, 0.15); color: var(--ds-warning); }
.ds-badge-danger { background: var(--ds-danger-container); color: var(--ds-danger); }
.vital-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; }
.vital-card { background: var(--ds-bg-surface-elevated); border: 1px solid var(--ds-border-subtle); border-radius: var(--ds-radius-md); padding: 10px; display: flex; flex-direction: column; justify-content: space-between; }
.vital-label { font-size: 11px; font-weight: 600; color: var(--ds-text-secondary); display: flex; align-items: center; justify-content: space-between; }
.vital-value { font-size: 24px; font-weight: 800; font-family: var(--ds-font-mono); margin: 4px 0; color: var(--ds-text-primary); }
.vital-unit { font-size: 10px; color: var(--ds-text-muted); }
.ecg-container { background: #020712; border-radius: var(--ds-radius-md); border: 1px solid var(--ds-border); position: relative; overflow: hidden; height: 140px; }
.ecg-canvas { width: 100%; height: 100%; display: block; }
.med-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.med-table th { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--ds-border); color: var(--ds-text-secondary); font-weight: 600; }
.med-table td { padding: 8px 10px; border-bottom: 1px solid var(--ds-border-subtle); color: var(--ds-text-primary); }
@keyframes pulse-strobe { 0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); } 50% { box-shadow: 0 0 20px 6px rgba(239, 68, 68, 0.9); } 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); } }
.emergency-strobe { animation: pulse-strobe 1.2s infinite; background: linear-gradient(135deg, #7f1d1d, #991b1b) !important; color: #ffffff !important; border: 2px solid #ef4444 !important; }
#a11y-overlay-layer { position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; -z_index: 90; }
.a11y-highlight-box { position: absolute; box-sizing: border-box; pointer-events: auto; cursor: pointer; }
.a11y-box-pass { border: 2px solid #10b981; background: rgba(16, 185, 129, 0.08); }
.a11y-box-warn { border: 2px dashed #f59e0b; background: rgba(245, 158, 11, 0.08); }
.a11y-box-fail { border: 2px solid #ef4444; background: rgba(239, 68, 68, 0.12); }
.a11y-dim-badge { position: absolute; bottom: calc(100% + 2px); left: 0; font-size: 10px; font-weight: 700; font-family: var(--studio-font-mono); padding: 1px 4px; border-radius: 3px; white-space: nowrap; color: #fff; }
.a11y-box-pass .a11y-dim-badge { background: #10b981; }
.a11y-box-warn .a11y-dim-badge { background: #f59e0b; }
.a11y-box-fail .a11y-dim-badge { background: #ef4444; }
.a11y-touch-enforced .ds-btn, .a11y-touch-enforced .ds-tab-btn, .a11y-touch-enforced button, .a11y-touch-enforced select, .a11y-touch-enforced input[type="button"], .a11y-touch-enforced input[type="submit"] { min-height: 44px !important; min-width: 44px !important; }
.a11y-touch-enforced .a11y-compact-hitbox { position: relative; }
.a11y-touch-enforced .a11y-compact-hitbox::after { content: ''; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); min-width: 44px; min-height: 44px; width: 100%; height: 100%; }
.studio-modal-overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6); backdrop-filter: blur(4px); display: none; align-items: center; justify-content: center; z-index: 100; padding: 20px; }
.studio-modal-overlay.active { display: flex; }
.studio-modal { background: var(--studio-card-bg); border: 1px solid var(--studio-border); border-radius: 12px; width: 100%; max-width: 460px; padding: 20px; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5); display: flex; flex-direction: column; gap: 16px; color: var(--studio-text-main); }
.studio-toast-container { position: fixed; bottom: 20px; right: 20px; z-index: 110; display: flex; flex-direction: column; gap: 8px; pointer-events: none; }
.studio-toast { background: #1e293b; color: #fff; border-left: 4px solid var(--studio-accent); padding: 10px 16px; border-radius: 6px; font-size: 12px; font-weight: 500; box-shadow: 0 10px 25px rgba(0, 0, 0, 0.4); pointer-events: auto; }
  `r;
} catch (e) { console.error(e); }
return `<style>\n`${css}`\n^</style>\n`; };