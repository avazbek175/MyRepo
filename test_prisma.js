const { exec } = require('child_process');
exec('cd C:\\Users\\Avazbek\\Desktop\\Work && npm run db:generate', (error, stdout, stderr) => {
  if (error) {
    console.error('exec error:', error);
    return;
  }
  console.log('stdout:', stdout);
  console.log('stderr:', stderr);
});