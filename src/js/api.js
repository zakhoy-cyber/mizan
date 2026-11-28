// One interface, two backends: the Windows program (Electron, via preload)
// and a plain-browser fallback that keeps data in localStorage. The fallback
// is what a future phone build would replace with its own storage.

const KEY = 'mizan-data-v1';

function browserApi() {
  return {
    platform: 'web',
    async load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
    async save(data) { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage unavailable */ } return true; },
    async version() { return '1.0.0'; },
    async backupExport(data, name) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      a.download = name; a.click();
      return { ok: true };
    },
    backupImport() {
      return new Promise((resolve) => {
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.json,.mizan';
        inp.onchange = async () => {
          const f = inp.files[0];
          if (!f) return resolve({ ok: false });
          try { resolve({ ok: true, data: JSON.parse(await f.text()) }); } catch { resolve({ ok: false, error: 'bad' }); }
        };
        inp.click();
      });
    },
    async pdf(doc) { openPrintWindow(doc); return { ok: true, printed: true }; },
    async print(doc) { openPrintWindow(doc); return { ok: true }; },
    async openExternal(url) { window.open(url, '_blank', 'noopener'); },
    async openPath() {},
    update: { check: async () => ({ enabled: false }), download: async () => {}, install: async () => {}, on: () => {} },
  };
}

function openPrintWindow(doc) {
  const w = window.open('report.html', '_blank');
  if (!w) return;
  w.addEventListener('load', () => {
    w.document.documentElement.lang = doc.lang;
    w.document.documentElement.dir = doc.dir;
    w.document.title = doc.title;
    w.document.body.innerHTML = doc.html;
    setTimeout(() => w.print(), 400);
  });
}

export const api = (typeof window !== 'undefined' && window.mizanNative) ? window.mizanNative : browserApi();
