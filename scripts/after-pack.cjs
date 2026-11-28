// When the installer is built on a non-Windows machine, electron-builder cannot
// stamp the icon and version details into Mizan.exe (it needs Windows tools for
// that). This hook does the same job in pure JavaScript. On Windows it does nothing.
const fs = require('node:fs');
const path = require('node:path');

exports.default = async function afterPack(ctx) {
  if (process.platform === 'win32' || ctx.electronPlatformName !== 'win32') return;
  const { load } = require('resedit/cjs');
  const ResEdit = await load();
  const info = ctx.packager.appInfo;
  const exePath = path.join(ctx.appOutDir, `${info.productFilename}.exe`);
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);

  const icon = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(ctx.packager.projectDir, 'build', 'icon.ico')));
  for (const g of ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, icon.icons.map((i) => i.data));
  }

  const [major, minor, patch] = info.version.split('.').map((n) => parseInt(n, 10) || 0);
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  const lang = vi.getAvailableLanguages()[0] || { lang: 1033, codepage: 1200 };
  vi.setFileVersion(major, minor, patch, 0, lang.lang);
  vi.setProductVersion(major, minor, patch, 0, lang.lang);
  vi.setStringValues(lang, {
    ProductName: info.productName, FileDescription: info.productName, CompanyName: 'Tavrio Studio',
    LegalCopyright: info.copyright, OriginalFilename: `${info.productFilename}.exe`, InternalName: info.productName,
    FileVersion: info.version, ProductVersion: info.version,
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • icon and version details written to', path.basename(exePath));
};
