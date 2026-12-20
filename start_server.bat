@echo off
cd C:\Users\Avazbek\Desktop\Work
set "DATABASE_URL=postgresql://postgres:postgres@localhost:55432/portfolio?schema=public"
set "JWT_ACCESS_SECRET=7753a7e63f27867bfaf16597a57d694c2e6b419ed82cd35ac8463a6842f37f9513433f8480f2f8805537e1033d3af602"
set "NODE_ENV=development"
set "PORT=4000"
node server\dist\index.js