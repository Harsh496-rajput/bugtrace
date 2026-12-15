const config={output:'standalone',async rewrites(){return [{source:'/backend/:path*',destination:(process.env.API_BASE||'http://127.0.0.1:4000')+'/:path*'}]}};
export default config;
