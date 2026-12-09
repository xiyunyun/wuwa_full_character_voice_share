// 打包 Windows 便携版：直接复制 Electron 运行时并注入应用资源，避免依赖在线安装器
// 用法：npm run pack
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NAME = 'WuWa Voice Manager';
const electronDist = path.join(ROOT, 'node_modules', 'electron', 'dist');
const target = path.join(ROOT, 'dist', `${NAME}-win32-x64`);
const appOut = path.join(target, 'resources', 'app');

if (!fs.existsSync(path.join(electronDist, 'electron.exe'))) {
  console.error('未找到 Electron 运行时，请先执行 npm install');
  process.exit(1);
}

console.log('清理旧产物…');
fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });

console.log('复制 Electron 运行时…');
fs.cpSync(electronDist, target, { recursive: true });

console.log('重命名可执行文件…');
const exePath = path.join(target, `${NAME}.exe`);
fs.renameSync(path.join(target, 'electron.exe'), exePath);

console.log('复制应用资源…');
fs.mkdirSync(appOut, { recursive: true });
fs.cpSync(path.join(ROOT, 'app'), path.join(appOut, 'app'), { recursive: true });
fs.cpSync(path.join(ROOT, 'electron'), path.join(appOut, 'electron'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(appOut, 'package.json'));

async function setMetadata() {
  const { load } = require('resedit/cjs');
  const ResEdit = await load();
  const data = fs.readFileSync(exePath);
  const exe = ResEdit.NtExecutable.from(data);
  const res = ResEdit.NtExecutableResource.from(exe);

  const iconPath = path.join(ROOT, 'build', 'icon.ico');
  if (fs.existsSync(iconPath)) {
    const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
    if (groups.length) {
      const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(iconPath));
      ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
        res.entries,
        groups[0].id,
        groups[0].lang,
        iconFile.icons.map((item) => item.data),
      );
    }
  }

  const infos = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  if (infos.length) {
    const info = infos[0];
    const langs = info.getAllLanguagesForStringValues();
    if (langs.length) {
      info.setFileVersion(1, 0, 0, 0);
      info.setProductVersion(1, 0, 0, 0);
      info.setStringValues(langs[0], {
        CompanyName: NAME,
        FileDescription: '鸣潮角色语音管理器',
        FileVersion: '1.0.0',
        InternalName: NAME,
        OriginalFilename: `${NAME}.exe`,
        ProductName: NAME,
        ProductVersion: '1.0.0',
      });
      info.outputToResourceEntries(res.entries);
    }
  }

  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
}

try {
  await setMetadata();
  console.log('已写入图标与版本信息。');
} catch (e) {
  console.warn('写入图标/版本信息失败（不影响运行）：' + e.message);
}

console.log('打包完成：');
console.log('  ' + exePath);
