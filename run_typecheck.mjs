import { execSync } from 'child_process';
try {
  const result = execSync('cd C:\\Users\\Avazbek\\Desktop\\Work && node -e "console.log(\'test\')"', { shell: 'cmd.exe' });
  console.log('typecheck stdout:', result.stdout.toString());
  console.log('typecheck stderr:', result.stderr.toString());
} catch (e) {
  console.error('typecheck error:', e.message);
}