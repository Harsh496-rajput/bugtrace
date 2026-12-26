import {createBackend} from './app.mjs';
const {server}=await createBackend();
const demo=process.env.DEMO_MODE==='true'&&process.env.NODE_ENV!=='production';
const port=Number(process.env.PORT||4000);
server.listen(port,demo?'127.0.0.1':'0.0.0.0',()=>console.log('BugTrace API listening on '+port+(demo?' (local demo)':'')));
