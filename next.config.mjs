const config={
 output:'standalone',
 serverExternalPackages:['express','pg','redis','socket.io'],
 outputFileTracingIncludes:{'/api/backend/*':['./public/sdk/bugtrace.js']},
 async rewrites(){
  const base=process.env.API_BASE?.replace(/\/$/,'');
  return [{source:'/backend/:path*',destination:base?base+'/:path*':'/api/backend/:path*'}];
 }
};
export default config;
