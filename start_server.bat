@echo off
cd C:\Users\Avazbek\Desktop\Work
set "DATABASE_URL=postgresql://postgres:postgres@localhost:55432/portfolio?schema=public"
set "NODE_ENV=development"
set "PORT=4000"
node server\dist\index.js